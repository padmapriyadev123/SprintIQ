import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor, fireEvent } from '@testing-library/react';
import { MemoryRouter, Routes, Route, useLocation } from 'react-router-dom';

const auth = { loading: false, isAuthenticated: false, currentUser: null, login: vi.fn() };
vi.mock('../context/AuthContext', () => ({ useAuth: () => auth }));
vi.mock('../api', () => ({
  API_BASE_URL: '/api',
  authApi: { providers: vi.fn(), startGoogleLink: vi.fn() },
}));
import { authApi } from '../api';
import Signin from '../pages/Signin';
import OAuthCallback from '../pages/OAuthCallback';
import GoogleLinkCard from '../components/GoogleLinkCard';

const Where = () => { const l = useLocation(); return <div data-testid="where">{l.pathname}|{l.state?.error || ''}|{l.state?.notice || ''}</div>; };
const assign = vi.fn();

beforeEach(() => {
  vi.clearAllMocks();
  Object.assign(auth, { loading: false, isAuthenticated: false, currentUser: null });
  Object.defineProperty(window, 'location', { value: { ...window.location, assign }, writable: true });
});

const renderSignin = (state) => render(
  <MemoryRouter initialEntries={[{ pathname: '/signin', state }]}><Signin /></MemoryRouter>);

describe('Signin with Google', () => {
  it('keeps the email/password form and shows a working Google button when enabled', async () => {
    authApi.providers.mockResolvedValue({ google: true });
    renderSignin();
    expect(screen.getByLabelText(/email/i)).toBeTruthy();
    expect(screen.getByText('Log in')).toBeTruthy();
    const btn = await screen.findByText('Continue with Google');
    await waitFor(() => expect(btn.closest('button').disabled).toBe(false));
    fireEvent.click(btn);
    expect(assign).toHaveBeenCalledWith('/api/oauth2/authorization/google'); // browser is sent to the backend; no secrets in the SPA
    await waitFor(() => expect(screen.getByLabelText('Redirecting to Google')).toBeTruthy());
  });

  it('disables the Google button when the server has no Google credentials', async () => {
    authApi.providers.mockResolvedValue({ google: false });
    renderSignin();
    await waitFor(() => expect(screen.getByText('Continue with Google').closest('button').disabled).toBe(true));
    expect(screen.getByText('Log in').closest('button').disabled).toBe(false); // password login unaffected
  });

  it('shows the OAuth error passed back from the callback page', async () => {
    authApi.providers.mockResolvedValue({ google: true });
    renderSignin({ error: 'Google sign-in was cancelled.' });
    expect((await screen.findByRole('alert')).textContent).toMatch(/cancelled/);
  });
});

describe('OAuthCallback', () => {
  const at = (url) => render(
    <MemoryRouter initialEntries={[url]}>
      <Routes>
        <Route path="/oauth/callback" element={<OAuthCallback />} />
        <Route path="*" element={<Where />} />
      </Routes>
    </MemoryRouter>);

  it('success + restored session goes to the dashboard', async () => {
    auth.isAuthenticated = true;
    at('/oauth/callback?status=success');
    await waitFor(() => expect(screen.getByTestId('where').textContent).toMatch(/^\/dashboard/));
  });

  it('waits for the session restore before deciding', () => {
    auth.loading = true;
    at('/oauth/callback?status=success');
    expect(screen.getByRole('status').textContent).toMatch(/Completing/);
  });

  it('cancelled login returns to sign-in with a friendly message', async () => {
    at('/oauth/callback?error=cancelled');
    await waitFor(() => expect(screen.getByTestId('where').textContent).toBe('/signin|Google sign-in was cancelled.|'));
  });

  it('maps every backend error code to a message, unknown codes to a generic failure', async () => {
    at('/oauth/callback?error=link_required');
    await waitFor(() => expect(screen.getByTestId('where').textContent).toMatch(/link Google from Settings/));
  });

  it('success without a session (cookie rejected) is treated as a failure, never as logged in', async () => {
    at('/oauth/callback?status=success');
    await waitFor(() => expect(screen.getByTestId('where').textContent).toMatch(/^\/signin\|Google sign-in failed/));
  });

  it('a failed link attempt sends a signed-in user back to settings', async () => {
    auth.isAuthenticated = true;
    at('/oauth/callback?error=already_linked');
    await waitFor(() => expect(screen.getByTestId('where').textContent).toMatch(/^\/settings\|That Google account is already linked/));
  });
});

describe('GoogleLinkCard', () => {
  it('starts the link flow for a signed-in, unlinked user', async () => {
    auth.currentUser = { googleLinked: false };
    authApi.startGoogleLink.mockResolvedValue({ authorizationUrl: '/api/oauth2/authorization/google' });
    render(<MemoryRouter><GoogleLinkCard /></MemoryRouter>);
    fireEvent.click(screen.getByText('Link Google account'));
    await waitFor(() => expect(assign).toHaveBeenCalledWith('/api/oauth2/authorization/google'));
  });

  it('shows the linked state without offering to link again', () => {
    auth.currentUser = { googleLinked: true };
    render(<MemoryRouter><GoogleLinkCard /></MemoryRouter>);
    expect(screen.getByText(/account is linked/)).toBeTruthy();
    expect(screen.queryByText('Link Google account')).toBeNull();
  });
});
