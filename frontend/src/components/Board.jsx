import { useEffect, useMemo, useRef, useState } from "react";
import { DragDropContext, Droppable, Draggable } from "@hello-pangea/dnd";
import { COLS, PRIORITIES } from "./boardConstants";
import TaskDetailsModal from "./Taskdetailsmodal";

/*
  PROPS (wire these in App.jsx):
  - projects, tasks, sprints : arrays from your backend (same state used by
    Dashboard / Backlog / Calendar / Analytics / Reports, so nothing is duplicated)
  - createTask(task), updateTask(task), deleteTask(task) : async, call the backend
  - onRefresh() : async, re-fetches projects + tasks + sprints (no page reload)
  - createProject(name) : OPTIONAL async, returns the new project ({ id, name }).
    Only used when someone types a project name that does not exist yet.

  TASK SHAPE:
  { id, title, description, project (text), projectId, status, assignee,
    priority, storyPoints, sprintId, dueDate, createdAt }

  PROJECT BEHAVIOUR:
  Project is typed as text and saved on the task as `project`. If the text
  matches an existing project (case-insensitive) the task also gets that
  project's `projectId`, so the pages that group by projectId keep working.
*/

const STATUS_ORDER = ["TODO", "IN_PROGRESS", "IN_REVIEW", "TESTING", "DONE"];
const POINT_VALUES = [0, 1, 2, 3, 5, 8, 13, 21];
const EMPTY_FILTERS = { project: "", assignee: "", priority: "", sprint: "", status: "", due: "" };

const DUE_OPTIONS = [
  { value: "overdue", label: "Overdue" },
  { value: "today", label: "Due today" },
  { value: "week", label: "Due in next 7 days" },
  { value: "none", label: "No due date" },
];

