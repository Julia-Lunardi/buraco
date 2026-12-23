"""Tables over REST (create, join, start, list; async play) and a WebSocket per table
for live play. Both paths go through services.tables, and both push every change to
whoever is connected, so a REST move in an async game also reaches a live viewer."""

import asyncio
import logging
import uuid

from fastapi import APIRouter, Depends, Request, Response, WebSocket, WebSocketDisconnect, status
from fastapi.responses import JSONResponse
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.deps import get_current_user, require_account
from app.core.security import InvalidToken, decode_access_token
from app.db import session as db_session
from app.db.session import get_db
from app.models import GameTable, PlayMode, User
from app.realtime import hub, viewer
from app.schemas.tables import ActionIn, ChatIn, JoinIn, NextRoundIn, ReactIn, ReportIn, TableCreate, TableSettingsIn
from app.models import TableStatus
from app.services import chat, push, tables
from app.services.tables import TableError

logger = logging.getLogger(__name__)
router = APIRouter(prefix="/tables", tags=["tables"])


async def table_error_handler(_: Request, exc: TableError) -> JSONResponse:
    """`code` is stable for the app's i18n; `detail` is the plain-language reason."""
    return JSONResponse(status_code=exc.http_status, content={"code": exc.code, "detail": exc.message})


async def _before(db: AsyncSession, table_id: uuid.UUID) -> tuple[int | None, TableStatus | None]:
    """Turn and status before a change, to tell what changed afterwards (for pushes)."""
    table = await db.get(GameTable, table_id)
    return (table.current_seat, table.status) if table else (None, None)


async def _publish(db: AsyncSession, table: GameTable, match, user: User,
                   before: tuple[int | None, TableStatus | None] = (None, None)) -> dict:
    """Commit first, then tell everyone: nobody is ever shown a move that rolled back."""
    await db.commit()
    table = await tables.refreshed(db, table)
    await hub.broadcast(table, match, viewer(table, match))
    if before[1] is not None:
        hub.spawn(_push_after_change(table.id, *before))
    return viewer(table, match)(user)


async def _push_after_change(table_id: uuid.UUID, previous_seat: int | None, previous_status: TableStatus) -> None:
    async with db_session.SessionLocal() as db:
        table = await db.get(GameTable, table_id)
        if table is not None:
            await push.after_change(db, table, previous_seat, previous_status, hub.connected(table_id))


async def _push_joined(table_id: uuid.UUID, name: str) -> None:
    async with db_session.SessionLocal() as db:
        table = await db.get(GameTable, table_id)
        if table is not None:
            await push.joined(db, table, name, hub.connected(table_id))


@router.post("")
async def create(body: TableCreate, user: User = Depends(get_current_user), db: AsyncSession = Depends(get_db)):
    table = await tables.create_table(db, user, num_players=body.num_players, seats=body.seats, mode=body.mode,
                                      preset=body.preset, chat_enabled=body.chat_enabled,
                                      target_score=body.target_score, bot_level=body.bot_level,
                                      trincas_allowed=body.trincas_allowed, clean_to_go_out=body.clean_to_go_out)
    return await _publish(db, table, await tables.load_match(db, table), user)


@router.get("")
async def mine(user: User = Depends(get_current_user), db: AsyncSession = Depends(get_db)) -> list[dict]:
    """Home screen: unfinished tables, the ones waiting for you first, with the scores
    (seen from your team) and whose turn it is."""
    rows = await tables.tables_of(db, user)
    return [await _summary(db, t, user) for t in rows]


