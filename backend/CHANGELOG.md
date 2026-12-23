# Backend Changelog

## 23.12.2026

- **"Melô": flipping the table (easter egg).** The socket takes `{"type": "melo"}` from anyone seated, once the cards are dealt. Views carry `melo: {n, seat}` (how many flips so far, and who did the last), or `null`, so each phone plays the last flip once, also when it opens the table later. The game doesn't change, no push is sent, and a second flip within 10 s is ignored. Stored on `game_tables` as `melo_count`, `melo_seat` and `melo_at` (migration `a3f6e1b8c5d2`).

## 14.12.2026

- **The finished round stays in the view until the next deal.** Between rounds and after the game, `game` is the round that just ended (phase `over`: its melds, the piles and your hand) instead of `null`, so the app can show everyone how the round ended before the points. `Match.last_round` keeps it; `next_round` replaces it with the new deal. `round_points` stays `null` then, because the scores already count them.
- **"Your turn" names the game by who's in it.** The turn push now says "Sua vez no jogo com Marina." / "Your turn in the game with Marina." / "Din tur i spillet med Marina.", without the table code. A table with no one else named keeps "Sua vez na mesa K7Q2MX.". Other pushes are unchanged.

## 13.12.2026

- **Database connections come from a pool, and a stuck connect fails fast.** On 13.12.2026 in production, new database connections hung for about 45 s and each one ran into asyncpg's 60 s connect timeout. A live table's socket then closed with "server error", and that move's push was lost. The database and the network were fine throughout: probes from inside the container connected in 1–2 ms. `app/db/session.py` replaces `NullPool` with a small pool (3 connections, up to 10 under load, recycled every 30 minutes, pre-pinged), so a move usually reuses an open connection instead of opening one (TCP, TLS and an Entra login each time). A new connection gives up after 5 s and is tried once more (`_connect_with_retry`). Entra tokens are only checked when a connection opens, so a pooled connection outliving its token is fine.
- **The live socket no longer fails twice.** When a live table's socket hit an error after the client had already closed it, closing it with 1011 raised a second exception on top of the first. That second close is now skipped.

## 26.11.2026

- **"Your turn" says who you're playing with.** The turn push names the other people at the table: "Sua vez na mesa K7Q2MX com Ana." / "…com Ana, Bia e Caio." (partner first at four), in English ("with Ana and Bia") and Danish ("med Ana og Bia") too. Bots aren't named; a table with only bots keeps the old text. `data.type` is still `your_turn`.
## 23.11.2026

- **A trinca at a table without trincas says so.** Laying down a trinca, or taking a Fechado pile into one, at a table with trincas off now fails with `trincas_off` instead of `invalid_meld`, whose text explained how to build a trinca. Other invalid melds keep `invalid_meld`.

## 18.11.2026

- **"Bater só com canastra limpa" for Aberto and Fechado tables.** `POST /tables` takes `clean_to_go_out` (default `false`, ignored for STBL, which always needs a clean canastra). It is stored on `game_tables.clean_to_go_out` (migration `d9e2a7c4b1f8`), kept on rematch, and turns the round's `go_out_requires` into `clean_canastra`, so the engine and the bots play it like STBL's go-out rule. Views carry `clean_to_go_out`, which is true when this round needs a clean canastra to go out, STBL included. When a clean canastra is what's missing, the go-out errors are `cannot_discard_last_clean` and `keep_a_card_clean`, so the app can say "canastra limpa".

## 16.11.2026

- **How each round ended.** Table views carry `round_endings`: per finished round, the seat that went out, or `null` when the stock ran out with no morto left to replace it (R-OUT-3). `Match.finish_round` drops the round, so the round-over view has `game: null`, and the app read that as "the stock ran out" after every round. Kept in `Match.endings`, which is rebuilt on replay.
- **A mode per round.** `POST /tables/{id}/next-round` takes an optional `{"preset": "aberto" | "fechado" | "stbl"}`, and so does the socket's `{"type": "next_round"}`. Without one, the next round keeps the last round's mode. An unknown mode is `unknown_preset`. The modes are stored in `game_tables.round_presets` (JSON, migration `c3b8f1d6a2e4`) and replayed per round. In views, `preset` is now the current round's mode, `table_preset` is the one the table was created with, and `trincas_allowed` is the current round's. The match target stays the table's. A table created as STBL allows trincas in its Aberto and Fechado rounds, because its host never had the switch.

