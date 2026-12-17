# Intra Navy Season X — Live Player Auction

Real-time, multi-device web app for running an **offline** football player auction:
the auctioneer records results in the room, and spectators follow live on their phones,
laptops, or a projector. There is **no bid timer**: the auctioneer controls the pace.

**Stack:** Next.js 16 (App Router, TypeScript) · Tailwind CSS 4 · Framer Motion · Lucide · Recharts ·
SheetJS (`xlsx`) · Supabase (Postgres + Realtime + Storage) · hosted on Vercel.

| Route    | Who          | What |
|----------|--------------|------|
| `/`      | Everyone     | Live dashboard: Now Auctioning stage, KPI cards, team purses and squads, spending chart, activity feed, player directory |
| `/stage` | Projector    | Clean 16:9 big-screen mode with a fullscreen toggle |
| `/admin` | Auctioneer   | Login, then the tabs Auction Control · Players · Excel Import · Sales & Undo · Export & Reset |

---

## Project structure

```
supabase/schema.sql            ← tables, seed, RLS, realtime, storage bucket, atomic auction functions
.env.example                   ← required environment variables
next.config.ts                 ← images.unoptimized + Supabase host, security headers
src/
  app/
    page.tsx                   ← public dashboard
    stage/page.tsx             ← big-screen mode
    admin/page.tsx             ← admin (client checks session; all writes are server-verified)
    api/admin/*/route.ts       ← login, logout, session, draw, bid, sell, unsold, return, undo,
                                 sale (edit/cancel), reset, players (CRUD), import, photo
  components/
    public/                    ← StageCard, KpiCards, TeamCards, SpendingChart, ActivityFeed,
                                 PlayersDirectory, Dashboard, StageView, Header
    admin/                     ← AdminApp, LoginForm, AuctionControl, PlayerManager, PlayerEditModal,
                                 PhotoEditor, ImportPanel, SalesManager, SettingsPanel, Toasts
    ui/                        ← TeamBadge (SVG emblems), PlayerAvatar, LiveIndicator, Modal, Chips
  hooks/useAuctionData.ts      ← initial load + Supabase Realtime sync + derived stats
  lib/
    ladder.ts                  ← bid increment ladder
    session.ts                 ← HMAC-signed HTTP-only session cookie (server-only)
    api.ts                     ← admin route wrapper (auth + JSON errors)
    supabase-admin.ts          ← service-role client (server-only)
    supabase-browser.ts        ← anon read-only client
    excel.ts                   ← template download, file parsing, results export
    image.ts                   ← client-side crop + resize (≤600px) + WebP compression
    validate.ts                ← shared player validation (client preview + server)
```

---

## How it works

### Security model
- **Public clients** use the anon key. RLS allows only `SELECT`, write privileges are revoked
  from `anon`/`authenticated`, and the auction functions can be executed **only by `service_role`**.
- **Admin login** is checked server-side against `ADMIN_USERNAME` / `ADMIN_PASSWORD`. On success
  the server sets an `HttpOnly`, `Secure`, `SameSite=Strict` cookie, signed with `SESSION_SECRET`
  (HMAC-SHA256) and valid for 12 hours.
- **Every admin API route** verifies that cookie before it uses `SUPABASE_SERVICE_ROLE_KEY`. The
  password and the service key never reach the browser.

### Random draw and anti-spoiler
- The draw happens **inside Postgres** (`draw_next_player()`) at the moment the auctioneer presses
  **Draw Next Player**, using `ORDER BY gen_random_uuid()` (backed by the server's
  cryptographically secure RNG). No draw order exists before that moment, so none can leak to the
  browser or to network payloads.
- The public player list is always sorted alphabetically or by a column the user picks. Sorting by
  draw time or round is not offered.
- **Round 1** draws from the `available` pool. When that pool is empty and unsold players remain,
  the next draw automatically starts **Round 2 — Unsold Re-Draw** (then Round 3, and so on). It
  moves every unsold player back into the pool and logs `ROUND_STARTED`.

