import { useEffect, useMemo, useState } from "react";
import { DragDropContext, Droppable, Draggable } from "@hello-pangea/dnd";
import TaskDetailsModal from "./Taskdetailsmodal";

/*
  Backlog page.

  Wiring in App.jsx (unchanged):
    <Backlog tasks={tasks} projects={projects} sprints={sprints}
             createTask={createTask} updateTask={updateTask} deleteTask={deleteTask} />

  Task keys (PPKV-1, PPKV-2 ...) are short per-project sequence numbers ordered by
  createdAt (see taskKeyNumbers), not the raw database id.

  THEME: every colour below comes from the App.css theme variables
  (--card, --text, --border, --primary ...), so this page follows the light / dark
  toggle exactly like the rest of the app.
*/

const ISSUE_TYPES = ["TASK", "STORY", "BUG", "FEATURE", "TECHNICAL_TASK"];
const ISSUE_TYPE_LABELS = {
  TASK: "Task",
  STORY: "Story",
  BUG: "Bug",
  FEATURE: "Feature",
  TECHNICAL_TASK: "Technical Task",
};
const PRIORITY_ORDER = ["URGENT", "HIGH", "MEDIUM", "LOW"];
const PRIORITY_META = {
  URGENT: { label: "Urgent" },
  HIGH: { label: "High" },
  MEDIUM: { label: "Medium" },
  LOW: { label: "Low" },
};
const POINT_OPTIONS = [0, 1, 2, 3, 5, 8, 13, 21];
const ORDER_KEY = "siq_backlog_order_v1";