## 14.11.2026

- Chat reactions: `POST /tables/{id}/chat/{message_id}/react` with `{"emoji": "👏"}` sets your reaction to a message, replacing any earlier one. The same emoji again, or `null`, takes it back. Only the six in `chat.REACTIONS` are accepted (anything else is `bad_reaction`), so there is no free text to moderate. Anyone seated may react, to their own messages too, while chat is on. Messages now carry `reactions: [{user_id, emoji}]` in history and on the socket. A reaction re-sends the whole message as a `chat` frame, which the app merges by id, and sends no push. Stored in `chat_reactions` (migration `a7d4e2c91b06`), one row per message and player, deleted with the message or the account.

## 13.11.2026

- Chat messages send a push ("Ana mandou uma mensagem na mesa K7Q2MX.") to seated people who aren't at the table, but not to the sender or anyone who blocked them. There is at most one per person and table every 3 minutes (`CHAT_QUIET_SECONDS`), so a burst of messages makes one notice.
- Pushes carry an Android `channelId`: `chat` for messages, `turns` for everything else. The app creates both channels. They also carry `priority: high`.
- Push tickets Expo rejects are now logged (`expo rejected a <kind> push: <error>`). Before, only `DeviceNotRegistered` was acted on and everything else was silent. A missing FCM V1 key on EAS shows up here as `InvalidCredentials` for every Android token.

## 28.10.2026