async def _summary(db: AsyncSession, t: GameTable, user: User) -> dict:
    me = next(s.seat for s in t.seats if s.user_id == user.id)
    scores = None
    if t.status is not TableStatus.LOBBY:
        totals = (await tables.load_match(db, t)).scores  # a replay: home lists are short
        scores = [totals[me % 2], totals[1 - me % 2]]
    turn = next((s for s in t.seats if s.seat == t.current_seat), None)
    return {"id": str(t.id), "code": t.code, "status": t.status.value, "mode": t.mode.value,
            "num_players": t.num_players, "preset": t.preset, "target_score": t.target_score,
            "my_seat": me, "your_turn": turn is not None and turn.seat == me,
            "turn_of": None if turn is None or turn.seat == me else
            {"name": turn.user.display_name if turn.user else None, "bot": turn.user is None},
            "scores": scores,
            # A live game in progress, and on your turn the seconds left on its clock: the home
            # list marks these so a player who stepped away finds their way back in time.
            "live_now": t.mode is PlayMode.LIVE and t.status is TableStatus.PLAYING,
            "turn_seconds_left": hub.seconds_left(t.id) if turn is not None and turn.seat == me else None,
            "players": [s.user.display_name if s.user else None for s in t.seats]}


@router.post("/join")
async def join(body: JoinIn, user: User = Depends(require_account), db: AsyncSession = Depends(get_db)):
    table = await tables.join(db, user, body.code)
    view = await _publish(db, table, await tables.load_match(db, table), user)
    hub.spawn(_push_joined(table.id, user.display_name))
    return view


@router.get("/{table_id}")
async def get(table_id: uuid.UUID, user: User = Depends(get_current_user), db: AsyncSession = Depends(get_db)):
    table, match = await tables.get_for(db, user, table_id)
    return viewer(await tables.refreshed(db, table), match)(user)


@router.delete("/{table_id}", status_code=status.HTTP_204_NO_CONTENT)
async def leave(table_id: uuid.UUID, user: User = Depends(get_current_user), db: AsyncSession = Depends(get_db)):
    """Off your list: a table with only bots besides you is deleted; otherwise you leave it
    and a bot (or, in the lobby, an open seat) takes your place."""
    before = await _before(db, table_id)
    result = await tables.leave(db, user, table_id)
    if result is None:
        await db.commit()
    else:
        await _publish(db, *result, user, before)
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.post("/{table_id}/start")
async def start(table_id: uuid.UUID, user: User = Depends(get_current_user), db: AsyncSession = Depends(get_db)):
    before = await _before(db, table_id)
    table = await tables.start(db, user, table_id)
    return await _publish(db, table, await tables.load_match(db, table), user, before)


@router.post("/{table_id}/actions")
async def act(table_id: uuid.UUID, body: ActionIn, user: User = Depends(get_current_user),
              db: AsyncSession = Depends(get_db)):
    before = await _before(db, table_id)
    table, match = await tables.act(db, user, table_id, body.action, hub.covered(table_id))
    return await _publish(db, table, match, user, before)


@router.get("/{table_id}/hint")
async def hint(table_id: uuid.UUID, user: User = Depends(get_current_user), db: AsyncSession = Depends(get_db)) -> dict:
    """Practice games only: the move the sharp bot would make in your seat."""
    return {"action": await tables.hint(db, user, table_id)}


@router.post("/{table_id}/next-round")
async def next_round(table_id: uuid.UUID, body: NextRoundIn | None = None, user: User = Depends(get_current_user),
                     db: AsyncSession = Depends(get_db)):
    before = await _before(db, table_id)
    table, match = await tables.next_round(db, user, table_id, hub.covered(table_id),
                                           preset=body.preset if body else None)
    return await _publish(db, table, match, user, before)


@router.post("/{table_id}/rematch")
async def rematch(table_id: uuid.UUID, user: User = Depends(get_current_user), db: AsyncSession = Depends(get_db)):
    """Play again with the same group: returns the new table (the same one for everyone)."""
    new = await tables.rematch(db, user, table_id)
    view = await _publish(db, new, await tables.load_match(db, new), user)
    # Everyone still on the game-over screen learns where the group went.
    old = await tables.refreshed(db, await db.get(GameTable, table_id))
    old_match = await tables.load_match(db, old)
    await hub.broadcast(old, old_match, viewer(old, old_match))
    return view