const CSS = `
.siq-bl {
  --pr-urgent: #C62828; --pr-high: #C2417A; --pr-medium: #B8860B; --pr-low: #2E7D32;
  color: var(--text);
}
.app-root:not(.light) .siq-bl {
  --pr-urgent: #F07878; --pr-high: #F58BB0; --pr-medium: #F2C15E; --pr-low: #5ED19A;
}

.siq-bl-head { display: flex; flex-wrap: wrap; justify-content: space-between; align-items: flex-start; gap: 12px; margin-bottom: 4px; }
.siq-bl-head h2 { margin: 0 0 4px; font-size: 22px; font-weight: 700; color: var(--text); }
.siq-bl-head p { margin: 0; font-size: 13px; color: var(--text-muted); }

.siq-bl-summary { display: grid; grid-template-columns: repeat(4, 1fr); gap: 12px; margin: 16px 0 18px; }
@media (max-width: 800px) { .siq-bl-summary { grid-template-columns: repeat(2, 1fr); } }
.siq-bl-sumcard { background: var(--card); border: 1px solid var(--border); border-radius: 12px; padding: 12px 14px; }
.siq-bl-sumcard b { display: block; font-size: 20px; color: var(--text); }
.siq-bl-sumcard span { font-size: 11px; color: var(--text-muted); }

.siq-bl-toolbar { display: flex; flex-wrap: wrap; gap: 10px; align-items: center; margin-bottom: 16px; }
.siq-bl-search, .siq-bl-select, .siq-bl-sprintselect {
  border: 1px solid var(--border-strong); background: var(--input); color: var(--text); font: inherit; outline: none;
}
.siq-bl-search { flex: 1 1 220px; min-width: 180px; height: 36px; padding: 0 12px; border-radius: 8px; font-size: 13px; }
.siq-bl-search::placeholder { color: var(--text-faint); opacity: 1; }
.siq-bl-select { height: 36px; padding: 0 8px; border-radius: 8px; font-size: 13px; }
.siq-bl-search:focus, .siq-bl-select:focus, .siq-bl-sprintselect:focus,
.siq-bl-field input:focus, .siq-bl-field select:focus, .siq-bl-field textarea:focus {
  border-color: var(--primary); box-shadow: 0 0 0 3px color-mix(in srgb, var(--primary) 20%, transparent);
}

.siq-bl-btn { height: 36px; padding: 0 16px; font: inherit; font-size: 13px; font-weight: 600; color: #fff; background: var(--primary); border: 0; border-radius: 8px; cursor: pointer; white-space: nowrap; transition: background .15s ease; }
.siq-bl-btn:hover { background: var(--primary-hover); }
.siq-bl-btn:focus-visible, .siq-bl-clearlink:focus-visible, .siq-bl-close:focus-visible { outline: 2px solid var(--primary); outline-offset: 2px; }
.siq-bl-btn:disabled { background: var(--border); color: var(--text-disabled); cursor: not-allowed; }
.siq-bl-btn.secondary { color: var(--text); background: var(--card); border: 1px solid var(--border-strong); }
.siq-bl-btn.secondary:hover:not(:disabled) { background: var(--card-hover); border-color: var(--primary); }
.siq-bl-clearlink { font-size: 12px; font-weight: 600; color: var(--siq-primary-text); background: none; border: 0; cursor: pointer; }
.siq-bl-clearlink:hover { text-decoration: underline; }

.siq-bl-planbar { display: flex; align-items: center; justify-content: space-between; gap: 10px; background: var(--card-hover); border: 1px solid var(--border); border-radius: 10px; padding: 10px 14px; margin-bottom: 14px; }
.siq-bl-planbar span { font-size: 13px; color: var(--text); }
.siq-bl-planbar .right { display: flex; gap: 8px; align-items: center; }

.siq-bl-section { margin-bottom: 24px; }
.siq-bl-section-head { display: flex; align-items: center; gap: 10px; margin-bottom: 10px; cursor: pointer; }
.siq-bl-section-head h3 { margin: 0; font-size: 14px; font-weight: 700; letter-spacing: 0.03em; color: var(--text); text-transform: uppercase; }
.siq-bl-section-meta { font-size: 11px; color: var(--text-muted); }
.siq-bl-caret { font-size: 11px; color: var(--text-muted); }

.siq-bl-item {
  display: flex; align-items: center; gap: 10px; padding: 10px 12px;
  background: var(--card); border: 1px solid var(--border); border-radius: 10px;
  margin-bottom: 8px; cursor: pointer; transition: border-color .15s ease, background .15s ease;
}
.siq-bl-item:hover { border-color: var(--primary); background: var(--card-hover); }
.siq-bl-item.dragging { box-shadow: 0 8px 20px rgba(232, 93, 143, 0.25); }
.siq-bl-item.blocked { border-left: 3px solid var(--error); }
.siq-bl-check { flex-shrink: 0; accent-color: var(--primary); }
.siq-bl-handle { flex-shrink: 0; color: var(--text-faint); cursor: grab; font-size: 14px; letter-spacing: -2px; }
.siq-bl-key { font-size: 11px; font-weight: 700; color: var(--siq-primary-text); width: 66px; flex-shrink: 0; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.siq-bl-title { flex: 1 1 180px; min-width: 0; font-size: 13px; font-weight: 600; color: var(--text); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.siq-bl-pill { font-size: 10px; font-weight: 700; padding: 2px 8px; border-radius: 999px; white-space: nowrap; flex-shrink: 0; }
.siq-bl-pill.type { color: var(--text-muted); background: var(--card-hover); border: 1px solid var(--border); }
.siq-bl-pill.pr-URGENT { color: var(--pr-urgent); background: color-mix(in srgb, var(--pr-urgent) 15%, transparent); }
.siq-bl-pill.pr-HIGH { color: var(--pr-high); background: color-mix(in srgb, var(--pr-high) 15%, transparent); }
.siq-bl-pill.pr-MEDIUM { color: var(--pr-medium); background: color-mix(in srgb, var(--pr-medium) 15%, transparent); }
.siq-bl-pill.pr-LOW { color: var(--pr-low); background: color-mix(in srgb, var(--pr-low) 15%, transparent); }
.siq-bl-meta { font-size: 11px; color: var(--text-muted); white-space: nowrap; flex-shrink: 0; }
.siq-bl-sprintselect { height: 28px; padding: 0 6px; font-size: 11px; border-radius: 6px; flex-shrink: 0; }

.siq-bl-empty { text-align: center; padding: 40px 20px; background: var(--card); border: 1px dashed var(--border-strong); border-radius: 14px; color: var(--text-muted); }
.siq-bl-empty h4 { margin: 0 0 6px; color: var(--text); }
.siq-bl-empty p { margin: 0; }

.siq-bl-modal-overlay { position: fixed; inset: 0; background: rgba(20, 8, 14, 0.6); display: flex; align-items: center; justify-content: center; padding: 20px; z-index: 1000; }
.siq-bl-modal { width: 100%; max-width: 560px; max-height: 90vh; overflow-y: auto; background: var(--card); color: var(--text); border: 1px solid var(--border); border-radius: 14px; box-shadow: 0 20px 50px rgba(0, 0, 0, 0.35); }
.siq-bl-modal-head { display: flex; justify-content: space-between; align-items: center; padding: 18px 22px; border-bottom: 1px solid var(--border); }
.siq-bl-modal-head h2 { margin: 0; font-size: 16px; color: var(--text); }
.siq-bl-modal-body { padding: 20px 22px; display: flex; flex-direction: column; gap: 14px; }
.siq-bl-modal-foot { display: flex; justify-content: flex-end; gap: 10px; padding: 16px 22px; border-top: 1px solid var(--border); }
.siq-bl-field { display: flex; flex-direction: column; gap: 6px; }
.siq-bl-field label { font-size: 11px; font-weight: 700; letter-spacing: 0.03em; color: var(--text-muted); text-transform: uppercase; }
.siq-bl-field input, .siq-bl-field select, .siq-bl-field textarea {
  padding: 10px 12px; font: inherit; font-size: 14px; color: var(--text); background: var(--input);
  border: 1px solid var(--border-strong); border-radius: 8px; outline: none;
}
.siq-bl-field textarea { min-height: 70px; resize: vertical; }
.siq-bl-row2 { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; }
.siq-bl-close { width: 28px; height: 28px; border: 0; background: transparent; font-size: 18px; color: var(--text-muted); cursor: pointer; border-radius: 8px; }
.siq-bl-close:hover { background: var(--card-hover); color: var(--text); }
.siq-bl-err { font-size: 12px; color: var(--error); margin: 0; }
`;

