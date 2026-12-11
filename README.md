# Ten Candles bot

A Discord bot custom made to assist running Ten Candles on Discord.

Simple syntax and clear results.  
Handles game setup, character creation, conflict rolls and swapping Virtues, Vices and Brinks.

## Using it

### Rolling dice

`.startgame` Start a new Ten Candles Game session

`.conflict` Action roll vs the GM for narration rights

### Tutorial Commands.

`.help` Makes the bot display a set of instructions.

## Railway deployment (modified edition)
1. Upload the contents of this directory to a new private GitHub repository (Dockerfile must be at the repository root).
2. Create a Discord bot at https://discord.com/developers/applications. Enable Server Members and Message Content intents. Invite with bot scope and View Channels, Send Messages, Embed Links, Attach Files, Read Message History, Manage Messages, Add Reactions, Connect and Speak permissions as appropriate.
3. Create a Railway project from the repository. Set DISCORD_TOKEN to the bot token. Attach a volume at /data and set DATA_DIR=/data. No public domain or HTTP health check is required. Keep one replica and disable sleeping if available.
4. Deploy and check logs for the ready message. In Discord use `.help`, `.whitelist #ten-candles`, then `.startgame @GM @Player1 @Player2`. Participants must allow server DMs. For voice mode, whitelist and run the command in the voice channel's built-in text chat.
5. Optional: set GOOGLE_CREDENTIALS_JSON to a Google Cloud service account JSON with Text-to-Speech access. Without it, voice selection is skipped; ordinary text gameplay does not need Google credentials.

Local: Node 22.12+ and FFmpeg on PATH; `npm install`, copy .env.example to .env, fill token, `npm start`. Run `npm test` after installing dependencies.

Verification: all JavaScript files passed node --check. Dependency installation and live Discord tests were blocked by unavailable npm registry DNS and lack of a bot token. The old lockfile was removed because dependency requirements changed; deployment generates a new one. YouTube playback remains dependent on ytdl-core and may fail. Test a complete practice game before a live session. Railway may charge for ongoing hosting and storage.
