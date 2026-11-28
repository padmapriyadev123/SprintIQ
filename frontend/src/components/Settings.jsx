import { useCallback, useEffect, useRef, useState } from "react";
import { PINK, PINK_DARK, INK } from "./boardConstants";
import {
  loadSettings,
  saveSection,
  resetSettings,
  SECTION_ROLE_LABEL,
} from "../utils/Settingsstore";

/* === FIXED ICONS - Clean 20x20 SVGs === */
const Icons = {
  profile: (props) => (
    <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.7" {...props}>
      <circle cx="12" cy="8" r="3.5" />
      <path d="M5 19a7 7 0 0 1 14 0" strokeLinecap="round"/>
    </svg>
  ),
  appearance: (props) => (
    <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.7" {...props}>
      <path d="M12 3a9 9 0 0 0-9 9c0 4.97 4.03 9 9 9 1.5 0 2.9-.4 4.2-1.1L12 3Z" />
      <circle cx="7.5" cy="10" r="1" fill="currentColor" stroke="none"/>
      <circle cx="9.5" cy="7" r="1" fill="currentColor" stroke="none"/>
      <circle cx="14" cy="7.5" r="1" fill="currentColor" stroke="none"/>
      <circle cx="16" cy="11" r="1" fill="currentColor" stroke="none"/>
    </svg>
  ),
  workspace: (props) => (
    <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.7" {...props}>
      <path d="M3 9L12 3l9 6v12H3V9Z" />
      <path d="M9 21V12h6v9" />
    </svg>
  ),
  taskBoard: (props) => (
    <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.7" {...props}>
      <rect x="3" y="3" width="6" height="18" rx="1.5" />
      <rect x="10.5" y="3" width="6" height="12" rx="1.5" />
      <rect x="3" y="8" width="6" height="2" fill="currentColor" stroke="none" opacity=".9"/>
      <rect x="10.5" y="8" width="6" height="2" fill="currentColor" stroke="none" opacity=".9"/>
    </svg>
  ),
  notifications: (props) => (
    <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.7" {...props}>
      <path d="M6 9a6 6 0 0 1 12 0c0 7 6 6 6 11H0s6-4 6-11Z" />
      <path d="M9 21a3 3 0 0 0 6 0" strokeLinecap="round"/>
    </svg>
  ),
  preferences: (props) => (
    <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.7" {...props}>
      <circle cx="12" cy="12" r="3" />
      <path d="M12 2v2M12 20v2M2 12h2M20 12h2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" strokeLinecap="round"/>
    </svg>
  ),
  danger: (props) => (
    <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.7" {...props}>
      <path d="M12 3L2 20h20L12 3Z" />
      <path d="M12 9v6M12 17h.01" strokeLinecap="round" strokeLinejoin="round"/>
    </svg>
  ),
};

const NAV_ITEMS = [
  { id: "profile", label: "Profile", Icon: Icons.profile },
  { id: "appearance", label: "Appearance", Icon: Icons.appearance },
  { id: "workspace", label: "Workspace", Icon: Icons.workspace },
  { id: "taskBoard", label: "Task & Board", Icon: Icons.taskBoard },
  { id: "notifications", label: "Notifications", Icon: Icons.notifications },
  { id: "preferences", label: "Preferences", Icon: Icons.preferences },
  { id: "danger", label: "Danger Zone", Icon: Icons.danger, danger: true },
];