### Atomic operations
Sell, unsold, return, undo, edit sale, cancel sale, reset, and import are each a single Postgres
function that runs in one transaction and locks the auction-state row. Purse checks
(`price ≤ budget_remaining`) are enforced in the database, so two auctioneer devices cannot
corrupt the purses. `budget_remaining` is a generated column (`purse − budget_spent`).

### Squad rules and captains' max bid
- Every team must finish with **12–14 players**, and every sale must be at least the **minimum bid of 500**.
- Each captain's **maximum bid** is recalculated live after every sale and round:
  **max bid = remaining purse − 500 × (players still needed to reach 12 after this purchase)**.
  For example, an empty squad with 100,000 can bid at most 100,000 − 500 × 11 = **94,500**.
  A team that already has 14 players cannot bid.
- Where it appears:
  - the **Captains' Max Bid** board on the public dashboard
  - the team cards
  - the stage-mode teams bar
  - the auctioneer's team selector (teams over their max bid are disabled)
  - the Excel export
- The database enforces the rule too: `sell_player` and `edit_sale` call `team_max_bid()`.
- To change the rules, run `update auction_state set min_squad = 12, max_squad = 14, min_bid = 500;`.

### Branding, viewer count, sounds and celebrations
- **Logos:** the team crests (`public/brand/teams/*.webp`), tournament logo, organizer logo and
  banner are in `public/brand/`, already resized and compressed. The tournament logo is also the
  browser icon (`src/app/icon.png`, `apple-icon.png`). The banner is the link-preview image
  (`src/app/opengraph-image.jpg`). To replace one, keep the same file name.
- **Team colours:** Sea Wolves green, Sea Raptors red, Royal Armada blue, Thunder Fleet white,
  Tiger Sharks black. They are set in `src/lib/brand.ts`, keyed by team name. Black and white get
  a light outline on bars and swatches, and Tiger Sharks' numbers are shown in graphite grey so
  they stay readable on the dark background.
- **Live viewer count:** "N watching" uses Supabase Realtime Presence and counts every open page.
  It shares the data-sync connection, so it costs nothing extra. **Capacity:** each viewer holds
  one realtime connection. Supabase's free plan allows **200 concurrent realtime connections**;
  above that, extra viewers still load the page but don't get live updates. If you expect more
  than about 150 devices at once, upgrade the Supabase plan for the event day.
- **Celebrations:** every page except admin shows a full-screen moment for **SOLD** (team-colour
  confetti), **UNSOLD** (muted, no confetti) and **NEW RECORD** (a sale above the previous
  highest sale: gold fireworks and fanfare). A refresh or reconnect never replays an old result.
  Celebrations respect the device's "reduce motion" setting.
- **Sounds:** synthesised in the browser (no audio files). Browsers only play sound after a tap,
  so each device needs one tap on the speaker button ("Sound off" → "Sound on"); the choice is
  remembered. On the projector laptop, tap it once after opening `/stage`.

### Bid ladder
`500 → 1,000` (+100) · `→ 2,000` (+200) · `→ 5,000` (+500) · `→ 10,000` (+1,000) ·
`→ 20,000` (+2,000) · `→ 50,000` (+5,000) · `→ 100,000` (+10,000).
- Bidding starts at the player's base price.
- If the base price falls between ticks, `+ Next` jumps to the next tick.
- A quick-select dropdown lets the auctioneer pick any ladder price directly.
- A manual override is available and warns when the price is off-ladder.
- The current bid is mirrored to the public stage.

---

## Deployment checklist: GitHub → Supabase → Vercel

### 1. Supabase
1. Create a project at supabase.com (the free tier is fine).
2. Open **SQL Editor → New query**, paste the **entire contents of `supabase/schema.sql`**, and click **Run**.
   This creates:
   - the tables `teams`, `players`, `auction_state`, and `activity_logs`
   - the seed: 5 teams × 100,000 pts
   - the RLS policies (public read-only) and write revokes
   - the Realtime publication for all four tables
   - the atomic auction functions (service-role only)
   - the public `player-photos` storage bucket (public read; only the server can write)

   The script is idempotent, so running it again is safe.