const CSS = `
.siq-board {
  --sb-bg: var(--page-bg, #FFF8FA);
  --sb-card: var(--card-bg, #FFFFFF);
  --sb-border: var(--border, #F3CAD9);
  --sb-primary: var(--primary, #E85D8F);
  --sb-primary-dark: var(--primary-dark, #D94A7A);
  --sb-primary-light: var(--primary-light, #FCE7F0);
  --sb-pink-text: var(--pink-text, #D94A7A);
  --sb-text: var(--text, #2D1F26);
  --sb-muted: var(--muted, #7A6570);
  --sb-danger: var(--error, #D64545);
  --sb-ring: rgba(232, 93, 143, 0.28);
  --sb-shadow: rgba(232, 93, 143, 0.10);

  color: var(--sb-text);
  background: var(--sb-bg);
}
.dark .siq-board,
[data-theme="dark"] .siq-board {
  --sb-bg: var(--page-bg, #1F1118);
  --sb-card: var(--card-bg, #2C1923);
  --sb-border: var(--border, #51303E);
  --sb-primary: var(--primary, #E85D8F);
  --sb-primary-dark: var(--primary-dark, #D94A7A);
  --sb-primary-light: var(--primary-light, #4A2635);
  --sb-pink-text: var(--pink-text, #FFD6E4);
  --sb-text: var(--text, #FFF1F5);
  --sb-muted: var(--muted, #C5A9B5);
  --sb-danger: var(--error, #F07070);
  --sb-ring: rgba(232, 93, 143, 0.40);
  --sb-shadow: rgba(0, 0, 0, 0.35);
}

.siq-board-head {
  display: flex; flex-wrap: wrap; align-items: flex-start;
  justify-content: space-between; gap: 16px; margin-bottom: 18px;
}
.siq-board-head h2 { margin: 0 0 4px; font-size: 22px; font-weight: 700; color: var(--sb-text); }
.siq-board-head p { margin: 0; font-size: 13px; color: var(--sb-muted); }

.siq-board-tools { display: flex; gap: 10px; flex-wrap: wrap; align-items: center; }
.siq-board-search {
  display: flex; align-items: center; gap: 8px; height: 38px; padding: 0 14px;
  background: var(--sb-card); border: 1px solid var(--sb-border); border-radius: 8px; min-width: 240px;
}
.siq-board-search:focus-within { border-color: var(--sb-primary); box-shadow: 0 0 0 3px var(--sb-ring); }
.siq-board-search input {
  border: 0; outline: none; font: inherit; font-size: 14px; color: var(--sb-text);
  background: transparent; width: 100%;
}
.siq-board-search svg { flex-shrink: 0; color: var(--sb-muted); }

.siq-board-btn {
  height: 38px; padding: 0 16px; display: inline-flex; align-items: center; gap: 6px;
  font: inherit; font-size: 14px; font-weight: 600; color: var(--sb-text);
  background: var(--sb-card); border: 1px solid var(--sb-border); border-radius: 8px; cursor: pointer;
}
.siq-board-btn:hover { background: var(--sb-primary-light); }
.siq-board-btn:focus-visible { outline: none; box-shadow: 0 0 0 3px var(--sb-ring); }
.siq-board-btn:disabled { opacity: 0.6; cursor: default; }
.siq-board-btn.primary { background: var(--sb-primary); color: #fff; border-color: var(--sb-primary); }
.siq-board-btn.primary:hover { background: var(--sb-primary-dark); }
.siq-board-btn.active { background: var(--sb-primary-light); color: var(--sb-pink-text); border-color: var(--sb-primary); }

.siq-board-filterpanel { position: relative; }
.siq-board-filterdrop {
  position: absolute; right: 0; top: 44px; z-index: 50; width: 280px;
  background: var(--sb-card); border: 1px solid var(--sb-border); border-radius: 12px;
  box-shadow: 0 12px 32px rgba(23, 25, 35, 0.16); padding: 14px;
  display: flex; flex-direction: column; gap: 12px;
}
.siq-board-filterdrop label {
  font-size: 11px; font-weight: 700; letter-spacing: 0.03em; color: var(--sb-muted);
  text-transform: uppercase; display: block; margin-bottom: 4px;
}
.siq-board-filterdrop select {
  width: 100%; height: 34px; padding: 0 8px; font: inherit; font-size: 13px;
  color: var(--sb-text); background: var(--sb-card); border: 1px solid var(--sb-border); border-radius: 6px;
}
.siq-board-filteractions { display: flex; gap: 8px; justify-content: flex-end; padding-top: 4px; }
.siq-board-filteractions .siq-board-btn { height: 34px; font-size: 13px; }

.siq-board-alert {
  margin: 0 0 14px; padding: 10px 14px; font-size: 13px; color: var(--sb-danger);
  background: var(--sb-card); border: 1px solid var(--sb-danger); border-radius: 8px;
}

.siq-board-summary {
  display: grid; grid-template-columns: repeat(5, minmax(0, 1fr)); gap: 12px; margin-bottom: 18px;
}
@media (max-width: 900px) { .siq-board-summary { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
.siq-board-sumcard {
  padding: 14px 16px; background: var(--sb-card); border: 1px solid var(--sb-border); border-radius: 12px;
}
.siq-board-sumcard b { display: block; font-size: 22px; color: var(--sb-text); }
.siq-board-sumcard span { font-size: 12px; color: var(--sb-muted); }
.siq-board-sumcard.overdue b { color: var(--sb-danger); }

.siq-board-create {
  display: flex; flex-wrap: wrap; gap: 10px; align-items: flex-end; padding: 14px; margin-bottom: 20px;
  background: var(--sb-card); border: 1px solid var(--sb-border); border-radius: 12px;
}
.siq-board-create .field { display: flex; flex-direction: column; gap: 4px; }
.siq-board-create .f-title { flex: 2 1 200px; min-width: 160px; }
.siq-board-create .f-sm { flex: 1 1 130px; min-width: 110px; }
.siq-board-create input,
.siq-board-create select {
  height: 38px; padding: 0 10px; font: inherit; font-size: 13px; color: var(--sb-text);
  background: var(--sb-card); border: 1px solid var(--sb-border); border-radius: 8px; outline: none;
  box-sizing: border-box; width: 100%;
}
.siq-board-create input:focus-visible,
.siq-board-create select:focus-visible { border-color: var(--sb-primary); box-shadow: 0 0 0 3px var(--sb-ring); }
.siq-board-create-err { width: 100%; font-size: 12px; color: var(--sb-danger); margin: 0; }

.siq-board-noboard {
  padding: 48px 20px; text-align: center; color: var(--sb-muted);
  background: var(--sb-card); border: 1px dashed var(--sb-border); border-radius: 14px;
}

.siq-board-cols {
  display: grid; grid-template-columns: repeat(5, minmax(240px, 1fr)); gap: 14px;
  overflow-x: auto; padding-bottom: 8px;
}
@media (max-width: 1100px) {
  .siq-board-cols { grid-auto-flow: column; grid-template-columns: none; }
  .siq-board-cols > * { width: 260px; }
}

.siq-board-col { display: flex; flex-direction: column; min-width: 0; }
.siq-board-col-head { display: flex; align-items: center; gap: 8px; padding: 4px 6px 10px; }
.siq-board-dot { width: 9px; height: 9px; border-radius: 50%; flex-shrink: 0; }
.siq-board-col-head b { font-size: 12px; font-weight: 700; letter-spacing: 0.03em; color: var(--sb-text); flex: 1; }
.siq-board-col-count {
  font-size: 11px; font-weight: 700; color: var(--sb-pink-text); background: var(--sb-primary-light);
  border-radius: 999px; padding: 1px 8px;
}

.siq-board-dropzone {
  flex: 1; display: flex; flex-direction: column; gap: 10px; min-height: 80px; padding: 6px;
  border-radius: 12px; background: var(--sb-bg); border: 1px solid var(--sb-border);
  transition: background 0.15s;
}
.siq-board-dropzone.over { background: var(--sb-primary-light); }

.siq-board-empty {
  font-size: 12px; color: var(--sb-muted); text-align: center; padding: 18px 8px;
  border: 1px dashed var(--sb-border); border-radius: 10px;
}

.siq-board-card {
  background: var(--sb-card); border: 1px solid var(--sb-border); border-radius: 10px;
  padding: 10px 12px; cursor: pointer; display: flex; flex-direction: column; gap: 4px;
  box-shadow: 0 1px 2px var(--sb-shadow);
}
.siq-board-card:hover { border-color: var(--sb-primary); }
.siq-board-card.dragging { box-shadow: 0 8px 20px rgba(232, 93, 143, 0.28); }
.siq-board-card-top { display: flex; align-items: center; justify-content: space-between; gap: 6px; }
.siq-board-card-id { font-size: 10px; font-weight: 700; color: var(--sb-pink-text); }
.siq-board-card-title { font-size: 13px; font-weight: 600; color: var(--sb-text); line-height: 1.3; margin: 0; overflow-wrap: anywhere; }
.siq-board-card-line { font-size: 11px; color: var(--sb-muted); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.siq-board-card-line b { font-weight: 600; color: var(--sb-text); }
.siq-board-card-foot { display: flex; flex-wrap: wrap; gap: 6px 10px; align-items: center; font-size: 11px; color: var(--sb-muted); margin-top: 2px; }
.siq-board-pill { font-size: 10px; font-weight: 700; padding: 2px 8px; border-radius: 999px; white-space: nowrap; }
.siq-board-pill.neutral { color: var(--sb-pink-text); background: var(--sb-primary-light); }
.siq-board-due.overdue { color: var(--sb-danger); font-weight: 700; }
`;

