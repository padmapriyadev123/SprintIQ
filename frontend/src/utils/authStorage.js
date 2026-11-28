/* ==========================================================================
   SprintIQ - auth constants & input helpers.
   Users, passwords and sessions are NOT stored in the browser any more:
   accounts live in MongoDB (BCrypt), the access token lives in memory only
   (see src/api.js) and the refresh token is an HttpOnly cookie.
   ========================================================================== */

export const ROLES = [
  { id: 'ADMIN', label: 'Admin', description: 'Full workspace, user & system management' },
  { id: 'PRODUCT_OWNER', label: 'Product Owner', description: 'Backlog, priorities & product direction' },
  { id: 'SCRUM_MASTER', label: 'Scrum Master', description: 'Sprints, ceremonies & team coordination' },
  { id: 'DEVELOPER', label: 'Developer', description: 'Development tasks & delivery' },
  { id: 'TESTER', label: 'Tester', description: 'Testing, validation & quality' },
];

/** Roles a visitor may choose at public sign-up (ADMIN accounts are provisioned by an administrator). */
export const PUBLIC_ROLES = ROLES.filter((r) => r.id !== 'ADMIN');

export function isValidEmail(email) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email);
}

/** Mirrors the backend policy for instant feedback; the backend remains the authority. */
export function isStrongPassword(p) {
  return /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^\w\s]).{8,72}$/.test(p || '');
}