# --- chat -----------------------------------------------------------------------------

async def _deliver_chat(db: AsyncSession, message) -> dict:
    out = chat.message_out(message)
    skip = await chat.blocked_by(db, message.user_id)
    await db.commit()
    await hub.send_chat(message.table_id, out, skip)
    hub.spawn(_push_chat(message.table_id, message.user_id, out["name"], skip))
    return out


async def _push_chat(table_id: uuid.UUID, sender_id: uuid.UUID, name: str | None, skip: set[uuid.UUID]) -> None:
    async with db_session.SessionLocal() as db:
        table = await db.get(GameTable, table_id)
        if table is not None:
            await push.chat_message(db, table, sender_id, name, hub.connected(table_id), skip)


@router.get("/{table_id}/chat")
async def chat_history(table_id: uuid.UUID, before: int | None = None, user: User = Depends(require_account),
                       db: AsyncSession = Depends(get_db)) -> list[dict]:
    return [chat.message_out(m) for m in await chat.history(db, user, table_id, before)]


@router.post("/{table_id}/chat")
async def chat_post(table_id: uuid.UUID, body: ChatIn, user: User = Depends(require_account),
                    db: AsyncSession = Depends(get_db)) -> dict:
    return await _deliver_chat(db, await chat.post(db, user, table_id, body.text))


@router.post("/{table_id}/chat/{message_id}/react")
async def chat_react(table_id: uuid.UUID, message_id: int, body: ReactIn, user: User = Depends(require_account),
                     db: AsyncSession = Depends(get_db)) -> dict:
    """React with one emoji (the same one again takes it back). The updated message goes out
    on the socket like a new one; the app merges it by id. No push for a reaction."""
    message = await chat.react(db, user, table_id, message_id, body.emoji)
    out = chat.message_out(message)
    skip = await chat.blocked_by(db, message.user_id)
    await db.commit()
    await hub.send_chat(table_id, out, skip)
    return out


@router.post("/{table_id}/chat/{message_id}/report")
async def chat_report(table_id: uuid.UUID, message_id: int, body: ReportIn, user: User = Depends(require_account),
                      db: AsyncSession = Depends(get_db)) -> dict:
    """Hides the message for the reporter at once; for everyone after two reports.
    Reports are reviewed by the developer (scripts/chat_reports.py)."""
    await chat.report(db, user, message_id, body.reason)
    return {"ok": True}


@router.patch("/{table_id}")
async def update_settings(table_id: uuid.UUID, body: TableSettingsIn, user: User = Depends(require_account),
                          db: AsyncSession = Depends(get_db)):
    """Host only: turn table chat on or off."""
    table = await chat.set_enabled(db, user, table_id, body.chat_enabled)
    return await _publish(db, table, await tables.load_match(db, table), user)


# --- WebSocket ------------------------------------------------------------------------
#
# Client → server: {"type": "auth", "token": "<access token>"} first (tokens stay out of
#   URLs and access logs), then {"type": "action", "action": {...}}, {"type": "next_round", "preset"?: ...},
#   {"type": "chat", "text": "..."}, {"type": "melo"} (the easter egg) or {"type": "ping"}.
# Server → client: {"type": "state", "table": {...}} after every change,
#   {"type": "chat", "message": {...}} (never from someone you blocked),
#   {"type": "error", "code", "detail"} for that client only, {"type": "pong"}.

