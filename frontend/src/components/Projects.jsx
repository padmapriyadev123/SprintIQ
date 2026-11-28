import { useMemo, useState } from "react";
import { COLS, PRIORITIES, PROJECT_STATUSES, PINK, PINK_DARK, INK } from "./boardConstants";
import TaskDetailsModal from "./Taskdetailsmodal";

/* Scoped styles (prefixed "siq-proj-") so they never clash with App.css.
   Dark mode: matches either a ".dark" ancestor class or a data-theme="dark"
   attribute on a parent element (e.g. <body class="dark"> or
   <html data-theme="dark">). If your app uses a different mechanism to
   toggle dark mode, tell me and I'll adjust the selectors below. */
const CSS = `
.siq-proj { color: ${INK}; }

.siq-proj-create {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
  align-items: flex-start;
  padding: 12px;
  margin-bottom: 18px;
  background: #fff5f7;
  border: 1px solid #f8d7e0;
  border-radius: 12px;
}
.siq-proj-create-row { display: flex; flex-wrap: wrap; gap: 10px; flex: 1; }

/* Sizing lives on the wrapper div (the actual flex child of .siq-proj-create-row),
   not on the <input> itself â€” flex-basis rules only apply to direct flex children. */
.siq-proj-create .siq-proj-field {
  display: flex;
  flex-direction: column;
  gap: 4px;
}
.siq-proj-create .siq-proj-field.f-name { flex: 2 1 220px; min-width: 180px; }
.siq-proj-create .siq-proj-field.f-key { flex: 0 1 140px; min-width: 110px; }
.siq-proj-create .siq-proj-field.f-desc { flex: 2 1 260px; min-width: 200px; }

.siq-proj-create input {
  width: 100%;
  height: 38px;
  min-height: 38px;
  max-height: 38px;
  box-sizing: border-box;
  padding: 0 12px;
  font: inherit;
  font-size: 14px;
  color: ${INK};
  background: #fff;
  border: 1px solid #f3c6d5;
  border-radius: 8px;
  outline: none;
}
.siq-proj-create .f-key input { text-transform: uppercase; }
.siq-proj-create input::placeholder { color: #a88a97; }
.siq-proj-create input:focus-visible { border-color: ${PINK}; box-shadow: 0 0 0 3px rgba(232, 93, 143, 0.22); }
.siq-proj-errline { font-size: 12px; color: #c62828; margin: 4px 0 0; width: 100%; }

.siq-proj-btn {
  height: 38px;
  padding: 0 22px;
  font: inherit;
  font-size: 14px;
  font-weight: 600;
  color: #fff;
  background: ${PINK};
  border: 0;
  border-radius: 8px;
  cursor: pointer;
  transition: background 0.15s;
  white-space: nowrap;
}
.siq-proj-btn:hover { background: ${PINK_DARK}; }
.siq-proj-btn:disabled { opacity: 0.6; cursor: default; }
.siq-proj-btn.secondary { color: ${INK}; background: #fff; border: 1px solid #f3c6d5; }
.siq-proj-btn.secondary:hover { background: #fff5f7; }
.siq-proj-btn.danger { color: #c62828; background: #fff; border: 1px solid #f3c6d5; }
.siq-proj-btn.danger:hover { background: #ffebee; border-color: #ffcdd2; }
.siq-proj-btn.ghost {
  height: 30px;
  padding: 0 12px;
  font-size: 12px;
  background: #fff;
  color: ${INK};
  border: 1px solid #f3c6d5;
}
.siq-proj-btn.ghost:hover { background: #fff5f7; }
.siq-proj-btn.ghost.danger { color: #c62828; }
.siq-proj-btn.ghost.danger:hover { background: #ffebee; border-color: #ffcdd2; }

.siq-proj-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(280px, 1fr));
  gap: 16px;
}

.siq-proj-card {
  display: flex;
  flex-direction: column;
  gap: 10px;
  padding: 16px;
  background: #fff;
  border: 1px solid #f8d7e0;
  border-radius: 12px;
  box-shadow: 0 1px 3px rgba(232, 93, 143, 0.08);
  cursor: pointer;
  transition: box-shadow 0.15s, border-color 0.15s;
}
.siq-proj-card:hover { box-shadow: 0 6px 18px rgba(232, 93, 143, 0.16); border-color: ${PINK}; }

.siq-proj-card-top { display: flex; align-items: flex-start; justify-content: space-between; gap: 8px; }
.siq-proj-name { margin: 0; font-size: 15px; font-weight: 700; color: ${INK}; }
.siq-proj-key { font-size: 11px; font-weight: 700; letter-spacing: 0.04em; color: #ad1457; background: #fce4ec; padding: 2px 8px; border-radius: 999px; display: inline-block; margin-top: 4px; }

.siq-proj-desc { font-size: 13px; line-height: 1.4; color: #6b5b63; margin: 0; }

.siq-proj-badge { font-size: 10px; font-weight: 700; letter-spacing: 0.04em; padding: 3px 9px; border-radius: 999px; white-space: nowrap; }

.siq-proj-stats { display: flex; gap: 14px; flex-wrap: wrap; }
.siq-proj-stat { display: flex; flex-direction: column; }
.siq-proj-stat b { font-size: 15px; color: ${INK}; }
.siq-proj-stat span { font-size: 11px; color: #8a6f7b; text-transform: uppercase; letter-spacing: 0.03em; }

.siq-proj-barwrap { width: 100%; height: 8px; background: #fce4ec; border-radius: 999px; overflow: hidden; }
.siq-proj-bar { height: 100%; background: ${PINK}; border-radius: 999px; transition: width 0.2s; }
.siq-proj-pct { font-size: 12px; font-weight: 600; color: #8a6f7b; }

.siq-proj-actions { display: flex; gap: 8px; margin-top: 2px; }

.siq-proj-empty {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 10px;
  padding: 48px 20px;
  text-align: center;
  background: #fff5f7;
  border: 1px dashed #f3c6d5;
  border-radius: 14px;
  color: #6b5b63;
}
.siq-proj-empty h4 { margin: 0; font-size: 15px; color: ${INK}; }
.siq-proj-empty p { margin: 0; font-size: 13px; }

/* ---------- Modals ---------- */
.siq-proj-overlay {
  position: fixed;
  inset: 0;
  background: rgba(59, 42, 51, 0.45);
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 20px;
  z-index: 1000;
}
.siq-proj-modal {
  width: 100%;
  max-width: 640px;
  max-height: 90vh;
  overflow-y: auto;
  background: #fff;
  border-radius: 14px;
  box-shadow: 0 20px 60px rgba(59, 42, 51, 0.25);
}
.siq-proj-modal.small { max-width: 420px; }
.siq-proj-modal-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 18px 22px;
  border-bottom: 1px solid #f8d7e0;
  position: sticky;
  top: 0;
  background: #fff;
  border-radius: 14px 14px 0 0;
}
.siq-proj-modal-head h2 { margin: 0; font-size: 16px; font-weight: 700; color: ${INK}; }
.siq-proj-close {
  width: 30px;
  height: 30px;
  font-size: 18px;
  line-height: 1;
  color: #a88a97;
  background: transparent;
  border: 0;
  border-radius: 8px;
  cursor: pointer;
}
.siq-proj-close:hover { color: ${INK}; background: #fce4ec; }

.siq-proj-modal-body { padding: 20px 22px; display: flex; flex-direction: column; gap: 16px; }
.siq-proj-modal-foot {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  padding: 16px 22px;
  border-top: 1px solid #f8d7e0;
  position: sticky;
  bottom: 0;
  background: #fff;
  border-radius: 0 0 14px 14px;
}
.siq-proj-modal-foot .siq-proj-right { display: flex; gap: 10px; }

.siq-proj-field { display: flex; flex-direction: column; gap: 6px; }
.siq-proj-field label {
  font-size: 12px;
  font-weight: 700;
  letter-spacing: 0.03em;
  color: #8a6f7b;
  text-transform: uppercase;
}
.siq-proj-field input,
.siq-proj-field select,
.siq-proj-field textarea {
  padding: 10px 12px;
  font: inherit;
  font-size: 14px;
  color: ${INK};
  background: #fff;
  border: 1px solid #f3c6d5;
  border-radius: 8px;
  outline: none;
}
.siq-proj-field textarea { min-height: 72px; resize: vertical; font-family: inherit; }
.siq-proj-row { display: grid; grid-template-columns: 1fr 1fr; gap: 14px; }

.siq-proj-detail-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(100px, 1fr));
  gap: 10px;
}
.siq-proj-detail-stat {
  padding: 10px;
  background: #fff5f7;
  border: 1px solid #f8d7e0;
  border-radius: 10px;
  text-align: center;
}
.siq-proj-detail-stat b { display: block; font-size: 18px; color: ${INK}; }
.siq-proj-detail-stat span { font-size: 10px; text-transform: uppercase; letter-spacing: 0.03em; color: #8a6f7b; }

.siq-proj-tasklist { display: flex; flex-direction: column; gap: 8px; }
.siq-proj-task-row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  padding: 10px 12px;
  background: #fff;
  border: 1px solid #f8d7e0;
  border-radius: 8px;
  cursor: pointer;
}
.siq-proj-task-row:hover { border-color: ${PINK}; background: #fff5f7; }
.siq-proj-task-title { flex: 1 1 160px; font-size: 13px; font-weight: 600; color: ${INK}; }
.siq-proj-task-meta { font-size: 11px; color: #8a6f7b; }
.siq-proj-task-tag { font-size: 10px; font-weight: 700; padding: 2px 7px; border-radius: 999px; }

.siq-proj-err { font-size: 12px; color: #c62828; margin: 0; }
.siq-proj-confirm-msg { font-size: 14px; line-height: 1.5; color: ${INK}; margin: 0; }

@media (max-width: 520px) {
  .siq-proj-row { grid-template-columns: 1fr; }
}

/* ---------- Dark mode ---------- */
.dark .siq-proj-create,
[data-theme="dark"] .siq-proj-create { background: #241a1f; border-color: #3d2c34; }
.dark .siq-proj-create input,
[data-theme="dark"] .siq-proj-create input {
  background: #2e2129; border-color: #4a3540; color: #f3e6ec;
}
.dark .siq-proj-card,
[data-theme="dark"] .siq-proj-card { background: #241a1f; border-color: #3d2c34; }
.dark .siq-proj-name,
[data-theme="dark"] .siq-proj-name { color: #f3e6ec; }
.dark .siq-proj-desc,
[data-theme="dark"] .siq-proj-desc { color: #c9a9b6; }
.dark .siq-proj-stat b,
[data-theme="dark"] .siq-proj-stat b { color: #f3e6ec; }
.dark .siq-proj-empty,
[data-theme="dark"] .siq-proj-empty { background: #241a1f; border-color: #4a3540; color: #c9a9b6; }
.dark .siq-proj-empty h4,
[data-theme="dark"] .siq-proj-empty h4 { color: #f3e6ec; }
.dark .siq-proj-modal,
[data-theme="dark"] .siq-proj-modal { background: #241a1f; }
.dark .siq-proj-modal-head,
.dark .siq-proj-modal-foot,
[data-theme="dark"] .siq-proj-modal-head,
[data-theme="dark"] .siq-proj-modal-foot { background: #241a1f; border-color: #3d2c34; }
.dark .siq-proj-modal-head h2,
[data-theme="dark"] .siq-proj-modal-head h2 { color: #f3e6ec; }
.dark .siq-proj-field label,
[data-theme="dark"] .siq-proj-field label { color: #c9a9b6; }
.dark .siq-proj-field input,
.dark .siq-proj-field select,
.dark .siq-proj-field textarea,
[data-theme="dark"] .siq-proj-field input,
[data-theme="dark"] .siq-proj-field select,
[data-theme="dark"] .siq-proj-field textarea {
  background: #2e2129; border-color: #4a3540; color: #f3e6ec;
}
.dark .siq-proj-detail-stat,
[data-theme="dark"] .siq-proj-detail-stat { background: #2e2129; border-color: #4a3540; }
.dark .siq-proj-detail-stat b,
[data-theme="dark"] .siq-proj-detail-stat b { color: #f3e6ec; }
.dark .siq-proj-task-row,
[data-theme="dark"] .siq-proj-task-row { background: #2e2129; border-color: #4a3540; }
.dark .siq-proj-task-title,
[data-theme="dark"] .siq-proj-task-title { color: #f3e6ec; }
.dark .siq-proj-btn.secondary,
.dark .siq-proj-btn.ghost,
[data-theme="dark"] .siq-proj-btn.secondary,
[data-theme="dark"] .siq-proj-btn.ghost { background: #2e2129; border-color: #4a3540; color: #f3e6ec; }
.dark .siq-proj-confirm-msg,
[data-theme="dark"] .siq-proj-confirm-msg { color: #f3e6ec; }
`;

