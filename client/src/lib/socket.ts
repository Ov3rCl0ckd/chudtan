import { io, Socket } from 'socket.io-client';

let socket: Socket | null = null;

export function isRunningInDiscord(): boolean {
  if (typeof window === 'undefined') return false;
  const params = new URLSearchParams(window.location.search);
  return (
    (params.has('frame_id') && params.has('instance_id')) ||
    window.location.hostname.endsWith('discordsays.com')
  );
}

/** Returns the proper API prefix (`/.proxy/api` inside Discord Activity, `/api` in browser) */
export function apiUrl(path: string): string {
  const clean = path.startsWith('/') ? path : `/${path}`;
  return isRunningInDiscord() ? `/.proxy${clean}` : clean;
}

export function getSocket(): Socket {
  if (!socket) {
    const inDiscord = isRunningInDiscord();
    socket = io(window.location.origin, {
      path: inDiscord ? '/.proxy/socket.io' : '/socket.io',
      transports: ['websocket', 'polling'],
    });
  }
  return socket;
}
