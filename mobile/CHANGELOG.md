# Mobile Changelog

## 23.12.2026

- **"MELÔ!" (easter egg).** With the app in Portuguese, two quick taps on the top of the table (the rules line or the other team's panel) turn it: everything rattles, all the cards are thrown in the air (the table itself stays put; it tipped over in build 12, which looked odd), fall anywhere on it, some with the back up, and then go home (face-down cards never show their face), "MELÔ!" is yelled across the screen with who did it, the phone buzzes, and then every card is back where it was. Everyone at the table sees it, in any language; whoever is away sees the last one once, when they next open the table. It waits for the chat and the round-end moment. With Reduce Motion on, only the yell and one buzz. Needs the backend's `melo`. It is a secret: never in the store listings or release notes, only in the private App Review notes (`features/table/melo.ts`, `MeloShout.tsx`).
- **The contribution sheet actually comes up.** It was due every 10 games, and a game is a whole match, so hardly anyone got there: now every **3** (still at least 3 days apart, and 180 days' rest after a contribution). A finished game counts as soon as you see its final table; since 14.12 it only counted after Continuar, so going back from there lost it. And if the store didn't answer at launch, the sheet stayed hidden until the next start: it now asks the store again when the sheet is due, and "Tente de novo" on the Support screen reconnects too.
- **The store's rating prompt.** From your third finished game, a moment after the result appears, the app asks the App Store or Google Play for its own rating prompt; the store decides whether to show it. It never comes on a game that brought up the support nudge, and asks again only after 120 days and 3 more games. With the contribution sheet due on the third game, it normally comes on the fourth (`features/support/rating.ts`, `expo-store-review`).
- **The App Store lists Portuguese, English and Danish.** The iOS build didn't say which languages it has, so the store said English only. `expo-localization` now gets `supportedLocales` for iOS (`app.config.ts`).
- **Version 1.2.0**, above the App Store's live 1.1.

## 14.12.2026

- **A finished round stays on the table until you tap Continue.** When someone went out, the table vanished for everyone and the points took its place, so the side that didn't go out never saw how the round ended. Now the round-end stamp lifts off the finished table: the final melds, the piles and what's left in your hand stay, with "Ana bateu. Veja como a mesa ficou." and a **Continuar** button under the piles. Continue takes you to the points (or to the game's result). Each player continues on their own, and opening a table that's already between rounds shows it the same way. The stamp's "tap to see the points" now says "Toque para ver a mesa". Needs the backend's finished round in the view (older servers go straight to the points, as before).
- **The next round never starts by itself.** Unchanged, and now said here: the next round starts only when someone at the table taps "Próxima rodada" on the points screen (the server's `next_round`). Continue only moves you from the table to the points.
- **All the table's rules at the top.** The pill above their team now says the mode, what the host changed, and the pace: "Aberto · Sem trinca · Bate com limpa · No seu tempo". The lobby uses the same words (`features/table/rulesLine.ts`), and "Sem lavadeira" became "Sem trinca". The pill wraps to a second line when it must.
- **Rules of the game in Settings.** Settings › Sobre › Regras do jogo explains the game as the app plays it: the deal, a turn, melds and wild cards, canastras, the morto, going out, points (with the card values), Aberto / Fechado / STBL and the table options, and live versus at your pace. In all three languages.
- **New tables default to "No seu tempo".** It comes first in the play-mode control and is selected at the start.
- **The clean-canastra switch reads as one choice.** The line under "Bater só com canastra limpa" said "Bate com qualquer canastra", which looked like a second option. The switch row now has no subtitle; under it, outside the box, a line says what applies: "Agora: bate com qualquer canastra." / "Agora: para bater, a dupla precisa de uma canastra limpa (ou real)."
- **No more quick phrases in the chat.** The row of ready-made phrases ("Boa!", "Vai logo 😅"…) is gone; you type your own. Reactions stay. The store listings no longer mention quick phrases.

## 05.12.2026

- **Crash reporting (Sentry).** Native crashes and uncaught JS errors are reported with the breadcrumbs that led up to them (`src/monitoring/sentry.ts`, `metro.config.js`, the `@sentry/react-native/expo` plugin). Reports carry the account's id only: no email, name or IP. Off until `EXPO_PUBLIC_SENTRY_DSN` is set, and never from Metro. Source map upload is off (`SENTRY_DISABLE_AUTO_UPLOAD`) until `SENTRY_AUTH_TOKEN` exists in EAS. See the README.
- **Sign-outs the player didn't choose are reported, with the reason.** On 29.11.2026 a crash left a player signed out. The server showed no refresh, no logout and no reuse, so the phone dropped the session by itself, and nothing said why. Each such sign-out is now sent to Sentry as a warning tagged `session_end`: `no_refresh_token` (nothing stored to refresh with; `RefreshError.missing`), `refresh_rejected` (the server's 401), `apple_revoked` or `apple_not_found` (iOS's answer about Sign in with Apple). Signing out and deleting the account only leave a breadcrumb.

## 26.11.2026

- **The round's mode sits at the top of the table.** The Aberto / Fechado / STBL pill (and "Bate com limpa") moved from the line under the piles to a slim line above their team, so the middle of the table holds only the piles, the clock and the notices.
- **Unread messages survive opening the table.** The chat badge only remembered what you had read while the table was open, so opening a table from a "new message" notification, or from the lobby, marked everything as read and the badge stayed empty. What you last read is now kept on the phone per table (`chatSeen:<id>`). A table never opened on this phone still starts with everything read. The badge waits until it knows, instead of briefly counting old messages.
- **Notices about other tables show while the app is open.** Every notification was silenced with the app in front, so a message or "your turn" from another table only appeared in the notification list. Now only notices about the table on screen stay quiet; the rest show as a banner, without sound.
## 23.11.2026

- **"Nesta mesa não vale trinca".** Trying to lay down a trinca at a table with trincas off now says that trincas are off at this table, instead of the general "how to build a meld" message that mentions trincas. Fechado's pickup hint says the same before you send the move. Needs the backend's `trincas_off` error.
- **"Coringa", not "curinga".** The Portuguese texts, including the card's spoken name and the meld errors, now say "coringa".

## 18.11.2026

- **Losing a round: the stamp turns into a sad face.** The grey drizzle and the sagging stamp are gone. About a second after the stamp lands, its letters leave the banner one by one. The outer letters go first, sliding to the middle, shrinking and tumbling, while the banner's frame fades. There they become a big **:(** turned on its side, a frowning face in the stamp's red, with a light tap. It drifts down to the bottom of the screen in about 2.8 s, swinging side to side four times like a falling leaf, and fades as it arrives. A lost round's moment now holds 4.8 s instead of 3.2 s, and a tap still skips it after 0.7 s.
- **The round's mode on the table.** A small outlined pill in the line under the piles says which buraco this round is: **Aberto**, **Fechado** or **STBL**, plus "Bate com limpa" on a clean-canastra table. It follows the mode picked between rounds.
- **"Bater só com canastra limpa".** Creating an Aberto or Fechado table has a new switch under the trincas one. With it on, your team needs a clean (or royal) canastra to go out, as in STBL. The lobby shows "Bate com limpa" among the table's rules. The "keep a card" errors say "canastra limpa" when that is what's missing, in STBL too.

## 17.11.2026

- **Fechado works like at a real table.** The mesa is squared up: only its top card shows, with a cream edge beneath and the count. On your turn, select the cards that make a meld with the top card, for example the 7 and 8 of hearts for a 9 of hearts, and tap the top card. It glows while it can be picked and lifts once it is. When the meld is valid, a gold **Baixar jogo e pegar a mesa (+N)** button appears. It lays the meld down, and the rest of the pile comes into your hand. The line under the piles walks you through it ("Agora selecione as cartas…", "Essas cartas não fazem jogo com o 9 de copas."). Tapping one of your melds still adds the top card to it. Before, the whole pile showed spread out, and you had to tap the pile itself, which did nothing until your selection fit.
- **Your card count on your avatar.** The little count badge now sits on your own avatar too, not only on the other players'. Screen readers say it for you as well.
- **The hand is always sorted again.** Drawn cards (from the stock, the mesa or the morto) go straight into their sorted place instead of a random one, and Naipe / Valor always shows which sort is on. Tapping it switches the sort with a light tap, as before. `game/handOrder.ts` is gone.

## 16.11.2026

- **New app icon.** Two cards, a heart and a club, fanned behind a cafezinho on the felt green. It replaces the cards-and-leaves icon everywhere: the home screen icon, the Android adaptive and themed icons, the splash logo, the notification icon, the favicon and the Play Store listing. The master artwork is `docs/store/icon-master.svg`.
- **"Baixar jogo" button.** When the cards you selected make a valid new meld on your turn, a gold **Baixar jogo** button appears under the piles, next to the notice line. A full meld area no longer leaves you hunting for an empty spot to tap. It replaces the old "Pode baixar: toque na sua área" hint. Tapping your area still works, and tapping one of your melds still adds the selection to it.
- **Support nudge.** Every 10 finished games, the game-over screen gets a calm sheet: "Você já jogou 10 partidas!", the servers line, **Apoiar o app** (opens the Support screen) and **Agora não**. Never within 3 days of the last one, and not for 180 days after a contribution. The count lives on the device; a finished table opened again doesn't count twice. Nothing is shown when the store has no products. `EXPO_PUBLIC_SUPPORT_NUDGE_EVERY=1` makes it come up after every game for testing (`features/support/nudge.ts`).
- **"Acabou o monte!" only when it did.** After every round the stamp said the stock had run out, and the points screen said so too. The app read who went out from a round the server had already put away. It now reads `round_endings`. The stock running out still swaps in a morto when one is left. Only when none is left does the round end with "Acabou o monte!".
- **Winning and losing a round feel different** (`features/table/RoundEnd.tsx`, `roundOutcome.ts`):
  - **You won the round** (your team scored more): confetti falls over the screen for about 2.5 s and the phone buzzes success. If your side also went out, the stamp says "Você venceu a rodada!" (2 players) or "Nós vencemos a rodada!" (4 players) instead of "Você bateu!".
  - **You lost it:** a grey drizzle slants down the screen, the table darkens a little, and the stamp wilts. The phone buzzes a warning. If they also went out, the stamp says "Ana venceu a rodada!" or "Eles venceram a rodada!".
  - **A tied round** keeps the burst of suits, with a medium tap and a line of its own.
  - In every other case, for example you went out but still lost the round, the stamp says who went out, as before.
- **Pick the next round's mode.** The points screen after a round has an Aberto / Fechado / STBL picker, set to the mode just played, with that mode's one-line rule under it. The round is dealt only when someone taps **Próxima rodada**, and everyone else follows. The table's meld checks follow the current round's mode and trincas setting.
- **"Mesa", not "lixo".** In Portuguese the discard pile is now called **a mesa** everywhere in the app: "Ana pegou a mesa (+7)", "Pegar a mesa · 7", "Mesa vazia", the hints, the errors and the modes' descriptions. English and Danish are unchanged.

## 14.11.2026

Second round of tester fixes.

- **Canastra tag.** When a meld became a canastra, its tag could show on iOS as an empty pill with no text. The tag is now a pill holding its text, rebuilt whenever the canastra's kind changes (`features/table/MeldRow.tsx`).
- **Chat vibration.** A message from someone else gives one medium tap when it arrives. Your own messages don't, and neither do messages from muted or blocked players or older messages loaded from history.
- **Cards you just drew glow.** When the table is taller than the screen and has to scroll, the cards that just came into your hand (from the stock, the lixo or the morto) get a soft gold ring and glow for about 2 s after they land. A new deal doesn't glow (`Hand` `fresh`).
- **Chat input wraps.** A long message breaks onto new lines as you type, growing up to 4 lines and then scrolling, instead of running off to the right. The return key still sends.
- **Chat reactions.** Touch and hold any message, yours included, to get a light tap and a row of six reactions (👍 ❤️ 😂 😮 😢 👏). On someone else's message, mute, report and block show below the row. Reactions sit under the bubble as chips with a count, and yours has a gold edge. Tapping a chip adds that reaction or takes yours back. Reactions from muted or blocked players aren't shown. This needs the backend from the same day.
- **The morto's "pegou" mark** stays on one line, shrinking a little if the outline is too narrow. It used to break into "pego" and "u". The dashed outline is thinner, 1 pt instead of 1.5 pt.
- **Drawn cards go in at random places.** Cards that come into your hand (from the stock, the lixo or the morto) go into random places, as in a real hand, and the Naipe / Valor toggle then shows neither as chosen. Tapping Naipe or Valor sorts the hand, with a light tap. Tapping the one already chosen sorts again. A new deal still comes sorted the way you last chose (`game/handOrder.ts`).
- **Home screen name.** iOS shows **Buraco** under the icon, because "Buraco Lounge" was cut off. The store listing keeps the full name. This needs a new build, since an OTA update can't change it.

## 13.11.2026

First round of tester fixes.

- **Notifications on Android.** The table's connection now closes when the app goes to the background and reopens when you come back. Android kept it open, so the server thought you were still looking at the table and skipped your "your turn" and "round over" notices. Two Android notification channels, **Turns and rounds** and **Messages**, are created at launch with high importance, so notices appear as banners. Expo's fallback channel only put an icon in the status bar.
- **Chat.** The chat button has a new icon, a filled speech bubble with dots. New messages show as a red bubble with their count (99+ past 99), which pops when another arrives. The chat opens on the newest message and stays there as messages come in. Messages that arrive while it is open count as read. Coming back from the background fetches what was said meanwhile, and it stays unread.
- **Landscape** follows the portrait order: their team on top, the stock and lixo in the middle with the notices beside them, then your team and your hand at the bottom. Each team's players and score sit in a column beside its melds, to save height. The old layout put both teams in a left column.
- **Taking the lixo.** The whole pile flies to whoever takes it, card after card (45 ms apart). Before, only the first 14 cards flew and the rest vanished. When someone else takes it, a gold **+N** rises from their avatar and the line under the piles says "Ana pegou o lixo (+7)" for 3 s.
- **The mortos lie on the table**, by the stock: two small face-down stacks, ours first, each with its team's name ("Nós", and "Eles" or the opponent's name). When a team takes its morto, the cards fly to the taker (yours turn face up into your hand; theirs fly face down to their avatar). An outline marked **pegou** stays, gold for us and red for them, for the rest of the round. A morto that became the stock leaves a plain outline. The tiny morto marker in each team's area is gone.
- **"Ana pegou o morto!"**: a banner drops from the top for 3 s when anyone takes a morto, gold for your team and green with a red edge for theirs, with a success or warning vibration.
- **Your turn**: the phone taps twice (two medium taps) when the turn comes to you. It doesn't tap when you open a table on your turn.
- **Canastras** no longer lay a card crosswise, which hid the cards under it. Every card lies in order and stays readable, and a frame marks the canastra: gold with a glow for limpa, gold with a second ring for real, and a plain light frame for suja. The tag beside it remains, gold for limpa and real.
- **The mortos stand at the table's left edge** in portrait, one above the other, theirs on top and ours below, nearer our cards, with the stock and lixo centred in the room left. Landscape keeps them side by side before the stock, where height is scarce.
- **Their cards, face down.** Each opponent's hand shows beside their avatar as a row of card backs at the table's card size, one per card, overlapped tight like a closed hand, with only the top of each showing, fading into their panel instead of ending in a cut. Their cards now fly to and from the end of that row (draws, the lixo, the morto, discards and melds), not their avatar; a partner's still fly to the avatar. The count stays on the avatar. Your partner keeps just the count. The code is in `features/table/BacksFan.tsx`.
- **Felt.** The table has a touch of texture: a seamless 64 pt tile of soft grain and a few fibres (`assets/felt@3x.png`), in white and black at low alpha, so it suits the green and the blue table alike.
- **The stock and mortos are flat:** one face-down card each, with a single soft shadow and no edges of the cards below. Before, a second card offset by 3 pt left a smudge of frame lines and shadows. The gold "draw now" ring hugs the card with its corners, and the stock's count badge is no longer covered by the lixo (`DeckStack` in `features/table/Piles.tsx`).
- **End of a round.** When a round ends in front of you, a stamp slams onto the felt ("Ana bateu!", "Você bateu!", "Acabou o monte!") with a burst of suits and a one-liner, and the phone thumps: a heavy tap, then success or warning. It holds 3.2 s before the points, or a tap skips it after 0.7 s. Opening a table that is already between rounds goes straight to the points. After a bot's last move the table now waits 1 s before this, down from 2 s. The code is in `features/table/RoundEnd.tsx`.

## 02.11.2026

- The delete-account confirmation now says what happens: your messages are removed and a bot takes your seat at tables with friends. It used to say your tables would be removed, which they aren't (and which the privacy policy contradicted).
- Android no longer asks for permissions it doesn't use: display over other apps, external storage, and biometrics/fingerprint. `permissions: []` didn't remove them, because they come from the prebuild template, expo-file-system and expo-secure-store, so they are now blocked in `app.config.ts`.

## 28.10.2026

- New table, under Rules: a **Lavadeiras (trincas)** switch, on by default. Off means sequences only. It's hidden for STBL, which never has them. The lobby line says **No lavadeiras** when the host turned them off.
- Live tables: the turn clock keeps running while you're away from the table or the app, and you stay in the game. If it runs out, a bot plays only that turn, and your next turn gets the full 40 s again.
- Home, "Your tables": live games in progress carry a green **Live** badge. On your turn the pill counts down (**Your turn · 0:28**) so a player who stepped away can get back in time. These tables come first. The list refreshes when you return to the app, every 10 s while a live game is listed, and when your clock runs out.
- One card size across the table: stock, lixo, melds and your hand are the same size. That's 12.5% of the screen's shortest side, between 44 and 76 pt (about 45–54 pt on phones, 76 on tablets). Before, there were three fixed sizes (melds 36, hand 58, piles 70 pt on phones). The index, suit, wild notch, corner and meld overlap scale with the card, and a card keeps its size when it flies.
- Card backs: the Salvia Code Labs leaf mark and wordmark are 45% larger, still centred in the cream frame.
- New card faces, from Magnific's illustrated deck (file 37631): flat pips, colour court cards, and a jester joker. Each card was rendered on its own from the vector art (in the source file they overlap) into the same 14 × 4 sprite, `assets/cards/classic.webp`, now 240 × 344 px per card. The art's own small corner indices (top-left and bottom-right) are left out, since the app draws its larger one, and the rest of each card's art is scaled down alike and set to the right of that index, so no pip or court suit hides under it. The index sits on white to match the faces (it was cream, which showed as a square), and "10" is set a little narrower to keep clear of its pips. Settings → About adds **Playing cards** with "Designed by Magnific · www.magnific.com", which opens the site, as the licence requires.
- Live tables show the turn clock (`0:32`) in the line under the piles for a person's turn. On your own turn it turns gold in the last 10 s. When it runs out, a bot finishes the turn. You can leave the app or the table without ending the game: if you're away when your clock runs out, a bot plays for you until you're back.
- Settings → **Language**: phone language (default), Português (Brasil), English or Dansk. The app switches at once and stays on the same screen. Push notifications follow the choice.
- Home: swipe a table left (or long-press it) to **Delete** it (only bots besides you) or **Leave** it (a bot takes your seat; in the lobby the seat opens again), after a confirmation.
- Guests: Settings offers **Sign in with Apple or Google**, which keeps their bot games. **Sign out** now warns that a guest's games will be lost. Before, signing out was the only way to reach the sign-in screen, and it dropped every game.
- The table shows each team's points on the table this round (`+80`) beside the match score, which only counts finished rounds.
- Bots play at a person's pace: their moves are shown one by one, with a pause to draw (~1.4 s), a beat for each meld (~1.1–1.2 s), and a pause to discard (~1.3 s), each varied by up to 15%. When a bot ends the round, the table stays up 2 s before the summary. Pacing lives in `realtime/pacing.ts`.
- Melds always lie in order, however they were played (a 5 added to 6-7-8 shows 5-6-7-8). The server sends them sorted; see the backend changelog.
- Trincas (lavadeiras) stack downwards, each card showing its rank and suit; sequences still fan sideways. A trinca canastra's crosswise card lies across the foot of the column.
- A card you draw from the stock leaves face down and turns face up over the last part of its flight into your hand.
- Cards fly across the table: from the stock (face down) to a hand, from a hand to the lixo or a meld, and from the lixo to whoever takes it. Each flight takes 0.7 s on a slight arc, easing in and out, and grows or shrinks between card sizes. The real card appears when its flight lands. Cards going to or from another player's hidden hand fly to or from their avatar. Rows re-space with a 0.45 s glide, and the selection lift eases. Timings are in `features/table/timing.ts`, the move diff is `planFlights.ts`, and the flight layer is `flights.tsx`.
- The app is now called **Buraco Lounge**: the home-screen name, the Home header, and the sign-in wordmark (on two lines, as designed). Notification titles change too.
- Card backs are the final "Ardósia" design: the Salvia Code Labs leaf mark with "SALVIA CODE LABS" under it, in cream on slate blue, on every face-down card (pile, morto, opponents' hands, the lobby's deck).
- New app icon (two cards, a heart and a club, with sage leaves on the felt), from the final icon set. Android: the artwork sits at 88% on the felt, inside the launcher's safe circle, so it isn't zoomed or cropped as Salvie's and Woddie's first icons were. The themed (monochrome) icon, the launch screen, the favicon and a white notification icon come from the same set; the icon, launch screen and notification colour are the icon's felt, `#275243`.

## 27.10.2026 (14)

- Game over: "Jogar de novo com o mesmo grupo" now works at every table, not only practice ones. It asks the server for the group's new table. Once someone has asked, the others' button reads "O grupo está numa nova mesa: entrar" and takes them there.

## 27.10.2026 (13)

- iPad landscape (windows 900 pt or wider):
  - **Home** puts the list on the left and a preview of the chosen table on the right: rules, round, both scores, whose turn, and each team's melds on the felt, with "Abrir mesa".
  - **New table** puts the rules on the left and the seats with the create button on the right.

## 27.10.2026 (12)

- The other designed screens are now in the app:
  - **Sign in:** on the felt, with a small fan of cards and the wordmark. Apple's white button and Google's light button, the guest option as a link, and one line accepting the Terms and the Privacy policy.
  - **Home:** a settings gear, "Nova mesa" and "Entrar com código" side by side, and "Suas mesas" as one grouped list. Each row shows the other players, the mode, rules and target, both scores, and a gold "Sua vez" pill or whose turn it is. A practice row follows. With no tables yet, it shows the first-time version.
  - **New table:** grouped sections; the seats as a list with avatars, team marks and the partner "across from you"; chat as a card with a hint; a private-table note; and "Criar mesa e convidar" when friends are invited.
  - **Lobby:** on the felt, seats around a face-down deck (you at the bottom, your partner across), live presence, the bot level on bot seats, a team legend, and share in the header.
  - **Settings:** grouped cards (Cards and table, Screen, Account, About). The felt is chosen from two swatches, and "Ordenar a mão" is saved: the table's own Naipe/Valor toggle uses and updates it.
- Secondary buttons have a felt variant (`onTable`).
- New test: every literal `t('…')` key used in `src/` exists in pt-BR. It caught `table.pileHint`, which sat in the `join` block, so the Fechado hint would have shown a missing-translation string.

## 27.10.2026 (11)

- The table follows Claude Design's "Jogo — mesa mínima". Their team's well is on top (avatars with card counts, score, a morto marker, chat with an unread dot), the stock and the spread lixo are in the middle, and your well (melds, score, morto, the "Naipe / Valor" sort) and your overlapping hand are below. There are no labels: the team to play has a gold inset line and the player to play a gold ring.
- Every move is a tap on a target:
  - tap the stock to draw;
  - tap "Pegar" to take the lixo (in Fechado, after selecting the cards that go with the top card, or tap one of your melds);
  - tap your area to lay down;
  - tap a meld to add to it;
  - tap the lixo to discard a single selected card.
  A selection that makes a valid meld turns green ("Pode baixar"), and melds it fits get a dashed outline. The check runs on the client (`src/game/melds.ts`, the same cases as the engine's tests), so the server stays the authority.
- Cards use the design system's classic faces (Vector Playing Cards 1.3, public domain): one sprite with a large index over the corner and the wild notch. Canastras lie with one card crosswise (the wild for suja).
- Landscape puts the wells in a left column and the piles and the hand on the right. Tablets (shortest side 600 or more) get the large card sizes.
- The round summary and the game over screen follow the design: points per item for both teams, totals with progress towards the target, and every round. Practice tables offer "Jogar de novo com o mesmo grupo" (a fresh table with the same bots and settings).
- Tokens were refreshed from the design canvas: a new felt, a slate card back, and large card sizes.

## 27.10.2026 (10)

- Fechado is selectable. At the table, select the cards that go with the top card and tap "Pegar o lixo", or tap one of your melds to add the top card to it. A hint that suggests taking the pile pre-selects those cards.
- The new error codes `must_use_top_card` and `pile_is_free` are explained in all three languages.

## 27.10.2026 (9)

- "Seu nome" can be edited in Settings. Creating a table with friend seats, or joining one, asks for a name first if the account has none, so nobody shows up as "—" in the lobby or chat.

## 27.10.2026 (8)

- New table: rules are now Aberto or **STBL** ("Sem trinca e só bate com canastra limpa."). Fechado stays "em breve".

## 27.10.2026 (7)

- Practice hint ("Dica"): on your turn at a table with only bots, it says in words what the sharp bot would play and pre-selects those cards. You still make the move. The backend refuses hints at any table with another person.
- `Button` gets `onTable`: on the dark table, quiet buttons use `accent`, since `accent-ink` is for light surfaces.

## 27.10.2026 (6)

- New table: "Nível dos bots" with Tranquilo, Normal and Esperto. Esperto shows the hint "Esperto não entrega o lixo de bandeja."

## 27.10.2026 (5)

- Server errors are explained in the app's language instead of the server's English (`api/errors.ts`). This is the "why was that illegal?" text: rules explained, never blame. Example: "Um jogo precisa de 3 cartas seguidas do mesmo naipe, ou de 3 cartas iguais (trinca), com no máximo 1 coringa."
  - `wrong_phase` reads "draw first" or "you already drew" depending on the phase.
  - An unknown code still shows the server's own reason, so nothing fails silently.
  - A test scans `backend/app` for every error code and fails if the app can't explain one, except a short explicit list of codes players can't trigger.
- Tapping a notification opens its table, both while the app is running and when the tap launches it.

## 27.10.2026 (4)

- Chat panel on the table (`features/chat/`):
  - It slides up over the table in table colours, with an unread dot on the "Chat" button.
  - Six quick phrases per language ("Boa!", "Bem jogado", "Vai logo 😅"…), a 300-character limit, and team marks (● / ◆) on names.
- Long-press a message for its actions, shown as an inline row (Android alerts can't show four buttons):
  - **mute**: per player and per table, kept on this phone;
  - **report**: hidden for you at once, and for everyone after two reports;
  - **block**: account-wide, so their messages vanish at every table.
- The host can turn chat off from the panel; everyone sees "O chat está desligado nesta mesa".
- Chat shows only at tables with at least two people: bot tables have nobody to talk to, and guests can't chat.
- History (REST) and live (socket) messages merge without duplicates. A muted player never lights the unread dot. 5 tests; 46 in total.

## 27.10.2026 (3)

- The full flow works end to end:
  - **Home** has three actions: new table, join with a code, and practice against bots (guests get practice only). Tapping a table opens it.
  - **New table**: rules (Aberto; Fechado and STBL "em breve"), 2 or 4 players, friend or bot per seat (partner opposite in 4-player games), live or async with a one-line explanation, 1.500 or 3.000 points, chat on or off.
  - **Join** uses a 6-character code.
  - **Lobby**: the code to share, seats filling live, who's connected, and the host's start button. Everyone moves to the table when the game starts.
- **Table: a working prototype**, so games can be played on a device now:
  - the hand with tap-to-select, the melds per team with limpa, suja and real frames, the stock, the top of the pile, and each team's morto;
  - draw, take the pile, lay down, add to a meld, and discard;
  - the illegal-move reason from the server, the round summary, the next round and game over.
  - The designed table from Claude Design replaces only its layout; the data flow stays.
- `realtime/tableSocket.ts` implements the live protocol without React, unit-tested (12 tests):
  - it authenticates in the first message, so tokens never go in URLs;
  - it reconnects with 1/2/5/10 s backoff, reset after a good reconnection;
  - an expired token (4401) gets one refresh and an immediate retry; "not seated" (4404) stops;
  - it pings every 25 s.
  - `useTableSocket` wraps it.
- Notifications:
  - `expo-notifications` loads lazily; a static import crashed Android Expo Go in Salvie.
  - A priming sheet ("Quer saber quando for sua vez?") appears **once**, on the first lobby or table, and the system prompt only follows a tap on "Ativar avisos".
  - The token is registered in the device's language and re-registered after sign-in (without a prompt). It is removed on sign-out, so the next person on the phone gets nothing.
  - No banners inside the app, because the table is already on screen.
- `PlayingCard` follows the design system: off-white face, a `wild` corner notch on 2s and jokers, a gold outline that lifts when selected, and spoken names in all three languages ("10 de copas", "hjerter 10").
- `Button` (primary, secondary, quiet). `SegmentedControl` infers its type from `value` (`NoInfer`).
- The Android `google-services.json` comes from the EAS file variable `GOOGLE_SERVICES_JSON`; the file is gitignored and would never reach EAS.
- 41 tests. Lint and typecheck clean, `expo-doctor` 21/21, and both platforms bundle.

## 27.10.2026 (2)

- The "Apoie o app" (Support the app) screen, reached only from Settings: contributions toward the server costs (`docs/plans/tip-jar.md`).
  - Three equally weighted buttons showing the store's own localised prices.
  - A cancel shows nothing; a thank-you is one quiet line.
  - The payment line is keyed by platform, so iOS never shows the words "Google Play".
- `src/features/support/`:
  - `tipJar.ts` is the **only** file that imports the billing library, `expo-iap` pinned to exactly 6.3.0, which includes the OpenIAP #528 fix: a refused Android consume now throws instead of reporting success.
  - `controller.ts` holds the behaviour without React or a store.
  - `useTipJar` is the thin hook the screen uses.
  - `tipJar.mock.ts` is a pretend store, used in Expo Go, with `EXPO_PUBLIC_TIP_JAR_MOCK=1`, and in tests.
- Robust consumables:
  - The provider starts **at app launch**, so purchases completed while the screen was closed, or after a restart, are recovered and finished.
  - Every tip is finished with `isConsumable: true`: consumed on Android, transaction finished on iOS.
  - A refused consume is shown as a failure and retried at the next launch, never as a thank-you.
  - Pending purchases are left alone until they complete.
- No analytics, no logging of payment details, no backend.
- 12 tests covering products load, success, cancel, failure, pending, unavailable (both kinds), refused consume, recovery at launch, background completion, double tap and mock-mode selection. 29 in total.

## 27.10.2026

- New Expo SDK 57 app (TypeScript), set up from the start with every native-config lesson from Woddie and Salvie:
  - `app.config.ts` only, with `ios/` and `android/` never committed;
  - every URL scheme listed explicitly, including the reversed iOS Google client id, because setting `CFBundleURLTypes` makes prebuild ignore `scheme`;
  - Sign in with Apple via `usesAppleSignIn`;
  - `expo-apple-authentication` on iOS only and `@react-native-google-signin` on Android only, the latter excluded from iOS autolinking (the AppCheckCore pod failure);
  - no `edgeToEdgeEnabled` or `newArchEnabled`, which SDK 57 rejects;
  - an empty Android permission list, with `RECORD_AUDIO` and `READ_MEDIA_IMAGES` blocked.
- Sign-in ported from Salvie's working version:
  - Google on iOS uses the default code flow and reads `response.authentication.idToken`.
  - Google on Android uses the native module, loaded lazily so Expo Go still boots, and is gated on the **web** client id.
  - Cancelling a Google sign-in clears the spinner in `finally`.
  - Apple: the hashed nonce goes to Apple and the raw nonce to the backend; the button gets a measured numeric width; the Apple user id is stored only after the session; credentials are re-checked when the app returns to the foreground.
  - Errors show the backend's `detail`.
- "Play against bots without an account" (guest). When a guest signs in later, their token goes along and the backend turns the guest into the real account.
- `session.ts` contains the refresh logic as pure functions, unit-tested: 5 concurrent 401s cause 1 refresh, and only a 401 from `/auth/refresh` signs out.
- Theme generated from the design system snapshot (`npm run theme`), with a test that fails on drift. The blue-grey felt swaps exactly two tokens. Atkinson Hyperlegible Next and Fraunces are bundled (`@expo-google-fonts`, plus the `expo-font` plugin).
- i18n in pt-BR, en and da, typed against pt-BR. Any Portuguese locale gets pt-BR, anything else English. A test bans the word "doação" (donation) in UI copy.
- Screens:
  - **Sign in.**
  - **Home**: your tables, yours-to-play first; only working actions are shown.
  - **Settings**: theme, felt and orientation (an `expo-screen-orientation` lock), sign out, delete account with confirmation.
- Checks: `expo-doctor` 21/21, the bundle builds for iOS and Android, lint and typecheck are clean, and 17 tests pass. CI runs lint, typecheck and tests.
