"""Seed the states from "a finished round stays on the table until Continue" for a manual check.

Sign in as a guest in the app (pointed at the local backend), then run from backend/:

  uv run python scripts/seed_round_end.py

It promotes the newest guest to a full account (as seed_friends.py does), adds four friends and
plays real games through the backend's services until each table reaches its moment:

  A  2 players, Aberto, async: the round just ended and Marina went out (you did not). The table
     should keep the final melds with "Marina bateu" and Continue, then the points.
  B  4 players, Fechado, async: the round just ended and your team went out.
  C  2 players, Aberto, async, trincas off + clean canastra to go out: your turn, so the pill at
     the top lists mode, trincas off, clean canastra and the pace.

Open the chat on any table to check that the quick phrases are gone, and Settings › Regras do jogo.
"""
from __future__ import annotations

import asyncio
import sys
from pathlib import Path

sys.path.insert(0, ".")
sys.path.insert(0, str(Path(__file__).resolve().parents[2] / "mobile" / "store-assets"))
from sqlalchemy import select  # noqa: E402

from app.db.session import SessionLocal  # noqa: E402
from app.models import GameTable, PlayMode, TableStatus, User  # noqa: E402
from app.services import tables  # noqa: E402
from seed_friends import make_friend, my_turn_with_melds, play  # noqa: E402


def round_over_out_by(seats: set[int]):
    """Stop when a round has just ended because one of `seats` went out."""
    def stop(table: GameTable, match) -> bool:
        return (table.status is TableStatus.ROUND_OVER and bool(match.endings)
                and match.endings[-1] in seats)
    return stop


async def main() -> None:
    async with SessionLocal() as db:
        me = (await db.execute(select(User).where(User.is_guest.is_(True))
                               .order_by(User.created_at.desc()).limit(1))).scalar_one_or_none()
        if me is None:
            raise SystemExit("no guest account yet: open the app on the local backend and play as a guest first")
        me.is_guest = False
        me.display_name = sys.argv[1] if len(sys.argv) > 1 else "Julia"
        marina, ana, caio, bia = [await make_friend(db, n) for n in ("Marina", "Ana", "Caio", "Bia")]
        people = {u.id: u for u in (me, marina, ana, caio, bia)}
        await db.commit()
        print(f"you: {me.display_name} ({me.id})")

        async def friends_table(friends: list[User], **kw) -> GameTable:
            table = await tables.create_table(db, me, mode=PlayMode.ASYNC, **kw)
            for f in friends:
                await tables.join(db, f, table.code)
            await tables.start(db, me, table.id)
            await db.commit()
            return table

        # A: Marina (seat 1) went out; a high target so the match never ends first.
        a = await friends_table([marina], num_players=2, seats=["friend"], preset="aberto", target_score=10000)
        a = await play(db, a, people, round_over_out_by({1}), max_moves=3000)
        await db.commit()
        m = await tables.load_match(db, a)
        print(f"A  Aberto with Marina: round {len(m.history)} over, Marina went out   code {a.code}  scores {m.scores}")

        # B: 4 players, you (0) + Caio (2) against Ana (1) and Bia (3); your team went out.
        b = await friends_table([ana, caio, bia], num_players=4, seats=["friend", "friend", "friend"],
                                preset="fechado", target_score=10000)
        b = await play(db, b, people, round_over_out_by({0, 2}), max_moves=6000)
        await db.commit()
        m = await tables.load_match(db, b)
        who = next(s.user.display_name for s in b.seats if s.seat == m.endings[-1])
        print(f"B  Fechado 4p: round {len(m.history)} over, {who} went out            code {b.code}  scores {m.scores}")

        # C: trincas off + clean canastra, your turn: the rules pill.
        c = await friends_table([ana], num_players=2, seats=["friend"], preset="aberto", target_score=3000,
                                trincas_allowed=False, clean_to_go_out=True)
        c = await play(db, c, people, my_turn_with_melds(me, round_no=1))
        await db.commit()
        print(f"C  Aberto, no trincas, clean canastra, your turn               code {c.code}")


if __name__ == "__main__":
    asyncio.run(main())
