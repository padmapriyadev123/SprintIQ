


import { useState } from "react";
import { COLS, PRIORITIES, ISSUE_TYPES, PINK, PINK_DARK, INK } from "./boardConstants";

/* Scoped styles for the Task Details modal only (prefixed "siq-") */
const CSS = `
.siq-overlay {
  position: fixed;
  inset: 0;
  background: rgba(59, 42, 51, 0.45);
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 20px;
  z-index: 1000;
}
.siq-modal {
  width: 100%;
  max-width: 560px;
  max-height: 90vh;
  overflow-y: auto;
  background: #fff;
  border-radius: 14px;
  box-shadow: 0 20px 60px rgba(59, 42, 51, 0.25);
}
.siq-modal-head {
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
.siq-modal-head h2 { margin: 0; font-size: 16px; font-weight: 700; color: ${INK}; }
.siq-close {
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
.siq-close:hover { color: ${INK}; background: #fce4ec; }

.siq-modal-body { padding: 20px 22px; display: flex; flex-direction: column; gap: 14px; }
.siq-field { display: flex; flex-direction: column; gap: 6px; }
.siq-field label {
  font-size: 12px;
  font-weight: 700;
  letter-spacing: 0.03em;
  color: #8a6f7b;
  text-transform: uppercase;
}
.siq-field input,
.siq-field select,
.siq-field textarea {
  padding: 10px 12px;
  font: inherit;
  font-size: 14px;
  color: ${INK};
  background: #fff;
  border: 1px solid #f3c6d5;
  border-radius: 8px;
  outline: none;
}
.siq-field textarea { min-height: 84px; resize: vertical; font-family: inherit; }
.siq-field input:focus-visible,
.siq-field select:focus-visible,
.siq-field textarea:focus-visible { border-color: ${PINK}; box-shadow: 0 0 0 3px rgba(232, 93, 143, 0.22); }
.siq-static {
  padding: 10px 12px;
  font-size: 14px;
  color: #8a6f7b;
  background: #fdf6f8;
  border: 1px solid #f8d7e0;
  border-radius: 8px;
}
.siq-row { display: grid; grid-template-columns: 1fr 1fr; gap: 14px; }

.siq-modal-foot {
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
.siq-modal-foot .siq-right { display: flex; gap: 10px; }
.siq-err { font-size: 12px; color: #c62828; margin: 0; }

.siq-btn {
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
}
.siq-btn:hover { background: ${PINK_DARK}; }
.siq-btn:disabled { opacity: 0.6; cursor: default; }
.siq-btn.secondary { color: ${INK}; background: #fff; border: 1px solid #f3c6d5; }
.siq-btn.secondary:hover { background: #fff5f7; }
.siq-btn.danger { color: #c62828; background: #fff; border: 1px solid #f3c6d5; }
.siq-btn.danger:hover { background: #ffebee; border-color: #ffcdd2; }

/* Dark mode: matches either a ".dark" ancestor class or a data-theme="dark" attribute.
   If your app uses a different mechanism, tell me and I'll swap the selector. */
.dark .siq-modal,
[data-theme="dark"] .siq-modal { background: #241a1f; }
.dark .siq-modal-head,
.dark .siq-modal-foot,
[data-theme="dark"] .siq-modal-head,
[data-theme="dark"] .siq-modal-foot { background: #241a1f; border-color: #3d2c34; }
.dark .siq-modal-head h2,
[data-theme="dark"] .siq-modal-head h2 { color: #f3e6ec; }
.dark .siq-field label,
[data-theme="dark"] .siq-field label { color: #c9a9b6; }
.dark .siq-field input,
.dark .siq-field select,
.dark .siq-field textarea,
[data-theme="dark"] .siq-field input,
[data-theme="dark"] .siq-field select,
[data-theme="dark"] .siq-field textarea {
  background: #2e2129;
  border-color: #4a3540;
  color: #f3e6ec;
}
.dark .siq-static,
[data-theme="dark"] .siq-static { background: #2e2129; border-color: #4a3540; color: #c9a9b6; }
.dark .siq-btn.secondary,
[data-theme="dark"] .siq-btn.secondary { background: #2e2129; border-color: #4a3540; color: #f3e6ec; }
.dark .siq-btn.danger,
[data-theme="dark"] .siq-btn.danger { background: #2e2129; border-color: #4a3540; }

@media (max-width: 520px) {
  .siq-row { grid-template-columns: 1fr; }
}
`;

const fmtDate = (v) => {
  if (!v) return "";
  const d = new Date(v);
  if (isNaN(d.getTime())) return "";
  return d.toISOString().slice(0, 10);
};

const fmtDisplayDate = (v) => {
  if (!v) return "â€”";
  const d = new Date(v);
  if (isNaN(d.getTime())) return "â€”";
  return d.toLocaleDateString(undefined, { year: "numeric", month: "short", day: "numeric" });
};

/**
 * Shared Task Details modal. Used by Board.jsx and Projects.jsx so both
 * surfaces open the exact same component (no duplicated modal code).
 *
 * Props:
 *  - task: the task being viewed/edited (required)
 *  - projects: array of { id, name } for the Project select
 *  - sprints: array of { id, name } for the Sprint select
 *  - onClose(): called to dismiss the modal
 *  - onSave(updatedTask): async â€” caller must persist to the real backend
 *  - onDelete(task): async â€” caller must persist the delete to the real backend
 */
