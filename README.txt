567 SLOTS 2 — EMERALD TEMPLE PROJECT (BASE BUILD)

This build packages the supplied Emerald Temple game interface, five artwork cards,
Supabase OTP login, virtual coin balance, five game entries, daily +100 virtual coin
claim, game history and public leaderboard, with a small Express server for Render.

LOCAL CHROME TEST
1. Install Node.js 18 or newer on a computer.
2. Open this folder in a terminal.
3. Run: npm install
4. Run: npm start
5. Open http://localhost:3000 in Chrome.

SUPABASE SETUP
1. Create/choose your Supabase project.
2. In app.js, set SUPABASE_URL and SUPABASE_PUBLISHABLE_KEY (or anon key).
3. Enable Phone OTP in Supabase Authentication and configure an SMS provider.
4. For a NEW empty database only, review supabase.sql and run it in Supabase SQL Editor.
5. If the project already has tables/data, BACK UP and inspect the existing schema first.
   Do not blindly rerun supabase.sql on a live project.

RENDER
- Upload the CONTENTS of this folder to the GitHub repository root.
- Build command: npm install
- Start command: npm start
- No service-role key is needed by this static-serving build. Never put a service-role
  key in app.js, browser code, GitHub, screenshots, or chat.

CURRENT SCOPE / HONEST STATUS
- Included: five themed game-room cards/artwork, OTP login, profile balance,
  server/database-side virtual game result RPC, daily +100 virtual coin reward,
  game history, leaderboard, sound toggle, responsive emerald/gold UI.
- Not yet included: 50 independently playable rooms, full Three.js real-time 3D scenes,
  hourly reward, spin/puzzle/referral systems, five separate mini-game mechanics,
  wallet connection, social-task verification, and admin dashboard. These are next
  development phases; this base is not advertised as the complete 50-game release.

VIRTUAL COINS ONLY. No deposits, cash prizes, cash-out or withdrawals.
