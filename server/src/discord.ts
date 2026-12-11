import { MAP_DEFINITIONS, MatchRecord } from '@catan/shared';

export async function exchangeDiscordCode(
  code: string,
  redirectUri?: string
): Promise<{
  access_token?: string;
  user?: { id: string; username: string; global_name?: string; avatar?: string };
  guilds?: Array<{ id: string; name: string }>;
  error?: string;
}> {
  const clientId = process.env.DISCORD_CLIENT_ID;
  const clientSecret = process.env.DISCORD_CLIENT_SECRET;

  if (!clientId || !clientSecret) {
    return { error: 'Discord credentials are not configured on the server (.env)' };
  }

  try {
    const bodyParams: Record<string, string> = {
      client_id: clientId,
      client_secret: clientSecret,
      grant_type: 'authorization_code',
      code,
    };
    if (redirectUri) {
      bodyParams.redirect_uri = redirectUri;
    }

    const tokenRes = await fetch('https://discord.com/api/oauth2/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams(bodyParams),
    });

    if (!tokenRes.ok) {
      const txt = await tokenRes.text();
      return { error: `Discord token exchange failed: ${txt}` };
    }

    const tokenData = (await tokenRes.json()) as { access_token: string };

    // Fetch user profile + server names (guilds) so per-server leaderboards show real server names
    const [userRes, guildsRes] = await Promise.all([
      fetch('https://discord.com/api/users/@me', {
        headers: { Authorization: `Bearer ${tokenData.access_token}` },
      }),
      fetch('https://discord.com/api/users/@me/guilds', {
        headers: { Authorization: `Bearer ${tokenData.access_token}` },
      }),
    ]);

    const user = userRes.ok
      ? ((await userRes.json()) as {
          id: string;
          username: string;
          global_name?: string;
          avatar?: string;
        })
      : undefined;

    const guilds = guildsRes.ok
      ? ((await guildsRes.json()) as Array<{ id: string; name: string }>).map((g) => ({
          id: g.id,
          name: g.name,
        }))
      : undefined;

    return { access_token: tokenData.access_token, user, guilds };
  } catch (err) {
    return { error: String(err) };
  }
}

export async function postMatchToDiscordWebhook(record: MatchRecord) {
  const webhookUrl = process.env.DISCORD_WEBHOOK_URL;
  if (!webhookUrl) return;

  const mapName = MAP_DEFINITIONS[record.mapId]?.name || record.mapId;
  const lines = record.standings.map((s, idx) => {
    const medal = idx === 0 ? '🥇' : idx === 1 ? '🥈' : idx === 2 ? '🥉' : `${idx + 1}.`;
    const delta = !s.isBot
      ? ` (${s.eloDelta >= 0 ? '+' : ''}${s.eloDelta} ELO)`
      : ' (Bot)';
    return `${medal} **${s.name}** — **${s.vp} VP**${delta}`;
  });

  const payload = {
    username: 'Catan Island',
    embeds: [
      {
        title: `🏆 ${record.winnerName} conquered ${mapName}!`,
        description: lines.join('\n'),
        color: 0xf59e0b,
        footer: {
          text: `Room ${record.roomCode} • ${record.playerCount} Players • ${record.turns} Turns`,
        },
        timestamp: new Date(record.finishedAt).toISOString(),
      },
    ],
  };

  try {
    await fetch(webhookUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
  } catch (err) {
    console.warn('Failed to post Discord webhook:', err);
  }
}
