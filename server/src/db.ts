import { DatabaseSync } from 'node:sqlite';
import path from 'node:path';
import fs from 'node:fs';
import { GameState, GroupSummary, LeaderboardEntry, MapId, MatchRecord } from '@catan/shared';

const dataDir = path.resolve(process.cwd(), 'data');
if (!fs.existsSync(dataDir)) {
  fs.mkdirSync(dataDir, { recursive: true });
}

const dbPath = path.join(dataDir, 'catan.sqlite');
const db = new DatabaseSync(dbPath);

db.exec(`
  CREATE TABLE IF NOT EXISTS players (
    player_id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    avatar_url TEXT,
    is_discord INTEGER NOT NULL DEFAULT 0,
    elo INTEGER NOT NULL DEFAULT 1000,
    games_played INTEGER NOT NULL DEFAULT 0,
    wins INTEGER NOT NULL DEFAULT 0,
    total_vp INTEGER NOT NULL DEFAULT 0,
    longest_road_awards INTEGER NOT NULL DEFAULT 0,
    largest_army_awards INTEGER NOT NULL DEFAULT 0,
    last_played_at INTEGER NOT NULL DEFAULT 0
  );

  CREATE TABLE IF NOT EXISTS groups (
    group_id TEXT PRIMARY KEY,
    group_name TEXT NOT NULL,
    is_discord INTEGER NOT NULL DEFAULT 0,
    last_played_at INTEGER NOT NULL DEFAULT 0
  );

  CREATE TABLE IF NOT EXISTS group_stats (
    group_id TEXT NOT NULL,
    player_id TEXT NOT NULL,
    name TEXT NOT NULL,
    avatar_url TEXT,
    is_discord INTEGER NOT NULL DEFAULT 0,
    elo INTEGER NOT NULL DEFAULT 1000,
    games_played INTEGER NOT NULL DEFAULT 0,
    wins INTEGER NOT NULL DEFAULT 0,
    total_vp INTEGER NOT NULL DEFAULT 0,
    longest_road_awards INTEGER NOT NULL DEFAULT 0,
    largest_army_awards INTEGER NOT NULL DEFAULT 0,
    last_played_at INTEGER NOT NULL DEFAULT 0,
    PRIMARY KEY (group_id, player_id)
  );

  CREATE TABLE IF NOT EXISTS matches (
    id TEXT PRIMARY KEY,
    room_code TEXT NOT NULL,
    map_id TEXT NOT NULL,
    group_id TEXT NOT NULL DEFAULT 'global',
    group_name TEXT NOT NULL DEFAULT 'Global',
    winner_id TEXT NOT NULL,
    winner_name TEXT NOT NULL,
    player_count INTEGER NOT NULL,
    turns INTEGER NOT NULL,
    finished_at INTEGER NOT NULL,
    standings_json TEXT NOT NULL
  );
`);

// Safe migration if existing matches table didn't have group_id / group_name yet
try {
  db.exec(`ALTER TABLE matches ADD COLUMN group_id TEXT NOT NULL DEFAULT 'global'`);
} catch {
  // Column already exists
}
try {
  db.exec(`ALTER TABLE matches ADD COLUMN group_name TEXT NOT NULL DEFAULT 'Global'`);
} catch {
  // Column already exists
}

export function upsertPlayerProfile(
  playerId: string,
  name: string,
  avatarUrl?: string,
  isDiscord = false
) {
  const existing = db
    .prepare('SELECT player_id FROM players WHERE player_id = ?')
    .get(playerId) as { player_id: string } | undefined;

  if (!existing) {
    db.prepare(
      `INSERT INTO players (player_id, name, avatar_url, is_discord, elo, last_played_at)
       VALUES (?, ?, ?, ?, 1000, ?)`
    ).run(playerId, name, avatarUrl || null, isDiscord ? 1 : 0, Date.now());
  } else {
    db.prepare(
      `UPDATE players SET name = ?, avatar_url = COALESCE(?, avatar_url), is_discord = MAX(is_discord, ?)
       WHERE player_id = ?`
    ).run(name, avatarUrl || null, isDiscord ? 1 : 0, playerId);
  }
}

export function getPlayerElo(playerId: string, groupId?: string): number {
  if (groupId && groupId !== 'global') {
    const row = db
      .prepare('SELECT elo FROM group_stats WHERE group_id = ? AND player_id = ?')
      .get(groupId, playerId) as { elo: number } | undefined;
    return row ? row.elo : 1000;
  }
  const row = db
    .prepare('SELECT elo FROM players WHERE player_id = ?')
    .get(playerId) as { elo: number } | undefined;
  return row ? row.elo : 1000;
}