/* ---------- helpers ---------- */

const normalize = (s) => String(s ?? "").trim().toLowerCase();

// Parses "2026-09-29" as a LOCAL date so it never shifts a day across time zones.
function parseDate(value) {
  if (!value) return null;
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(value));
  const d = m ? new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3])) : new Date(value);
  return isNaN(d.getTime()) ? null : d;
}

const startOfToday = () => {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  return d;
};

function isOverdue(task) {
  if (task.status === "DONE") return false;
  const due = parseDate(task.dueDate);
  return !!due && due < startOfToday();
}

function formatDue(value) {
  const d = parseDate(value);
  return d ? d.toLocaleDateString("en-GB", { day: "numeric", month: "short" }) : null;
}

function matchesDue(task, mode) {
  if (!mode) return true;
  const due = parseDate(task.dueDate);
  if (mode === "none") return !due;
  if (!due) return false;
  const today = startOfToday();
  if (mode === "overdue") return isOverdue(task);
  if (mode === "today") return due.getTime() === today.getTime();
  if (mode === "week") {
    const end = new Date(today);
    end.setDate(end.getDate() + 7);
    return due >= today && due <= end;
  }
  return true;
}

const hasPoints = (v) => v !== undefined && v !== null && v !== "";

const displayId = (task) => task.taskKey || task.key || `#${task.id}`;

/* ---------- task card ---------- */