function fmtShortDate(v) {
  if (!v) return null;
  const d = new Date(v);
  if (isNaN(d.getTime())) return null;
  return d.toLocaleDateString(undefined, { month: "short", day: "numeric" });
}

function loadOrder() {
  try {
    const raw = localStorage.getItem(ORDER_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

function saveOrder(ids) {
  try {
    localStorage.setItem(ORDER_KEY, JSON.stringify(ids));
  } catch {
    /* ignore storage errors */
  }
}

function PriorityPill({ priority }) {
  const key = PRIORITY_META[priority] ? priority : "MEDIUM";
  return <span className={`siq-bl-pill pr-${key}`}>{PRIORITY_META[key].label}</span>;
}

function IssueTypePill({ type }) {
  if (!type) return null;
  return <span className="siq-bl-pill type">{ISSUE_TYPE_LABELS[type] || type}</span>;
}

function BacklogRow({ task, project, keyNumber, sprints, index, draggable, selected, onToggleSelect, onOpen, onMoveSprint, onPoints }) {
  const due = fmtShortDate(task.dueDate);
  const displayKey = project ? `${project.key}-${keyNumber ?? "?"}` : `#${keyNumber ?? task.id}`;
  const content = (dragProvided, dragSnapshot) => (
    <div
      ref={dragProvided?.innerRef}
      {...(dragProvided?.draggableProps || {})}
      {...(dragProvided?.dragHandleProps || {})}
      className={`siq-bl-item${dragSnapshot?.isDragging ? " dragging" : ""}${task.blocked ? " blocked" : ""}`}
      onClick={() => onOpen(task)}
    >
      {onToggleSelect && (
        <input
          type="checkbox"
          className="siq-bl-check"
          checked={!!selected}
          onClick={(e) => e.stopPropagation()}
          onChange={() => onToggleSelect(task.id)}
        />
      )}
      {draggable && <span className="siq-bl-handle" aria-hidden="true">{"\u22EE\u22EE"}</span>}
      <span className="siq-bl-key" title={displayKey}>{displayKey}</span>
      <span className="siq-bl-title" title={task.title}>{task.title}</span>
      <IssueTypePill type={task.issueType} />
      <PriorityPill priority={task.priority} />
      {task.assignee && <span className="siq-bl-meta">{task.assignee}</span>}
      <select
        className="siq-bl-sprintselect"
        value={task.storyPoints ?? ""}
        aria-label="Story points"
        onClick={(e) => e.stopPropagation()}
        onChange={(e) => onPoints(task, e.target.value === "" ? null : Number(e.target.value))}
      >
        <option value="">{"\u2013"}</option>
        {POINT_OPTIONS.map((p) => (
          <option key={p} value={p}>{p} pts</option>
        ))}
      </select>
      {due && <span className="siq-bl-meta">Due: {due}</span>}
      <select
        className="siq-bl-sprintselect"
        value={task.sprintId ?? ""}
        aria-label="Sprint"
        onClick={(e) => e.stopPropagation()}
        onChange={(e) => onMoveSprint(task, e.target.value || null)}
      >
        <option value="">Backlog</option>
        {sprints.map((s) => (
          <option key={s.id} value={s.id}>{s.name}</option>
        ))}
      </select>
    </div>
  );

  if (!draggable) return content(null, null);

  return (
    <Draggable draggableId={String(task.id)} index={index}>
      {(dragProvided, dragSnapshot) => content(dragProvided, dragSnapshot)}
    </Draggable>
  );
}

function CreateTaskModal({ projects, sprints, onClose, onCreate }) {
  const [form, setForm] = useState({
    title: "",
    description: "",
    projectId: "",
    issueType: "TASK",
    priority: "MEDIUM",
    assignee: "",
    storyPoints: "",
    sprintId: "",
    dueDate: "",
  });
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const set = (patch) => setForm((f) => ({ ...f, ...patch }));

  const submit = async () => {
    if (!form.title.trim()) return setError("Task title is required.");
    if (!form.projectId) return setError("Project is required.");
    setError("");
    setSaving(true);
    try {
      await onCreate({
        title: form.title.trim(),
        description: form.description,
        projectId: form.projectId,
        issueType: form.issueType,
        priority: form.priority,
        assignee: form.assignee,
        storyPoints: form.storyPoints === "" ? null : Number(form.storyPoints),
        sprintId: form.sprintId || null,
        dueDate: form.dueDate ? new Date(form.dueDate).toISOString() : null,
        status: "TODO",
      });
      onClose();
    } catch (err) {
      setError(err?.message || "Failed to create task.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="siq-bl-modal-overlay" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="siq-bl-modal" role="dialog" aria-modal="true" aria-label="Create task">
        <div className="siq-bl-modal-head">
          <h2>Create Task</h2>
          <button className="siq-bl-close" onClick={onClose} aria-label="Close">{"\u00D7"}</button>
        </div>
        <div className="siq-bl-modal-body">
          <div className="siq-bl-field">
            <label>Task Title</label>
            <input value={form.title} onChange={(e) => set({ title: e.target.value })} />
          </div>
          <div className="siq-bl-field">
            <label>Description</label>
            <textarea value={form.description} onChange={(e) => set({ description: e.target.value })} />
          </div>
          <div className="siq-bl-row2">
            <div className="siq-bl-field">
              <label>Project</label>
              <select value={form.projectId} onChange={(e) => set({ projectId: e.target.value })}>
                <option value="">Select project</option>
                {projects.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
              </select>
            </div>
            <div className="siq-bl-field">
              <label>Issue Type</label>
              <select value={form.issueType} onChange={(e) => set({ issueType: e.target.value })}>
                {ISSUE_TYPES.map((t) => <option key={t} value={t}>{ISSUE_TYPE_LABELS[t]}</option>)}
              </select>
            </div>
          </div>
          <div className="siq-bl-row2">
            <div className="siq-bl-field">
              <label>Priority</label>
              <select value={form.priority} onChange={(e) => set({ priority: e.target.value })}>
                {PRIORITY_ORDER.map((p) => <option key={p} value={p}>{PRIORITY_META[p].label}</option>)}
              </select>
            </div>
            <div className="siq-bl-field">
              <label>Assignee</label>
              <input value={form.assignee} onChange={(e) => set({ assignee: e.target.value })} placeholder="Type a name" />
            </div>
          </div>
          <div className="siq-bl-row2">
            <div className="siq-bl-field">
              <label>Story Points</label>
              <select value={form.storyPoints} onChange={(e) => set({ storyPoints: e.target.value })}>
                <option value="">{"\u2013"}</option>
                {POINT_OPTIONS.map((p) => <option key={p} value={p}>{p}</option>)}
              </select>
            </div>
            <div className="siq-bl-field">
              <label>Sprint</label>
              <select value={form.sprintId} onChange={(e) => set({ sprintId: e.target.value })}>
                <option value="">Backlog (no sprint)</option>
                {sprints.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
              </select>
            </div>
          </div>
          <div className="siq-bl-field">
            <label>Due Date</label>
            <input type="date" max="2100-12-31" value={form.dueDate} onChange={(e) => set({ dueDate: e.target.value })} />
          </div>
          {error && <p className="siq-bl-err">{error}</p>}
        </div>
        <div className="siq-bl-modal-foot">
          <button className="siq-bl-btn secondary" onClick={onClose} disabled={saving}>Cancel</button>
          <button className="siq-bl-btn" onClick={submit} disabled={saving}>{saving ? "Creating..." : "Create Task"}</button>
        </div>
      </div>
    </div>
  );
}

export default function Backlog({
  tasks = [],
  projects = [],
  sprints = [],
  createTask,
  updateTask,
  deleteTask,
}) {
  const [search, setSearch] = useState("");
  const [filters, setFilters] = useState({ project: "", issueType: "", priority: "", assignee: "", sprint: "", status: "" });
  const [sortBy, setSortBy] = useState("order");
  const [showCreate, setShowCreate] = useState(false);
  const [viewTask, setViewTask] = useState(null);
  const [collapsed, setCollapsed] = useState({});
  const [planning, setPlanning] = useState(false);
  const [selectedIds, setSelectedIds] = useState(new Set());
  const [planSprintId, setPlanSprintId] = useState("");
  const [order, setOrder] = useState(() => loadOrder());

  const projectById = useMemo(() => new Map(projects.map((p) => [String(p.id), p])), [projects]);

  // Short, stable, per-project sequential key numbers (PPKV-1, PPKV-2, ...)
  const taskKeyNumbers = useMemo(() => {
    const byProject = new Map();
    tasks.forEach((t) => {
      const pid = String(t.projectId);
      if (!byProject.has(pid)) byProject.set(pid, []);
      byProject.get(pid).push(t);
    });
    const map = new Map();
    byProject.forEach((list) => {
      const sorted = [...list].sort((a, b) => {
        const da = new Date(a.createdAt || 0).getTime();
        const db = new Date(b.createdAt || 0).getTime();
        if (da !== db) return da - db;
        return String(a.id).localeCompare(String(b.id));
      });
      sorted.forEach((t, idx) => map.set(String(t.id), idx + 1));
    });
    return map;
  }, [tasks]);

  const assigneeOptions = useMemo(
    () => Array.from(new Set(tasks.map((t) => t.assignee).filter(Boolean))).sort(),
    [tasks]
  );

  const matchesFilters = (t) => {
    if (filters.project && String(t.projectId) !== String(filters.project)) return false;
    if (filters.issueType && t.issueType !== filters.issueType) return false;
    if (filters.priority && t.priority !== filters.priority) return false;
    if (filters.assignee && t.assignee !== filters.assignee) return false;
    if (filters.sprint === "backlog" && t.sprintId) return false;
    if (filters.sprint && filters.sprint !== "backlog" && String(t.sprintId) !== String(filters.sprint)) return false;
    if (filters.status && t.status !== filters.status) return false;
    if (search.trim()) {
      const q = search.trim().toLowerCase();
      const project = projectById.get(String(t.projectId));
      const hay = [t.title, t.assignee, project?.name, project?.key, String(t.id)].filter(Boolean).join(" ").toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  };

  const filteredTasks = useMemo(() => tasks.filter(matchesFilters), [tasks, filters, search, projectById]);

  const backlogTasks = useMemo(() => filteredTasks.filter((t) => !t.sprintId), [filteredTasks]);
  const sprintGroups = useMemo(() => {
    return sprints.map((s) => ({
      sprint: s,
      tasks: filteredTasks.filter((t) => String(t.sprintId) === String(s.id)),
    }));
  }, [sprints, filteredTasks]);

  const sortedBacklog = useMemo(() => {
    const list = [...backlogTasks];
    if (sortBy === "priority") {
      list.sort((a, b) => PRIORITY_ORDER.indexOf(a.priority) - PRIORITY_ORDER.indexOf(b.priority));
    } else if (sortBy === "points") {
      list.sort((a, b) => (Number(b.storyPoints) || 0) - (Number(a.storyPoints) || 0));
    } else if (sortBy === "created") {
      list.sort((a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0));
    } else if (sortBy === "due") {
      list.sort((a, b) => new Date(a.dueDate || "9999-12-31") - new Date(b.dueDate || "9999-12-31"));
    } else {
      const rank = new Map(order.map((id, i) => [String(id), i]));
      list.sort((a, b) => {
        const ra = rank.has(String(a.id)) ? rank.get(String(a.id)) : Infinity;
        const rb = rank.has(String(b.id)) ? rank.get(String(b.id)) : Infinity;
        return ra - rb;
      });
    }
    return list;
  }, [backlogTasks, sortBy, order]);

  useEffect(() => {
    const ids = tasks.filter((t) => !t.sprintId).map((t) => String(t.id));
    setOrder((prev) => {
      const known = prev.filter((id) => ids.includes(id));
      const newer = ids.filter((id) => !known.includes(id));
      const next = [...known, ...newer];
      if (next.length !== prev.length || next.some((id, i) => id !== prev[i])) {
        saveOrder(next);
        return next;
      }
      return prev;
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tasks.length]);

  const summary = useMemo(() => {
    const total = backlogTasks.length;
    const unassigned = backlogTasks.filter((t) => !t.assignee).length;
    const highPriority = backlogTasks.filter((t) => t.priority === "HIGH" || t.priority === "URGENT").length;
    const totalPoints = backlogTasks.reduce((sum, t) => sum + (Number(t.storyPoints) || 0), 0);
    return { total, unassigned, highPriority, totalPoints };
  }, [backlogTasks]);

  const clearFilters = () => setFilters({ project: "", issueType: "", priority: "", assignee: "", sprint: "", status: "" });
  const hasActiveFilters = Object.values(filters).some(Boolean);

  const handleMoveSprint = async (task, sprintId) => {
    if (typeof updateTask === "function") await updateTask({ ...task, sprintId });
  };
  const handlePoints = async (task, storyPoints) => {
    if (typeof updateTask === "function") await updateTask({ ...task, storyPoints });
  };
  const handleReorder = (result) => {
    if (!result.destination) return;
    const ids = sortedBacklog.map((t) => String(t.id));
    const [moved] = ids.splice(result.source.index, 1);
    ids.splice(result.destination.index, 0, moved);
    const others = order.filter((id) => !ids.includes(id));
    const next = [...ids, ...others];
    setOrder(next);
    saveOrder(next);
  };

  const toggleSelect = (id) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };
  const selectedTasks = backlogTasks.filter((t) => selectedIds.has(t.id));
  const selectedPoints = selectedTasks.reduce((sum, t) => sum + (Number(t.storyPoints) || 0), 0);

  const addSelectedToSprint = async () => {
    if (!planSprintId || selectedTasks.length === 0 || typeof updateTask !== "function") return;
    for (const t of selectedTasks) {
      await updateTask({ ...t, sprintId: planSprintId });
    }
    setSelectedIds(new Set());
    setPlanning(false);
    setPlanSprintId("");
  };

  const toggleCollapse = (id) => setCollapsed((c) => ({ ...c, [id]: !c[id] }));

  const handleTaskSave = async (updated) => {
    if (typeof updateTask !== "function") throw new Error("updateTask handler is not connected yet.");
    await updateTask(updated);
  };
  const handleTaskDelete = async (t) => {
    if (typeof deleteTask === "function") await deleteTask(t);
  };

  return (
    <div className="siq-bl">
      <style>{CSS}</style>

      <div className="siq-bl-head">
        <div>
          <h2>Backlog</h2>
          <p>Plan, prioritize and organize upcoming work.</p>
        </div>
        <button className="siq-bl-btn" onClick={() => setShowCreate(true)}>+ Create Task</button>
      </div>

      <div className="siq-bl-summary">
        <div className="siq-bl-sumcard"><b>{summary.total}</b><span>Total Backlog Items</span></div>
        <div className="siq-bl-sumcard"><b>{summary.unassigned}</b><span>Unassigned</span></div>
        <div className="siq-bl-sumcard"><b>{summary.highPriority}</b><span>High Priority</span></div>
        <div className="siq-bl-sumcard"><b>{summary.totalPoints}</b><span>Total Story Points</span></div>
      </div>

      <div className="siq-bl-toolbar">
        <input
          className="siq-bl-search"
          placeholder="Search backlog..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        <select className="siq-bl-select" value={filters.project} onChange={(e) => setFilters({ ...filters, project: e.target.value })}>
          <option value="">All Projects</option>
          {projects.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
        </select>
        <select className="siq-bl-select" value={filters.issueType} onChange={(e) => setFilters({ ...filters, issueType: e.target.value })}>
          <option value="">All Types</option>
          {ISSUE_TYPES.map((t) => <option key={t} value={t}>{ISSUE_TYPE_LABELS[t]}</option>)}
        </select>
        <select className="siq-bl-select" value={filters.priority} onChange={(e) => setFilters({ ...filters, priority: e.target.value })}>
          <option value="">All Priorities</option>
          {PRIORITY_ORDER.map((p) => <option key={p} value={p}>{PRIORITY_META[p].label}</option>)}
        </select>
        <select className="siq-bl-select" value={filters.assignee} onChange={(e) => setFilters({ ...filters, assignee: e.target.value })}>
          <option value="">All Assignees</option>
          {assigneeOptions.map((a) => <option key={a} value={a}>{a}</option>)}
        </select>
        <select className="siq-bl-select" value={filters.sprint} onChange={(e) => setFilters({ ...filters, sprint: e.target.value })}>
          <option value="">All Sprints</option>
          <option value="backlog">Backlog only</option>
          {sprints.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
        </select>
        <select className="siq-bl-select" value={sortBy} onChange={(e) => setSortBy(e.target.value)}>
          <option value="order">Sort: Backlog Order</option>
          <option value="priority">Sort: Priority</option>
          <option value="points">Sort: Story Points</option>
          <option value="created">Sort: Created Date</option>
          <option value="due">Sort: Due Date</option>
        </select>
        {hasActiveFilters && <button className="siq-bl-clearlink" onClick={clearFilters}>Clear Filters</button>}
        <button className="siq-bl-btn secondary" onClick={() => setPlanning((v) => !v)}>
          {planning ? "Cancel Planning" : "Plan Sprint"}
        </button>
      </div>

      {planning && (
        <div className="siq-bl-planbar">
          <span>{selectedTasks.length} selected {"\u00B7"} {selectedPoints} story points</span>
          <div className="right">
            <select className="siq-bl-select" value={planSprintId} onChange={(e) => setPlanSprintId(e.target.value)}>
              <option value="">Choose sprint...</option>
              {sprints.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
            </select>
            <button className="siq-bl-btn" disabled={!planSprintId || selectedTasks.length === 0} onClick={addSelectedToSprint}>
              Add to Sprint
            </button>
          </div>
        </div>
      )}

      <div className="siq-bl-section">
        <div className="siq-bl-section-head">
          <h3>Backlog</h3>
          <span className="siq-bl-section-meta">{sortedBacklog.length} items</span>
        </div>

        {sortedBacklog.length === 0 ? (
          <div className="siq-bl-empty">
            <h4>No backlog items</h4>
            <p>Use &quot;+ Create Task&quot; at the top right to add work here, then move it into a sprint.</p>
          </div>
        ) : sortBy === "order" ? (
          <DragDropContext onDragEnd={handleReorder}>
            <Droppable droppableId="backlog-order">
              {(provided) => (
                <div ref={provided.innerRef} {...provided.droppableProps}>
                  {sortedBacklog.map((t, idx) => (
                    <BacklogRow
                      key={t.id}
                      task={t}
                      project={projectById.get(String(t.projectId))}
                      keyNumber={taskKeyNumbers.get(String(t.id))}
                      sprints={sprints}
                      index={idx}
                      draggable
                      selected={selectedIds.has(t.id)}
                      onToggleSelect={planning ? toggleSelect : null}
                      onOpen={(task) => !planning && setViewTask(task)}
                      onMoveSprint={handleMoveSprint}
                      onPoints={handlePoints}
                    />
                  ))}
                  {provided.placeholder}
                </div>
              )}
            </Droppable>
          </DragDropContext>
        ) : (
          sortedBacklog.map((t, idx) => (
            <BacklogRow
              key={t.id}
              task={t}
              project={projectById.get(String(t.projectId))}
              keyNumber={taskKeyNumbers.get(String(t.id))}
              sprints={sprints}
              index={idx}
              draggable={false}
              selected={selectedIds.has(t.id)}
              onToggleSelect={planning ? toggleSelect : null}
              onOpen={(task) => !planning && setViewTask(task)}
              onMoveSprint={handleMoveSprint}
              onPoints={handlePoints}
            />
          ))
        )}
      </div>

      <div className="siq-bl-section">
        <div className="siq-bl-section-head">
          <h3>Sprints</h3>
        </div>
        {sprintGroups.length === 0 && <div className="siq-bl-empty"><h4>No sprints yet</h4></div>}
        {sprintGroups.map(({ sprint, tasks: sTasks }) => {
          const points = sTasks.reduce((sum, t) => sum + (Number(t.storyPoints) || 0), 0);
          const isCollapsed = collapsed[sprint.id];
          return (
            <div key={sprint.id} style={{ marginBottom: 14 }}>
              <div className="siq-bl-section-head" onClick={() => toggleCollapse(sprint.id)}>
                <span className="siq-bl-caret">{isCollapsed ? "\u25B6" : "\u25BC"}</span>
                <h3 style={{ textTransform: "none" }}>{sprint.name}</h3>
                <span className="siq-bl-section-meta">
                  {fmtShortDate(sprint.startDate) || "\u2014"} {"\u2013"} {fmtShortDate(sprint.endDate) || "\u2014"} {"\u00B7"} {sTasks.length} issues {"\u00B7"} {points} pts
                </span>
              </div>
              {!isCollapsed && (
                sTasks.length === 0 ? (
                  <div className="siq-bl-empty" style={{ padding: "16px" }}>No tasks in this sprint yet</div>
                ) : (
                  sTasks.map((t, idx) => (
                    <BacklogRow
                      key={t.id}
                      task={t}
                      project={projectById.get(String(t.projectId))}
                      keyNumber={taskKeyNumbers.get(String(t.id))}
                      sprints={sprints}
                      index={idx}
                      draggable={false}
                      onOpen={setViewTask}
                      onMoveSprint={handleMoveSprint}
                      onPoints={handlePoints}
                    />
                  ))
                )
              )}
            </div>
          );
        })}
      </div>

      {showCreate && (
        <CreateTaskModal
          projects={projects}
          sprints={sprints}
          onClose={() => setShowCreate(false)}
          onCreate={async (data) => {
            if (typeof createTask !== "function") throw new Error("createTask handler is not connected yet.");
            const ok = await createTask(data);
            if (ok === false) throw new Error("Could not create the task. Check the error message at the top of the page.");
          }}
        />
      )}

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