const STYLES = `
.siq-settings{color:${INK};max-width:1080px;margin:0 auto}
.siq-settings__header{margin-bottom:20px}
.siq-settings__header h2{font-size:22px;font-weight:700;margin:0 0 4px}
.siq-settings__header p{font-size:13px;color:#8a6f7b;margin:0}
.siq-settings__layout{display:flex;gap:20px;align-items:flex-start}
.siq-settings__nav{width:220px;flex-shrink:0;background:#fff;border:1px solid #f8d7e0;border-radius:14px;padding:8px;position:sticky;top:16px}
.siq-settings__nav-btn{width:100%;display:flex;align-items:center;gap:10px;padding:9px 10px;border:0;border-radius:10px;background:transparent;font-size:13.5px;font-weight:600;color:#6b5b63;cursor:pointer;text-align:left;transition:.15s}
.siq-settings__nav-btn:hover{background:#fdf2f5}
.siq-settings__nav-btn--active{background:${PINK};color:#fff;box-shadow:0 4px 14px rgba(214,51,108,.28)}
.siq-settings__nav-btn--danger{color:#c62828}
.siq-settings__nav-btn--danger.siq-settings__nav-btn--active{background:#c62828;color:#fff}
.siq-ico{width:26px;height:26px;border-radius:7px;display:grid;place-items:center;flex-shrink:0;background:#fdf2f5;color:${PINK}}
.siq-settings__nav-btn--active.siq-ico{background:#fff;color:${PINK}}
.siq-settings__nav-btn--danger.siq-ico{background:#fdecea;color:#c62828}
.siq-settings__nav-btn--danger.siq-settings__nav-btn--active.siq-ico{background:#fff;color:#c62828}
.siq-settings__badge{margin-left:auto;font-size:9px;font-weight:700;padding:2px 7px;border-radius:99px;background:#fdecf2;color:${PINK_DARK};white-space:nowrap}
.siq-settings__nav-btn--active.siq-settings__badge{background:rgba(255,255,255,.22);color:#fff}
.siq-settings__main{flex:1;min-width:0;display:flex;flex-direction:column;gap:16px}
.siq-settings__card{background:#fff;border:1px solid #f8d7e0;border-radius:12px;padding:20px}
.siq-settings__card h3{margin:0 0 4px;font-size:15px;font-weight:700}
.siq-settings__card p.sub{margin:0 0 14px;font-size:12px;color:#8a6f7b}
.siq-settings__grid{display:flex;flex-direction:column;gap:12px}
.siq-settings__field{display:flex;flex-direction:column;gap:5px}
.siq-settings__field label{font-size:11px;font-weight:700;text-transform:uppercase;letter-spacing:.03em;color:#8a6f7b}
.siq-settings__field input,.siq-settings__field select,.siq-settings__field textarea{padding:10px 11px;border:1px solid #f3c6d5;border-radius:9px;font-size:13px;color:${INK};background:#fff}
.siq-settings__field input:focus,.siq-settings__field select:focus,.siq-settings__field textarea:focus{outline:none;border-color:${PINK};box-shadow:0 0 0 3px rgba(214,51,108,.12)}
.siq-settings__field input:disabled{background:#fdf2f5}
.siq-settings__segmented{display:inline-flex;border:1px solid #f3c6d5;border-radius:9px;overflow:hidden}
.siq-settings__segmented button{border:0;padding:8px 14px;font-size:12px;font-weight:600;background:#fff;cursor:pointer}
.siq-settings__segmented button+button{border-left:1px solid #f3c6d5}
.siq-settings__segmented button.active{background:${PINK};color:#fff}
.siq-settings__row{display:flex;justify-content:space-between;align-items:center;padding:12px 0;border-bottom:1px solid #fdf0f5;cursor:pointer}
.siq-settings__row:last-child{border:0}
.siq-settings__switch{width:40px;height:22px;border-radius:99px;background:#ecd3dc;position:relative;transition:.15s;flex-shrink:0}
.siq-settings__switch.on{background:${PINK}}
.siq-settings__switch i{position:absolute;top:2px;left:2px;width:18px;height:18px;border-radius:50%;background:#fff;transition:.15s;display:block;box-shadow:0 1px 2px rgba(0,0,0,.2)}
.siq-settings__switch.on i{transform:translateX(18px)}
.siq-settings__actions{display:flex;gap:10px;margin-top:16px}
.siq-settings__btn{height:36px;padding:0 16px;border-radius:9px;border:0;background:${PINK};color:#fff;font-size:13px;font-weight:600;cursor:pointer}
.siq-settings__btn:hover{background:${PINK_DARK}}
.siq-settings__btn--secondary{background:#fff;border:1px solid #f3c6d5;color:${INK}}
.siq-settings__btn--danger{background:#c62828}
.siq-settings__toast{margin-top:12px;background:#e8f5e9;color:#2e7d32;font-size:12px;font-weight:600;padding:8px 10px;border-radius:8px}
@media(max-width:760px){.siq-settings__layout{flex-direction:column}.siq-settings__nav{width:100%;flex-direction:row;flex-wrap:wrap;position:static}}
`;

function Field({ label, children }) {
  return <div className="siq-settings__field"><label>{label}</label>{children}</div>;
}
function ToggleRow({ title, subtitle, checked, onChange }) {
  return (
    <div className="siq-settings__row" onClick={() => onChange(!checked)}>
      <div><div style={{ fontSize: 13, fontWeight: 600 }}>{title}</div>{subtitle && <div style={{ fontSize: 11, color: "#8a6f7b" }}>{subtitle}</div>}</div>
      <div className={`siq-settings__switch ${checked? "on" : ""}`}><i /></div>
    </div>
  );
}

