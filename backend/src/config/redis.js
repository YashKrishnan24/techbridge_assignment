import { createClient } from 'redis';
import { env } from './env.js';

let client = null;
let connected = false;
let connectAttempted = false;

export async function initRedis() {
  if (connectAttempted && client) return client;
  connectAttempted = true;

  client = createClient({
    url: env.redisUrl,
    socket: {
      reconnectStrategy(retries) {
        if (retries > 5) return false;
        return Math.min(retries * 300, 2000);
      },
      connectTimeout: 3000,
    },
  });

  client.on('ready', () => {
    connected = true;
    console.log('[Redis] Connected and ready');
  });

  client.on('end', () => {
    connected = false;
  });

  client.on('error', (err) => {
    if (connected) {
      console.warn('[Redis] Connection error:', err.message);
    }
    connected = false;
  });

  try {
    await client.connect();
    connected = true;
  } catch (err) {
    connected = false;
    console.warn(`[Redis] Unavailable (${err.message}). Running without Redis until reachable.`);
  }

  return client;
}

export function getRedisClient() {
  return connected && client?.isOpen ? client : null;
}

export function isRedisConnected() {
  return Boolean(connected && client?.isOpen);
}

