// Shared auth-page styles (extracted verbatim from Signin.jsx so the recovery pages match exactly).
export const AUTH_STYLES = `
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
.siqauth__field label { display: block; font-size: 13.5px; font-weight: 600; margin-bottom: 7px; color: var(--a-ink); }
.siqauth__field input[type='email'],
.siqauth__field input[type='password'],
.siqauth__field input[type='text'] {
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

.siqauth__meta-row { display: flex; align-items: center; justify-content: space-between; margin-bottom: 20px; }
.siqauth__checkbox { display: flex; align-items: center; gap: 8px; font-size: 13.5px; color: var(--a-ink-soft); }
.siqauth__checkbox input { accent-color: var(--a-pink-600); }
.siqauth__forgot { background: none; border: none; font-family: inherit; font-size: 13.5px; font-weight: 600; color: var(--a-pink-700); padding: 0; cursor: pointer; }
.siqauth__forgot:hover { text-decoration: underline; }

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
.siqauth__divider { display: flex; align-items: center; gap: 12px; margin: 18px 0; color: var(--a-gray-500, #6b7280); font-size: 13px; }
.siqauth__divider::before, .siqauth__divider::after { content: ''; flex: 1; height: 1px; background: var(--a-gray-200, #e5e7eb); }
.siqauth__google {
  width: 100%; min-height: 46px; padding: 11px; border-radius: 11px;
  border: 1px solid #dadce0; background: #fff; color: #3c4043;
  font-family: inherit; font-weight: 600; font-size: 15px; cursor: pointer;
  display: flex; align-items: center; justify-content: center; gap: 10px;
  transition: background 0.18s ease, box-shadow 0.18s ease, opacity 0.18s ease;
}
.siqauth__google:hover:not(:disabled) { background: #f8f9fa; box-shadow: var(--a-shadow-sm); }
.siqauth__google:disabled { opacity: 0.65; cursor: default; }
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
