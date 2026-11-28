import { useEffect } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

export const OAUTH_ERRORS = {
  cancelled: 'Google sign-in was cancelled.',
  unverified_email: 'Your Google email address is not verified, so it cannot be used to sign in.',
  account_disabled: 'This account has been disabled. Please contact an administrator.',
  link_required: 'An account with this email already exists. Sign in with your password, then link Google from Settings.',
  already_linked: 'That Google account is already linked to a different SprintIQ account.',
  oauth_failed: 'Google sign-in failed. Please try again.',
};

/**
 * Landing page after the backend finished the Google flow. The URL carries only a short status/error CODE - never a token.
 * The session itself arrives through the normal HttpOnly refresh cookie, which AuthProvider exchanges on start-up.
 */
export default function OAuthCallback() {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const { loading, isAuthenticated } = useAuth();
  const error = params.get('error');
  const status = params.get('status');

  useEffect(() => {
    if (loading) return;
    if (error) {
      const message = OAUTH_ERRORS[error] || OAUTH_ERRORS.oauth_failed;
      // A signed-in user whose account-link failed goes back to Settings; everyone else to the login page.
      if (isAuthenticated) navigate('/settings', { replace: true, state: { error: message } });
      else navigate('/signin', { replace: true, state: { error: message } });
    } else if (status === 'linked' && isAuthenticated) {
      navigate('/settings', { replace: true, state: { notice: 'Google account linked.' } });
    } else if (status === 'success' && isAuthenticated) {
      navigate('/dashboard', { replace: true });
    } else {
      navigate('/signin', { replace: true, state: { error: OAUTH_ERRORS.oauth_failed } });
    }
  }, [loading, isAuthenticated, error, status, navigate]);

  return (
    <div style={{ minHeight: '100vh', display: 'grid', placeItems: 'center' }} role="status" aria-live="polite">
      Completing sign-in…
    </div>
  );
}