export default function Settings({ projects = [], sprints = [], theme, onThemeChange, onSignOut }) {
  const [settings, setSettings] = useState(() => loadSettings());
  const [activeId, setActiveId] = useState("profile");
  const [toast, setToast] = useState("");
  const toastRef = useRef(null);
  const effectiveTheme = theme?? settings.appearance.theme;

  useEffect(() => {
    if (theme === undefined) {
      document.documentElement.dataset.theme = settings.appearance.theme;
      document.documentElement.classList.toggle("dark", settings.appearance.theme === "dark");
    }
  }, [settings.appearance.theme, theme]);

  const showToast = useCallback((key) => {
    setToast(key);
    if (toastRef.current) clearTimeout(toastRef.current);
    toastRef.current = setTimeout(() => setToast(""), 2500);
  }, []);

  const save = useCallback((section, data) => {
    const { settings: next } = saveSection(settings, section, data);
    setSettings(next);
    showToast(section);
  }, [settings, showToast]);

  return (
    <div className="siq-settings">
      <style>{STYLES}</style>
      <div className="siq-settings__header"><h2>Settings</h2><p>Manage workspace and application preferences.</p></div>
      <div className="siq-settings__layout">
        <nav className="siq-settings__nav">
          {NAV_ITEMS.map(({ id, label, Icon, danger }) => (
            <button key={id} className={`siq-settings__nav-btn ${activeId === id? "siq-settings__nav-btn--active" : ""} ${danger? "siq-settings__nav-btn--danger" : ""}`} onClick={() => setActiveId(id)}>
              <span className="siq-ico"><Icon /></span>
              <span style={{ flex: 1, textAlign: "left" }}>{label}</span>
              {SECTION_ROLE_LABEL[id] && <span className="siq-settings__badge">{SECTION_ROLE_LABEL[id]}</span>}
            </button>
          ))}
        </nav>

        <main className="siq-settings__main">
          {activeId === "profile" && (
            <div className="siq-settings__card">
              <h3>Profile</h3><p className="sub">Stored locally until auth is integrated</p>
              <div className="siq-settings__grid">
                <Field label="Full Name"><input value={settings.profile.fullName} onChange={e => setSettings(s => ({...s, profile: {...s.profile, fullName: e.target.value}}))} /></Field>
                <Field label="Email"><input value={settings.profile.email} onChange={e => setSettings(s => ({...s, profile: {...s.profile, email: e.target.value}}))} /></Field>
                <Field label="Role"><input value={settings.profile.role} disabled /></Field>
              </div>
              <div className="siq-settings__actions"><button className="siq-settings__btn" onClick={() => save("profile", settings.profile)}>Save Changes</button></div>
              {toast === "profile" && <div className="siq-settings__toast">Profile saved âœ“</div>}
            </div>
          )}
          {activeId === "appearance" && (
            <div className="siq-settings__card">
              <h3>Appearance</h3><p className="sub">Syncs with sidebar theme toggle</p>
              <Field label="Theme">
                <div className="siq-settings__segmented">
                  <button className={effectiveTheme === "light"? "active" : ""} onClick={() => onThemeChange? onThemeChange("light") : save("appearance", { theme: "light" })}>Light</button>
                  <button className={effectiveTheme === "dark"? "active" : ""} onClick={() => onThemeChange? onThemeChange("dark") : save("appearance", { theme: "dark" })}>Dark</button>
                </div>
              </Field>
              <ToggleRow title="Compact Mode" subtitle="Reduces padding and row height" checked={settings.appearance.compactMode} onChange={v => setSettings(s => ({...s, appearance: {...s.appearance, compactMode: v}}))} />
              <div className="siq-settings__actions"><button className="siq-settings__btn" onClick={() => save("appearance", settings.appearance)}>Save Appearance</button></div>
              {toast === "appearance" && <div className="siq-settings__toast">Appearance saved âœ“</div>}
            </div>
          )}
          {activeId === "workspace" && (
            <div className="siq-settings__card">
              <h3>Workspace</h3><p className="sub">{projects.length} projects</p>
              <div className="siq-settings__grid">
                <Field label="Workspace Name"><input value={settings.workspace.name} onChange={e => setSettings(s => ({...s, workspace: {...s.workspace, name: e.target.value}}))} /></Field>
                <Field label="Description"><textarea rows={3} value={settings.workspace.description} onChange={e => setSettings(s => ({...s, workspace: {...s.workspace, description: e.target.value}}))} /></Field>
                <Field label="Default Project"><select value={settings.workspace.defaultProjectId} onChange={e => setSettings(s => ({...s, workspace: {...s.workspace, defaultProjectId: e.target.value}}))}><option value="">No default</option>{projects.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}</select></Field>
              </div>
              <div className="siq-settings__actions"><button className="siq-settings__btn" onClick={() => save("workspace", settings.workspace)}>Save Workspace</button></div>
              {toast === "workspace" && <div className="siq-settings__toast">Workspace saved âœ“</div>}
            </div>
          )}
          {activeId === "taskBoard" && (
            <div className="siq-settings__card">
              <h3>Task & Board</h3>
              <div className="siq-settings__grid">
                <Field label="Default Status"><select value={settings.taskBoard.defaultStatus} onChange={e => setSettings(s => ({...s, taskBoard: {...s.taskBoard, defaultStatus: e.target.value}}))}><option value="TODO">To Do</option><option value="IN_PROGRESS">In Progress</option><option value="DONE">Done</option></select></Field>
                <Field label="Default Priority"><select value={settings.taskBoard.defaultPriority} onChange={e => setSettings(s => ({...s, taskBoard: {...s.taskBoard, defaultPriority: e.target.value}}))}><option value="LOW">Low</option><option value="MEDIUM">Medium</option><option value="HIGH">High</option><option value="URGENT">Urgent</option></select></Field>
              </div>
              <ToggleRow title="Allow task without assignee" checked={settings.taskBoard.allowNoAssignee} onChange={v => setSettings(s => ({...s, taskBoard: {...s.taskBoard, allowNoAssignee: v}}))} />
              <ToggleRow title="Allow task without due date" checked={settings.taskBoard.allowNoDueDate} onChange={v => setSettings(s => ({...s, taskBoard: {...s.taskBoard, allowNoDueDate: v}}))} />
              <div className="siq-settings__actions"><button className="siq-settings__btn" onClick={() => save("taskBoard", settings.taskBoard)}>Save Changes</button></div>
              {toast === "taskBoard" && <div className="siq-settings__toast">Board settings saved âœ“</div>}
            </div>
          )}
          {activeId === "notifications" && (
            <div className="siq-settings__card">
              <h3>Notifications</h3><p className="sub">Local preferences only</p>
              {Object.entries(settings.notifications).map(([k, v]) => (
                <ToggleRow key={k} title={k.replace(/([A-Z])/g, " $1").replace(/^\w/, c => c.toUpperCase())} checked={!!v} onChange={nv => setSettings(s => ({...s, notifications: {...s.notifications, [k]: nv}}))} />
              ))}
              <div className="siq-settings__actions"><button className="siq-settings__btn" onClick={() => save("notifications", settings.notifications)}>Save Notifications</button></div>
              {toast === "notifications" && <div className="siq-settings__toast">Notifications saved âœ“</div>}
            </div>
          )}
          {activeId === "preferences" && (
            <div className="siq-settings__card">
              <h3>Preferences</h3>
              <div className="siq-settings__grid">
                <Field label="Date Format"><select value={settings.preferences.dateFormat} onChange={e => setSettings(s => ({...s, preferences: {...s.preferences, dateFormat: e.target.value}}))}><option>DD/MM/YYYY</option><option>MM/DD/YYYY</option><option>YYYY-MM-DD</option></select></Field>
                <Field label="Time Format"><select value={settings.preferences.timeFormat} onChange={e => setSettings(s => ({...s, preferences: {...s.preferences, timeFormat: e.target.value}}))}><option>12-hour</option><option>24-hour</option></select></Field>
                <Field label="Week Starts On"><select value={settings.preferences.weekStartsOn} onChange={e => setSettings(s => ({...s, preferences: {...s.preferences, weekStartsOn: e.target.value}}))}><option>Monday</option><option>Sunday</option></select></Field>
              </div>
              <div className="siq-settings__actions"><button className="siq-settings__btn" onClick={() => save("preferences", settings.preferences)}>Save Preferences</button></div>
              {toast === "preferences" && <div className="siq-settings__toast">Preferences saved âœ“</div>}
            </div>
          )}
          {activeId === "danger" && (
            <div className="siq-settings__card" style={{ borderColor: "#f3c2c2" }}>
              <h3 style={{ color: "#c62828" }}>Danger Zone</h3><p className="sub">Only affects local preferences</p>
              <div className="siq-settings__row"><div><b>Reset Preferences</b><div style={{ fontSize: 12, color: "#8a6f7b" }}>Projects, tasks, team data never touched</div></div><button className="siq-settings__btn siq-settings__btn--danger" onClick={() => { if (window.confirm("Reset all preferences?")) { const d = resetSettings(); setSettings(d); showToast("danger"); } }}>Reset</button></div>
              {onSignOut && <div className="siq-settings__row"><div><b>Sign Out</b></div><button className="siq-settings__btn siq-settings__btn--secondary" onClick={onSignOut}>Sign Out</button></div>}
              {toast === "danger" && <div className="siq-settings__toast">Preferences reset âœ“</div>}
            </div>
          )}
        </main>
      </div>
    </div>
  );
}
