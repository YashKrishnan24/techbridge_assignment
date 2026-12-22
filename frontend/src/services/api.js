import axios from 'axios';

function resolveApiBaseUrl() {
  const raw = (import.meta.env.VITE_API_URL || '').trim().replace(/\/+$/, '');
  if (!raw) return '/api';
  if (raw.startsWith('/')) return raw;
  let host = raw;
  // Render Blueprint `fromService.property: host` returns the bare service slug (e.g. "fintrack-api-8g0c")
  if (!/^https?:\/\//i.test(host) && !host.includes('.') && !host.includes(':')) {
    host = `${host}.onrender.com`;
  }
  const withProtocol = /^https?:\/\//i.test(host) ? host : `https://${host}`;
  return withProtocol.endsWith('/api') ? withProtocol : `${withProtocol}/api`;
}

export const API_BASE_URL = resolveApiBaseUrl();

export const TOKEN_KEY = 'fintrack_jwt_token';

// Lightweight subscriber bus so any component (like CacheMetricsCard) sees live X-Cache headers
const cacheListeners = new Set();
let lastTelemetry = {
  endpoint: null,
  status: null,
  durationMs: null,
  ttl: null,
  timestamp: null,
};

export function subscribeTelemetry(listener) {
  cacheListeners.add(listener);
  return () => cacheListeners.delete(listener);
}

export function getLastTelemetry() {
  return lastTelemetry;
}

export const api = axios.create({
  baseURL: API_BASE_URL,
  timeout: 15000,
  headers: {
    'Content-Type': 'application/json',
  },
});

// Attach JWT Bearer token to every outgoing request
api.interceptors.request.use((config) => {
  const token = localStorage.getItem(TOKEN_KEY);
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

// Capture cache & timing telemetry headers + handle 401 expiry gracefully
api.interceptors.response.use(
  (response) => {
    const cacheStatus = response.headers['x-cache'];
    const responseTime = response.headers['x-response-time'];
    const ttl = response.headers['x-cache-ttl'];
    if (cacheStatus) {
      lastTelemetry = {
        endpoint: response.config.url,
        status: cacheStatus,
        durationMs: responseTime || null,
        ttl: ttl ? Number(ttl) : null,
        timestamp: new Date().toISOString(),
      };
      cacheListeners.forEach((fn) => fn(lastTelemetry));
    }
    return response;
  },
  (error) => {
    if (error.response?.status === 401 && !error.config?.url?.includes('/auth/login')) {
      localStorage.removeItem(TOKEN_KEY);
      window.dispatchEvent(new CustomEvent('fintrack:unauthorized'));
    }
    return Promise.reject(error);
  }
);

export function extractErrorMessage(err, fallback = 'Something went wrong. Please try again.') {
  return err?.response?.data?.error || err?.message || fallback;
}

