import React from 'react';
import { describe, it, expect, beforeEach, vi } from 'vitest';
import axios from 'axios';
import { render, screen, waitFor, act } from '@testing-library/react';

// Fake network layer shared by every axios instance created after this point.
let calls;
let routes;
const reply = (config, status, data) => {
  const res = { status, statusText: String(status), data, headers: {}, config, request: {} };
  return status >= 200 && status < 300 ? Promise.resolve(res)
    : Promise.reject(Object.assign(new Error('HTTP ' + status), { config, response: res, isAxiosError: true }));
};
axios.defaults.adapter = (config) => {
  const key = `${config.method.toUpperCase()} ${config.url}`;
  calls.push({ key, headers: { ...config.headers.toJSON?.() ?? config.headers } });
  const handler = routes[key];
  return handler ? handler(config) : reply(config, 404, { message: 'no route ' + key });
};

const session = (token = 'ACCESS-1') => ({
  accessToken: token, tokenType: 'Bearer', expiresIn: 600,
  user: { id: 'u1', name: 'Test User', email: 't@x.com', role: 'DEVELOPER' },
});

beforeEach(async () => {
  calls = [];
  routes = {
    'GET /auth/csrf': (c) => reply(c, 200, { token: 'CSRF-TOKEN', headerName: 'X-XSRF-TOKEN' }),
  };
  localStorage.clear();
  vi.resetModules();
});

describe('api client', () => {
  it('shares ONE refresh request between concurrent callers and keeps the token in memory only', async () => {
    routes['POST /auth/refresh'] = (c) => reply(c, 200, session());
    const { refreshSession, tokenStore } = await import('../api');
    await Promise.all([refreshSession(), refreshSession(), refreshSession()]);
    expect(calls.filter((c) => c.key === 'POST /auth/refresh')).toHaveLength(1);
    expect(tokenStore.get()).toBe('ACCESS-1');
    expect(localStorage.length).toBe(0);
    const refreshCall = calls.find((c) => c.key === 'POST /auth/refresh');
    expect(refreshCall.headers['X-XSRF-TOKEN']).toBe('CSRF-TOKEN');
  });

  it('refreshes once on 401 and retries the original request with the new token', async () => {
    let first = true;
    routes['GET /projects'] = (c) => {
      if (first) { first = false; return reply(c, 401, { message: 'Authentication required.' }); }
      return reply(c, 200, [{ id: 'p1' }]);
    };
    routes['POST /auth/refresh'] = (c) => reply(c, 200, session('ACCESS-2'));
    const { default: api, tokenStore } = await import('../api');
    tokenStore.set('EXPIRED');
    const res = await api.get('/projects');
    expect(res.data).toEqual([{ id: 'p1' }]);
    const retry = calls.filter((c) => c.key === 'GET /projects')[1];
    expect(retry.headers.Authorization).toBe('Bearer ACCESS-2');
  });

  it('clears the session and notifies the app when refresh fails', async () => {
    routes['GET /projects'] = (c) => reply(c, 401, {});
    routes['POST /auth/refresh'] = (c) => reply(c, 401, { message: 'Session expired.' });
    const { default: api, tokenStore, setSessionHandlers } = await import('../api');
    const onAuthFailure = vi.fn();
    setSessionHandlers({ onAuthFailure });
    tokenStore.set('EXPIRED');
    await expect(api.get('/projects')).rejects.toBeTruthy();
    expect(tokenStore.get()).toBeNull();
    expect(onAuthFailure).toHaveBeenCalledTimes(1);
  });

  it('sends the CSRF header on logout and drops the in-memory token', async () => {
    routes['POST /auth/logout'] = (c) => reply(c, 200, { message: 'Signed out.' });
    const { authApi, tokenStore } = await import('../api');
    tokenStore.set('ACCESS-1');
    await authApi.logout();
    expect(calls.find((c) => c.key === 'POST /auth/logout').headers['X-XSRF-TOKEN']).toBe('CSRF-TOKEN');
    expect(tokenStore.get()).toBeNull();
  });

  it('does not try to refresh when login itself returns 401', async () => {
    routes['POST /auth/login'] = (c) => reply(c, 401, { message: 'Invalid email or password.' });
    const { authApi } = await import('../api');
    await expect(authApi.login('a@b.com', 'x')).rejects.toBeTruthy();
    expect(calls.some((c) => c.key === 'POST /auth/refresh')).toBe(false);
  });
});

describe('AuthContext', () => {
  const Probe = ({ useAuth }) => {
    const { currentUser, loading, isAuthenticated } = useAuth();
    return <div>{loading ? 'loading' : isAuthenticated ? `in:${currentUser.name}:${currentUser.role}` : 'out'}</div>;
  };

  it('restores a session from the refresh cookie on start-up (no localStorage involved)', async () => {
    routes['POST /auth/refresh'] = (c) => reply(c, 200, session());
    const { AuthProvider, useAuth } = await import('../context/AuthContext');
    render(<AuthProvider><Probe useAuth={useAuth} /></AuthProvider>);
    await waitFor(() => expect(screen.getByText('in:Test User:DEVELOPER')).toBeTruthy());
    expect(localStorage.length).toBe(0);
  });

  it('shows logged-out state when there is no valid session', async () => {
    routes['POST /auth/refresh'] = (c) => reply(c, 401, { message: 'Session expired.' });
    const { AuthProvider, useAuth } = await import('../context/AuthContext');
    render(<AuthProvider><Probe useAuth={useAuth} /></AuthProvider>);
    await waitFor(() => expect(screen.getByText('out')).toBeTruthy());
  });

  it('login authenticates through the backend and logout ends the session', async () => {
    routes['POST /auth/refresh'] = (c) => reply(c, 401, {});
    routes['POST /auth/login'] = (c) => reply(c, 200, session('ACCESS-9'));
    routes['POST /auth/logout'] = (c) => reply(c, 200, { message: 'Signed out.' });
    const { AuthProvider, useAuth } = await import('../context/AuthContext');
    let ctx;
    const Grab = () => { ctx = useAuth(); return <Probe useAuth={useAuth} />; };
    render(<AuthProvider><Grab /></AuthProvider>);
    await waitFor(() => screen.getByText('out'));
    await act(async () => { await ctx.login('t@x.com', 'Pass1234!', true); });
    expect(screen.getByText('in:Test User:DEVELOPER')).toBeTruthy();
    expect(localStorage.length).toBe(0);
    await act(async () => { await ctx.logout(); });
    expect(screen.getByText('out')).toBeTruthy();
  });
});
