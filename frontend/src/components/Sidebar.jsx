import { useState, useRef } from "react";
import { NAV, ROLE_PERMISSIONS } from "../constants";

/* ---------- Icons (inline SVG) ---------- */
function NavIcon({ name }) {
  const p = {
    width: 18, height: 18, viewBox: "0 0 24 24",
    fill: "none", stroke: "currentColor", strokeWidth: 2,
    strokeLinecap: "round", strokeLinejoin: "round", "aria-hidden": true,
  };
  switch (name) {
    case "dashboard": return <svg {...p}><rect x="3" y="3" width="7.5" height="9" rx="2"/><rect x="13.5" y="3" width="7.5" height="5.5" rx="2"/><rect x="13.5" y="12" width="7.5" height="9" rx="2"/><rect x="3" y="15.5" width="7.5" height="5.5" rx="2"/></svg>;
    case "backlog": return <svg {...p}><path d="M4 6h16 M4 12h16 M4 18h10"/><circle cx="20" cy="18" r="1.4" fill="currentColor" stroke="none"/></svg>;
    case "board": return <svg {...p}><rect x="5" y="4.5" width="14" height="17" rx="2.5"/><rect x="9" y="2.5" width="6" height="4" rx="1.3"/><path d="M9 12.5l2 2 4-4.5 M9 18h6"/></svg>;
    case "projects": return <svg {...p}><path d="M3 7.5A2.5 2.5 0 0 1 5.5 5H9l2 2.5h7.5A2.5 2.5 0 0 1 21 10v7.5a2.5 2.5 0 0 1-2.5 2.5h-13A2.5 2.5 0 0 1 3 17.5v-10z"/></svg>;
    case "sprints": return <svg {...p}><path d="M13 2.5L4.5 13.5H11l-1 8 8.5-11H12l1-8z"/></svg>;
    case "calendar": return <svg {...p}><rect x="3.5" y="5" width="17" height="16" rx="2.3"/><path d="M3.5 10h17 M8 3v4 M16 3v4"/></svg>;
    case "analytics": return <svg {...p}><path d="M6 20v-6 M12 20V5 M18 20v-10 M3 20h18"/></svg>;
    case "team": return <svg {...p}><circle cx="9" cy="8" r="3.2"/><path d="M3 20c0-3.3 2.7-6 6-6s6 2.7 6 6"/><circle cx="17" cy="9" r="2.4"/><path d="M16.5 14.2c2.9.2 5 2.4 5 5.3"/></svg>;
    case "reports": return <svg {...p}><path d="M7 3.5h7l4 4V20a1.5 1.5 0 0 1-1.5 1.5h-9A1.5 1.5 0 0 1 6 20V5A1.5 1.5 0 0 1 7 3.5z"/><path d="M14 3.5V8h4 M9 12.5h6 M9 16h6"/></svg>;
    case "notifications": return <svg {...p}><path d="M6 9a6 6 0 0 1 12 0c0 6 2.5 7.5 2.5 7.5h-17S6 15 6 9z"/><path d="M10 20a2 2 0 0 0 4 0"/></svg>;
    case "settings": return <svg {...p}><circle cx="12" cy="12" r="3"/><path d="M19.4 13.5a7.5 7.5 0 0 0 0-3l2-1.5-2-3.5-2.4 1a7.6 7.6 0 0 0-2.6-1.5L14 2h-4l-.4 2.5a7.6 7.6 0 0 0-2.6 1.5l-2.4-1-2 3.5 2 1.5a7.5 7.5 0 0 0 0 3l-2 1.5 2 3.5 2.4-1a7.6 7.6 0 0 0 2.6 1.5L10 22h4l.4-2.5a7.6 7.6 0 0 0 2.6-1.5l2.4 1 2-3.5-2-1.5z"/></svg>;
    default: return null;
  }
}

