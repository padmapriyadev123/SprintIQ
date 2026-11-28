import { COLS, INK } from "../components/boardConstants";
/*
  reportDataBuilders.js
  ----------------------------------------------------------------------------
  This file owns ALL report calculation logic for the Reports page.

  The screen (Reports.jsx) and every export format (PDF / Word / CSV) call
  the SAME generateReportData() function below and render/export whatever it
  returns. Nothing is recalculated separately for export â€” see reportExport.js,
  which only *formats* reportData.data, it never recomputes numbers.

  ASSUMPTIONS (unchanged from the original Reports.jsx):
  - task: { id, title, projectId, sprintId, assignee, status, priority,
            storyPoints, createdAt, updatedAt, dueDate }
  - project: { id, name, key }
  - sprint: { id, name, projectId, startDate, endDate, status }
  - teamMembers: [{ id, name, role, email, projectId? }] (optional)
  - Priority enum: URGENT / HIGH / MEDIUM / LOW
  - There is no confirmed completedAt/completedDate field anywhere in the
    app. Every place that needs a completion timestamp uses `updatedAt` on
    DONE tasks as a clearly-labeled proxy â€” never presented as a real
    completion-date field.
*/

export const STATUS_ORDER = ["TODO", "IN_PROGRESS", "IN_REVIEW", "TESTING", "DONE"];
const FALLBACK_STATUS_COLORS = { TODO: "#9c9199", IN_PROGRESS: "#e8b93f", IN_REVIEW: "#9b6fd1", TESTING: "#4f8fe8", DONE: "#3f9c78" };
export const statusColor = (key) => (COLS && COLS[key] && COLS[key].color) || FALLBACK_STATUS_COLORS[key] || "#c9c2c6";
export const statusLabel = (key) => (COLS && COLS[key] && COLS[key].label) || key;
export const isDone = (status) => status === "DONE";

export const PRIORITY_ORDER = ["URGENT", "HIGH", "MEDIUM", "LOW"];
export const PRIORITY_META = {
  URGENT: { label: "Urgent", color: "#c62828", bg: "#fdecea" },
  HIGH: { label: "High", color: "#ad1457", bg: "#fce4ec" },
  MEDIUM: { label: "Medium", color: "#b8860b", bg: "#fff8e1" },
  LOW: { label: "Low", color: "#2e7d32", bg: "#e8f5e9" },
};

export const REPORT_TYPES = [
  { value: "SPRINT", label: "Sprint Report" },
  { value: "BURNDOWN", label: "Burndown Report" },
  { value: "VELOCITY", label: "Velocity Report" },
  { value: "TEAM_WORKLOAD", label: "Team Workload Report" },
  { value: "TASK_STATUS", label: "Task Status Report" },
  { value: "CREATED_VS_COMPLETED", label: "Created vs Completed Report" },
  { value: "OVERDUE", label: "Overdue Tasks Report" },
  { value: "PROJECT_PROGRESS", label: "Project Progress Report" },
];

/* ============================================================================
   DATE HELPERS
   ========================================================================= */

export function safeDate(v) {
  if (!v) return null;
  const d = new Date(v);
  return isNaN(d.getTime()) ? null : d;
}
export function startOfDay(d) {
  const c = new Date(d);
  c.setHours(0, 0, 0, 0);
  return c;
}
export function daysBetween(a, b) {
  return Math.round((b.getTime() - a.getTime()) / 86400000);
}
export function dayKey(d) {
  return startOfDay(d).toISOString().slice(0, 10);
}
export function fmtDate(v) {
  const d = safeDate(v);
  return d ? d.toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" }) : "â€”";
}
// "26 September 2026, 12:30 PM" â€” used on exported reports (PDF/Word/CSV header)
export function formatDateTime(v) {
  const d = v instanceof Date ? v : safeDate(v) || new Date();
  const datePart = d.toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" });
  const timePart = d.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit", hour12: true });
  return `${datePart}, ${timePart}`;
}
// Documented proxy â€” see file header. Only meaningful for DONE tasks.
export function completedAtProxy(task) {
  return isDone(task.status) ? safeDate(task.updatedAt) : null;
}