3. Verify the setup:
   - **Table Editor → teams** shows 5 rows.
   - **Storage** shows the `player-photos` bucket.
   - **Database → Publications → supabase_realtime** lists the 4 tables.
4. Copy these from **Project Settings → API**: the Project URL, the `anon` key, and the `service_role` key.

> To change the starting purse later, run `update teams set purse = 120000;` (each team can have its own value).

> **Upgrading an existing project?** Run the whole of `supabase/schema.sql` again in the SQL Editor.
> It adds the squad-rule columns and the max-bid function without touching your data.

> **"Invalid path specified in request URL"?** `NEXT_PUBLIC_SUPABASE_URL` should be the bare Project URL
> (`https://<ref>.supabase.co`). The app now strips extra paths such as `/rest/v1`, but setting it correctly is cleaner.

### 2. GitHub
Push this folder to a new GitHub repository. `.env*` files are git-ignored, except `.env.example`.

### 3. Vercel
1. **Add New → Project**, then import the repository. The framework preset (Next.js) is detected automatically.
2. Under **Settings → Environment Variables**, add these for Production (and Preview if you use it):

   | Name | Value |
   |------|-------|
   | `NEXT_PUBLIC_SUPABASE_URL` | `https://<ref>.supabase.co` |
   | `NEXT_PUBLIC_SUPABASE_ANON_KEY` | anon key |
   | `SUPABASE_SERVICE_ROLE_KEY` | service_role key (**never** prefix it with `NEXT_PUBLIC_`) |
   | `ADMIN_USERNAME` | `intranavyseasonx` |
   | `ADMIN_PASSWORD` | `NazariUsainBoltu` |
   | `SESSION_SECRET` | output of `openssl rand -base64 48` |

3. **Deploy.** If you add or change variables later, redeploy, because `NEXT_PUBLIC_*` values are baked in at build time.

### 4. Verify live sync
1. Open `https://<your-app>.vercel.app/` in window A (or on a phone). The header pill should read **● LIVE** in green.
2. In window B, open `/admin` and log in.
3. In **Excel Import**, click **Download Sample Excel File**. Fill in your players (delete the example rows), upload the file, review the preview, and click **Import**.
4. In **Auction Control**, click **Draw Next Player**. Window A should reveal the player within about a second, without a refresh.
5. Pick a price and a team, then click **Mark as Sold**. In window A, the purse, KPI cards, chart, squad list, and activity feed should all update live.
6. Open `/stage` on the projector laptop and press the fullscreen button.

---

## Event-day notes
- **Misclick?** Use **Undo** (Auction Control sidebar, or the Sales & Undo tab). It refunds the
  purse and puts the player back on stage. To change any completed sale, use **Sales & Undo → Edit**:
  you can change the team or the price (purses are recalculated), or cancel the sale and send the
  player to Unsold or back to the draw pool.
- **Drawn by accident?** Click **Return to Pool**.
- **Photos:** Use **Players → Edit**, then upload, crop (square), replace, or remove a photo.
  Images are resized to at most 600px and saved as WebP in the browser before upload, so phone
  photos end up at roughly 30–120 KB.
- **Export:** Use **Export & Reset → Export results**. It produces an `.xlsx` with the sheets
  Summary, Team Squads, Sold Players, and Unsold Players. Export before any reset.
- **Reset:** Requires typing `RESET`. "Reset bids/sales only" keeps players and photos;
  "Clear all players too" also deletes the players and their photos.
- **Phones that sleep** resync automatically when they wake or reconnect.

## Local development
```bash
cp .env.example .env.local   # fill in values
npm install
npm run dev                  # http://localhost:3000
npm run lint && npm run build
```

### Note on SheetJS
The npm registry only carries `xlsx@0.18.5`, which has known advisories for parsing **untrusted**
files. Here, parsing happens only in the logged-in admin's browser on files the admin chooses
(the server receives already-validated JSON), so the exposure is minimal. To use the patched build
anyway, run:
`npm i https://cdn.sheetjs.com/xlsx-0.20.3/xlsx-0.20.3.tgz`
