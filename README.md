# CandleBot — Gameplay Edition

A Discord-based game management assistant for **Ten Candles**, a tragic horror tabletop roleplaying game by Stephen Dewey.

This modified edition focuses on streamlined character creation, private information management, candle tracking, structured narration and practical tools for the Game Master (GM). It supports online play while leaving narrative decisions and adjudication in the hands of the table.

## Credits and attribution

This project is a modified and substantially rewritten edition of [CandleBot](https://github.com/Gavi616/CandleBot), originally developed by **Gavi616 (Artem)**. Credit for the original project belongs to its original developer. The upstream MIT license and copyright notice (Copyright © 2016 Artem) are retained in `LICENSE.md`.

Ten Candles was created by **Stephen Dewey**. This is an unofficial community tool, not an official Ten Candles product or a replacement for the rulebook.

## Features

- Participation invitations with accept and decline buttons.
- Automated, private character creation and anonymous Trait exchanges.
- Persistent randomized seating, shared by character creation and narration.
- Individual card arrangements and manual card burning.
- Private character sheets and a comprehensive GM dossier.
- Candle tracking, Establishing Truths and clockwise narration turns.
- Character death tracking, basic dice rolls and GM recovery tools.
- Persistent JSON session storage; no voice connection or channel whitelist required.

## Installation

### Requirements

- Node.js 22.12 or newer.
- A Discord bot application and token.
- A writable, persistent data directory.
- A single running instance of the bot.

### Discord configuration

1. Create an application at the [Discord Developer Portal](https://discord.com/developers/applications).
2. Create or configure its bot user and enable **Message Content Intent** in the Bot settings.
3. Invite the bot using the `bot` OAuth2 scope. Grant View Channel, Send Messages and Read Message History in the game channel. Administrator access is not required.
4. Ensure participants and the GM can receive direct messages from the bot.

### Local installation

Extract the release into a project directory. When upgrading from the original project, replace `index.js` and `package.json`, and remove the obsolete `package-lock.json` before installing dependencies.

Create a `.env` file in the project root:

```dotenv
DISCORD_TOKEN=your_bot_token
DATA_DIR=./data
```

Run:

```bash
npm install
npm start
```

Never commit the bot token, `.env` file or private session data to Git.

### Hosted deployment

For Bot-Hosting.net or another Node.js host, select Node.js 22 (at least 22.12), configure the environment variables above, install dependencies with `npm install`, and use `node index.js` as the startup command. Ensure `DATA_DIR` points to persistent storage. Restart after updating the repository.

## Quick start — GM

1. In the game channel, enter `;c startgame @PlayerA @PlayerB @PlayerC`.
2. Wait for invited players to accept or decline. At least two must accept.
3. Enter `;c setup` to initiate private character creation.
4. After the Trait reveal, introduce the scenario and enter `;c setup` again.
5. Wait for all character sheets and the GM dossier to be delivered.
6. Enter `;c begin` to start the game with ten candles.
7. At scene transitions, use `;c ext @PlayerA` (or `;c ext` for GM priority), then `;c truths`.
8. Use `;c end` when the session is over and its stored data is no longer needed.

## Character creation

The bot shuffles accepted players once and preserves their virtual seating throughout the session.

| Stage | Procedure |
| --- | --- |
| Virtue | Each player privately submits a single positive Trait. |
| Vice | Each player privately submits a single negative Trait. |
| Trait reveal | Both assigned Traits are privately revealed after all submissions. |
| Module | The GM introduces the scenario and continues setup. |
| Identity | Players submit a character name and description. |
| Moment | Players write their own Moment of Hope. |
| Brink | Players and the GM write their assigned Brinks. |
| Arrangement | Each player chooses their personal card order. |
| Finalization | Players receive their sheets; the GM receives the complete dossier. |

### Trait and Brink distribution (GM reference)

Virtues pass right and Vices pass left in the player-only seating ring. The GM is excluded from both exchanges. Players are not told the transfer destinations when submitting Traits, and the reveal does not identify their authors.

Moments are retained by their authors. Brinks pass left in the expanded seating ring that includes the GM. The GM writes a Brink for the player to their left; the player to the GM's right writes a Brink for Them. Unlike anonymous Trait prompts, Brink prompts identify their intended character or Them.

### Arranging cards

When prompted in DMs, reply with the desired order, for example:

```text
Hope, Virtue, Vice
```

Brink is automatically placed last. All three other cards must appear exactly once. `;c order hope virtue vice` is also supported. If participating in multiple sessions, specify the session ID after the command.

The first unburned card is active. `;c burn` removes that card and exposes the next. The bot does not automatically adjudicate the rulebook's special Moment and Brink mechanics.

## Candle and narration management

The game starts with ten candles. `;c ext` extinguishes one and displays the remaining count. To identify the participant responsible for ending a scene, the GM can use `;c ext @player`. Without a mention, the GM receives first narration priority.

Use `;c truths` to begin the pending Establishing Truths phase. The bot allocates individual turns equal to the remaining candles minus one, reserving the final declaration for the group. Turns proceed clockwise from the designated first narrator, including the GM and skipping deceased characters.

For example, with nine candles remaining, eight individual truths are available. Each assigned narrator submits one statement in the game channel:

```text
;c truth The emergency generator is still operational.
```

After the individual truths, the group declares “And we are alive.” The GM enters `;c truths done` to finish the phase and reset the communal dice pool. At one candle this announces the Last Stand. At zero candles the session is marked finished.

If a candle is extinguished during a pending Truths phase, the available unspoken individual truths decrease by one, to a minimum of zero. `;c skip` passes the current turn without consuming a truth. `;c truthlog`, `;c currenttruths` and `;c truth` without a statement display the recorded individual truths across the session.

The GM remains responsible for judging contradictions, narrative validity and any restrictions concerning Them.

## Command reference

Commands use the `;c ` prefix. The old period prefix is disabled. Unknown commands and ordinary server conversation are ignored. Character creation submissions must be sent privately. Truth submissions must be sent in the game channel. Most other session commands can be used in the game channel or in DMs; when multiple sessions are available, include the session ID immediately after the command.

### Session and setup

| Command | Access | Purpose |
| --- | --- | --- |
| `;c startgame @players` | GM | Create a session and invite players. |
| `;c accept` / `;c decline` | Invitee | Respond to an invitation. |
| `;c setup` | GM | Begin character creation or continue after module introduction. |
| `;c virtue word` | Player | Submit a positive Trait. |
| `;c vice word` | Player | Submit a negative Trait. |
| `;c name text` | Player | Submit character name. |
| `;c description text` | Player | Submit appearance and concept. |
| `;c hope text` | Player | Submit a Moment. |
| `;c brink text` | Assigned participant | Submit the assigned Brink. |
| `;c order hope virtue vice` | Player | Choose card arrangement. |
| `;c begin` | GM | Start gameplay after final private delivery. |
| `;c resume` | GM | Retry setup prompts or final delivery. |
| `;c status` | Participant | Show session ID, stage, player count and candles. |
| `;c end` | GM | Delete the session. |
| `;c help` | Anyone | Display the in-bot command summary. |

### Gameplay

| Command | Access | Purpose |
| --- | --- | --- |
| `;c candles` / `;c candle` | Participant | Show remaining candles. |
| `;c ext` / `;c extinguish` | GM | Extinguish one candle. Optionally mention the responsible player. |
| `;c truths` | GM | Start or resume the pending Truths phase. |
| `;c truth statement` | Current narrator | Establish a truth in the game channel. |
| `;c truthlog` / `;c currenttruths` / `;c truth` | Participant | Review recorded truths. |
| `;c truths done` | GM | Confirm the collective declaration and close the phase. |
| `;c skip` | GM | Pass the current narration turn. |
| `;c burn` | Living player | Burn the active card outside the Truths phase. |
| `;c roll` | Living player / GM | Roll the basic communal or GM dice pool. |
| `;c die` | Living player | Mark their character deceased. |
| `;c alive` | Participant | List living characters. |
| `;c sheet` | Player | Receive personal character sheet privately. |

### GM tools

| Command | Purpose |
| --- | --- |
| `;c gmreport` | Receive the complete private dossier, including card orders and burned cards. |
| `;c edit @player field value` | Privately edit a finalized name, description, virtue, vice, hope or brink. DM only. |
| `;c remove @player` | Remove an invitation during consent or mark a living character deceased during play. |
| `;c whisper @player text` | Send a private message to a player. Use in DMs to avoid exposing the original command. |
| `;c undo` | Restore the most recent checkpointed action. Single-level undo. |
| `;c backup` | Receive a private JSON export of the current session. |
| `;c pause` | Toggle gameplay pause. |

## Dice and rulebook scope

Player rolls use the communal dice pool and remove dice showing one. GM rolls use ten minus the remaining candles. The bot reports rolled values and sixes but does not automatically determine conflict outcomes or narration rights. It does not automate Trait rerolls, Hope dice, Brink success/failure, or the full Last Stand conflict procedure. Manual burning and GM adjudication are intentional features of this edition.

## Persistence, privacy and recovery

Sessions are stored in `DATA_DIR/assistant-games.json`. The file contains private character information, player identifiers, narration history and session state. Protect it from unauthorized access and keep it out of source control. `;c backup` exports a session but there is no built-in import command. Older upstream saves are not automatically migrated.

If a player cannot receive prompts, enable DMs and ask the GM to use `;c resume`. If a player never responds to an invitation, the GM may use `;c remove @player` during consent. If a DM command is ambiguous, use the session ID shown by `;c status` or the bot's prompts. Check hosting logs if the bot reports an error.

## Known limitations and validation

- Run only one instance against a given data directory; concurrent processes are not supported.
- The bot does not validate the narrative meaning of Traits, Moments, Brinks or Truths.
- Setup recovery is limited; removing a participant after consent but before gameplay is not supported.
- Undo is limited to the latest checkpoint and cannot retract messages already delivered.
- The Truths phase begins after a candle is extinguished; the opening ten-candle Truths ceremony is not automated.
- The release has not been verified through a complete live multiplayer Discord session. Syntax validation is not equivalent to integration testing.

## License

MIT. See `LICENSE.md` for the original copyright notice and full license terms.

## Standalone Tracker Mode

Use `;c tracker` in a server channel to initialize ten candles without character creation, invitations or `;c begin`. Use `;c tracker 6` for a custom starting count (1–10). A tracker and a full game cannot share a channel; separate channels can run independently. Tracker state persists in the existing session save file.

| Command | Access | Purpose |
| --- | --- | --- |
| `;c tracker [count]` | Anyone in an unused channel | Initialize tracker |
| `;c candles` / `;c candle` | Channel members | Show remaining candles |
| `;c ext` / `;c extinguish` | Tracker owner | Extinguish one candle |
| `;c truths` | Tracker owner | Start or resume pending Truths phase |
| `;c truth <statement>` | Channel members | Record one individual truth |
| `;c truthlog` / `;c currenttruths` / `;c truth` | Channel members | Read session truth history |
| `;c truths done` | Tracker owner | Confirm collective declaration |
| `;c undo` | Tracker owner | Reverse latest recorded action |
| `;c resettracker` | Tracker owner | Restore initial count and clear truths |
| `;c endtracker` | Tracker owner | Delete tracker |

The tracker uses the same truth budget as full-game mode: remaining candles minus one individual truths, followed by the collective declaration. Further extinguishing during a pending phase removes one unspoken individual truth. The owner manages narration order manually; there is no roster or automatic turn enforcement. Truths are visible in the channel. Use a private game channel if necessary. Tracker commands are channel-only. Reset and end affect only that channel's tracker.

## Concurrent sessions

Each server channel (including a separate thread) can host one full game or tracker. Channels run independently, with a per-channel FIFO for commands and consent buttons. The existing JSON save format is unchanged. Run only one bot process per token and data directory.

DMs automatically resolve a single eligible game. If participating in several games, use `;c games` to list them and `;c switch session-ID` to select one, or include the full session ID immediately after a command. Selection is private and lasts until restart; explicit IDs override it for that command. Plain card-order replies are routed to the selected pending game or the only pending order prompt. Channel commands always target their own channel.

## Text-first update
New invitations use `;c accept` / `;c decline`; old invitation buttons remain supported. Private setup answers can be submitted as plain text when a single game is active or a game has been selected with `;c switch`. Explicit commands remain available. Session selection persists across restarts. `;c progress` shows submission status to the full-game GM without revealing answers.

Aliases: `;c c`, `;c s`, `;c t`, `;c tl`, `;c st`, `;c b`, `;c r`, `;c a`, `;c h`, `;c gmr`. `;c truthlog 2` requests page two (five entries per page); `;c truthlog` still returns the entire log. `;c summary` returns candles and recorded truths. Owners can use `;c edittruth number replacement text` and `;c backup` in both modes. Tracker initialization and narration rules are unchanged. The previous JSON save is retained as `assistant-games.json.bak` in DATA_DIR; restoration is manual while the bot is stopped. No database migration or new permissions are required.

### Prefix update

All commands now use `;c ` instead of `.` or bare `!` (for example, `;c tracker`, `;c ext`, `;c help`). Ellipses no longer trigger server command handling. Existing saves and natural private setup replies are unchanged.


## In-Discord help manual
Use `;c help` or `;c h` for quick start and the topic index. Topics: `tracker`, `setup`, `cards`, `play`, `truths`, `gm`, `sessions`, `shortcuts`. For example, `;c help tracker`. Use `;c help all` for the complete manual in separate messages. Help works without an active session, including in DMs. No gameplay changes.

## Custom server prefixes

Default: `;c help`. Mention the bot directly (`@CandleBot help`) to run any command or recover the prefix. `;c prefix suggest` lists options; `;c prefix set ;;` changes the server prefix and `;; prefix reset` restores the default. A space is required after every prefix. Only the server owner or members with Manage Server may change it; the bot itself needs no extra permissions. Settings persist in `guild-prefixes.json` under DATA_DIR. DMs always use `;c` or a direct mention. Old prefixes are not accepted by default.