@router.websocket("/{table_id}/ws")
async def live(ws: WebSocket, table_id: uuid.UUID):
    await ws.accept()
    try:
        first = await asyncio.wait_for(ws.receive_json(), timeout=10)
        user_id = decode_access_token(first.get("token", "")) if first.get("type") == "auth" else None
    except (asyncio.TimeoutError, InvalidToken, ValueError, WebSocketDisconnect):
        user_id = None
    if user_id is None:
        await ws.close(code=4401, reason="Not signed in.")
        return

    async with db_session.SessionLocal() as db:
        user = await db.get(User, user_id)
        table = await db.get(GameTable, table_id)
        seat = next((s.seat for s in table.seats if user and s.user_id == user.id), None) if table else None
        if seat is None:
            await ws.close(code=4404, reason="No such table.")
            return
        hub.join(table_id, user.id, seat, ws)
        match = await tables.load_match(db, table)
        await hub.broadcast(table, match, viewer(table, match))  # includes "connected" for the others

    try:
        while True:
            message = await ws.receive_json()
            if message.get("type") == "ping":
                await ws.send_json({"type": "pong"})
                continue
            async with db_session.SessionLocal() as db:
                user = await db.get(User, user_id)
                before = await _before(db, table_id)
                try:
                    if message.get("type") == "action":
                        table, match = await tables.act(db, user, table_id, message.get("action") or {},
                                                        hub.covered(table_id))
                    elif message.get("type") == "chat":
                        if user.is_guest:
                            raise TableError(403, "account_required", "Sign in to chat.")
                        await _deliver_chat(db, await chat.post(db, user, table_id, str(message.get("text", ""))))
                        continue
                    elif message.get("type") == "melo":
                        table = await tables.melo(db, user, table_id)
                        if table is None:  # too soon after the last one
                            await db.rollback()
                            continue
                        match = await tables.load_match(db, table)
                    elif message.get("type") == "next_round":
                        preset = message.get("preset")
                        table, match = await tables.next_round(db, user, table_id, hub.covered(table_id),
                                                               preset=preset if isinstance(preset, str) else None)
                    else:
                        await ws.send_json({"type": "error", "code": "unknown_message", "detail": "Unknown message."})
                        continue
                except TableError as exc:
                    await db.rollback()
                    await ws.send_json({"type": "error", "code": exc.code, "detail": exc.message})
                    continue
                await db.commit()
                table = await tables.refreshed(db, table)
                await hub.broadcast(table, match, viewer(table, match))
                hub.spawn(_push_after_change(table_id, *before))
    except WebSocketDisconnect:
        pass
    except Exception:
        # Unexpected: log it (a silent socket death leaves nothing to debug), tell the client.
        logger.exception("live table socket failed table=%s user=%s", table_id, user_id)
        try:
            await ws.close(code=1011, reason="Server error.")
        except RuntimeError:
            pass  # the client already closed it: nothing left to tell
    finally:
        if hub.leave(table_id, user_id, ws):
            hub.spawn(_after_last_disconnect(table_id, user_id, seat))


async def _after_last_disconnect(table_id: uuid.UUID, user_id: uuid.UUID, seat: int) -> None:
    """Others see "disconnected". Nothing else changes: on a live table the turn clock keeps
    running, so leaving the app or the screen never takes you out of the game."""
    async with db_session.SessionLocal() as db:
        table = await db.get(GameTable, table_id)
        if table is None:
            return
        match = await tables.load_match(db, table)
        await hub.broadcast(table, match, viewer(table, match))


async def _turn_ran_out(table_id: uuid.UUID, seat: int, turn: int) -> None:
    """A live turn's clock ran out: a bot plays that one turn. The clock runs whether or not
    the player is at the table or in the app, so they stay in the game while away, and every
    turn of theirs gets its full clock to come back."""
    async with db_session.SessionLocal() as db:
        before = await _before(db, table_id)
        result = await tables.time_out(db, table_id, seat, turn, hub.covered(table_id))
        await db.commit()
        if result:
            table, match = await tables.refreshed(db, result[0]), result[1]
            await hub.broadcast(table, match, viewer(table, match))
            hub.spawn(_push_after_change(table_id, *before))


hub.on_turn_timeout = _turn_ran_out