function TaskCard({ task, projectName, sprint, onClick, dragging }) {
  const pr = PRIORITIES[task.priority] || {};
  const overdue = isOverdue(task);
  const due = formatDue(task.dueDate);
  return (
    <div className={`siq-board-card${dragging ? " dragging" : ""}`} onClick={onClick}>
      <div className="siq-board-card-top">
        <span className="siq-board-card-id">{displayId(task)}</span>
        {task.priority && (
          <span className="siq-board-pill" style={{ color: pr.color, background: pr.bg }}>
            {pr.label || task.priority}
          </span>
        )}
      </div>
      <p className="siq-board-card-title">{task.title}</p>
      <div className="siq-board-card-line">
        Project: <b>{projectName || "None"}</b>
      </div>
      <div className="siq-board-card-line">
        Assignee: <b>{task.assignee || "Unassigned"}</b>
      </div>
      <div className="siq-board-card-foot">
        {hasPoints(task.storyPoints) && <span>Points: {task.storyPoints}</span>}
        {sprint && <span className="siq-board-pill neutral">{sprint.name}</span>}
        {due && <span className={`siq-board-due${overdue ? " overdue" : ""}`}>Due: {due}</span>}
        {overdue && <span className="siq-board-due overdue">Overdue</span>}
      </div>
    </div>
  );
}

/* ---------- board ---------- */

