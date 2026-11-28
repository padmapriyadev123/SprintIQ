import { useState } from 'react';
import { useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { API_BASE_URL, authApi } from '../api';

/** Settings card: link Google to the CURRENT, signed-in account (the only supported way to attach Google to an existing email account). */
export default function GoogleLinkCard() {
  const { currentUser } = useAuth();
  const state = useLocation().state;
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(state?.error || '');

  const link = async () => {
    setBusy(true); setError('');
    try {
      const { authorizationUrl } = await authApi.startGoogleLink();
      window.location.assign(authorizationUrl.startsWith('/api/') ? API_BASE_URL + authorizationUrl.slice(4) : authorizationUrl);
    } catch (e) {
      setError(e?.response?.data?.message || 'Could not start Google linking.');
      setBusy(false);
    }
  };

  return (
    <div className="card" style={{ marginTop: 16 }} aria-label="Google account">
      <h3 className="section-title">Google sign-in</h3>
      {state?.notice && <p role="status">{state.notice}</p>}
      {error && <div className="error-banner" role="alert"><span>{error}</span></div>}
      {currentUser?.googleLinked ? (
        <p className="muted">Your Google account is linked. You can sign in with Google or with your email and password.</p>
      ) : (
        <>
          <p className="muted">Link your Google account to sign in with one click. You will be asked to choose the Google account to link.</p>
          <button onClick={link} disabled={busy}>{busy ? 'Redirecting…' : 'Link Google account'}</button>
        </>
      )}
    </div>
  );
}