const STATUS_ORDER = ["ACTIVE", "COMPLETED", "ARCHIVED"];

function computeProjectStats(project, tasks) {
  const projectTasks = tasks.filter((t) => String(t.projectId) === String(project.id));
  const total = projectTasks.length;
  const byStatus = Object.keys(COLS).reduce((acc, k) => {
    acc[k] = projectTasks.filter((t) => t.status === k).length;
    return acc;
  }, {});
  const done = byStatus.DONE || 0;
  const pending = total - done;
  const progress = total > 0 ? Math.round((done / total) * 100) : 0;
  const memberSet = new Set(projectTasks.map((t) => t.assignee).filter(Boolean));
  return { projectTasks, total, byStatus, done, pending, progress, memberCount: memberSet.size };
}

function StatusBadge({ status }) {
  const s = PROJECT_STATUSES[status] || PROJECT_STATUSES.ACTIVE;
  return (
    <span className="siq-proj-badge" style={{ color: s.color, background: s.bg }}>
      {s.label}
    </span>
  );
}

function ConfirmDialog({ title, message, confirmLabel, onCancel, onConfirm, busy }) {
  return (
    <div
      className="siq-proj-overlay"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onCancel();
      }}
    >
      <div className="siq-proj-modal small" role="alertdialog" aria-modal="true" aria-label={title}>
        <div className="siq-proj-modal-head">
          <h2>{title}</h2>
          <button className="siq-proj-close" aria-label="Close" onClick={onCancel}>
            Ã—
          </button>
        </div>
        <div className="siq-proj-modal-body">
          <p className="siq-proj-confirm-msg">{message}</p>
        </div>
        <div className="siq-proj-modal-foot">
          <div />
          <div className="siq-proj-right">
            <button className="siq-proj-btn secondary" onClick={onCancel} disabled={busy}>
              Cancel
            </button>
            <button className="siq-proj-btn danger" onClick={onConfirm} disabled={busy}>
              {busy ? "Deleting..." : confirmLabel}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