function RoleIcon({ role, size = 16 }) {
  const p = {
    width: size, height: size, viewBox: "0 0 24 24",
    fill: "none", stroke: "currentColor", strokeWidth: 2,
    strokeLinecap: "round", strokeLinejoin: "round", "aria-hidden": true,
  };
  switch (role) {
    case "ADMIN":
      return <svg {...p}><path d="M12 3l7 3v5c0 4.5-3 8-7 10-4-2-7-5.5-7-10V6l7-3z"/><path d="M9 12l2 2 4-4"/></svg>;
    case "PRODUCT_OWNER":
      return <svg {...p}><rect x="3" y="7" width="18" height="13" rx="2"/><path d="M9 7V5a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2v2 M3 13h18"/></svg>;
    case "SCRUM_MASTER":
      return <svg {...p}><circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1.4" fill="currentColor" stroke="none"/></svg>;
    case "DEVELOPER":
      return <svg {...p}><path d="M8 7l-5 5 5 5 M16 7l5 5-5 5 M14 4l-4 16"/></svg>;
    case "TESTER":
      return <svg {...p}><path d="M12 3l2.4 1.8 3-.2 1 2.8 2.4 1.8-.9 2.9.9 2.9-2.4 1.8-1 2.8-3-.2L12 21l-2.4-1.8-3 .2-1-2.8L3.2 14.8l.9-2.9-.9-2.9 2.4-1.8 1-2.8 3 .2z"/><path d="M9 12l2 2 4-4"/></svg>;
    default:
      return <svg {...p}><circle cx="12" cy="8" r="3.5"/><path d="M5 20c0-3.9 3.1-7 7-7s7 3.1 7 7"/></svg>;
  }
}

function ThemeIcon({ theme }) {
  const p = { width: 12, height: 12, viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: 2.4, strokeLinecap: "round", strokeLinejoin: "round", "aria-hidden": true };
  return theme === "dark"
    ? <svg {...p}><path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z"/></svg>
    : <svg {...p}><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg>;
}

function LogoutIcon() {
  return <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><path d="M16 17l5-5-5-5"/><path d="M21 12H9"/></svg>;
}

function CameraIcon() {
  return <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13.5" r="3.5"/></svg>;
}

// "Product Owner", "product-owner", "PRODUCT_OWNER" -> "PRODUCT_OWNER"
const normalizeRole = (role) =>
  typeof role === "string" ? role.trim().toUpperCase().replace(/[\s-]+/g, "_") : "";
const roleLabel = (role) => (role ? role.replace(/_/g, " ") : "USER");

// The five roles SprintIQ supports. Selecting one is display-only (no permission change).
const ROLES = ["ADMIN", "PRODUCT_OWNER", "SCRUM_MASTER", "DEVELOPER", "TESTER"];

// Badge text. The badge CSS uppercases it, so it looks the same as before.
const ROLE_LABELS = {
  ADMIN: "Admin",
  PRODUCT_OWNER: "Product Owner",
  SCRUM_MASTER: "Scrum Master",
  DEVELOPER: "Developer",
  TESTER: "Tester",
};

/* ---------- Profile photo helpers ---------- */
const PHOTO_KEY_PREFIX = "sprintiq_profile_photo_";
const ACCEPTED_TYPES = ["image/png", "image/jpeg", "image/jpg", "image/webp"];
const MAX_FILE_BYTES = 10 * 1024 * 1024; // reject originals over 10 MB
const AVATAR_SIZE = 256;                 // stored avatar is 256x256

// Key by email (falls back to id) so each user has their own photo.
function photoKeyFor(user) {
  const id = user?.email || user?.id;
  return id ? `${PHOTO_KEY_PREFIX}${String(id).trim().toLowerCase()}` : null;
}

function readPhoto(key) {
  if (!key) return null;
  try {
    return localStorage.getItem(key) || null;
  } catch {
    return null;
  }
}

function fileToDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(new Error("Could not read the image."));
    reader.readAsDataURL(file);
  });
}

function loadImage(src) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("This image could not be opened."));
    img.src = src;
  });
}

