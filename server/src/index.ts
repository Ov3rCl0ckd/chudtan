import dotenv from 'dotenv';
import express from 'express';
import http from 'node:http';
import path from 'node:path';
import fs from 'node:fs';

// Load root .env (works whether started from workspace root or server/)
dotenv.config({ path: path.resolve(process.cwd(), '../.env') });
dotenv.config();
import cors from 'cors';
import { Server } from 'socket.io';
import { getGroups, getLeaderboard, getRecentMatches } from './db.js';
import { exchangeDiscordCode } from './discord.js';
import { RoomManager } from './rooms.js';

const PORT = Number(process.env.PORT || 3001);

const app = express();
app.use(cors());
app.use(express.json());

const httpServer = http.createServer(app);
const io = new Server(httpServer, {
  cors: { origin: '*' },
});

const roomManager = new RoomManager(io);

io.on('connection', (socket) => {
  roomManager.registerSocket(socket);
});

// REST API routes
app.get('/api/health', (_req, res) => {
  res.json({ ok: true, discordConfigured: Boolean(process.env.DISCORD_CLIENT_ID) });
});

app.get('/api/rooms', (_req, res) => {
  res.json({ rooms: roomManager.getPublicRooms() });
});

// Scoped strictly to the requested server/group — never leaks other Discord servers!
app.get('/api/leaderboard', (req, res) => {
  const groupId = typeof req.query.groupId === 'string' && req.query.groupId ? req.query.groupId : 'global';
  res.json({
    groupId,
    leaderboard: getLeaderboard(50, groupId),
    recentMatches: getRecentMatches(15, groupId),
  });
});

// Discord Activity & Browser OAuth2 token exchange
app.post('/api/discord/token', async (req, res) => {
  const { code, redirectUri } = req.body as { code?: string; redirectUri?: string };
  if (!code) {
    console.warn('[Discord] /api/discord/token called without code');
    res.status(400).json({ error: 'Missing OAuth2 code' });
    return;
  }
  const result = await exchangeDiscordCode(code, redirectUri);
  if (result.error) {
    console.error('[Discord] Token exchange failed:', result.error);
    res.status(400).json(result);
    return;
  }
  console.log('[Discord] Authenticated user:', result.user?.global_name || result.user?.username || 'unknown');
  res.json(result);
});

// Serve built client in production
const clientDist = path.resolve(process.cwd(), '../client/dist');
if (fs.existsSync(clientDist)) {
  app.use(express.static(clientDist));
  app.get('*', (_req, res) => {
    res.sendFile(path.join(clientDist, 'index.html'));
  });
}

httpServer.listen(PORT, () => {
  console.log(`🏝️  Chudtan Server listening on http://localhost:${PORT}`);
});
