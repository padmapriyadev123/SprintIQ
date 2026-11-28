import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

/* Roles must match the backend Role enum. ADMIN is intentionally absent: administrators are provisioned by an existing admin. */
const ROLES = [
  { id: 'PRODUCT_OWNER', label: 'Product Owner', description: 'Owns the backlog and priorities' },
  { id: 'SCRUM_MASTER', label: 'Scrum Master', description: 'Runs sprints and removes blockers' },
  { id: 'DEVELOPER', label: 'Developer', description: 'Builds and updates tasks' },
  { id: 'TESTER', label: 'Tester', description: 'Tests work and reports bugs' },
];

/* Client-side checks for fast feedback only. Spring Boot is the authority. */
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const PASSWORD_RE = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^\w\s]).{8,}$/;

const AUTH_STYLES = `
@import url('https://fonts.googleapis.com/css2?family=Space+Grotesk:wght@600;700&family=Inter:wght@400;500;600&display=swap');

.siqauth {
  --a-pink-950: #37101f;
  --a-pink-700: #c81e62;
  --a-pink-600: #e43575;
  --a-pink-500: #f0578c;
  --a-pink-300: #f9a8c7;
  --a-pink-100: #fde6ee;
  --a-pink-50:  #fff7fa;
  --a-white:    #ffffff;
  --a-ink:      #211118;
  --a-ink-soft: #6b5560;
  --a-line:     #f3d9e3;
  --a-shadow:   0 24px 48px -24px rgba(200, 30, 98, 0.35);
  --a-shadow-sm: 0 10px 24px -14px rgba(200, 30, 98, 0.28);
  --a-font-display: 'Space Grotesk', 'Segoe UI', sans-serif;
  --a-font-body: 'Inter', 'Segoe UI', sans-serif;
  min-height: 100vh;
  display: grid;
  grid-template-columns: 1fr 1fr;
  font-family: var(--a-font-body);
  color: var(--a-ink);
  background: var(--a-white);
}
.siqauth * { box-sizing: border-box; }
.siqauth a { color: inherit; text-decoration: none; }
.siqauth h1, .siqauth h2 { font-family: var(--a-font-display); margin: 0; letter-spacing: -0.01em; }
.siqauth ul { list-style: none; margin: 0; padding: 0; }
@media (max-width: 900px) { .siqauth { grid-template-columns: 1fr; } }

.siqauth__brand {
  position: relative;
  padding: 56px 48px;
  background: linear-gradient(160deg, var(--a-pink-950), var(--a-pink-700) 65%, var(--a-pink-600));
  color: var(--a-white);
  display: flex;
  flex-direction: column;
  justify-content: center;
  overflow: hidden;
}
@media (max-width: 900px) { .siqauth__brand { padding: 40px 28px; } }
.siqauth__brand::before {
  content: '';
  position: absolute;
  width: 420px; height: 420px;
  border-radius: 50%;
  background: rgba(255, 255, 255, 0.08);
  top: -200px; right: -140px;
}
.siqauth__logo {
  display: inline-flex;
  align-items: center;
  gap: 9px;
  font-family: var(--a-font-display);
  font-weight: 700;
  font-size: 19px;
  margin-bottom: 48px;
  position: relative;
  z-index: 1;
}
.siqauth__logo-mark {
  width: 28px; height: 28px;
  border-radius: 8px;
  background: rgba(255, 255, 255, 0.16);
  display: grid;
  place-items: center;
}
.siqauth__brand h1 {
  font-size: clamp(26px, 3vw, 34px);
  font-weight: 700;
  max-width: 13ch;
  position: relative;
  z-index: 1;
}
.siqauth__brand > p {
  margin: 16px 0 0;
  font-size: 15.5px;
  line-height: 1.6;
  opacity: 0.85;
  max-width: 40ch;
  position: relative;
  z-index: 1;
}
.siqauth__brand-list {
  margin-top: 36px;
  display: flex;
  flex-direction: column;
  gap: 14px;
  position: relative;
  z-index: 1;
}
.siqauth__brand-list li { display: flex; align-items: center; gap: 10px; font-size: 14px; opacity: 0.92; }
.siqauth__brand-dot { width: 7px; height: 7px; border-radius: 50%; background: var(--a-white); flex-shrink: 0; }

.siqauth__panel {
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 40px 24px;
  background: var(--a-pink-50);
}
.siqauth__card {
  width: 100%;
  max-width: 460px;
  background: var(--a-white);
  border: 1px solid var(--a-line);
  border-radius: 20px;
  padding: 40px 36px;
  box-shadow: var(--a-shadow);
}
@media (max-width: 520px) { .siqauth__card { padding: 28px 22px; } }
.siqauth__card h2 { font-size: 24px; font-weight: 700; }
.siqauth__sub { margin: 8px 0 28px; font-size: 14.5px; color: var(--a-ink-soft); }
.siqauth__field { margin-bottom: 18px; }
.siqauth__row { display: grid; grid-template-columns: 1fr 1fr; gap: 14px; }
@media (max-width: 520px) { .siqauth__row { grid-template-columns: 1fr; } }
.siqauth__field label { display: block; font-size: 13.5px; font-weight: 600; margin-bottom: 7px; color: var(--a-ink); }
.siqauth__field input[type='text'],
.siqauth__field input[type='email'],
.siqauth__field input[type='password'] {
  width: 100%;
  padding: 11px 13px;
  border-radius: 10px;
  border: 1px solid var(--a-line);
  font-family: inherit;
  font-size: 14.5px;
  color: var(--a-ink);
  background: var(--a-white);
  transition: border-color 0.18s ease, box-shadow 0.18s ease;
}
.siqauth__field input:focus { outline: none; border-color: var(--a-pink-600); box-shadow: 0 0 0 3px var(--a-pink-100); }
.siqauth__field input[aria-invalid='true'] { border-color: #e0435f; }
.siqauth__input-wrap { position: relative; }
.siqauth__input-wrap input { padding-right: 42px; }
.siqauth__eye {
  position: absolute;
  right: 6px; top: 50%;
  transform: translateY(-50%);
  width: 32px; height: 32px;
  border: none;
  background: transparent;
  color: var(--a-ink-soft);
  border-radius: 8px;
  display: grid;
  place-items: center;
  cursor: pointer;
}
.siqauth__eye:hover { color: var(--a-pink-700); background: var(--a-pink-100); }
.siqauth__error { display: block; margin-top: 6px; font-size: 12.5px; color: #d1264a; }
.siqauth__form-error {
  background: var(--a-pink-100);
  color: #a3184f;
  border: 1px solid var(--a-pink-300);
  border-radius: 10px;
  padding: 11px 14px;
  font-size: 13.5px;
  font-weight: 500;
  margin-bottom: 18px;
}
.siqauth__hint { font-size: 12.5px; color: var(--a-ink-soft); margin: -8px 0 18px; line-height: 1.5; }

.siqauth__roles { display: grid; grid-template-columns: repeat(3, 1fr); gap: 8px; }
@media (max-width: 520px) { .siqauth__roles { grid-template-columns: repeat(2, 1fr); } }
.siqauth__role {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 6px;
  padding: 12px 6px;
  border-radius: 12px;
  border: 1px solid var(--a-line);
  background: var(--a-white);
  color: var(--a-ink-soft);
  font-family: inherit;
  font-size: 12px;
  font-weight: 600;
  text-align: center;
  cursor: pointer;
  transition: border-color 0.18s ease, background 0.18s ease, color 0.18s ease, transform 0.15s ease;
}
.siqauth__role:hover { border-color: var(--a-pink-300); transform: translateY(-1px); }
.siqauth__role--active { border-color: var(--a-pink-600); background: var(--a-pink-50); color: var(--a-pink-700); }
.siqauth__role-icon {
  width: 30px; height: 30px;
  border-radius: 9px;
  background: var(--a-pink-100);
  color: var(--a-pink-700);
  display: grid;
  place-items: center;
}
.siqauth__role--active .siqauth__role-icon { background: var(--a-pink-600); color: var(--a-white); }

.siqauth__submit {
  width: 100%;
  padding: 13px;
  border-radius: 11px;
  border: none;
  background: var(--a-pink-600);
  color: var(--a-white);
  font-family: inherit;
  font-weight: 600;
  font-size: 15px;
  box-shadow: var(--a-shadow-sm);
  transition: transform 0.18s ease, box-shadow 0.18s ease, background 0.18s ease, opacity 0.18s ease;
  display: flex;
  align-items: center;
  justify-content: center;
  min-height: 46px;
  cursor: pointer;
}
.siqauth__submit:hover:not(:disabled) { transform: translateY(-1px); box-shadow: var(--a-shadow); background: var(--a-pink-700); }
.siqauth__submit:disabled { opacity: 0.75; cursor: default; }
.siqauth__spinner {
  width: 18px; height: 18px;
  border-radius: 50%;
  border: 2.5px solid rgba(255, 255, 255, 0.4);
  border-top-color: var(--a-white);
  animation: siqauthSpin 0.7s linear infinite;
}
@keyframes siqauthSpin { to { transform: rotate(360deg); } }
.siqauth__switch { margin: 22px 0 0; text-align: center; font-size: 13.5px; color: var(--a-ink-soft); }
.siqauth__switch a { color: var(--a-pink-700); font-weight: 600; }
.siqauth__switch a:hover { text-decoration: underline; }

@media (prefers-reduced-motion: reduce) {
  .siqauth *, .siqauth *::before, .siqauth *::after {
    animation-duration: 0.001ms !important;
    transition-duration: 0.001ms !important;
  }
}
`;