// Center-crops to a square, resizes to AVATAR_SIZE and compresses to JPEG.
async function resizeToAvatar(file) {
  const img = await loadImage(await fileToDataUrl(file));
  const side = Math.min(img.width, img.height);
  const sx = (img.width - side) / 2;
  const sy = (img.height - side) / 2;

  const canvas = document.createElement("canvas");
  canvas.width = AVATAR_SIZE;
  canvas.height = AVATAR_SIZE;
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = "#ffffff"; // avoids a black background on transparent PNGs
  ctx.fillRect(0, 0, AVATAR_SIZE, AVATAR_SIZE);
  ctx.drawImage(img, sx, sy, side, side, 0, 0, AVATAR_SIZE, AVATAR_SIZE);
  return canvas.toDataURL("image/jpeg", 0.85);
}

/* ---------- Styles ----------
   Self-contained: every colour is defined on .siq-sidebar from the App.css
   theme tokens, with SprintIQ pink fallbacks (no indigo / cyan / blue). */
const CSS = `
.siq-sidebar{
  --sb-primary: var(--siq-primary, var(--primary, #E85D8F));
  --sb-primary-dark: var(--siq-primary-dark, var(--primary-dark, #D94A7A));
  --sb-pink-text: var(--siq-primary-text, #D94A7A);
  --sb-bg: var(--siq-sidebar, var(--sidebar, #FFF0F5));
  --sb-card: var(--siq-card, var(--card, #FFFFFF));
  --sb-border: var(--siq-border, var(--border, #F1D9E2));
  --sb-heading: var(--siq-heading, var(--text, #2B2430));
  --sb-text: var(--siq-text, var(--text, #2B2430));
  --sb-muted: var(--siq-muted, var(--text-muted, #756A73));
  --sb-danger: var(--siq-danger, var(--error, #D64545));
  --sb-tile: color-mix(in srgb, var(--sb-primary) 11%, transparent);
  --sb-tile-hover: color-mix(in srgb, var(--sb-primary) 20%, transparent);
  --sb-row-active: color-mix(in srgb, var(--sb-primary) 13%, transparent);
  --sb-ring: color-mix(in srgb, var(--sb-primary) 35%, transparent);

  width:256px;flex:0 0 256px;height:100vh;position:sticky;top:0;
  display:flex;flex-direction:column;box-sizing:border-box;overflow:hidden;padding:0;
  background:var(--sb-bg);border-right:1px solid var(--sb-border);
  font-family:inherit;
}
.siq-sidebar *{box-sizing:border-box}

/* ---- Brand ---- */
.siq-sidebar .brand{display:flex;align-items:center;gap:11px;padding:18px 20px 14px 16px;flex:0 0 auto}
.siq-sidebar .brand-icon{width:38px;height:38px;flex:0 0 38px;border-radius:11px;box-shadow:0 6px 16px -4px var(--sb-ring)}
.siq-sidebar .brand-icon svg{width:100%;height:100%;display:block}
.siq-sidebar .brand-text{min-width:0;flex:1;display:flex;flex-direction:column;justify-content:center}
.siq-sidebar .brand-name{font-size:18px;font-weight:800;letter-spacing:-0.02em;line-height:1.1;color:var(--sb-heading)}
.siq-sidebar .brand-name span{color:var(--sb-primary)}
.siq-sidebar .brand-subtitle{font-size:10px;font-weight:700;letter-spacing:.12em;line-height:1;color:var(--sb-pink-text);margin-top:4px}

/* ---- Scroll area ---- */
.siq-sidebar .siq-scroll{
  flex:1 1 auto;min-height:0;overflow-y:auto;overflow-x:hidden;padding:0 10px;
  scrollbar-width:thin;scrollbar-color:var(--sb-border) transparent;
}
.siq-sidebar .siq-scroll::-webkit-scrollbar{width:6px}
.siq-sidebar .siq-scroll::-webkit-scrollbar-thumb{background:var(--sb-border);border-radius:999px}

.siq-sidebar .siq-section{margin:0}
.siq-sidebar .siq-section + .siq-section{margin-top:16px}
.siq-sidebar .siq-nav-section-label{
  padding:0 10px;margin:0 0 6px;font-size:10px;font-weight:700;line-height:1.2;
  letter-spacing:.1em;color:var(--sb-muted);text-transform:uppercase;
}
.siq-sidebar .siq-divider{height:1px;background:var(--sb-border);margin:12px 10px 10px}
.siq-sidebar .nav-label{flex:1;min-width:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}

/* ---- ROLES: toggle label + drop-down list ---- */
.siq-sidebar .siq-roles-toggle{
  display:flex;align-items:center;justify-content:space-between;width:100%;min-height:24px;
  background:transparent;border:0;border-radius:8px;cursor:pointer;font-family:inherit;text-align:left;
}
.siq-sidebar .siq-roles-toggle:hover{color:var(--sb-pink-text)}
.siq-sidebar .roles-chevron{width:16px;height:16px;flex:0 0 auto;transition:transform .2s ease}
.siq-sidebar .siq-roles-toggle[aria-expanded="true"] .roles-chevron{transform:rotate(90deg)}

.siq-sidebar .siq-roles-wrap{display:grid;grid-template-rows:0fr;transition:grid-template-rows .2s ease}
.siq-sidebar .siq-roles-wrap.open{grid-template-rows:1fr}
.siq-sidebar .siq-roles-wrap > .siq-roles{min-height:0;overflow:hidden;visibility:hidden;transition:visibility 0s linear .2s}
.siq-sidebar .siq-roles-wrap.open > .siq-roles{visibility:visible;transition-delay:0s}

.siq-sidebar .siq-roles{display:flex;flex-direction:column;gap:2px}
.siq-sidebar .siq-role{
  display:flex;align-items:center;gap:10px;width:100%;height:32px;padding:0 10px;
  border:1px solid transparent;border-radius:10px;background:transparent;
  font-family:inherit;font-size:12px;font-weight:600;letter-spacing:.03em;line-height:1;text-align:left;
  color:var(--sb-muted);cursor:pointer;user-select:none;
  transition:background .15s ease,color .15s ease,border-color .15s ease;
}
.siq-sidebar .siq-role .role-ico{flex:0 0 18px;width:18px;height:18px;display:inline-flex;align-items:center;justify-content:center}
.siq-sidebar .siq-role:hover:not(.current){background:color-mix(in srgb,var(--sb-primary) 8%,transparent);color:var(--sb-heading)}
.siq-sidebar .siq-role.current{
  background:var(--sb-row-active);border-color:var(--sb-primary);color:var(--sb-pink-text);font-weight:700;
}
.siq-sidebar .siq-role.current .role-ico{color:var(--sb-primary)}
.siq-sidebar .siq-role-tag{
  flex:0 0 auto;font-size:9.5px;font-weight:800;letter-spacing:.05em;text-transform:uppercase;
  color:#fff;background:var(--sb-primary);border-radius:999px;padding:3px 7px;line-height:1;
}

/* ---- Nav buttons (icon tile + label) ---- */
.siq-sidebar .nav-group{display:flex;flex-direction:column;gap:3px}
.siq-sidebar .nav-group button{
  position:relative;display:flex;align-items:center;gap:11px;width:100%;height:42px;
  padding:0 6px;border:1px solid transparent;border-radius:12px;background:transparent;
  color:var(--sb-text);font:inherit;font-size:13.5px;font-weight:600;line-height:1;text-align:left;cursor:pointer;
  transition:background .15s ease,color .15s ease,border-color .15s ease;
}
.siq-sidebar .nav-ico{
  flex:0 0 30px;width:30px;height:30px;display:inline-flex;align-items:center;justify-content:center;
  border-radius:9px;background:var(--sb-tile);color:var(--sb-pink-text);
  transition:background .15s ease,color .15s ease,transform .15s ease,box-shadow .15s ease;
}
.siq-sidebar .nav-group button:hover{background:color-mix(in srgb,var(--sb-primary) 7%,transparent);color:var(--sb-heading)}
.siq-sidebar .nav-group button:hover .nav-ico{background:var(--sb-tile-hover);transform:translateY(-1px)}
.siq-sidebar .nav-group button.active{
  background:linear-gradient(90deg,var(--sb-row-active),transparent 92%);
  color:var(--sb-heading);font-weight:700;
}
.siq-sidebar .nav-group button.active::before{
  content:"";position:absolute;left:-10px;top:50%;width:4px;height:20px;transform:translateY(-50%);
  border-radius:0 4px 4px 0;background:var(--sb-primary);
}
.siq-sidebar .nav-group button.active .nav-ico{
  background:linear-gradient(135deg,var(--sb-primary),var(--sb-primary-dark));color:#fff;
  box-shadow:0 4px 10px -2px var(--sb-ring);
}
.siq-sidebar button:focus-visible{outline:2px solid var(--sb-primary);outline-offset:2px}
.siq-sidebar .siq-role:focus-visible{outline-offset:-2px}

.siq-sidebar .siq-badge{
  margin-left:auto;flex:0 0 auto;background:var(--sb-primary);color:#fff;font-size:10.5px;font-weight:700;
  line-height:1;min-width:20px;padding:4px 7px;border-radius:999px;text-align:center;
}

/* ---- Footer: user card + theme ---- */
.siq-sidebar .siq-footer{flex:0 0 auto;padding:12px 10px 14px;display:flex;flex-direction:column;gap:8px;border-top:1px solid var(--sb-border)}
.siq-sidebar .siq-user-block{
  display:flex;align-items:center;gap:10px;min-height:60px;padding:8px 8px 8px 10px;
  background:var(--sb-card);border:1px solid var(--sb-border);border-radius:14px;
}

/* Avatar (photo or initial) + camera badge */
.siq-sidebar .siq-avatar-wrap{position:relative;flex:0 0 44px;width:44px;height:44px}
.siq-sidebar .siq-user-avatar{
  width:44px;height:44px;padding:0;border:0;border-radius:50%;overflow:hidden;cursor:pointer;
  display:flex;align-items:center;justify-content:center;
  background:linear-gradient(135deg,#F06F9D,var(--sb-primary));color:#fff;
  font-family:inherit;font-size:17px;font-weight:700;line-height:1;
  box-shadow:0 0 0 2px var(--sb-card),0 0 0 4px var(--sb-ring);
  transition:transform .15s ease,box-shadow .15s ease;
}
.siq-sidebar .siq-user-avatar:hover:not(:disabled){
  transform:scale(1.04);
  box-shadow:0 0 0 2px var(--sb-card),0 0 0 4px var(--sb-primary);
}
.siq-sidebar .siq-user-avatar:disabled{cursor:progress;opacity:.7}
.siq-sidebar .siq-user-avatar img{width:100%;height:100%;object-fit:cover;display:block}
.siq-sidebar .siq-avatar-badge{
  position:absolute;right:-4px;bottom:-4px;width:18px;height:18px;padding:0;border-radius:50%;
  border:2px solid var(--sb-card);background:var(--sb-primary);color:#fff;cursor:pointer;
  display:flex;align-items:center;justify-content:center;transition:background .15s ease;
}
.siq-sidebar .siq-avatar-badge:hover:not(:disabled){background:var(--sb-primary-dark)}
.siq-sidebar .siq-avatar-badge:disabled{cursor:progress}

.siq-sidebar .siq-user-meta{flex:1;min-width:0;display:flex;flex-direction:column;justify-content:center;gap:3px}
.siq-sidebar .siq-user-name{font-size:13px;font-weight:700;line-height:1.2;color:var(--sb-heading);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.siq-sidebar .siq-user-role{
  align-self:flex-start;font-size:9.5px;font-weight:800;letter-spacing:.06em;line-height:1;text-transform:uppercase;
  color:var(--sb-pink-text);background:var(--sb-tile);border-radius:999px;padding:3px 8px;
  max-width:100%;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;
}
.siq-sidebar .siq-photo-remove{
  align-self:flex-start;padding:0;border:0;background:none;cursor:pointer;font-family:inherit;
  font-size:10px;font-weight:600;line-height:1.2;color:var(--sb-muted);text-decoration:underline;
}
.siq-sidebar .siq-photo-remove:hover{color:var(--sb-danger)}
.siq-sidebar .siq-photo-error{font-size:10px;line-height:1.3;color:var(--sb-danger)}

.siq-sidebar .siq-logout-btn{
  flex:0 0 30px;width:30px;height:30px;padding:0;border-radius:8px;border:1px solid transparent;background:transparent;
  color:var(--sb-muted);cursor:pointer;display:flex;align-items:center;justify-content:center;transition:all .15s ease;
}
.siq-sidebar .siq-logout-btn:hover{background:color-mix(in srgb,var(--sb-danger) 12%,transparent);color:var(--sb-danger)}

.siq-sidebar .theme-switcher{display:flex;align-items:center;justify-content:space-between;gap:10px;min-height:44px;padding:7px 12px;border-radius:14px;background:var(--sb-card);border:1px solid var(--sb-border)}
.siq-sidebar .theme-label{display:flex;flex-direction:column;line-height:1.25;font-size:13px;font-weight:700;color:var(--sb-heading)}
.siq-sidebar .theme-label small{color:var(--sb-muted);font-size:10.5px;font-weight:600;text-transform:capitalize}
.siq-sidebar .toggle-track{flex:0 0 40px;width:40px;height:22px;border-radius:999px;background:var(--sb-border);position:relative;cursor:pointer;border:0;padding:0;transition:background .2s ease}
.siq-sidebar .toggle-track.dark{background:var(--sb-primary)}
.siq-sidebar .toggle-thumb{width:18px;height:18px;border-radius:50%;background:#fff;position:absolute;top:2px;left:2px;transition:transform .2s ease;display:flex;align-items:center;justify-content:center;color:var(--sb-primary)}
.siq-sidebar .toggle-track.dark .toggle-thumb{transform:translateX(18px)}

.siq-hamburger,.siq-overlay{display:none}

/* ---- Mobile drawer ---- */
@media(max-width:900px){
  .siq-sidebar{position:fixed;left:0;top:0;z-index:60;max-width:85vw;transform:translateX(-100%);transition:transform .2s ease;box-shadow:0 0 30px rgba(45,31,38,.18)}
  .siq-sidebar.open{transform:translateX(0)}
  .siq-hamburger{display:flex;align-items:center;justify-content:center;position:fixed;top:12px;left:12px;z-index:55;width:40px;height:40px;border-radius:10px;border:1px solid var(--border,#F1D9E2);background:var(--card,#fff);color:var(--text,#2B2430);cursor:pointer}
  .siq-overlay.open{display:block;position:fixed;inset:0;z-index:50;background:rgba(45,31,38,.4)}
  .main{padding-top:60px;max-width:100vw;overflow-x:hidden}
}

@media(prefers-reduced-motion:reduce){
  .siq-sidebar,.siq-sidebar *{transition:none !important;animation:none !important}
}
`;

