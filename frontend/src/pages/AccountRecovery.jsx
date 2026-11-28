import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { authApi } from '../api';
import { AUTH_STYLES } from './authStyles';
import { isStrongPassword, isValidEmail } from '../utils/authStorage';

/* Forgot password, Reset password and Verify email. Same layout/classes as Signin/Signup. */

const msgOf = (err, fallback) =>
  err?.response?.data?.message || (err?.response ? fallback : 'Cannot reach the server. Please try again.');

function Shell({ title, sub, children, footer }) {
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
          <h1>Your workspace, secured.</h1>
          <p>Projects, backlogs, sprints, and tasks — planned, tracked, and delivered in one place.</p>
        </div>
        <div className="siqauth__panel">
          <div className="siqauth__card">
            <h2>{title}</h2>
            <p className="siqauth__sub">{sub}</p>
            {children}
            {footer && <p className="siqauth__switch">{footer}</p>}
          </div>
        </div>
      </div>
    </>
  );
}

export function ForgotPassword() {
  const [email, setEmail] = useState('');
  const [error, setError] = useState('');
  const [done, setDone] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    if (!isValidEmail(email.trim())) return setError('Enter a valid email address.');
    setBusy(true); setError('');
    try {
      const res = await authApi.forgotPassword(email.trim());
      setDone(res.message);
    } catch (err) {
      setError(msgOf(err, 'Could not process your request.'));
    } finally { setBusy(false); }
  };

  return (
    <Shell title="Forgot your password?" sub="Enter your email and we'll send you a reset link."
      footer={<Link to="/signin">Back to log in</Link>}>
      {done ? (
        <p className="siqauth__hint" role="status" style={{ margin: 0 }}>{done}</p>
      ) : (
        <form onSubmit={submit} noValidate>
          <div className="siqauth__field">
            <label htmlFor="fp-email">Email</label>
            <input id="fp-email" type="email" autoComplete="email" value={email}
              onChange={(e) => { setEmail(e.target.value); setError(''); }} />
          </div>
          {error && <div className="siqauth__form-error" role="alert">{error}</div>}
          <button type="submit" className="siqauth__submit" disabled={busy}>
            {busy ? <span className="siqauth__spinner" aria-label="Sending" /> : 'Send reset link'}
          </button>
        </form>
      )}
    </Shell>
  );
}

export function ResetPassword() {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const token = params.get('token') || '';
  const [form, setForm] = useState({ password: '', confirmPassword: '' });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    if (!token) return setError('This reset link is invalid. Please request a new one.');
    if (!isStrongPassword(form.password)) return setError('Use 8+ characters with upper and lower case, a number and a symbol.');
    if (form.password !== form.confirmPassword) return setError('Passwords do not match.');
    setBusy(true); setError('');
    try {
      const res = await authApi.resetPassword({ token, ...form });
      navigate('/signin', { replace: true, state: { notice: res.message } });
    } catch (err) {
      setError(msgOf(err, 'Could not reset your password.'));
    } finally { setBusy(false); }
  };

  const set = (k) => (e) => { setForm((f) => ({ ...f, [k]: e.target.value })); setError(''); };

  return (
    <Shell title="Choose a new password" sub="Pick a strong password you haven't used before."
      footer={<Link to="/forgot-password">Request a new link</Link>}>
      <form onSubmit={submit} noValidate>
        <div className="siqauth__field">
          <label htmlFor="rp-pass">New password</label>
          <input id="rp-pass" type="password" autoComplete="new-password" value={form.password} onChange={set('password')} />
        </div>
        <div className="siqauth__field">
          <label htmlFor="rp-confirm">Confirm password</label>
          <input id="rp-confirm" type="password" autoComplete="new-password" value={form.confirmPassword} onChange={set('confirmPassword')} />
        </div>
        {error && <div className="siqauth__form-error" role="alert">{error}</div>}
        <button type="submit" className="siqauth__submit" disabled={busy}>
          {busy ? <span className="siqauth__spinner" aria-label="Saving" /> : 'Reset password'}
        </button>
      </form>
    </Shell>
  );
}

export function VerifyEmail() {
  const [params] = useSearchParams();
  const token = params.get('token') || '';
  const [state, setState] = useState(token ? 'working' : 'error');
  const [message, setMessage] = useState(token ? '' : 'This verification link is invalid.');
  const started = useRef(false); // the token is single-use: never submit it twice (React StrictMode)

  useEffect(() => {
    if (!token || started.current) return;
    started.current = true;
    authApi.verifyEmail(token)
      .then((r) => { setState('ok'); setMessage(r.message); })
      .catch((err) => { setState('error'); setMessage(msgOf(err, 'Verification failed.')); });
  }, [token]);

  return (
    <Shell title="Email verification"
      sub={state === 'working' ? 'Verifying your email address…' : ''}
      footer={<Link to="/signin">Go to log in</Link>}>
      {state !== 'working' && (
        <div className={state === 'ok' ? 'siqauth__hint' : 'siqauth__form-error'} role="status" style={state === 'ok' ? { margin: 0 } : undefined}>
          {message}
        </div>
      )}
    </Shell>
  );
}