export function sanitizeFileName(name) {
  return String(name || "").trim().replace(/[^a-zA-Z0-9]+/g, "_").replace(/^_+|_+$/g, "") || "Report";
}

export function projectNameById(projects, id) {
  if (!id) return "â€”";
  const p = (projects || []).find((p) => String(p.id) === String(id));
  return p ? p.name : "â€”";
}
export function sprintNameById(sprints, id) {
  if (!id) return "â€”";
  const s = (sprints || []).find((s) => String(s.id) === String(id));
  return s ? s.name : "â€”";
}

/* ============================================================================
   FILTERS
   ========================================================================= */

export const DEFAULT_FILTERS = { project: "", sprint: "", assignee: "", status: "", dateRange: "30", customStart: "", customEnd: "" };

export function resolveDateRange(filters) {
  const now = new Date();
  if (filters.dateRange === "all") return null;
  if (filters.dateRange === "custom") {
    const s = safeDate(filters.customStart);
    const e = safeDate(filters.customEnd);
    if (!s || !e) return null;
    return { start: startOfDay(s), end: new Date(e.getFullYear(), e.getMonth(), e.getDate(), 23, 59, 59) };
  }
  const days = Number(filters.dateRange) || 30;
  const start = new Date(now);
  start.setDate(start.getDate() - days);
  return { start, end: now };
}

const DATE_RANGE_LABELS = { "7": "Last 7 Days", "30": "Last 30 Days", "90": "Last 90 Days", all: "All Time" };
function dateRangeLabel(filters) {
  if (filters.dateRange === "custom") {
    return filters.customStart && filters.customEnd
      ? `${fmtDate(filters.customStart)} â€“ ${fmtDate(filters.customEnd)}`
      : "Custom Range";
  }
  return DATE_RANGE_LABELS[filters.dateRange] || "All Time";
}

export function applyFilters(tasks, filters) {
  const range = resolveDateRange(filters);
  return tasks.filter((t) => {
    if (filters.project && String(t.projectId) !== String(filters.project)) return false;
    if (filters.sprint && String(t.sprintId) !== String(filters.sprint)) return false;
    if (filters.assignee && t.assignee !== filters.assignee) return false;
    if (filters.status && t.status !== filters.status) return false;
    if (range) {
      const created = safeDate(t.createdAt);
      if (!created || created < range.start || created > range.end) return false;
    }
    return true;
  });
}

function resolveFilterLabels(filters, projects, sprints) {
  return {
    projectName: filters.project ? projectNameById(projects, filters.project) : "All Projects",
    sprintName: filters.sprint ? sprintNameById(sprints, filters.sprint) : "All Sprints",
    assigneeName: filters.assignee || "All Members",
    dateRangeLabel: dateRangeLabel(filters),
  };
}

/* ============================================================================
   CSV / PRINT (screen "Export CSV"/"Print" affordances used inline in views)
   ========================================================================= */