function NavButton({ n, tab, onSelect }) {
  const active = tab === n.id;
  return (
    <button
      type="button"
      className={active ? "active" : ""}
      onClick={() => onSelect(n.id)}
      aria-current={active ? "page" : undefined}
    >
      <span className="nav-ico"><NavIcon name={n.id} /></span>
      <span className="nav-label">{n.label}</span>
    </button>
  );
}

/* ---------- User card with profile photo ----------
   Rendered with key={photoKey} by the parent, so when a different user
   signs in this component is remounted and starts from THAT user's photo
   (or none). A previous user's photo can never carry over. */
function UserCard({ displayName, role, photoKey, onLogout }) {
  const fileInputRef = useRef(null);
  const [photo, setPhoto] = useState(() => readPhoto(photoKey));
  const [photoError, setPhotoError] = useState("");
  const [busy, setBusy] = useState(false);

  const openPicker = () => fileInputRef.current?.click();

  const handleFile = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = ""; // lets the same file be chosen again later
    if (!file) return;

    if (!ACCEPTED_TYPES.includes(file.type)) {
      setPhotoError("Use a PNG, JPG or WebP image.");
      return;
    }
    if (file.size > MAX_FILE_BYTES) {
      setPhotoError("Image is too large (max 10 MB).");
      return;
    }

    setBusy(true);
    setPhotoError("");
    try {
      const dataUrl = await resizeToAvatar(file);
      setPhoto(dataUrl); // show immediately
      if (photoKey) {
        try {
          localStorage.setItem(photoKey, dataUrl);
        } catch {
          setPhotoError("Photo shown, but storage is full so it won't be saved.");
        }
      }
    } catch (err) {
      setPhotoError(err?.message || "Could not use this image.");
    } finally {
      setBusy(false);
    }
  };

  const removePhoto = () => {
    if (photoKey) {
      try { localStorage.removeItem(photoKey); } catch { /* ignore */ }
    }
    setPhoto(null);
    setPhotoError("");
  };

  const initial = displayName.trim().charAt(0).toUpperCase() || "?";

  return (
    <div className="siq-user-block">
      <div className="siq-avatar-wrap">
        <button
          type="button"
          className="siq-user-avatar"
          onClick={openPicker}
          disabled={busy}
          title="Change profile photo"
          aria-label="Change profile photo"
        >
          {photo ? <img src={photo} alt={`${displayName}'s profile`} /> : <span>{initial}</span>}
        </button>
        <button
          type="button"
          className="siq-avatar-badge"
          onClick={openPicker}
          disabled={busy}
          title="Upload photo"
          aria-label="Upload profile photo"
        >
          <CameraIcon />
        </button>
        <input
          ref={fileInputRef}
          type="file"
          accept="image/png,image/jpeg,image/jpg,image/webp"
          onChange={handleFile}
          hidden
        />
      </div>

      <div className="siq-user-meta">
        <div className="siq-user-name" title={displayName}>{displayName}</div>
        <div className="siq-user-role">{ROLE_LABELS[role] || roleLabel(role)}</div>
        {photo && (
          <button type="button" className="siq-photo-remove" onClick={removePhoto}>
            Remove photo
          </button>
        )}
        {photoError && <div className="siq-photo-error" role="alert">{photoError}</div>}
      </div>

      {onLogout && (
        <button type="button" className="siq-logout-btn" onClick={onLogout} title="Logout" aria-label="Logout">
          <LogoutIcon />
        </button>
      )}
    </div>
  );
}