export function recordFinishedMatch(state: GameState): MatchRecord | null {
  if (!state.winnerId) return null;

  const humanPlayers = state.players.filter((p) => !p.isBot);
  const now = Date.now();
  const groupId = state.groupId || 'global';
  const groupName = state.groupName || 'Global';
  const isDiscordGroup = groupId.startsWith('guild:');

  // Register group if not global
  if (groupId !== 'global') {
    db.prepare(
      `INSERT INTO groups (group_id, group_name, is_discord, last_played_at)
       VALUES (?, ?, ?, ?)
       ON CONFLICT(group_id) DO UPDATE SET group_name = excluded.group_name, last_played_at = excluded.last_played_at`
    ).run(groupId, groupName, isDiscordGroup ? 1 : 0, now);
  }

  for (const p of humanPlayers) {
    upsertPlayerProfile(p.id, p.name, p.avatarUrl, p.id.startsWith('discord:'));
    if (groupId !== 'global') {
      db.prepare(
        `INSERT OR IGNORE INTO group_stats (group_id, player_id, name, avatar_url, is_discord, elo, last_played_at)
         VALUES (?, ?, ?, ?, ?, 1000, ?)`
      ).run(groupId, p.id, p.name, p.avatarUrl || null, p.id.startsWith('discord:') ? 1 : 0, now);
    }
  }

  const avgGlobalElo =
    humanPlayers.length > 0
      ? humanPlayers.reduce((sum, p) => sum + getPlayerElo(p.id), 0) / humanPlayers.length
      : 1000;
  const avgGroupElo =
    groupId !== 'global' && humanPlayers.length > 0
      ? humanPlayers.reduce((sum, p) => sum + getPlayerElo(p.id, groupId), 0) / humanPlayers.length
      : avgGlobalElo;

  const sortedPlayers = [...state.players].sort(
    (a, b) => b.victoryPoints + b.secretVictoryPoints - (a.victoryPoints + a.secretVictoryPoints)
  );

  const standings: MatchRecord['standings'] = [];

  for (const p of sortedPlayers) {
    const totalVp = p.victoryPoints + p.secretVictoryPoints;
    const isWinner = p.id === state.winnerId;
    let eloDelta = 0;

    if (!p.isBot) {
      const K = humanPlayers.length >= 2 ? 32 : 16;
      const actual = isWinner ? 1 : Math.max(0, (totalVp / state.settings.vpToWin) * 0.45);

      // Update Global ELO
      const currentGlobalElo = getPlayerElo(p.id);
      const expectedGlobal = 1 / (1 + Math.pow(10, (avgGlobalElo - currentGlobalElo) / 400));
      eloDelta = Math.round(K * (actual - expectedGlobal));
      if (isWinner && eloDelta < 8) eloDelta = 8;

      db.prepare(
        `UPDATE players SET
          elo = MAX(100, elo + ?),
          games_played = games_played + 1,
          wins = wins + ?,
          total_vp = total_vp + ?,
          longest_road_awards = longest_road_awards + ?,
          largest_army_awards = largest_army_awards + ?,
          last_played_at = ?
         WHERE player_id = ?`
      ).run(
        eloDelta,
        isWinner ? 1 : 0,
        totalVp,
        p.hasLongestRoad ? 1 : 0,
        p.hasLargestArmy ? 1 : 0,
        now,
        p.id
      );

      // Update Per-Group / Per-Discord-Server ELO
      if (groupId !== 'global') {
        const currentGroupElo = getPlayerElo(p.id, groupId);
        const expectedGroup = 1 / (1 + Math.pow(10, (avgGroupElo - currentGroupElo) / 400));
        let groupDelta = Math.round(K * (actual - expectedGroup));
        if (isWinner && groupDelta < 8) groupDelta = 8;
        eloDelta = groupDelta;

        db.prepare(
          `UPDATE group_stats SET
            name = ?,
            avatar_url = COALESCE(?, avatar_url),
            elo = MAX(100, elo + ?),
            games_played = games_played + 1,
            wins = wins + ?,
            total_vp = total_vp + ?,
            longest_road_awards = longest_road_awards + ?,
            largest_army_awards = largest_army_awards + ?,
            last_played_at = ?
           WHERE group_id = ? AND player_id = ?`
        ).run(
          p.name,
          p.avatarUrl || null,
          groupDelta,
          isWinner ? 1 : 0,
          totalVp,
          p.hasLongestRoad ? 1 : 0,
          p.hasLargestArmy ? 1 : 0,
          now,
          groupId,
          p.id
        );
      }
    }

    standings.push({
      playerId: p.id,
      name: p.name,
      color: p.color,
      vp: totalVp,
      isBot: p.isBot,
      eloDelta,
    });
  }

  const winner = state.players.find((p) => p.id === state.winnerId);
  const record: MatchRecord = {
    id: `m_${now}_${Math.random().toString(36).slice(2, 7)}`,
    roomCode: state.roomCode,
    mapId: state.settings.mapId,
    winnerId: state.winnerId,
    winnerName: winner?.name || 'Unknown',
    playerCount: state.players.length,
    turns: state.turnNumber,
    finishedAt: now,
    standings,
  };

  db.prepare(
    `INSERT INTO matches (id, room_code, map_id, group_id, group_name, winner_id, winner_name, player_count, turns, finished_at, standings_json)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(
    record.id,
    record.roomCode,
    record.mapId,
    groupId,
    groupName,
    record.winnerId,
    record.winnerName,
    record.playerCount,
    record.turns,
    record.finishedAt,
    JSON.stringify(record.standings)
  );

  return record;
}

export function getGroups(): GroupSummary[] {
  const rows = db
    .prepare(
      `SELECT g.group_id, g.group_name, g.is_discord,
              (SELECT COUNT(*) FROM matches m WHERE m.group_id = g.group_id) AS match_count,
              (SELECT COUNT(*) FROM group_stats gs WHERE gs.group_id = g.group_id AND gs.games_played > 0) AS player_count
       FROM groups g
       ORDER BY g.last_played_at DESC`
    )
    .all() as Array<Record<string, unknown>>;

  return rows.map((r) => ({
    groupId: String(r.group_id),
    groupName: String(r.group_name),
    isDiscord: Boolean(r.is_discord),
    matchCount: Number(r.match_count),
    playerCount: Number(r.player_count),
  }));
}

export function getLeaderboard(limit = 50, groupId?: string): LeaderboardEntry[] {
  const rows =
    groupId && groupId !== 'global'
      ? (db
          .prepare(
            `SELECT player_id, name, avatar_url, is_discord, elo, games_played, wins, total_vp,
                    longest_road_awards, largest_army_awards, last_played_at
             FROM group_stats
             WHERE group_id = ? AND games_played > 0
             ORDER BY wins DESC, total_vp DESC, games_played ASC
             LIMIT ?`
          )
          .all(groupId, limit) as Array<Record<string, unknown>>)
      : (db
          .prepare(
            `SELECT player_id, name, avatar_url, is_discord, elo, games_played, wins, total_vp,
                    longest_road_awards, largest_army_awards, last_played_at
             FROM players
             WHERE games_played > 0
             ORDER BY wins DESC, total_vp DESC, games_played ASC
             LIMIT ?`
          )
          .all(limit) as Array<Record<string, unknown>>);

  return rows.map((r) => ({
    playerId: String(r.player_id),
    name: String(r.name),
    avatarUrl: r.avatar_url ? String(r.avatar_url) : undefined,
    isDiscord: Boolean(r.is_discord),
    elo: Number(r.elo),
    gamesPlayed: Number(r.games_played),
    wins: Number(r.wins),
    totalVp: Number(r.total_vp),
    longestRoadAwards: Number(r.longest_road_awards),
    largestArmyAwards: Number(r.largest_army_awards),
    lastPlayedAt: Number(r.last_played_at),
  }));
}

export function getRecentMatches(limit = 20, groupId?: string): MatchRecord[] {
  const rows =
    groupId && groupId !== 'global'
      ? (db
          .prepare(
            `SELECT id, room_code, map_id, winner_id, winner_name, player_count, turns, finished_at, standings_json
             FROM matches
             WHERE group_id = ?
             ORDER BY finished_at DESC
             LIMIT ?`
          )
          .all(groupId, limit) as Array<Record<string, unknown>>)
      : (db
          .prepare(
            `SELECT id, room_code, map_id, winner_id, winner_name, player_count, turns, finished_at, standings_json
             FROM matches
             ORDER BY finished_at DESC
             LIMIT ?`
          )
          .all(limit) as Array<Record<string, unknown>>);

  return rows.map((r) => ({
    id: String(r.id),
    roomCode: String(r.room_code),
    mapId: String(r.map_id) as MapId,
    winnerId: String(r.winner_id),
    winnerName: String(r.winner_name),
    playerCount: Number(r.player_count),
    turns: Number(r.turns),
    finishedAt: Number(r.finished_at),
    standings: JSON.parse(String(r.standings_json)),
  }));
}