function ProjectDetailsModal({
  project,
  tasks,
  sprints,
  projects,
  startInEdit,
  isKeyTaken,
  onClose,
  onSave,
  onRequestDelete,
  updateTask,
  deleteTask,
}) {
  const [editing, setEditing] = useState(!!startInEdit);
  const [form, setForm] = useState({
    name: project.name || "",
    key: project.key || "",
    description: project.description || "",
    status: project.status || "ACTIVE",
  });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [viewTask, setViewTask] = useState(null);

  const stats = useMemo(() => computeProjectStats(project, tasks), [project, tasks]);

  const activeSprint = useMemo(() => {
    const sprintIds = new Set(stats.projectTasks.map((t) => t.sprintId).filter(Boolean));
    const candidates = sprints.filter((s) => sprintIds.has(s.id));
    const active = candidates.find((s) => (s.status || "").toUpperCase() === "ACTIVE");
    return active || candidates[0] || null;
  }, [sprints, stats.projectTasks]);

  const set = (patch) => setForm((f) => ({ ...f, ...patch }));

  const handleSave = async () => {
    const name = form.name.trim();
    const key = form.key.trim().toUpperCase();
    if (!name) {
      setError("Project name is required.");
      return;
    }
    if (!key) {
      setError("Project key is required.");
      return;
    }
    if (isKeyTaken(key, project.id)) {
      setError("That project key is already in use. Choose a unique key.");
      return;
    }
    setError("");
    setSaving(true);
    try {
      await onSave({ ...project, name, key, description: form.description, status: form.status });
      setEditing(false);
    } catch (err) {
      setError(err?.message || "Failed to save project. Please try again.");
    } finally {
      setSaving(false);
    }
  };

  const handleTaskSave = async (updated) => {
    if (typeof updateTask !== "function") {
      throw new Error("updateTask handler is not connected to the backend yet.");
    }
    await updateTask(updated);
  };

  const handleTaskDelete = async (t) => {
    await deleteTask(t);
  };

  return (
    <div
      className="siq-proj-overlay"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="siq-proj-modal" role="dialog" aria-modal="true" aria-label="Project details">
        <div className="siq-proj-modal-head">
          <h2>{editing ? "Edit Project" : "Project Details"}</h2>
          <button className="siq-proj-close" aria-label="Close" onClick={onClose}>
            Ã—
          </button>
        </div>

        <div className="siq-proj-modal-body">
          {editing ? (
            <>
              <div className="siq-proj-field">
                <label htmlFor="siq-p-name">Project Name</label>
                <input id="siq-p-name" value={form.name} onChange={(e) => set({ name: e.target.value })} />
              </div>
              <div className="siq-proj-row">
                <div className="siq-proj-field">
                  <label htmlFor="siq-p-key">Project Key</label>
                  <input
                    id="siq-p-key"
                    maxLength={6}
                    value={form.key}
                    onChange={(e) => set({ key: e.target.value.toUpperCase() })}
                  />
                </div>
                <div className="siq-proj-field">
                  <label htmlFor="siq-p-status">Status</label>
                  <select id="siq-p-status" value={form.status} onChange={(e) => set({ status: e.target.value })}>
                    {STATUS_ORDER.map((k) => (
                      <option key={k} value={k}>
                        {PROJECT_STATUSES[k].label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              <div className="siq-proj-field">
                <label htmlFor="siq-p-desc">Description</label>
                <textarea
                  id="siq-p-desc"
                  value={form.description}
                  onChange={(e) => set({ description: e.target.value })}
                />
              </div>
              {error && <p className="siq-proj-err">{error}</p>}
            </>
          ) : (
            <>
              <div>
                <h3 style={{ margin: "0 0 4px", fontSize: 16, color: INK }}>{project.name}</h3>
                <span className="siq-proj-key">{project.key}</span>{" "}
                <StatusBadge status={project.status || "ACTIVE"} />
              </div>
              <p className="siq-proj-desc">{project.description || "No description provided."}</p>

              <div className="siq-proj-detail-grid">
                <div className="siq-proj-detail-stat">
                  <b>{stats.total}</b>
                  <span>Total</span>
                </div>
                <div className="siq-proj-detail-stat">
                  <b>{stats.byStatus.TODO}</b>
                  <span>To Do</span>
                </div>
                <div className="siq-proj-detail-stat">
                  <b>{stats.byStatus.IN_PROGRESS}</b>
                  <span>In Progress</span>
                </div>
                <div className="siq-proj-detail-stat">
                  <b>{stats.byStatus.IN_REVIEW}</b>
                  <span>In Review</span>
                </div>
                <div className="siq-proj-detail-stat">
                  <b>{stats.byStatus.TESTING}</b>
                  <span>Testing</span>
                </div>
                <div className="siq-proj-detail-stat">
                  <b>{stats.byStatus.DONE}</b>
                  <span>Done</span>
                </div>
              </div>

              <div>
                <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 6 }}>
                  <span className="siq-proj-pct">{stats.progress}% complete</span>
                  <span className="siq-proj-pct">
                    Sprint: {activeSprint ? activeSprint.name : "â€”"} Â· Members: {stats.memberCount}
                  </span>
                </div>
                <div className="siq-proj-barwrap">
                  <div className="siq-proj-bar" style={{ width: `${stats.progress}%` }} />
                </div>
              </div>

              <div>
                <label
                  style={{
                    fontSize: 12,
                    fontWeight: 700,
                    letterSpacing: "0.03em",
                    color: "#8a6f7b",
                    textTransform: "uppercase",
                  }}
                >
                  Tasks
                </label>
                <div className="siq-proj-tasklist" style={{ marginTop: 8 }}>
                  {stats.projectTasks.length === 0 && (
                    <p style={{ fontSize: 13, color: "#8a6f7b", margin: 0 }}>No tasks in this project yet.</p>
                  )}
                  {stats.projectTasks.map((t) => {
                    const pr = PRIORITIES[t.priority];
                    const col = COLS[t.status];
                    const sprint = sprints.find((s) => s.id === t.sprintId);
                    return (
                      <div key={String(t.id)} className="siq-proj-task-row" onClick={() => setViewTask(t)}>
                        <span className="siq-proj-task-title">{t.title}</span>
                        {t.assignee && <span className="siq-proj-task-meta">{t.assignee}</span>}
                        {pr && (
                          <span className="siq-proj-task-tag" style={{ color: pr.color, background: pr.bg }}>
                            {pr.label}
                          </span>
                        )}
                        {sprint && <span className="siq-proj-task-meta">{sprint.name}</span>}
                        {col && (
                          <span
                            className="siq-proj-task-tag"
                            style={{ color: "#fff", background: col.color }}
                          >
                            {col.label}
                          </span>
                        )}
                        {t.storyPoints !== undefined && t.storyPoints !== null && t.storyPoints !== "" && (
                          <span className="siq-proj-task-meta">{t.storyPoints} pts</span>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            </>
          )}
        </div>

        <div className="siq-proj-modal-foot">
          {editing ? (
            <>
              <div />
              <div className="siq-proj-right">
                <button
                  className="siq-proj-btn secondary"
                  onClick={() => {
                    setEditing(false);
                    setError("");
                  }}
                  disabled={saving}
                >
                  Cancel
                </button>
                <button className="siq-proj-btn" onClick={handleSave} disabled={saving}>
                  {saving ? "Saving..." : "Save Changes"}
                </button>
              </div>
            </>
          ) : (
            <>
              <button className="siq-proj-btn danger" onClick={() => onRequestDelete(project)}>
                Delete Project
              </button>
              <div className="siq-proj-right">
                <button className="siq-proj-btn secondary" onClick={onClose}>
                  Close
                </button>
                <button className="siq-proj-btn" onClick={() => setEditing(true)}>
                  Edit Project
                </button>
              </div>
            </>
          )}
        </div>
      </div>

      {viewTask && (
        <TaskDetailsModal
          task={viewTask}
          projects={projects}
          sprints={sprints}
          onClose={() => setViewTask(null)}
          onSave={handleTaskSave}
          onDelete={handleTaskDelete}
        />
      )}
    </div>
  );
}

export default function Projects({
  projects = [],
  tasks = [],
  sprints = [],
  pForm = {},
  setPForm = () => {},
  createProject,
  updateProject, // async (updatedProject) => void â€” must persist to the real backend
  deleteProject,
  updateTask, // shared with Board â€” async (updatedTask) => void
  deleteTask, // shared with Board â€” async (task) => void
}) {
  const [createError, setCreateError] = useState("");
  const [detailsProject, setDetailsProject] = useState(null);
  const [detailsEditMode, setDetailsEditMode] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const isKeyTaken = (key, excludeId) =>
    projects.some((p) => p.key?.toUpperCase() === key.toUpperCase() && String(p.id) !== String(excludeId));

  const handleCreate = async () => {
    const name = (pForm.name || "").trim();
    const key = (pForm.key || "").trim().toUpperCase();

    if (!name) {
      setCreateError("Project name is required.");
      return;
    }
    if (!key) {
      setCreateError("Project key is required.");
      return;
    }
    if (isKeyTaken(key, null)) {
      setCreateError("That project key is already in use. Choose a unique key.");
      return;
    }
    setCreateError("");
    try {
      await createProject();
    } catch (err) {
      setCreateError(err?.message || "Failed to create project. Please try again.");
    }
  };

  const openDetails = (project, editMode = false) => {
    setDetailsEditMode(editMode);
    setDetailsProject(project);
  };

  const handleProjectSave = async (updated) => {
    if (typeof updateProject !== "function") {
      throw new Error("updateProject handler is not connected to the backend yet.");
    }
    await updateProject(updated);
    setDetailsProject(updated);
  };

  const requestDelete = (project) => setConfirmDelete(project);

  const confirmDeleteNow = async () => {
    setDeleting(true);
    try {
      await deleteProject(confirmDelete);
      setConfirmDelete(null);
      if (detailsProject && String(detailsProject.id) === String(confirmDelete.id)) {
        setDetailsProject(null);
      }
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="siq-proj">
      <style>{CSS}</style>

      <h3 className="section-title">Create Project</h3>
      <div className="siq-proj-create">
        <div className="siq-proj-create-row">
          <div className="siq-proj-field f-name">
            <input
              placeholder="Project Name"
              value={pForm.name || ""}
              onChange={(e) => setPForm({ ...pForm, name: e.target.value })}
              onKeyDown={(e) => e.key === "Enter" && handleCreate()}
              aria-label="Project name"
            />
          </div>
          <div className="siq-proj-field f-key">
            <input
              placeholder="Key (e.g. SIQ)"
              maxLength={6}
              value={pForm.key || ""}
              onChange={(e) => setPForm({ ...pForm, key: e.target.value.toUpperCase() })}
              onKeyDown={(e) => e.key === "Enter" && handleCreate()}
              aria-label="Project key"
            />
          </div>
          <div className="siq-proj-field f-desc">
            <input
              placeholder="Short description (optional)"
              value={pForm.description || ""}
              onChange={(e) => setPForm({ ...pForm, description: e.target.value })}
              onKeyDown={(e) => e.key === "Enter" && handleCreate()}
              aria-label="Project description"
            />
          </div>
        </div>
        <button className="siq-proj-btn" onClick={handleCreate}>
          Create
        </button>
        {createError && <p className="siq-proj-errline">{createError}</p>}
      </div>

      {projects.length === 0 ? (
        <div className="siq-proj-empty">
          <h4>No projects yet</h4>
          <p>Create your first project to start managing your work.</p>
          <button
            className="siq-proj-btn"
            onClick={() => document.querySelector(".siq-proj-f-name")?.focus()}
          >
            Create Project
          </button>
        </div>
      ) : (
        <div className="siq-proj-grid">
          {projects.map((p) => {
            const stats = computeProjectStats(p, tasks);
            return (
              <div key={p.id} className="siq-proj-card" onClick={() => openDetails(p, false)}>
                <div className="siq-proj-card-top">
                  <div>
                    <h4 className="siq-proj-name">{p.name}</h4>
                    <span className="siq-proj-key">{p.key}</span>
                  </div>
                  <StatusBadge status={p.status || "ACTIVE"} />
                </div>

                <p className="siq-proj-desc">{p.description || "No description provided."}</p>

                <div className="siq-proj-stats">
                  <div className="siq-proj-stat">
                    <b>{stats.total}</b>
                    <span>Total</span>
                  </div>
                  <div className="siq-proj-stat">
                    <b>{stats.done}</b>
                    <span>Completed</span>
                  </div>
                  <div className="siq-proj-stat">
                    <b>{stats.pending}</b>
                    <span>Pending</span>
                  </div>
                </div>

                <div>
                  <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 4 }}>
                    <span className="siq-proj-pct">{stats.progress}%</span>
                  </div>
                  <div className="siq-proj-barwrap">
                    <div className="siq-proj-bar" style={{ width: `${stats.progress}%` }} />
                  </div>
                </div>

                <div className="siq-proj-actions">
                  <button
                    className="siq-proj-btn ghost"
                    onClick={(e) => {
                      e.stopPropagation();
                      openDetails(p, true);
                    }}
                  >
                    Edit
                  </button>
                  <button
                    className="siq-proj-btn ghost danger"
                    onClick={(e) => {
                      e.stopPropagation();
                      requestDelete(p);
                    }}
                  >
                    Delete
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {detailsProject && (
        <ProjectDetailsModal
          project={detailsProject}
          tasks={tasks}
          sprints={sprints}
          projects={projects}
          startInEdit={detailsEditMode}
          isKeyTaken={isKeyTaken}
          onClose={() => setDetailsProject(null)}
          onSave={handleProjectSave}
          onRequestDelete={requestDelete}
          updateTask={updateTask}
          deleteTask={deleteTask}
        />
      )}

      {confirmDelete && (
        <ConfirmDialog
          title="Delete Project"
          message="Are you sure you want to delete this project? All tasks associated with this project may also be removed."
          confirmLabel="Delete Project"
          busy={deleting}
          onCancel={() => setConfirmDelete(null)}
          onConfirm={confirmDeleteNow}
        />
      )}
    </div>
  );
}
