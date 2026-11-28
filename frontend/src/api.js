/* ==========================================================================
   SprintIQ - centralized API client (the ONLY place that talks to /api/auth)

   - Access token: kept in module memory only (never localStorage/sessionStorage).
   - Refresh token: HttpOnly cookie set by the backend; JS can never read it.
   - CSRF: the backend's double-submit token is fetched from GET /auth/csrf and
     sent as a header on the cookie-based endpoints (/auth/refresh, /auth/logout).
   - 401 on an API call => ONE shared refresh attempt, then the call is retried once.
   ========================================================================== */
import axios from 'axios';

const BASE_URL = import.meta.env.VITE_API_BASE_URL || '/api';
export const API_BASE_URL = BASE_URL;

let accessToken = null;
let handlers = { onRefreshed: () => {}, onAuthFailure: () => {} };

export const tokenStore = {
  get: () => accessToken,
  set: (t) => { accessToken = t || null; },
  clear: () => { accessToken = null; },
};

/** AuthContext registers these so every refresh (timer or 401-retry) keeps React state in sync. */
export function setSessionHandlers(h) { handlers = { ...handlers, ...h }; }

const api = axios.create({ baseURL: BASE_URL, withCredentials: true, headers: { 'Content-Type': 'application/json' } });
// Plain client with NO interceptors: used for auth endpoints so they can never trigger refresh loops.
const bare = axios.create({ baseURL: BASE_URL, withCredentials: true, headers: { 'Content-Type': 'application/json' } });

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/* ---------- CSRF ---------- */
let csrf = null;
async function getCsrf(force = false) {
  if (!csrf || force) csrf = (await bare.get('/auth/csrf')).data;
  return csrf;
}
async function csrfHeaders(force = false) {
  const c = await getCsrf(force);
  return { [c.headerName]: c.token };
}

/* ---------- single-flight session refresh ---------- */
let refreshPromise = null;

async function doRefresh(attempt = 0) {
  try {
    const { data } = await bare.post('/auth/refresh', null, { headers: await csrfHeaders(attempt > 0 && csrfStale) });
    csrfStale = false;
    accessToken = data.accessToken;
    handlers.onRefreshed(data);
    return data;
  } catch (err) {
    const status = err?.response?.status;
    if (status === 403 && attempt < 1) { csrfStale = true; csrf = null; return doRefresh(attempt + 1); } // stale CSRF token
    if (status === 409 && attempt < 2) { await sleep(400); return doRefresh(attempt + 1); }             // another tab is rotating
    throw err;
  }
}
let csrfStale = false;

/** Shared by app start-up, the proactive timer and the 401 interceptor. Never runs twice concurrently. */
export function refreshSession() {
  if (!refreshPromise) refreshPromise = doRefresh().finally(() => { refreshPromise = null; });
  return refreshPromise;
}

/* ---------- interceptors ---------- */
const AUTH_PATH = /^\/auth\/(login|register|refresh|logout|verify-email|resend-verification|forgot-password|reset-password|csrf)/;

api.interceptors.request.use((config) => {
  if (accessToken) config.headers.Authorization = `Bearer ${accessToken}`;
  return config;
});

api.interceptors.response.use(
  (res) => res,
  async (error) => {
    const { config, response } = error;
    if (response?.status === 401 && config && !config._retried && !AUTH_PATH.test(config.url || '')) {
      config._retried = true;
      try {
        await refreshSession();
        config.headers.Authorization = `Bearer ${accessToken}`;
        return api(config);
      } catch {
        tokenStore.clear();
        handlers.onAuthFailure();
      }
    }
    return Promise.reject(error);
  }
);

/* ---------- auth endpoints ---------- */
export const authApi = {
  login: (email, password, rememberMe = false) => bare.post('/auth/login', { email, password, rememberMe }).then((r) => r.data),
  register: (payload) => bare.post('/auth/register', payload).then((r) => r.data),
  logout: async () => {
    try { await bare.post('/auth/logout', null, { headers: await csrfHeaders() }); } finally { tokenStore.clear(); }
  },
  me: () => api.get('/auth/me').then((r) => r.data),
  providers: () => bare.get('/auth/providers').then((r) => r.data),
  // Signed-in user starts linking Google to THEIR account (server issues a single-use intent cookie).
  startGoogleLink: () => api.post('/auth/google/link/start').then((r) => r.data),
  verifyEmail: (token) => bare.post('/auth/verify-email', { token }).then((r) => r.data),
  resendVerification: (email) => bare.post('/auth/resend-verification', { email }).then((r) => r.data),
  forgotPassword: (email) => bare.post('/auth/forgot-password', { email }).then((r) => r.data),
  resetPassword: (payload) => bare.post('/auth/reset-password', payload).then((r) => r.data),
};

export default api;