const RoleIcon = {
  PRODUCT_OWNER: (p) => (
    <svg viewBox="0 0 24 24" width="18" height="18" fill="none" {...p}>
      <circle cx="12" cy="12" r="8.2" stroke="currentColor" strokeWidth="1.7" />
      <path d="M14.8 9.2L13 13l-3.8 1.8L11 11l3.8-1.8Z" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" />
    </svg>
  ),
  SCRUM_MASTER: (p) => (
    <svg viewBox="0 0 24 24" width="18" height="18" fill="none" {...p}>
      <path d="M4.5 12a7.5 7.5 0 0 1 12.7-5.4M19.5 12a7.5 7.5 0 0 1-12.7 5.4" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
      <path d="M17.2 3.8v3.3h-3.3M6.8 20.2v-3.3h3.3" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  ),
  DEVELOPER: (p) => (
    <svg viewBox="0 0 24 24" width="18" height="18" fill="none" {...p}>
      <path d="M9 8L4.5 12 9 16M15 8l4.5 4-4.5 4" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  ),
  TESTER: (p) => (
    <svg viewBox="0 0 24 24" width="18" height="18" fill="none" {...p}>
      <circle cx="12" cy="12" r="8.2" stroke="currentColor" strokeWidth="1.7" />
      <path d="M8.5 12.3l2.3 2.3 4.7-5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  ),
};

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

const INITIAL_FORM = { name: '', email: '', password: '', confirmPassword: '', role: 'DEVELOPER' };

export default function Signup() {
  const navigate = useNavigate();
  const { register } = useAuth();
  const [form, setForm] = useState(INITIAL_FORM);
  const [errors, setErrors] = useState({});
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState('');

  const update = (field) => (e) => {
    const { value } = e.target;
    setForm((f) => ({ ...f, [field]: value }));
    setErrors((er) => ({ ...er, [field]: undefined }));
    setFormError('');
  };

  const validate = () => {
    const er = {};
    if (form.name.trim().length < 2) er.name = 'Enter your full name.';
    if (!EMAIL_RE.test(form.email.trim())) er.email = 'Enter a valid email address.';
    if (!PASSWORD_RE.test(form.password))
      er.password = 'Use 8+ characters with upper and lower case, a number and a symbol.';
    if (form.confirmPassword !== form.password) er.confirmPassword = 'Passwords do not match.';
    setErrors(er);
    return Object.keys(er).length === 0;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!validate()) return;

    setSubmitting(true);
    setFormError('');
    try {
      // POST /api/auth/register -> Spring Boot -> BCrypt -> MongoDB
      const res = await register({
        name: form.name.trim(),
        email: form.email.trim().toLowerCase(),
        password: form.password,
        confirmPassword: form.confirmPassword,
        role: form.role,
      });
      // Registration does not log you in. Sign in with the new account.
      navigate('/signin', { replace: true, state: { notice: res?.message } });
    } catch (err) {
      setFormError(
        err?.response?.data?.message ||
          (err?.response
            ? 'Could not create your account. Check your details and try again.'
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
          <h1>Bring your team into one workspace.</h1>
          <p>Projects, backlogs, sprints, and tasks — planned, tracked, and delivered in one place.</p>
          <ul className="siqauth__brand-list">
            <li><span className="siqauth__brand-dot" />Plan sprints and manage your backlog</li>
            <li><span className="siqauth__brand-dot" />Track progress on a live Agile board</li>
            <li><span className="siqauth__brand-dot" />See velocity and burndown at a glance</li>
          </ul>
        </div>

        <div className="siqauth__panel">
          <div className="siqauth__card">
            <h2>Create your account</h2>
            <p className="siqauth__sub">Start planning your next sprint in minutes.</p>

            <form onSubmit={handleSubmit} noValidate>
              <div className="siqauth__field">
                <label htmlFor="name">Full name</label>
                <input
                  id="name"
                  type="text"
                  autoComplete="name"
                  value={form.name}
                  onChange={update('name')}
                  aria-invalid={!!errors.name}
                  aria-describedby={errors.name ? 'name-error' : undefined}
                />
                {errors.name && <span className="siqauth__error" id="name-error">{errors.name}</span>}
              </div>

              <div className="siqauth__field">
                <label htmlFor="email">Work email</label>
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

              <div className="siqauth__row">
                <div className="siqauth__field">
                  <label htmlFor="password">Password</label>
                  <div className="siqauth__input-wrap">
                    <input
                      id="password"
                      type={showPassword ? 'text' : 'password'}
                      autoComplete="new-password"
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

                <div className="siqauth__field">
                  <label htmlFor="confirmPassword">Confirm password</label>
                  <div className="siqauth__input-wrap">
                    <input
                      id="confirmPassword"
                      type={showConfirm ? 'text' : 'password'}
                      autoComplete="new-password"
                      value={form.confirmPassword}
                      onChange={update('confirmPassword')}
                      aria-invalid={!!errors.confirmPassword}
                      aria-describedby={errors.confirmPassword ? 'confirm-error' : undefined}
                    />
                    <button
                      type="button"
                      className="siqauth__eye"
                      onClick={() => setShowConfirm((v) => !v)}
                      aria-label={showConfirm ? 'Hide password' : 'Show password'}
                    >
                      {showConfirm ? <EyeOffIcon /> : <EyeIcon />}
                    </button>
                  </div>
                  {errors.confirmPassword && (
                    <span className="siqauth__error" id="confirm-error">{errors.confirmPassword}</span>
                  )}
                </div>
              </div>

              <div className="siqauth__field">
                <label>Your role</label>
                <div className="siqauth__roles">
                  {ROLES.map((r) => {
                    const RIcon = RoleIcon[r.id];
                    const active = form.role === r.id;
                    return (
                      <button
                        type="button"
                        key={r.id}
                        className={`siqauth__role${active ? ' siqauth__role--active' : ''}`}
                        onClick={() => setForm((f) => ({ ...f, role: r.id }))}
                        aria-pressed={active}
                        title={r.description}
                      >
                        <span className="siqauth__role-icon"><RIcon /></span>
                        <span className="siqauth__role-label">{r.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {formError && <div className="siqauth__form-error" role="alert">{formError}</div>}

              <button type="submit" className="siqauth__submit" disabled={submitting}>
                {submitting ? <span className="siqauth__spinner" aria-label="Creating account" /> : 'Create account'}
              </button>
            </form>

            <p className="siqauth__switch">
              Already have an account? <Link to="/signin">Log in</Link>
            </p>
          </div>
        </div>
      </div>
    </>
  );
}