export function csvEscape(v) {
  const s = v === null || v === undefined ? "" : String(v);
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

export function downloadCsv(filename, headers, rows) {
  const csv = [headers.map(csvEscape).join(","), ...rows.map((r) => r.map(csvEscape).join(","))].join("\n");
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

/* ============================================================================
   REPORT BUILDERS â€” each takes filtered data and returns exactly what its
   view (and export) needs. Nothing invents data; where real history is
   missing, the result says so and the UI/export renders
   "Insufficient historical data for this report." instead of a fabricated
   chart or table row.
   ========================================================================= */

function buildSprintReport(tasks, sprints, filters) {
  const sprint = sprints.find((s) => String(s.id) === String(filters.sprint));
  if (!sprint) return null;
  const sTasks = tasks.filter((t) => String(t.sprintId) === String(sprint.id));
  const done = sTasks.filter((t) => isDone(t.status));
  const spPlanned = sTasks.reduce((s, t) => s + (Number(t.storyPoints) || 0), 0);
  const spDone = done.reduce((s, t) => s + (Number(t.storyPoints) || 0), 0);
  return {
    sprint,
    total: sTasks.length,
    completed: done.length,
    remaining: sTasks.length - done.length,
    pct: sTasks.length ? (done.length / sTasks.length) * 100 : 0,
    spPlanned,
    spDone,
    tasks: sTasks,
  };
}

function buildBurndownReport(tasks, sprints, filters) {
  const sprint = sprints.find((s) => String(s.id) === String(filters.sprint));
  if (!sprint) return null;
  const start = safeDate(sprint.startDate);
  const end = safeDate(sprint.endDate);
  if (!start || !end || end <= start) return { sprint, insufficient: true };

  const sTasks = tasks.filter((t) => String(t.sprintId) === String(sprint.id));
  const totalPoints = sTasks.reduce((s, t) => s + (Number(t.storyPoints) || 0), 0);
  const remainingToday = sTasks
    .filter((t) => !isDone(t.status))
    .reduce((s, t) => s + (Number(t.storyPoints) || 0), 0);

  const totalDays = Math.max(1, daysBetween(start, end));
  const ideal = [];
  for (let i = 0; i <= totalDays; i++) {
    const d = new Date(start);
    d.setDate(d.getDate() + i);
    ideal.push({ day: i, date: d, remaining: totalPoints * (1 - i / totalDays) });
  }
  const today = startOfDay(new Date());
  const todayOffset = Math.min(totalDays, Math.max(0, daysBetween(start, today)));

  return {
    sprint,
    insufficient: false,
    totalPoints,
    remainingToday,
    todayOffset,
    totalDays,
    ideal,
  };
}

function buildVelocityReport(tasks, sprints) {
  const rows = sprints.map((s) => {
    const sTasks = tasks.filter((t) => String(t.sprintId) === String(s.id));
    const planned = sTasks.reduce((sum, t) => sum + (Number(t.storyPoints) || 0), 0);
    const completed = sTasks.filter((t) => isDone(t.status)).reduce((sum, t) => sum + (Number(t.storyPoints) || 0), 0);
    return { id: s.id, name: s.name, planned, completed };
  });
  return { rows, hasData: rows.some((r) => r.planned > 0 || r.completed > 0) };
}

function buildTeamWorkloadReport(tasks, teamMembers) {
  const now = new Date();
  const names = Array.from(
    new Set([...(teamMembers || []).map((m) => m.name), ...tasks.map((t) => t.assignee)].filter(Boolean))
  ).sort((a, b) => a.localeCompare(b));

  const rows = names.map((name) => {
    const mTasks = tasks.filter((t) => t.assignee === name);
    const done = mTasks.filter((t) => isDone(t.status));
    const overdue = mTasks.filter((t) => {
      const due = safeDate(t.dueDate);
      return due && due < now && !isDone(t.status);
    });
    return {
      name,
      assigned: mTasks.length,
      completed: done.length,
      pending: mTasks.length - done.length,
      overdue: overdue.length,
      pct: mTasks.length ? (done.length / mTasks.length) * 100 : 0,
    };
  });

  const unassignedTasks = tasks.filter((t) => !t.assignee);
  return { rows, unassignedCount: unassignedTasks.length };
}

function buildTaskStatusReport(tasks) {
  const total = tasks.length;
  const counts = {};
  tasks.forEach((t) => {
    const key = STATUS_ORDER.includes(t.status) ? t.status : "TODO";
    counts[key] = (counts[key] || 0) + 1;
  });
  const data = STATUS_ORDER.filter((k) => counts[k]).map((k) => ({
    key: k,
    label: statusLabel(k),
    color: statusColor(k),
    count: counts[k],
    pct: total ? (counts[k] / total) * 100 : 0,
  }));
  return { total, data, tasks };
}

function buildCreatedVsCompletedReport(tasks, filters) {
  const range = resolveDateRange(filters);
  const withCreated = tasks.filter((t) => safeDate(t.createdAt));
  if (withCreated.length === 0) return { insufficient: true };

  const start = range ? range.start : startOfDay(new Date(Math.min(...withCreated.map((t) => safeDate(t.createdAt).getTime()))));
  const end = range ? range.end : new Date();
  const spanDays = Math.max(1, daysBetween(startOfDay(start), startOfDay(end)));
  if (spanDays < 1) return { insufficient: true };

  const days = [];
  for (let i = 0; i <= spanDays; i++) {
    const d = new Date(startOfDay(start));
    d.setDate(d.getDate() + i);
    if (d > end) break;
    days.push(d);
  }

  const createdCounts = new Map();
  const completedCounts = new Map();
  tasks.forEach((t) => {
    const c = safeDate(t.createdAt);
    if (c) createdCounts.set(dayKey(c), (createdCounts.get(dayKey(c)) || 0) + 1);
    const done = completedAtProxy(t);
    if (done) completedCounts.set(dayKey(done), (completedCounts.get(dayKey(done)) || 0) + 1);
  });

  const series = days.map((d) => ({
    date: d.toLocaleDateString(undefined, { month: "short", day: "numeric" }),
    created: createdCounts.get(dayKey(d)) || 0,
    completed: completedCounts.get(dayKey(d)) || 0,
  }));

  return {
    insufficient: false,
    series,
    totalCreated: series.reduce((s, r) => s + r.created, 0),
    totalCompleted: series.reduce((s, r) => s + r.completed, 0),
  };
}

function buildOverdueReport(tasks, projects) {
  const now = new Date();
  const overdue = tasks
    .filter((t) => {
      const due = safeDate(t.dueDate);
      return due && due < now && !isDone(t.status);
    })
    .map((t) => ({ ...t, daysOverdue: daysBetween(safeDate(t.dueDate), now) }))
    .sort((a, b) => b.daysOverdue - a.daysOverdue);

  const counts = { URGENT: 0, HIGH: 0, MEDIUM: 0, LOW: 0 };
  overdue.forEach((t) => {
    const p = (t.priority || "").toUpperCase();
    if (counts[p] !== undefined) counts[p]++;
  });

  return { overdue, counts, total: overdue.length, projectName: (id) => projectNameById(projects, id) };
}

function buildProjectProgressReport(tasks, projects) {
  const rows = projects.map((p) => {
    const pTasks = tasks.filter((t) => String(t.projectId) === String(p.id));
    const done = pTasks.filter((t) => isDone(t.status));
    return {
      id: p.id,
      name: p.name,
      key: p.key || p.name,
      total: pTasks.length,
      completed: done.length,
      pending: pTasks.length - done.length,
      pct: pTasks.length ? (done.length / pTasks.length) * 100 : 0,
    };
  });
  return { rows };
}

export function buildProjectDetail(tasks, sprints, teamMembers, projectId) {
  const pTasks = tasks.filter((t) => String(t.projectId) === String(projectId));
  const statusCounts = {};
  pTasks.forEach((t) => {
    const key = STATUS_ORDER.includes(t.status) ? t.status : "TODO";
    statusCounts[key] = (statusCounts[key] || 0) + 1;
  });
  const statusBreakdown = STATUS_ORDER.filter((k) => statusCounts[k]).map((k) => ({
    key: k,
    label: statusLabel(k),
    color: statusColor(k),
    count: statusCounts[k],
  }));
  const pSprints = sprints.filter((s) => String(s.projectId) === String(projectId));
  const assignees = Array.from(new Set(pTasks.map((t) => t.assignee).filter(Boolean))).sort();
  return { statusBreakdown, sprints: pSprints, assignees, taskCount: pTasks.length };
}

/* ============================================================================
   FILE NAME PER REPORT TYPE â€” matches the examples in the spec exactly
   (e.g. SprintIQ_Sprint_Report_Sprint_1.pdf, SprintIQ_Overdue_Tasks_Report.pdf)
   ========================================================================= */

const FILE_NAME_BUILDERS = {
  SPRINT: (data) => `Sprint_Report_${sanitizeFileName(data && data.sprint && data.sprint.name)}`,
  BURNDOWN: (data) => `Burndown_Report_${sanitizeFileName(data && data.sprint && data.sprint.name)}`,
  VELOCITY: () => "Velocity_Report",
  TEAM_WORKLOAD: () => "Team_Workload_Report",
  TASK_STATUS: () => "Task_Status_Report",
  CREATED_VS_COMPLETED: () => "Created_vs_Completed_Report",
  OVERDUE: () => "Overdue_Tasks_Report",
  PROJECT_PROGRESS: () => "Project_Progress_Report",
};

/* ============================================================================
   THE single entry point. Screen AND every export format call this and use
   its `data` untouched. Only the presentation (table/columns) differs
   between screen and export â€” see reportExport.js's buildExportTable().
   ========================================================================= */

export function generateReportData(reportType, filteredTasks, projects, sprints, teamMembers, filters) {
  const meta = REPORT_TYPES.find((r) => r.value === reportType);
  const base = {
    reportType,
    reportLabel: meta ? meta.label : reportType,
    generatedAt: new Date(),
    filters: resolveFilterLabels(filters, projects, sprints),
  };

  switch (reportType) {
    case "SPRINT": {
      const data = buildSprintReport(filteredTasks, sprints, filters);
      return {
        ...base,
        data,
        isEmpty: !data || data.total === 0,
        emptyMessage: !data ? "Choose a Sprint above, then click Generate Report." : "No data available for the selected filters.",
        fileNameBase: `SprintIQ_${FILE_NAME_BUILDERS.SPRINT(data)}`,
      };
    }
    case "BURNDOWN": {
      const data = buildBurndownReport(filteredTasks, sprints, filters);
      return {
        ...base,
        data,
        isEmpty: !data,
        emptyMessage: "Choose a Sprint above, then click Generate Report.",
        fileNameBase: `SprintIQ_${FILE_NAME_BUILDERS.BURNDOWN(data)}`,
      };
    }
    case "VELOCITY": {
      // Scope to the selected project's sprints, same as every other report respects the project filter
      const scopedSprints = filters.project ? sprints.filter((s) => String(s.projectId) === String(filters.project)) : sprints;
      const data = buildVelocityReport(filteredTasks, scopedSprints);
      return {
        ...base,
        data,
        isEmpty: false, // a "no historical data" message is still a valid, exportable report
        emptyMessage: "",
        fileNameBase: `SprintIQ_${FILE_NAME_BUILDERS.VELOCITY()}`,
      };
    }
    case "TEAM_WORKLOAD": {
      const data = buildTeamWorkloadReport(filteredTasks, teamMembers);
      return {
        ...base,
        data,
        isEmpty: data.rows.length === 0,
        emptyMessage: "No data available for the selected filters.",
        fileNameBase: `SprintIQ_${FILE_NAME_BUILDERS.TEAM_WORKLOAD()}`,
      };
    }
    case "TASK_STATUS": {
      const data = buildTaskStatusReport(filteredTasks);
      return {
        ...base,
        data,
        isEmpty: data.total === 0,
        emptyMessage: "No data available for the selected filters.",
        fileNameBase: `SprintIQ_${FILE_NAME_BUILDERS.TASK_STATUS()}`,
      };
    }
    case "CREATED_VS_COMPLETED": {
      const data = buildCreatedVsCompletedReport(filteredTasks, filters);
      return {
        ...base,
        data,
        isEmpty: false,
        emptyMessage: "",
        fileNameBase: `SprintIQ_${FILE_NAME_BUILDERS.CREATED_VS_COMPLETED()}`,
      };
    }
    case "OVERDUE": {
      const data = buildOverdueReport(filteredTasks, projects);
      return {
        ...base,
        data,
        isEmpty: false, // "0 overdue tasks" is a meaningful, exportable result
        emptyMessage: "",
        fileNameBase: `SprintIQ_${FILE_NAME_BUILDERS.OVERDUE()}`,
      };
    }
    case "PROJECT_PROGRESS": {
      // Respect the Project filter: if one project is selected, report on that project only,
      // not the whole application. (The original build function ignored this filter.)
      const scopedProjects = filters.project ? projects.filter((p) => String(p.id) === String(filters.project)) : projects;
      const data = buildProjectProgressReport(filteredTasks, scopedProjects);
      return {
        ...base,
        data,
        isEmpty: data.rows.length === 0,
        emptyMessage: "No data available for the selected filters.",
        fileNameBase: `SprintIQ_${FILE_NAME_BUILDERS.PROJECT_PROGRESS()}`,
      };
    }
    default:
      return { ...base, data: null, isEmpty: true, emptyMessage: "Unknown report type.", fileNameBase: "SprintIQ_Report" };
  }
}

export { INK };