export default function TaskDetailsModal({ task, projects = [], sprints = [], onClose, onSave, onDelete }) {
  const [form, setForm] = useState({
    title: task.title || "",
    description: task.description || "",
    projectId: task.projectId ?? "",
    assignee: task.assignee || "",
    priority: task.priority || "MEDIUM",
    sprintId: task.sprintId ?? "",
    status: task.status || "TODO",
    dueDate: fmtDate(task.dueDate),
    issueType: task.issueType || "TASK",
  });
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState("");

  const set = (patch) => setForm((f) => ({ ...f, ...patch }));

  const handleSave = async () => {
    if (!form.title.trim()) {
      setError("Title is required.");
      return;
    }
    setError("");
    setSaving(true);
    try {
      await onSave({
        ...task,
        title: form.title.trim(),
        description: form.description,
        projectId: form.projectId,
        assignee: form.assignee,
        priority: form.priority,
        sprintId: form.sprintId,
        status: form.status,
        dueDate: form.dueDate ? new Date(form.dueDate).toISOString() : null,
        issueType: form.issueType,
      });
      onClose();
    } catch (err) {
      setError(err?.message || "Failed to save task. Please try again.");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!window.confirm(`Delete "${task.title}"? This cannot be undone.`)) return;
    setDeleting(true);
    try {
      await onDelete(task);
      onClose();
    } catch (err) {
      setError(err?.message || "Failed to delete task. Please try again.");
      setDeleting(false);
    }
  };

  return (
    <div
      className="siq-overlay"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <style>{CSS}</style>
      <div className="siq-modal" role="dialog" aria-modal="true" aria-label="Task details">
        <div className="siq-modal-head">
          <h2>Task Details</h2>
          <button className="siq-close" aria-label="Close" onClick={onClose}>
            Ã—
          </button>
        </div>

        <div className="siq-modal-body">
          <div className="siq-field">
            <label htmlFor="siq-title">Task Title</label>
            <input id="siq-title" value={form.title} onChange={(e) => set({ title: e.target.value })} />
          </div>

          <div className="siq-field">
            <label htmlFor="siq-desc">Description</label>
            <textarea
              id="siq-desc"
              placeholder="Add a description..."
              value={form.description}
              onChange={(e) => set({ description: e.target.value })}
            />
          </div>

          <div className="siq-row">
            <div className="siq-field">
              <label htmlFor="siq-project">Project</label>
              <select id="siq-project" value={form.projectId} onChange={(e) => set({ projectId: e.target.value })}>
                <option value="">Select Project</option>
                {projects.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="siq-field">
              <label htmlFor="siq-assignee">Assignee</label>
              <input id="siq-assignee" value={form.assignee} onChange={(e) => set({ assignee: e.target.value })} />
            </div>
          </div>

          <div className="siq-row">
            <div className="siq-field">
              <label htmlFor="siq-issuetype">Issue Type</label>
              <select id="siq-issuetype" value={form.issueType} onChange={(e) => set({ issueType: e.target.value })}>
                {Object.keys(ISSUE_TYPES).map((k) => (
                  <option key={k} value={k}>
                    {ISSUE_TYPES[k].label}
                  </option>
                ))}
              </select>
            </div>

            <div className="siq-field">
              <label htmlFor="siq-priority">Priority</label>
              <select id="siq-priority" value={form.priority} onChange={(e) => set({ priority: e.target.value })}>
                {Object.keys(PRIORITIES).map((k) => (
                  <option key={k} value={k}>
                    {PRIORITIES[k].label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="siq-row">
            <div className="siq-field">
              <label htmlFor="siq-sprint">Sprint</label>
              <select id="siq-sprint" value={form.sprintId} onChange={(e) => set({ sprintId: e.target.value })}>
                <option value="">Select Sprint</option>
                {sprints.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="siq-field">
              <label htmlFor="siq-status">Status</label>
              <select id="siq-status" value={form.status} onChange={(e) => set({ status: e.target.value })}>
                {Object.keys(COLS).map((k) => (
                  <option key={k} value={k}>
                    {COLS[k].label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="siq-row">
            <div className="siq-field">
              <label htmlFor="siq-due">Due Date</label>
              <input id="siq-due" type="date" value={form.dueDate} onChange={(e) => set({ dueDate: e.target.value })} />
            </div>
          </div>

          <div className="siq-field">
            <label>Created Date</label>
            <div className="siq-static">{fmtDisplayDate(task.createdAt)}</div>
          </div>

          {error && <p className="siq-err">{error}</p>}
        </div>

        <div className="siq-modal-foot">
          <button className="siq-btn danger" onClick={handleDelete} disabled={deleting || saving}>
            {deleting ? "Deleting..." : "Delete Task"}
          </button>
          <div className="siq-right">
            <button className="siq-btn secondary" onClick={onClose} disabled={saving || deleting}>
              Cancel
            </button>
            <button className="siq-btn" onClick={handleSave} disabled={saving || deleting}>
              {saving ? "Saving..." : "Save Changes"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