export default function Sidebar({
  tab, setTab, notificationCount = 0, theme, toggleTheme, currentUser, onLogout,
  selectedRole, onSelectRole,
}) {
  const [open, setOpen] = useState(false);          // mobile drawer
  const [rolesOpen, setRolesOpen] = useState(false); // ROLES drop-down (closed by default)

  // Show only the sections the authenticated role may use (the backend enforces this independently).
  const allowedNav = ROLE_PERMISSIONS[normalizeRole(currentUser?.role)];
  const visibleNav = (NAV || []).filter((n) => !allowedNav || allowedNav.includes(n.id));
  const mainItems = visibleNav.filter((n) => n.group === "main");
  const workspaceItems = visibleNav.filter((n) => n.group === "workspace");
  const select = (id) => { setTab(id); setOpen(false); };

  const role = normalizeRole(currentUser?.role);           // real authenticated role
  const activeRole = normalizeRole(selectedRole) || role;  // highlighted role
  const displayName = currentUser?.name || currentUser?.email || "User";
  const photoKey = photoKeyFor(currentUser);

  return (
    <>
      <style>{CSS}</style>
      <button type="button" className="siq-hamburger" onClick={() => setOpen(true)} aria-label="Open menu">
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M4 6h16M4 12h16M4 18h16"/></svg>
      </button>
      <div className={`siq-overlay${open ? " open" : ""}`} onClick={() => setOpen(false)} />

      <aside className={`sidebar siq-sidebar${open ? " open" : ""}`}>
        {/* Logo (pink only) */}
        <div className="brand">
          <div className="brand-icon">
            <svg viewBox="0 0 32 32" fill="none">
              <defs>
                <linearGradient id="siq-grad" x1="0" y1="0" x2="32" y2="32" gradientUnits="userSpaceOnUse">
                  <stop offset="0" stopColor="#F06F9D" />
                  <stop offset="1" stopColor="#E85D8F" />
                </linearGradient>
              </defs>
              <rect width="32" height="32" rx="9" fill="url(#siq-grad)" />
              <path d="M21.5 11 C21.5 9 19.5 8 16 8 C12.5 8 10.5 9.5 10.5 12 C10.5 14.5 12.7 15.3 16 16 C19.3 16.7 21.5 17.5 21.5 20 C21.5 22.5 19.5 24 16 24 C12.5 24 10.5 23 10.5 21" transform="translate(-1 1.5)" stroke="#fff" strokeWidth="3.2" strokeLinecap="round" />
            </svg>
          </div>
          <div className="brand-text">
            <div className="brand-name">Sprint<span>IQ</span></div>
            <div className="brand-subtitle">AGILE BOARD</div>
          </div>
        </div>

        <div className="siq-scroll">
          {/* Roles: click the label to expand / collapse; click a role to select it */}
          <div className="siq-section">
            <button
              type="button"
              className="siq-nav-section-label siq-roles-toggle"
              onClick={() => setRolesOpen((o) => !o)}
              aria-expanded={rolesOpen}
              aria-controls="siq-roles-list"
            >
              <span>Roles</span>
              <svg className="roles-chevron" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M9 6l6 6-6 6" />
              </svg>
            </button>
            <div className={`siq-roles-wrap${rolesOpen ? " open" : ""}`}>
              <div className="siq-roles" id="siq-roles-list" role="group" aria-label="Roles">
                {ROLES.map((r) => (
                  <button
                    key={r}
                    type="button"
                    className={`siq-role${r === activeRole ? " current" : ""}`}
                    aria-pressed={r === activeRole}
                    onClick={() => onSelectRole && onSelectRole(r)}
                  >
                    <span className="role-ico"><RoleIcon role={r} /></span>
                    <span className="nav-label">{roleLabel(r)}</span>
                    {r === role && <span className="siq-role-tag">You</span>}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <nav className="siq-section" aria-label="Main">
            <div className="siq-nav-section-label">Main</div>
            <div className="nav-group">
              {mainItems.map((n) => <NavButton key={n.id} n={n} tab={tab} onSelect={select} />)}
            </div>
          </nav>

          <nav className="siq-section" aria-label="Workspace">
            <div className="siq-nav-section-label">Workspace</div>
            <div className="nav-group">
              {workspaceItems.map((n) => <NavButton key={n.id} n={n} tab={tab} onSelect={select} />)}
            </div>
          </nav>

          <div className="siq-divider" />

          <div className="nav-group">
            <button
              type="button"
              className={tab === "notifications" ? "active" : ""}
              onClick={() => select("notifications")}
              aria-current={tab === "notifications" ? "page" : undefined}
            >
              <span className="nav-ico"><NavIcon name="notifications" /></span>
              <span className="nav-label">Notifications</span>
              {notificationCount > 0 && <span className="siq-badge">{notificationCount}</span>}
            </button>
            <button
              type="button"
              className={tab === "settings" ? "active" : ""}
              onClick={() => select("settings")}
              aria-current={tab === "settings" ? "page" : undefined}
            >
              <span className="nav-ico"><NavIcon name="settings" /></span>
              <span className="nav-label">Settings</span>
            </button>
          </div>
        </div>

        {/* Bottom: user card, then theme */}
        <div className="siq-footer">
          {currentUser && (
            <UserCard
              key={photoKey || "no-user"}
              displayName={displayName}
              role={role}
              photoKey={photoKey}
              onLogout={onLogout}
            />
          )}
          <div className="theme-switcher">
            <div className="theme-label"><span>Theme</span><small>{theme}</small></div>
            <button
              type="button"
              className={`toggle-track ${theme}`}
              onClick={toggleTheme}
              role="switch"
              aria-checked={theme === "dark"}
              aria-label="Toggle theme"
            >
              <span className="toggle-thumb"><ThemeIcon theme={theme} /></span>
            </button>
          </div>
        </div>
      </aside>
    </>
  );
}