export default function Board({
  projects = [],
  tasks = [],
  sprints = [],
  createTask,
  updateTask,
  deleteTask,
  onRefresh,
  createProject, // optional
}) {
  const [search, setSearch] = useState("");
  const [filters, setFilters] = useState(EMPTY_FILTERS);   // applied
  const [draft, setDraft] = useState(EMPTY_FILTERS);       // being edited in the popover
  const [filterOpen, setFilterOpen] = useState(false);
  const [viewTaskId, setViewTaskId] = useState(null);
  const [tForm, setTForm] = useState({
    title: "", project: "", assignee: "", storyPoints: "", sprintId: "", status: "TODO",
  });
  const [createError, setCreateError] = useState("");
  const [boardError, setBoardError] = useState("");
  const [refreshing, setRefreshing] = useState(false);
  const filterRef = useRef(null);

  // Close the filter popover when clicking outside it.
  useEffect(() => {
    if (!filterOpen) return undefined;
    const onDown = (e) => {
      if (filterRef.current && !filterRef.current.contains(e.target)) setFilterOpen(false);
    };
    document.addEventListener("mousedown", onDown);
    return () => document.removeEventListener("mousedown", onDown);
  }, [filterOpen]);

  const projectById = useMemo(() => new Map(projects.map((p) => [String(p.id), p])), [projects]);
  const projectByName = useMemo(() => new Map(projects.map((p) => [normalize(p.name), p])), [projects]);
  const sprintById = useMemo(() => new Map(sprints.map((s) => [String(s.id), s])), [sprints]);

  // A task's project name: the typed text if present, else looked up from projectId.
  const getProjectName = (t) =>
    (typeof t.project === "string" && t.project.trim()) ||
    projectById.get(String(t.projectId))?.name ||
    "";

  // Filter options come from real data only.
  const projectOptions = useMemo(() => {
    const seen = new Map();
    [...projects.map((p) => p.name), ...tasks.map((t) => getProjectName(t))]
      .filter(Boolean)
      .forEach((n) => { if (!seen.has(normalize(n))) seen.set(normalize(n), n); });
    return Array.from(seen.values()).sort((a, b) => a.localeCompare(b));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [projects, tasks, projectById]);

  const assigneeOptions = useMemo(() => {
    const seen = new Map();
    tasks.map((t) => (t.assignee || "").trim()).filter(Boolean)
      .forEach((n) => { if (!seen.has(normalize(n))) seen.set(normalize(n), n); });
    return Array.from(seen.values()).sort((a, b) => a.localeCompare(b));
  }, [tasks]);

  const filteredTasks = useMemo(() => {
    const q = normalize(search);
    return tasks.filter((t) => {
      if (filters.project && normalize(getProjectName(t)) !== normalize(filters.project)) return false;
      if (filters.assignee && normalize(t.assignee) !== normalize(filters.assignee)) return false;
      if (filters.priority && t.priority !== filters.priority) return false;
      if (filters.sprint && String(t.sprintId) !== String(filters.sprint)) return false;
      if (filters.status && t.status !== filters.status) return false;
      if (!matchesDue(t, filters.due)) return false;
      if (!q) return true;
      const haystack = [t.title, String(t.id), t.taskKey, t.key, getProjectName(t), t.assignee]
        .filter(Boolean).join(" ").toLowerCase();
      return haystack.includes(q);
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tasks, filters, search, projectById]);

  const tasksByStatus = useMemo(() => {
    const map = {};
    STATUS_ORDER.forEach((s) => (map[s] = []));
    filteredTasks.forEach((t) => { if (map[t.status]) map[t.status].push(t); });
    return map;
  }, [filteredTasks]);

  // Summary always reflects ALL tasks, computed from real data.
  const summary = useMemo(() => ({
    total: tasks.length,
    todo: tasks.filter((t) => t.status === "TODO").length,
    inProgress: tasks.filter((t) => t.status === "IN_PROGRESS").length,
    done: tasks.filter((t) => t.status === "DONE").length,
    overdue: tasks.filter(isOverdue).length,
  }), [tasks]);

  const activeFilterCount = Object.values(filters).filter(Boolean).length;

  const viewTask = useMemo(
    () => (viewTaskId === null ? null : tasks.find((t) => String(t.id) === String(viewTaskId)) || null),
    [tasks, viewTaskId]
  );

  /* ---- project text -> { project, projectId } ---- */
  async function resolveProject(rawName) {
    const name = (rawName || "").trim();
    if (!name) return { project: "", projectId: null };
    const match = projectByName.get(normalize(name));
    if (match) return { project: match.name, projectId: match.id };
    if (typeof createProject === "function") {
      const created = await createProject(name);
      if (created && created.id !== undefined && created.id !== null) {
        return { project: name, projectId: created.id };
      }
    }
    return { project: name, projectId: null };
  }

  /* ---- filters ---- */
  const openFilters = () => {
    setDraft(filters);
    setFilterOpen((v) => !v);
  };
  const applyFilters = () => {
    setFilters(draft);
    setFilterOpen(false);
  };
  const clearFilters = () => {
    setDraft(EMPTY_FILTERS);
    setFilters(EMPTY_FILTERS);
    setFilterOpen(false);
  };

  /* ---- actions ---- */
  const handleCreate = async () => {
    const title = tForm.title.trim();
    const projectText = tForm.project.trim();
    if (!title) return setCreateError("Task title is required.");
    if (!projectText) return setCreateError("Project name is required.");
    if (typeof createTask !== "function") {
      return setCreateError("createTask is not connected to the backend yet.");
    }
    setCreateError("");
    try {
      const { project, projectId } = await resolveProject(projectText);
      await createTask({
        title,
        project,
        projectId,
        assignee: tForm.assignee.trim(),
        storyPoints: tForm.storyPoints === "" ? null : Number(tForm.storyPoints),
        sprintId: tForm.sprintId || null,
        status: tForm.status || "TODO",
        priority: "MEDIUM",
      });
      setTForm({ title: "", project: "", assignee: "", storyPoints: "", sprintId: "", status: "TODO" });
    } catch (err) {
      setCreateError(err?.message || "Could not create the task. Try again.");
    }
  };

  const handleDragEnd = async (result) => {
    const { source, destination, draggableId } = result;
    if (!destination || source.droppableId === destination.droppableId) return;
    const task = tasks.find((t) => String(t.id) === String(draggableId));
    if (!task || task.status === destination.droppableId) return;
    if (typeof updateTask !== "function") {
      return setBoardError("updateTask is not connected to the backend yet.");
    }
    setBoardError("");
    try {
      await updateTask({ ...task, status: destination.droppableId }); // persists to backend
    } catch (err) {
      setBoardError(err?.message || "Could not move the task. Its status was not changed.");
    }
  };

  const handleTaskSave = async (updated) => {
    if (typeof updateTask !== "function") {
      throw new Error("updateTask is not connected to the backend yet.");
    }
    const assignee = typeof updated.assignee === "string" ? updated.assignee.trim() : updated.assignee;
    const typed = typeof updated.project === "string" ? updated.project : getProjectName(updated);
    const resolved = typed.trim() ? await resolveProject(typed) : {};
    await updateTask({ ...updated, ...resolved, assignee });
  };

  const handleTaskDelete = async (t) => {
    if (typeof deleteTask !== "function") {
      throw new Error("deleteTask is not connected to the backend yet.");
    }
    await deleteTask(t);
  };

  const handleRefresh = async () => {
    if (typeof onRefresh !== "function") {
      return setBoardError("Refresh is not connected. Pass an onRefresh prop that re-fetches projects, tasks and sprints.");
    }
    setBoardError("");
    setRefreshing(true);
    try {
      await onRefresh();
    } catch (err) {
      setBoardError(err?.message || "Could not refresh. Try again.");
    } finally {
      setRefreshing(false);
    }
  };

  const setF = (key) => (e) => setDraft((d) => ({ ...d, [key]: e.target.value }));

  return (
    <div className="siq-board">
      <style>{CSS}</style>

      <div className="siq-board-head">
        <div>
          <h2>Board</h2>
          <p>Manage and track your project tasks</p>
        </div>
        <div className="siq-board-tools">
          <div className="siq-board-search">
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <circle cx="11" cy="11" r="7" />
              <line x1="21" y1="21" x2="16.65" y2="16.65" />
            </svg>
            <input
              placeholder="Search title, ID, project, assignee"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              aria-label="Search tasks"
            />
          </div>

          <div className="siq-board-filterpanel" ref={filterRef}>
            <button
              className={`siq-board-btn${activeFilterCount ? " active" : ""}`}
              onClick={openFilters}
              aria-expanded={filterOpen}
            >
              Filter{activeFilterCount ? ` (${activeFilterCount})` : ""}
            </button>
            {filterOpen && (
              <div className="siq-board-filterdrop">
                <div>
                  <label htmlFor="sb-f-project">Project</label>
                  <select id="sb-f-project" value={draft.project} onChange={setF("project")}>
                    <option value="">All</option>
                    {projectOptions.map((n) => <option key={n} value={n}>{n}</option>)}
                  </select>
                </div>
                <div>
                  <label htmlFor="sb-f-assignee">Assignee</label>
                  <select id="sb-f-assignee" value={draft.assignee} onChange={setF("assignee")}>
                    <option value="">All</option>
                    {assigneeOptions.map((n) => <option key={n} value={n}>{n}</option>)}
                  </select>
                </div>
                <div>
                  <label htmlFor="sb-f-priority">Priority</label>
                  <select id="sb-f-priority" value={draft.priority} onChange={setF("priority")}>
                    <option value="">All</option>
                    {Object.keys(PRIORITIES).map((k) => (
                      <option key={k} value={k}>{PRIORITIES[k].label || k}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label htmlFor="sb-f-sprint">Sprint</label>
                  <select id="sb-f-sprint" value={draft.sprint} onChange={setF("sprint")}>
                    <option value="">All</option>
                    {sprints.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
                  </select>
                </div>
                <div>
                  <label htmlFor="sb-f-status">Status</label>
                  <select id="sb-f-status" value={draft.status} onChange={setF("status")}>
                    <option value="">All</option>
                    {STATUS_ORDER.map((k) => (
                      <option key={k} value={k}>{(COLS[k] || {}).label || k}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label htmlFor="sb-f-due">Due date</label>
                  <select id="sb-f-due" value={draft.due} onChange={setF("due")}>
                    <option value="">Any</option>
                    {DUE_OPTIONS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
                  </select>
                </div>
                <div className="siq-board-filteractions">
                  <button className="siq-board-btn" onClick={clearFilters}>Clear</button>
                  <button className="siq-board-btn primary" onClick={applyFilters}>Apply</button>
                </div>
              </div>
            )}
          </div>

          <button className="siq-board-btn" onClick={handleRefresh} disabled={refreshing}>
            {refreshing ? "Refreshing..." : "Refresh"}
          </button>
        </div>
      </div>

      {boardError && <p className="siq-board-alert" role="alert">{boardError}</p>}

      <div className="siq-board-summary">
        <div className="siq-board-sumcard"><b>{summary.total}</b><span>Total Tasks</span></div>
        <div className="siq-board-sumcard"><b>{summary.todo}</b><span>To Do</span></div>
        <div className="siq-board-sumcard"><b>{summary.inProgress}</b><span>In Progress</span></div>
        <div className="siq-board-sumcard"><b>{summary.done}</b><span>Completed</span></div>
        <div className="siq-board-sumcard overdue"><b>{summary.overdue}</b><span>Overdue</span></div>
      </div>

      <div className="siq-board-create">
        <div className="field f-title">
          <input
            type="text"
            placeholder="Task Title"
            value={tForm.title}
            onChange={(e) => setTForm({ ...tForm, title: e.target.value })}
            onKeyDown={(e) => e.key === "Enter" && handleCreate()}
            aria-label="Task title"
          />
        </div>
        <div className="field f-sm">
          <input
            type="text"
            placeholder="Project Name"
            value={tForm.project}
            onChange={(e) => setTForm({ ...tForm, project: e.target.value })}
            onKeyDown={(e) => e.key === "Enter" && handleCreate()}
            aria-label="Project name"
          />
        </div>
        <div className="field f-sm">
          <input
            type="text"
            placeholder="Assignee Name"
            value={tForm.assignee}
            onChange={(e) => setTForm({ ...tForm, assignee: e.target.value })}
            onKeyDown={(e) => e.key === "Enter" && handleCreate()}
            aria-label="Assignee name"
          />
        </div>
        <div className="field f-sm">
          <select
            value={tForm.storyPoints}
            onChange={(e) => setTForm({ ...tForm, storyPoints: e.target.value })}
            aria-label="Story points"
          >
            <option value="">Points</option>
            {POINT_VALUES.map((p) => <option key={p} value={p}>{p}</option>)}
          </select>
        </div>
        <div className="field f-sm">
          <select
            value={tForm.sprintId}
            onChange={(e) => setTForm({ ...tForm, sprintId: e.target.value })}
            aria-label="Sprint"
          >
            <option value="">Sprint</option>
            {sprints.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
          </select>
        </div>
        <div className="field f-sm">
          <select
            value={tForm.status}
            onChange={(e) => setTForm({ ...tForm, status: e.target.value })}
            aria-label="Status"
          >
            {STATUS_ORDER.map((k) => (
              <option key={k} value={k}>{(COLS[k] || {}).label || k}</option>
            ))}
          </select>
        </div>
        <button className="siq-board-btn primary" onClick={handleCreate}>Create</button>
        {createError && <p className="siq-board-create-err" role="alert">{createError}</p>}
      </div>

      {tasks.length === 0 ? (
        <div className="siq-board-noboard">No tasks available. Create your first task.</div>
      ) : (
        <DragDropContext onDragEnd={handleDragEnd}>
          <div className="siq-board-cols">
            {STATUS_ORDER.map((statusKey) => {
              const col = COLS[statusKey] || { label: statusKey, color: "#98A2B3" };
              const colTasks = tasksByStatus[statusKey] || [];
              return (
                <div key={statusKey} className="siq-board-col">
                  <div className="siq-board-col-head">
                    <span className="siq-board-dot" style={{ background: col.color }} />
                    <b>{col.label}</b>
                    <span className="siq-board-col-count">{colTasks.length}</span>
                  </div>
                  <Droppable droppableId={statusKey}>
                    {(provided, snapshot) => (
                      <div
                        ref={provided.innerRef}
                        {...provided.droppableProps}
                        className={`siq-board-dropzone${snapshot.isDraggingOver ? " over" : ""}`}
                      >
                        {colTasks.length === 0 && <div className="siq-board-empty">No tasks</div>}
                        {colTasks.map((t, idx) => (
                          <Draggable key={String(t.id)} draggableId={String(t.id)} index={idx}>
                            {(dragProvided, dragSnapshot) => (
                              <div
                                ref={dragProvided.innerRef}
                                {...dragProvided.draggableProps}
                                {...dragProvided.dragHandleProps}
                              >
                                <TaskCard
                                  task={t}
                                  projectName={getProjectName(t)}
                                  sprint={sprintById.get(String(t.sprintId))}
                                  dragging={dragSnapshot.isDragging}
                                  onClick={() => setViewTaskId(t.id)}
                                />
                              </div>
                            )}
                          </Draggable>
                        ))}
                        {provided.placeholder}
                      </div>
                    )}
                  </Droppable>
                </div>
              );
            })}
          </div>
        </DragDropContext>
      )}

      {viewTask && (
        <TaskDetailsModal
          task={{ ...viewTask, project: getProjectName(viewTask) }}
          projects={projects}
          sprints={sprints}
          onClose={() => setViewTaskId(null)}
          onSave={handleTaskSave}
          onDelete={handleTaskDelete}
        />
      )}
    </div>
  );
}