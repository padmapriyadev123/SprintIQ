import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { API_BASE_URL, authApi } from '../api';
import { AUTH_STYLES } from './authStyles';

/* Client-side check for fast feedback only. Spring Boot is the authority. */
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;


const EyeIcon = (p) => (
  <svg viewBox="0 0 24 24" width="18" height="18" fill="none" {...p}>
    <path d="M2 12s3.8-7 10-7 10 7 10 7-3.8 7-10 7-10-7-10-7Z" stroke="currentColor" strokeWidth="1.6" />
    <circle cx="12" cy="12" r="3" stroke="currentColor" strokeWidth="1.6" />
  </svg>
);
const EyeOffIcon = (p) => (
  <svg viewBox="0 0 24 24" width="18" height="18" fill="none" {...p}>
    <path
      d="M3 3l18 18M10.6 10.6a3 3 0 0 0 4.2 4.2M9.9 5.1A10.9 10.9 0 0 1 12 5c6.2 0 10 7 10 7a13.4 13.4 0 0 1-3.2 4.1M6.2 6.6C4 8.1 2 12 2 12s3.8 7 10 7c1.3 0 2.5-.2 3.6-.6"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
    />
  </svg>
);

const INITIAL_FORM = { email: '', password: '' };

export default function Signin() {
  const navigate = useNavigate();
  const { login } = useAuth();
  const location = useLocation();
  const notice = location.state?.notice;
  const [form, setForm] = useState(INITIAL_FORM);
  const [errors, setErrors] = useState({});
  const [showPassword, setShowPassword] = useState(false);
  const [remember, setRemember] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState(location.state?.error || '');
  const [googleEnabled, setGoogleEnabled] = useState(null); // null = still checking
  const [googleBusy, setGoogleBusy] = useState(false);

  useEffect(() => {
    let alive = true;
    authApi.providers().then((p) => alive && setGoogleEnabled(!!p.google)).catch(() => alive && setGoogleEnabled(false));
    const reset = (e) => { if (e.persisted) setGoogleBusy(false); }; // back button from Google's page (bfcache)
    window.addEventListener('pageshow', reset);
    return () => { alive = false; window.removeEventListener('pageshow', reset); };
  }, []);

  const continueWithGoogle = () => {
    setGoogleBusy(true);
    setFormError('');
    // Full-page redirect: the backend runs the OAuth2 authorization-code flow and returns here via /oauth/callback.
    window.location.assign(`${API_BASE_URL}/oauth2/authorization/google`);
  };

  const update = (field) => (e) => {
    const { value } = e.target;
    setForm((f) => ({ ...f, [field]: value }));
    setErrors((er) => ({ ...er, [field]: undefined }));
    setFormError('');
  };

  const validate = () => {
    const er = {};
    if (!EMAIL_RE.test(form.email.trim())) er.email = 'Enter a valid email address.';
    if (!form.password) er.password = 'Enter your password.';
    setErrors(er);
    return Object.keys(er).length === 0;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!validate()) return;

    setSubmitting(true);
    setFormError('');
    try {
      await login(form.email.trim(), form.password, remember);
      navigate('/dashboard', { replace: true });
    } catch (err) {
      setFormError(
        err?.response?.data?.message ||
          (err?.response
            ? 'Invalid email or password.'
            : 'Cannot reach the server. Please try again.')
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <>
      <style>{AUTH_STYLES}</style>
      <div className="siqauth">
        <div className="siqauth__brand">
          <Link to="/" className="siqauth__logo">
            <span className="siqauth__logo-mark">
              <svg viewBox="0 0 24 24" width="16" height="16" fill="none">
                <path d="M4 15L10 5L14 11L20 4" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
                <circle cx="20" cy="4" r="2" fill="currentColor" />
              </svg>
            </span>
            SprintIQ
          </Link>
          <h1>Pick up right where you left off.</h1>
          <p>Your boards, sprints, and backlog are exactly where you left them.</p>
          <ul className="siqauth__brand-list">
            <li><span className="siqauth__brand-dot" />Live Kanban board for daily standups</li>
            <li><span className="siqauth__brand-dot" />Sprint velocity and burndown charts</li>
            <li><span className="siqauth__brand-dot" />One workspace for all five team roles</li>
          </ul>
        </div>

        <div className="siqauth__panel">
          <div className="siqauth__card">
            <h2>Welcome back</h2>
            <p className="siqauth__sub">Log in to continue to your workspace.</p>

            <form onSubmit={handleSubmit} noValidate>
              <div className="siqauth__field">
                <label htmlFor="email">Email</label>
                <input
                  id="email"
                  type="email"
                  autoComplete="email"
                  value={form.email}
                  onChange={update('email')}
                  aria-invalid={!!errors.email}
                  aria-describedby={errors.email ? 'email-error' : undefined}
                />
                {errors.email && <span className="siqauth__error" id="email-error">{errors.email}</span>}
              </div>

              <div className="siqauth__field">
                <label htmlFor="password">Password</label>
                <div className="siqauth__input-wrap">
                  <input
                    id="password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="current-password"
                    value={form.password}
                    onChange={update('password')}
                    aria-invalid={!!errors.password}
                    aria-describedby={errors.password ? 'password-error' : undefined}
                  />
                  <button
                    type="button"
                    className="siqauth__eye"
                    onClick={() => setShowPassword((v) => !v)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                  >
                    {showPassword ? <EyeOffIcon /> : <EyeIcon />}
                  </button>
                </div>
                {errors.password && <span className="siqauth__error" id="password-error">{errors.password}</span>}
              </div>

              <div className="siqauth__meta-row">
                <label className="siqauth__checkbox">
                  <input type="checkbox" checked={remember} onChange={(e) => setRemember(e.target.checked)} />
                  Remember me
                </label>
                <Link to="/forgot-password" className="siqauth__forgot" style={{ color: 'var(--a-pink-700)' }}>
                  Forgot password?
                </Link>
              </div>
              {notice && <p className="siqauth__hint" role="status">{notice}</p>}

              {formError && <div className="siqauth__form-error" role="alert">{formError}</div>}

              <button type="submit" className="siqauth__submit" disabled={submitting}>
                {submitting ? <span className="siqauth__spinner" aria-label="Logging in" /> : 'Log in'}
              </button>
            </form>

            <div className="siqauth__divider" aria-hidden="true">or</div>
            <button
              type="button"
              className="siqauth__google"
              onClick={continueWithGoogle}
              disabled={googleBusy || submitting || googleEnabled !== true}
              title={googleEnabled === false ? 'Google sign-in is not configured on this server' : undefined}
            >
              {googleBusy ? (
                <span className="siqauth__spinner" style={{ borderColor: '#9aa0a6', borderTopColor: '#3c4043' }} aria-label="Redirecting to Google" />
              ) : (
                <>
                  <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true">
                    <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
                    <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
                    <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
                    <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
                  </svg>
                  Continue with Google
                </>
              )}
            </button>

            <p className="siqauth__switch">
              Don&rsquo;t have an account? <Link to="/signup">Create one</Link>
            </p>
          </div>
        </div>
      </div>
    </>
  );
}