- Tables can turn lavadeiras (trincas) off: `POST /tables` takes `trincas_allowed` (default `true`), stored on `game_tables.trincas_allowed` (migration `f2c7d3a8b915`) and sent in table views. It overrides the preset when the match is rebuilt, so the engine rejects trincas and bots never plan for them. STBL tables are always `false`. Rematches keep the setting.
- The live turn clock now always runs: it no longer pauses when nobody at the table is connected, and a player who has left no longer has a bot take over their seat. When a clock runs out, a bot plays only that turn, and the player's next turn gets a full clock again, so they stay in the game while away. `Hub.cover` is gone.
- Bots treat lavadeiras (trincas) as a last resort, since they jam the game for both teams. A bot starts one (lays it down, takes the pile for it, or keeps a pair for it) only after more than `LAVADEIRA_AFTER` (3) turns in a row without laying down or adding to a meld. Growing a lavadeira already on the table is still fine. In 300 simulated 4-player Aberto rounds, trincas fell from 3,099 to 206 and sequences rose from 1,146 to 3,441. Rounds run longer (about 65 turns instead of 47).
- Bots weigh the whole discard pile, not just its top card: they take it when any natural card in it can be melded at once (it extends a team meld cleanly, or forms a new meld with the hand or other pile cards). In 200 simulated 4-player Aberto rounds, bots take the pile on 30% of draws instead of 24% (standard), 31% instead of 22% (relaxed) and 24% instead of 16% (sharp).
- `GET /tables` rows carry `live_now` (a live game in progress) and, on your turn, `turn_seconds_left`. Tables waiting on you sort live ones first.
- **Live turn clock** replaces the 20 s takeover after a disconnect. Each turn of a person at a live table gets `live_turn_seconds` (40), plus 2 s per bot move the app is replaying first. When it runs out, a bot finishes that turn (`tables.time_out`, `_advance(stand_in=…)`). If the player isn't connected, the bot also keeps their seat (`covered_by_bot`), playing at once, until they reconnect. If nobody at the table is connected, the clock just waits and restarts in full when someone comes back. Leaving the screen alone changes nothing. Views carry `turn_seconds_left`. The setting `live_takeover_seconds` is gone. Async tables have no clock.
- `DELETE /tables/{id}` takes a table off your list. A table with no other person (only bots, or a lobby nobody joined) is deleted. Otherwise you leave it: in the lobby your seat opens again, once dealt a bot takes it (and plays at once if it was your turn), and the host role passes to someone still there. Everyone connected gets the update.
- A guest signing in to an **existing** Apple/Google account now brings its games along (seats and hosted tables move to the account) instead of losing them with the deleted guest.
- Table views carry `round_points`: each team's melds plus canastra bonuses this round, while it is played (`null` otherwise).
- Melds are sent in table order (`melds.in_order`), not in the order their cards were played: sequences low to high with each wild in the slot it fills (an ace high or low as the span says, a natural 2 in the 2's place); trincas naturals by suit, then the wild. Only the view changes: the stored moves and replays are untouched. A bot adding a 5 to 6-7-8 used to show 6-7-8-5.
- Table views carry `steps`: the bot moves made by the change that produced them, each as `{seat, action, game}` from the viewer's seat. The first step (`seat`/`action` null) is the table just before the bots moved, and the last equals `game`. Bots still decide at once; the app replays the steps at a person's pace. A plain `GET` (or any change without bot moves) has `steps: []`.

## 27.10.2026 (7)

- **Play again with the same group:** `POST /tables/{id}/rematch` on a finished table.
  - It creates one new table with the same settings and everyone in the same seat, so the partners stay the same. The player who asked hosts it.
  - A second request, from anyone at the table, returns the same new table. A seat whose player left gets a bot. If only bots remain besides the host, it starts at once.
  - The old table's view gains `rematch_id`, and its subscribers get the update, so their game-over screens can follow.
  - New error `not_finished` (409). Migration `e4a1c9b2d7f3` adds `game_tables.rematch_id`.

## 27.10.2026 (6)

- `GET /tables` (home list) rows now also carry `preset`, `target_score`, `my_seat`, `scores` (your team first; `null` in the lobby) and `turn_of` (`{name, bot}` when it isn't your turn). Scores come from a replay per row: home lists are short.

## 27.10.2026 (5)

- **Fechado preset** (`docs/rules/fechado.md`, a draft for review): the pile can only be taken by using its top card at once, either in a new meld with at least two cards from the hand, or added to a team meld.
  - `TakeDiscard` now carries `use_with` and/or `meld_id`. The whole move is validated before anything moves, and the hand rule applies.
  - Aberto and STBL reject a pickup that carries a meld (`pile_is_free`).
- Bots under Fechado generate pickups that extend a team meld or form the best new meld with the top card. Property tests cover every mix of bot levels. A 200-match simulation finished every game.
- All three rule sets now exist: Aberto, Fechado and STBL.

## 27.10.2026 (4)

- `PATCH /users/me` changes the display name. Whitespace is collapsed, 1–40 characters, and the chat word filter applies, because a name is user content other players see. Apple sends a name only on the first sign-in and guests have none, so the app asks for one.

## 27.10.2026 (3)

- **STBL preset** (`docs/rules/stbl.md`, a draft for review): Aberto with no trincas, where only a clean canastra (limpa or real) lets a team go out. It's a pure configuration change, because the engine was built that way.
- STBL bot strategy: a wild that completes a canastra makes it suja, which can't take the team out, so bots spend wilds only once their team already has a clean canastra. (Jogatina's reviews complain that its bots don't understand STBL.)
- Tests: no trincas in STBL melds, going out only with a clean canastra (property test over every mix of bot levels), both sides of the wild decision, and an STBL table played through the API. A 200-match STBL simulation finished every game, with 16% of rounds ending on an empty stock.
- Fechado is still "coming soon": its rule (taking the pile requires using its top card at once) needs the take-pile move to carry a meld.

## 27.10.2026 (2)

- `GET /tables/{id}/hint` returns the sharp bot's move for your seat. Only at tables where every other seat is a bot (403 `hint_practice_only` otherwise), and only on your turn. Tests check the hint is always a legal move and is refused with friends.

## 27.10.2026

- Three bot levels (`engine/bots.py`), as the design asks:
  - **Standard**: the existing GreedyBot.
  - **Sharp**: also never feeds the opponents. In Aberto anyone may take the whole pile, so it keeps cards that would extend, or sit right next to, an opponent's meld.
  - **Relaxed**: makes human slips, about a third of discards a little careless and sometimes waits before laying down. Seeded from the game state, so replays are identical.
- Measured over 800 two-player matches per pairing (each side starting half of them): sharp beats standard 61%, standard beats relaxed 65%, sharp beats relaxed 72.5%. `simulate --team-a/--team-b` reproduces this.
- `game_tables.bot_level` (migration `d05b9a14db05`, default `standard`) is used for the bot seats chosen at creation, for open seats filled at start, and for seats a bot covers. `POST /tables` takes `bot_level`.
- `scripts/chat_reports.py --delete-user`: close an abusive account (terms §3). It works like in-app deletion and the report keeps its copy. The script's actions are now functions with tests.
- Tests: legal play to the end for every mix of levels (property test), relaxed reproducibility, sharp keeping a card that standard would throw to the opponents, bot level on seats, moderation. 225 in total.

## 26.10.2026 (9)

- Push notifications (`services/push.py`), ported from Woddie and made async.
  - Best effort: an Expo outage never blocks a move (tested).
  - `DeviceNotRegistered` tokens are pruned.
  - Migration `b8b5c43aef49`.
- Calm by design: pushes go only to people who don't have the table open.
  - "Your turn" on **async** tables.
  - "{name} joined your table" to the host.
  - "Round over" and "game over".
  - No chat pushes, and no turn pushes on live tables.
- Each device registers its language (`POST /users/me/push-token` with `locale`), so pushes arrive in pt-BR, en or da, falling back to pt-BR. A token follows whoever signed in last on that device. `POST /users/me/push-token/remove` is for sign-out.
- **Fixed a race in the table lock.** A row the session had already loaded came back from `SELECT … FOR UPDATE` with its old in-memory values, so a move could be validated against stale state. The locked reads now use `populate_existing`.
- 9 tests; 217 in total.

## 26.10.2026 (8)

- Table chat with the safety tools both stores require for user content (App Store 1.2, Play's UGC policy). Migration `2ee5ed9ec752`.
- Messages:
  - Sent over `POST /tables/{id}/chat` or the `chat` WebSocket message; history via `GET /tables/{id}/chat?before=`.
  - Whitespace is collapsed, up to 300 characters, at most 5 per 10 seconds (429 `slow_down`).
  - Players at the table only, and not guests.
- Word filter (`services/profanity.py`): masks whole offensive words in pt-BR, English and Danish, ignoring case and accents. Words with an everyday meaning ("macaco", "bicha", "piranha") are deliberately left out so normal table talk isn't mangled.
- **Report** keeps a copy of the text. The message is hidden for the reporter at once, and for everyone after 2 distinct reporters. `scripts/chat_reports.py` lists open reports and can hide a message or resolve a report.
- **Block** is account-wide: a blocked player's messages never reach the blocker, in history or live. Endpoints: `POST`/`DELETE /users/{id}/block`, `GET /users/me/blocks`. Mute stays in the app.
- `PATCH /tables/{id}`: the host turns chat on or off, and all players see the change.
- Deleting an account deletes its messages (CASCADE). Its reports keep their copied text for review.
- 18 tests; 208 in total.

## 26.10.2026 (7)

- Tables over REST (`routers/tables.py`):
  - `POST /tables`, `GET /tables` (home screen: unfinished tables, yours-to-play first), `POST /tables/join`, `GET /tables/{id}`, `POST /tables/{id}/start`, `POST /tables/{id}/actions` and `POST /tables/{id}/next-round`.
  - Errors return `{"code", "detail"}`: a stable code for i18n and the engine's plain-language reason.
- Live play over `WS /tables/{id}/ws`.
  - The first message is `{"type": "auth", "token": …}`, which keeps tokens out of URLs and access logs.
  - The client then sends `action`, `next_round` or `ping`.
  - After every change, each connected player receives **their own** view; hands differ per seat.
  - Moves are committed before they are broadcast, so nobody is shown a move that then rolls back. REST moves are broadcast too, so an async move reaches a live viewer.
- Live tables: a player who drops is shown as disconnected, and after `LIVE_TAKEOVER_SECONDS` (20) a bot plays their seat until they reconnect. Async tables just wait.
- The player view now sends cards as `{id, label}`. There are two of every card, so actions name cards by id. Melds also carry their canastra kind.
- `app/realtime.py` keeps presence and bot cover in one process, so the API must run as **one replica** (noted on the runbook's infra step).
- Lessons from building it:
  - Work after a disconnect runs as a spawned task, not in the socket handler's `finally`, which can be cancelled.
  - Background tasks and unexpected socket errors are logged instead of dying silently.
  - Starlette's TestClient doesn't deliver a mid-test disconnect to the server handler, so the takeover is tested directly with async tests.
- 10 tests (REST, WebSocket, takeover); 190 in total.

## 26.10.2026 (6)

- Tables and games are saved after every action (`services/tables.py`, migration `b41f2948a34e`):
  - `game_tables` holds the settings: mode `live` or `async`, chat on or off, target score, a secret seed, and status lobby → playing → round_over → finished.
  - `table_seats` records who sits where: a person, a bot, or open.
  - `game_actions` is the move log, bots' moves included.
- **The match is never stored as state.** It is rebuilt by replaying the seed plus the move log, which the deterministic engine makes exact. A test plays, reloads in a fresh session and compares all four players' views and the scores. The seed never leaves the server, because it reveals every hand.
- The flow:
  - A table with only bots starts at once. Friend tables wait in the lobby and are joined with a 6-character code (no 0/O/1/I/L, since codes get read aloud).
  - The host starts the game, and seats still open become bots.
  - After each action, bots play until it's a person's turn.
  - `next_round` is idempotent: if two players press "next round", only one round starts.
- Every action locks the table row (`SELECT … FOR UPDATE`), so two devices can never interleave moves.
- Illegal moves return 422 with the engine's code and its plain-language reason, which feeds the "why was that illegal?" explanation.
- Guests can create bot tables only. A player who deletes their account mid-game has their seat covered by a bot (`ON DELETE SET NULL`).
- Async tables simply wait for each person. Live-mode bot takeover of a disconnected seat comes with the WebSocket layer (step 17).
- `engine/serialize.py`: actions to and from plain dicts, with strict validation of client input.
- The migration's undo now drops its Postgres enum types, which autogenerate leaves behind. CI also undoes and redoes all migrations.
- 28 tests, including a whole match played through the service until it finishes.

## 26.10.2026 (5)

- `DELETE /users/me` (204): deletes the account and every session through `ON DELETE CASCADE`. In Salvie the app called this route before it existed, so account deletion always failed; here it is tested from the start.
- `POST /auth/guest`: bot play without an account, storing only an id and tokens.
  - When a guest signs in with Google or Apple while sending their guest token, the guest **becomes** that account and keeps its id and games.
  - If that Google or Apple account already exists, they are signed into it and the empty guest is deleted.
  - A real account's token is never merged into another account.
- `require_account` dependency: guests get 403 ("Sign in with Apple or Google to play with friends.") on anything involving friends.
- 10 tests.

## 26.10.2026 (4)

- `POST /auth/google` and `POST /auth/apple` (`services/oauth.py`), ported from Salvie's working version with every lesson kept:
  - Google is verified locally with `google-auth`, accepting all three client IDs as audiences.
  - The `ValueError` handler comes before `GoogleAuthError`, so a wrong-audience token gives 401, not 503.
  - Apple keys (JWKS) are cached for 1 hour.
  - `verify_at_hash=False` is set, because python-jose ≥ 3.5 would otherwise reject every Apple token.
  - A token without a `kid` gives 401; an unknown `kid` gives 503.
  - Verification runs off the event loop through `asyncio.to_thread`, with step-by-step logs.
  - The backend's error reason is returned as `detail`, so the app can show it.
- Two security fixes compared with Salvie:
  - **Account linking only uses emails the provider verified** (`email_verified`). Salvie linked an Apple sign-in to an existing account using an email the *app* sent, so anyone could take over an account by sending its email.
  - **The Apple nonce is required.** Salvie skipped the check when the app omitted it.
- A first Apple sign-in with a hidden email no longer fails with 400. Buraco accounts don't need an email.
- `google-auth`, `requests` and `httpx` are declared directly rather than arriving through other packages.
- 22 OAuth tests. The Apple ones sign real RS256 tokens with a test key, including an `at_hash` claim. Re-enabling `at_hash` verification makes 6 of them fail.

## 26.10.2026 (3)

- Users and sessions: `users` table (no password column: Apple, Google or guest only; `email` nullable) and `refresh_tokens` (SHA-256 hashes only). Migration `7c489de26eed`.
- `POST /auth/refresh` rotates the token pair. A spent token presented again revokes every session of that user, and the revoke is committed before the 401, because `get_db` rolls back on exceptions (the Salvie lesson).
- `POST /auth/logout` is deliberately unauthenticated. `GET /users/me` checks the access token.
- A missing bearer header returns 401, not FastAPI's default 403, because the mobile interceptor only refreshes on 401.
- The JWT's `sub` is the user id, not the email (Woddie uses the email).
- Response fields are `access_token` and `refresh_token`, as in Woddie, so its `AuthContext` ports unchanged.
- 14 API tests against a real Postgres (`TEST_DATABASE_URL`, `tests/conftest.py`).
- CI: creates the test database, and `alembic check` fails the build if models and migrations differ.

## 26.10.2026 (2)

- Scaffolded the API: FastAPI (`app/main.py`, `/health`), async SQLAlchemy (`app/db/`), Alembic, `Dockerfile` + `start.sh`, `docker-compose.yml` (Postgres 16 on 5434), and `.env.example`.
- Two pieces carried over from Salvie unchanged:
  - `db/url.py` turns Azure's `sslmode=require` into asyncpg's `ssl`, and strips whitespace pasted into secrets.
  - `db/azure_auth.py` provides Entra-token login to the database for both the app and Alembic.
- Differs from Salvie: the app does not call `create_all` at startup. Alembic is the only thing that creates or changes tables.
- Uses `NullPool`, so no connection outlives the 1-hour Entra token and idle pools don't hold slots on the shared server, whose connection limit all four apps share.
- CI now also applies the migrations to an empty Postgres and builds the Docker image.
- Not done yet: `docker compose up` failed locally because Docker Desktop's disk is read-only, a host problem. Migrations were checked against a throwaway Homebrew Postgres instead.

- Phase 1: the rules engine for **Aberto** (`app/engine/`), built from the approved `docs/rules/aberto.md`.
  - Pure, deterministic, seeded.
  - Every action validates before it mutates, so `check()` and `apply()` share one code path.
- Melds are re-judged from their full card set on every change. A 2 that lands in its natural slot therefore counts as natural (R-CARD-3), and a dirty meld can become clean that way.
- Building the engine settled three rule details, now written into the spec:
  - the stock-out check happens at each discard;
  - which morto becomes the stock first;
  - a team whose morto became the stock can still go out with a canastra, and still gets the −100 penalty.
- `GreedyBot` is the baseline bot. It only takes the discard pile for a natural card it can meld at once. That is good play, and it also stops the pile from bouncing between players forever.
- Not implemented yet:
  - Fechado's discard-pile rule, which raises `NotImplementedError`;
  - the relaxed and sharp bot levels.
- 103 tests, including Hypothesis property tests over full bot games. After every action they check that all 108 cards are accounted for, that the wild limit holds, that going out meets its requirements, and that no player's view shows another player's hand.
- CI: `.github/workflows/test.yml` runs the suite on every push.
