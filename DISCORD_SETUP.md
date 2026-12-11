# Discord Activity & Server Setup Guide

Catan Island runs **both** as a **Discord Activity** (playable directly inside any Discord voice call — just like Colonist.io!) **and** as a **standalone web app** (so friends in a browser can join or spectate the exact same table!).

No public Discord app verification is needed for personal use with your friends.

---

## Step 1: Create Your Personal Discord App (2 minutes)
1. Go to the [Discord Developer Portal](https://discord.com/developers/applications) and click **New Application**.
2. Name it **Catan Island** (you can upload `client/public/assets/tiles/fields.png` or `gold.png` as the app icon!).
3. In the left sidebar, click **OAuth2**:
   - Copy your **Client ID**.
   - Click **Reset Secret** and copy your **Client Secret**.
   - Under **Redirects**, add `https://127.0.0.1` (for Discord Activities) **and** your hosted web URL (e.g. `https://your-app.onrender.com/`) so browser players can also click **"Sign in with Discord"** to auto-fill their Discord username & avatar!
4. In the left sidebar, click **Installation**:
   - Check **both** **User Install** (lets you & friends launch it in *any* voice call or DM!) and **Guild Install** (lets you add it to *any* server!).
   - Under **Install Link**, copy the **Discord Provided Link** — share this link with your friends so they can add Catan Island to their account or any server!
5. In the left sidebar, click **Activities → Settings**:
   - Toggle **Enable Activities** **ON**.

---

## Step 2: Configure `.env`
Create a `.env` file in the project root (copied from `.env.example`):

```env
PORT=3001
DISCORD_CLIENT_ID=your_client_id_here
DISCORD_CLIENT_SECRET=your_client_secret_here
VITE_DISCORD_CLIENT_ID=your_client_id_here

# Optional: paste a Discord Channel Webhook URL to auto-post match results & ELO updates!
DISCORD_WEBHOOK_URL=
```

Also copy `VITE_DISCORD_CLIENT_ID=...` into `client/.env` if running Vite separately in dev mode.

---

## Step 3: Build & Expose Over HTTPS
Discord Activities requires an **HTTPS** URL (it cannot connect directly to `http://localhost`).

### Option A — Free Instant Tunnel from Your PC (Fastest to Test!)
1. Build and start the unified production server (serves both the game UI and Socket.IO on port `3001`):
   ```bash
   npm run build
   npm start
   ```
2. In a second terminal, start a free Cloudflare Quick Tunnel:
   ```bash
   cloudflared tunnel --url http://localhost:3001
   ```
   Copy the `https://xxxx-xxxx.trycloudflare.com` URL it prints.

### Option B — Always-On Hosting (Render / Railway / Fly.io)
1. Deploy this repo as a single Node.js service with:
   - **Build Command**: `npm install && npm run build`
   - **Start Command**: `npm start`
   - **Environment Variables**: `DISCORD_CLIENT_ID`, `DISCORD_CLIENT_SECRET`, `VITE_DISCORD_CLIENT_ID`, and optional `DISCORD_WEBHOOK_URL`.
2. Copy your deployed `https://your-app.onrender.com` (or Railway) URL.

---

## Step 4: Set the URL Mapping in Discord
1. Back in the [Discord Developer Portal](https://discord.com/developers/applications) → your app → **Activities → URL Mappings**.
2. Set the root mapping:
   - **PREFIX**: `/`
   - **TARGET**: `your-domain.trycloudflare.com` (or `your-app.onrender.com` — **without** `https://`!)
3. Click **Save Changes**.

---

## Step 5: Launch Inside Any Discord Voice Call!
1. Join any Discord voice channel (or DM call).
2. Click the 🚀 **Activities** launcher button in the call controls.
3. Click **Catan Island**!
   - Everyone in the voice call is **automatically signed in** with their Discord username & avatar (and can still edit their display name in the lobby anytime!).
   - Everyone who opens Catan Island in the same voice channel **automatically joins the same table** (or automatically spectates if the match already started!).
   - Friends outside Discord can open your exact `https://...` URL in any web browser and join/spectate the same room!
