import { DiscordSDK } from '@discord/embedded-app-sdk';
import { apiUrl, isRunningInDiscord } from './socket';

export interface UserIdentity {
  playerId: string;
  name: string;
  discordDefaultName?: string;
  avatarUrl?: string;
  isDiscord: boolean;
  discordChannelId?: string;
  discordGuildId?: string;
  discordGuildName?: string;
}

const STORAGE_ID_KEY = 'catan_player_id';
const STORAGE_NAME_KEY = 'catan_player_name';
const STORAGE_DISCORD_USER_KEY = 'catan_discord_user';
const PENDING_ROOM_KEY = 'catan_pending_room';

export function isDiscordOAuthConfigured(): boolean {
  return Boolean(import.meta.env.VITE_DISCORD_CLIENT_ID);
}

/** Starts 1-click Discord OAuth2 login for standalone browser users (preserves ?room=CODE!) */
export function startBrowserDiscordLogin() {
  const clientId = import.meta.env.VITE_DISCORD_CLIENT_ID as string | undefined;
  if (!clientId) return;
  const params = new URLSearchParams(window.location.search);
  const room = params.get('room');
  if (room) sessionStorage.setItem(PENDING_ROOM_KEY, room);
  const redirectUri = `${window.location.origin}${window.location.pathname}`;
  const authUrl =
    `https://discord.com/api/oauth2/authorize?client_id=${encodeURIComponent(clientId)}` +
    `&redirect_uri=${encodeURIComponent(redirectUri)}` +
    `&response_type=code&scope=identify`;
  window.location.href = authUrl;
}

export function getLocalIdentity(): UserIdentity {
  const savedDiscord = localStorage.getItem(STORAGE_DISCORD_USER_KEY);
  const savedName = localStorage.getItem(STORAGE_NAME_KEY) || '';
  if (savedDiscord) {
    try {
      const parsed = JSON.parse(savedDiscord) as {
        playerId: string;
        discordDefaultName: string;
        avatarUrl?: string;
      };
      return {
        playerId: parsed.playerId,
        name: savedName.trim() ? savedName : parsed.discordDefaultName,
        discordDefaultName: parsed.discordDefaultName,
        avatarUrl: parsed.avatarUrl,
        isDiscord: true,
      };
    } catch {
      // ignore corrupted entry
    }
  }
  let id = localStorage.getItem(STORAGE_ID_KEY);
  if (!id) {
    id = `web_${crypto.randomUUID().slice(0, 12)}`;
    localStorage.setItem(STORAGE_ID_KEY, id);
  }
  return {
    playerId: id,
    name: savedName,
    isDiscord: false,
  };
}

export function saveLocalName(name: string) {
  localStorage.setItem(STORAGE_NAME_KEY, name);
}

/**
 * Detects whether the app is running inside a Discord Activity iframe.
 * If so, initializes @discord/embedded-app-sdk, authenticates via /api/discord/token,
 * defaults the player's name to their Discord username (while allowing them to edit/override it!),
 * and returns their Discord avatar & voice channel ID for automatic voice-channel room pairing.
 */
let cachedIdentityPromise: Promise<UserIdentity> | null = null;

export function initIdentity(): Promise<UserIdentity> {
  if (!cachedIdentityPromise) {
    cachedIdentityPromise = resolveIdentity();
  }
  return cachedIdentityPromise;
}

async function resolveIdentity(): Promise<UserIdentity> {
  const clientId = import.meta.env.VITE_DISCORD_CLIENT_ID as string | undefined;

  // Handle standalone browser Discord OAuth2 callback (?code=...)
  if (!isRunningInDiscord() && clientId) {
    const params = new URLSearchParams(window.location.search);
    const oauthCode = params.get('code');
    if (oauthCode) {
      try {
        const redirectUri = `${window.location.origin}${window.location.pathname}`;
        const response = await fetch(apiUrl('/api/discord/token'), {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ code: oauthCode, redirectUri }),
        });
        if (response.ok) {
          const data = (await response.json()) as {
            user?: { id: string; username: string; global_name?: string; avatar?: string };
          };
          if (data.user) {
            const discordDefaultName = data.user.global_name || data.user.username;
            const avatarUrl = data.user.avatar
              ? `https://cdn.discordapp.com/avatars/${data.user.id}/${data.user.avatar}.png?size=64`
              : undefined;
            const stored = {
              playerId: `discord:${data.user.id}`,
              discordDefaultName,
              avatarUrl,
            };
            localStorage.setItem(STORAGE_DISCORD_USER_KEY, JSON.stringify(stored));
            const pendingRoom = sessionStorage.getItem(PENDING_ROOM_KEY);
            sessionStorage.removeItem(PENDING_ROOM_KEY);
            const cleanUrl = pendingRoom
              ? `${window.location.pathname}?room=${encodeURIComponent(pendingRoom)}`
              : window.location.pathname;
            window.history.replaceState({}, '', cleanUrl);
            const savedOverride = localStorage.getItem(STORAGE_NAME_KEY);
            return {
              ...stored,
              name: savedOverride && savedOverride.trim() ? savedOverride : discordDefaultName,
              isDiscord: true,
            };
          }
        }
      } catch (err) {
        console.warn('Browser Discord OAuth2 failed:', err);
      }
    }
    return getLocalIdentity();
  }

  if (!isRunningInDiscord() || !clientId) {
    return getLocalIdentity();
  }

  try {
    const discordSdk = new DiscordSDK(clientId);
    await discordSdk.ready();

    const { code } = await discordSdk.commands.authorize({
      client_id: clientId,
      response_type: 'code',
      state: '',
      prompt: 'none',
      scope: ['identify', 'guilds'],
    });

    const response = await fetch(apiUrl('/api/discord/token'), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ code }),
    });

    if (!response.ok) {
      const errText = await response.text().catch(() => '');
      throw new Error(`Token exchange failed (${response.status}): ${errText}`);
    }

    const data = (await response.json()) as {
      access_token: string;
      user?: { id: string; username: string; global_name?: string; avatar?: string };
      guilds?: Array<{ id: string; name: string }>;
    };

    const auth = await discordSdk.commands.authenticate({ access_token: data.access_token });

    const user = data.user || auth?.user;
    if (user) {
      const discordDefaultName = user.global_name || user.username;
      const savedOverride = localStorage.getItem(STORAGE_NAME_KEY);
      const avatarUrl = user.avatar
        ? `https://cdn.discordapp.com/avatars/${user.id}/${user.avatar}.png?size=64`
        : undefined;
      const guildId = discordSdk.guildId || undefined;
      const matchedGuild = guildId ? data.guilds?.find((g) => g.id === guildId) : undefined;

      localStorage.setItem(
        STORAGE_DISCORD_USER_KEY,
        JSON.stringify({
          playerId: `discord:${user.id}`,
          discordDefaultName,
          avatarUrl,
        })
      );

      return {
        playerId: `discord:${user.id}`,
        name: savedOverride && savedOverride.trim() ? savedOverride : discordDefaultName,
        discordDefaultName,
        avatarUrl,
        isDiscord: true,
        discordChannelId: discordSdk.channelId || undefined,
        discordGuildId: guildId,
        discordGuildName: matchedGuild?.name || (guildId ? 'Discord Server' : undefined),
      };
    }
  } catch (err) {
    console.warn('Discord Activity SDK fallback to browser mode:', err);
  }

  return getLocalIdentity();
}
