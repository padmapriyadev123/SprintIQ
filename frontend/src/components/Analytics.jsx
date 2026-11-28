import { useMemo, useState } from "react";
import {
  ResponsiveContainer,
  LineChart,
  Line,
  PieChart,
  Pie,
  Cell,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from "recharts";
import { COLS, PINK, PINK_DARK, INK } from "./boardConstants";

/*
  ASSUMPTIONS (based on Board.jsx, the one source of truth uploaded so far):

  - task: { id, title, projectId, sprintId, status, priority, assignee,
            storyPoints, createdAt, dueDate }
    Board.jsx's own header comment confirms createdAt and dueDate exist.
    It does NOT confirm a completion-date field. "Completed Tasks" in the
    trend graph therefore needs a real timestamp for when a task became
    DONE, which isn't in the confirmed schema â€” this uses `updatedAt` on
    DONE tasks as a documented best-effort proxy (clearly flagged below
    and in the UI note under Graph 1). Add a real `completedAt` field and
    swap it in if/when one exists.
  - project: { id, name, key }
  - sprint: { id, name, projectId, status, startDate, endDate }
  - COLS is imported from boardConstants (same file Board.jsx uses), so
    status colors/labels match the rest of the app exactly â€” no separate
    status color set was invented here.

  This file only touches the Analytics page. Sidebar, Dashboard, Board,
  Projects, Sprints and Team are untouched, and no separate analytics
  dataset is created â€” every number below is derived from the tasks /
  projects / sprints props via the five named calculation functions.
*/

const STATUS_ORDER = ["TODO", "IN_PROGRESS", "IN_REVIEW", "TESTING", "DONE"];
const FALLBACK_COLORS = { TODO: "#9c9199", IN_PROGRESS: "#e8b93f", IN_REVIEW: "#9b6fd1", TESTING: "#4f8fe8", DONE: "#3f9c78" };
const statusColor = (key) => (COLS && COLS[key] && COLS[key].color) || FALLBACK_COLORS[key] || "#c9c2c6";
const statusLabel = (key) => (COLS && COLS[key] && COLS[key].label) || key;
const isDone = (status) => status === "DONE";

/* ============================================================================
   DATE HELPERS
   ========================================================================= */

function safeDate(v) {
  if (!v) return null;
  const d = new Date(v);
  return isNaN(d.getTime()) ? null : d;
}
function startOfDay(d) {
  const c = new Date(d);
  c.setHours(0, 0, 0, 0);
  return c;
}
function dayKey(d) {
  return startOfDay(d).toISOString().slice(0, 10);
}
function dayLabel(d) {
  return d.toLocaleDateString(undefined, { month: "short", day: "numeric" });
}
// Documented proxy â€” see file header. Only meaningful for DONE tasks.
function completedAtProxy(task) {
  return isDone(task.status) ? safeDate(task.updatedAt) : null;
}

/* ============================================================================
   FILTERS
   ========================================================================= */

const DEFAULT_FILTERS = { project: "", sprint: "", assignee: "", dateRange: "30" };

function resolveRangeStart(dateRange) {
  if (dateRange === "all") return null;
  const days = Number(dateRange) || 30;
  const d = new Date();
  d.setDate(d.getDate() - days);
  d.setHours(0, 0, 0, 0);
  return d;
}

function applyEntityFilters(tasks, filters) {
  return tasks.filter((t) => {
    if (filters.project && String(t.projectId) !== String(filters.project)) return false;
    if (filters.sprint && String(t.sprintId) !== String(filters.sprint)) return false;
    if (filters.assignee && t.assignee !== filters.assignee) return false;
    return true;
  });
}

/* ============================================================================
   CALCULATION FUNCTIONS â€” one per business question, each pure and
   derived only from the tasks/projects/sprints already filtered by the
   page. Nothing here invents data; insufficient input returns a null /
   empty result and the corresponding card shows an explicit empty state.
   ========================================================================= */

// Q1 â€” Are we completing work over time?
function getCompletionTrend(periodTasks, rangeStart) {
  const validCreated = periodTasks.filter((t) => safeDate(t.createdAt));
  if (validCreated.length < 2) return { insufficient: true, series: [] };

  const dates = validCreated.map((t) => safeDate(t.createdAt));
  const today = startOfDay(new Date());
  const start = rangeStart ? startOfDay(rangeStart) : startOfDay(new Date(Math.min(...dates.map((d) => d.getTime()))));

  const spanDays = Math.max(1, Math.round((today.getTime() - start.getTime()) / 86400000));
  if (spanDays < 1) return { insufficient: true, series: [] };

  const days = [];
  for (let i = 0; i <= spanDays; i++) {
    const d = new Date(start);
    d.setDate(d.getDate() + i);
    if (d > today) break;
    days.push(d);
  }
  if (days.length < 2) return { insufficient: true, series: [] };

  const createdCounts = new Map();
  const completedCounts = new Map();
  periodTasks.forEach((t) => {
    const c = safeDate(t.createdAt);
    if (c) createdCounts.set(dayKey(c), (createdCounts.get(dayKey(c)) || 0) + 1);
    const done = completedAtProxy(t);
    if (done) completedCounts.set(dayKey(done), (completedCounts.get(dayKey(done)) || 0) + 1);
  });

  const series = days.map((d) => ({
    date: dayLabel(d),
    created: createdCounts.get(dayKey(d)) || 0,
    completed: completedCounts.get(dayKey(d)) || 0,
  }));
  return { insufficient: false, series };
}

// Q2 â€” Where is our work currently?
function getTaskStatusDistribution(periodTasks) {
  const total = periodTasks.length;
  if (total === 0) return { total: 0, data: [] };
  const counts = {};
  periodTasks.forEach((t) => {
    const key = STATUS_ORDER.includes(t.status) ? t.status : "TODO";
    counts[key] = (counts[key] || 0) + 1;
  });
  const data = STATUS_ORDER.filter((k) => counts[k]).map((k) => ({
    key: k,
    name: statusLabel(k),
    color: statusColor(k),
    count: counts[k],
    pct: (counts[k] / total) * 100,
  }));
  return { total, data };
}

// Q3 â€” Which projects have the most workload?
function getProjectWorkload(periodTasks, projects) {
  const rows = projects.map((p) => ({
    id: p.id,
    name: p.name,
    key: p.key || p.name,
    total: periodTasks.filter((t) => t.projectId === p.id).length,
  }));
  return rows.sort((a, b) => b.total - a.total);
}

// Q4 â€” How are our sprints performing?
function getSprintPerformance(periodTasks, sprints) {
  const rows = sprints.map((s) => {
    const sTasks = periodTasks.filter((t) => t.sprintId === s.id);
    const planned = sTasks.reduce((sum, t) => sum + (Number(t.storyPoints) || 0), 0);
    const completed = sTasks
      .filter((t) => isDone(t.status))
      .reduce((sum, t) => sum + (Number(t.storyPoints) || 0), 0);
    return { id: s.id, name: s.name, planned, completed };
  });
  const hasStoryPointData = rows.some((r) => r.planned > 0 || r.completed > 0);
  return { rows, hasStoryPointData };
}

// KPI row â€” real-time within the selected project/sprint/assignee scope
// (deliberately not restricted by the date-range filter: "how many tasks
// are overdue right now" and "how many sprints are active right now"
// shouldn't disappear because they fall outside a reporting window).
function getAnalyticsKPIs(entityTasks, filteredSprints) {
  const now = new Date();
  const done = entityTasks.filter((t) => isDone(t.status));
  const overdue = entityTasks.filter((t) => {
    const due = safeDate(t.dueDate);
    return due && due < now && !isDone(t.status);
  });
  const activeSprints = filteredSprints.filter((s) => (s.status || "").toUpperCase() === "ACTIVE");
  return {
    totalTasks: entityTasks.length,
    completionRate: entityTasks.length ? (done.length / entityTasks.length) * 100 : null,
    overdueTasks: overdue.length,
    activeSprints: activeSprints.length,
  };
}

/* ============================================================================
   MAIN DATA HOOK
   ========================================================================= */

function useAnalyticsData(projects, tasks, sprints, filters) {
  return useMemo(() => {
    const T = Array.isArray(tasks) ? tasks : [];
    const P = Array.isArray(projects) ? projects : [];
    const S = Array.isArray(sprints) ? sprints : [];

    const entityTasks = applyEntityFilters(T, filters);
    const filteredSprints = S.filter((s) => {
      if (filters.project && String(s.projectId) !== String(filters.project)) return false;
      if (filters.sprint && String(s.id) !== String(filters.sprint)) return false;
      return true;
    });
    const relevantProjects = filters.project ? P.filter((p) => String(p.id) === String(filters.project)) : P;

    const rangeStart = resolveRangeStart(filters.dateRange);
    const periodTasks = rangeStart ? entityTasks.filter((t) => { const c = safeDate(t.createdAt); return c && c >= rangeStart; }) : entityTasks;

    return {
      hasAnyTasks: T.length > 0,
      hasFilteredTasks: entityTasks.length > 0,
      kpis: getAnalyticsKPIs(entityTasks, filteredSprints),
      trend: getCompletionTrend(periodTasks, rangeStart),
      statusDistribution: getTaskStatusDistribution(periodTasks),
      projectWorkload: getProjectWorkload(periodTasks, relevantProjects),
      sprintPerformance: getSprintPerformance(periodTasks, filteredSprints),
    };
  }, [projects, tasks, sprints, filters]);
}

/* ============================================================================
   STYLES
   ========================================================================= */

const CSS = `
.siq-analytics { color: ${INK}; background: #fff5f7; padding: 24px; min-height: 100%; }

.siq-analytics-head h2 { margin: 0 0 4px; font-size: 22px; font-weight: 700; color: ${INK}; }
.siq-analytics-head p { margin: 0 0 16px; font-size: 13px; color: #8a6f7b; }

.siq-analytics-filters { display: flex; flex-wrap: wrap; gap: 10px; align-items: center; margin-bottom: 18px; }
.siq-analytics-filters select {
  height: 38px; padding: 0 10px; font: inherit; font-size: 13px; color: ${INK};
  background: #fff; border: 1px solid #f3c6d5; border-radius: 8px; min-width: 150px;
}
.siq-analytics-reset {
  height: 38px; padding: 0 16px; font: inherit; font-size: 13px; font-weight: 700;
  color: ${PINK}; background: #fff; border: 1.5px solid ${PINK}; border-radius: 8px; cursor: pointer;
}
.siq-analytics-reset:hover { background: #fff0f5; }

.siq-analytics-kpis { display: grid; grid-template-columns: repeat(4, 1fr); gap: 14px; margin-bottom: 20px; }
.siq-analytics-kpi { background: #fff; border: 1px solid #f8d7e0; border-radius: 12px; padding: 14px 16px; }
.siq-analytics-kpi .lbl { font-size: 11.5px; color: #8a6f7b; font-weight: 600; }
.siq-analytics-kpi .val { font-size: 24px; font-weight: 800; color: ${INK}; margin-top: 6px; }
@media (max-width: 640px) { .siq-analytics-kpis { grid-template-columns: repeat(2, 1fr); } }

.siq-analytics-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 18px; }
@media (max-width: 900px) { .siq-analytics-grid { grid-template-columns: 1fr; } }

.siq-analytics-card { background: #fff; border: 1px solid #f8d7e0; border-radius: 12px; padding: 18px; min-width: 0; }
.siq-analytics-card h3 { margin: 0 0 2px; font-size: 15px; font-weight: 700; color: ${INK}; }
.siq-analytics-card .sub { margin: 0 0 14px; font-size: 12px; color: #8a6f7b; }

.siq-analytics-empty { padding: 30px 8px; text-align: center; color: #a88a97; font-size: 13px; }
.siq-analytics-note { font-size: 11.5px; color: #a88a97; background: #fdf2f5; border-radius: 8px; padding: 8px 10px; margin-top: 10px; }

.siq-analytics-legend { display: flex; flex-wrap: wrap; gap: 10px 16px; margin-top: 6px; }
.siq-analytics-legend span { display: flex; align-items: center; gap: 6px; font-size: 12px; color: #6b5b63; }
.siq-analytics-legend i { width: 9px; height: 9px; border-radius: 3px; display: inline-block; }

.dark .siq-analytics, [data-theme="dark"] .siq-analytics { background: #1c1418; }
.dark .siq-analytics-card, .dark .siq-analytics-kpi, [data-theme="dark"] .siq-analytics-card, [data-theme="dark"] .siq-analytics-kpi { background: #241a1f; border-color: #3d2c34; }
.dark .siq-analytics-filters select, [data-theme="dark"] .siq-analytics-filters select { background: #2e2129; border-color: #4a3540; color: #f3e6ec; }
.dark .siq-analytics-reset, [data-theme="dark"] .siq-analytics-reset { background: #241a1f; }
.dark .siq-analytics-card h3, .dark .siq-analytics-kpi .val, [data-theme="dark"] .siq-analytics-card h3, [data-theme="dark"] .siq-analytics-kpi .val { color: #f3e6ec; }
`;

/* ============================================================================
   SMALL UI PIECES
   ========================================================================= */

function EmptyState({ label }) {
  return <div className="siq-analytics-empty">{label}</div>;
}
function Kpi({ label, value }) {
  return (
    <div className="siq-analytics-kpi">
      <div className="lbl">{label}</div>
      <div className="val">{value}</div>
    </div>
  );
}
function DonutTooltip({ active, payload }) {
  if (!active || !payload || !payload.length) return null;
  const d = payload[0].payload;
  return (
    <div style={{ background: "#fff", border: "1px solid #f3c6d5", borderRadius: 8, padding: "6px 10px", fontSize: 12 }}>
      <b>{d.name}</b>: {d.count} ({d.pct.toFixed(0)}%)
    </div>
  );
}

/* ============================================================================
   PAGE
   ========================================================================= */

export default function Analytics({ projects = [], tasks = [], sprints = [], teamMembers = [] }) {
  const [filters, setFilters] = useState(DEFAULT_FILTERS);
  const d = useAnalyticsData(projects, tasks, sprints, filters);

  const assigneeOptions = useMemo(() => {
    const fromMembers = teamMembers || [];
    const fromTasks = tasks.map((t) => t.assignee).filter(Boolean);
    return Array.from(new Set([...fromMembers, ...fromTasks])).sort();
  }, [teamMembers, tasks]);

  const sprintOptions = filters.project ? sprints.filter((s) => String(s.projectId) === String(filters.project)) : sprints;

  return (
    <div className="siq-analytics">
      <style>{CSS}</style>

      <div className="siq-analytics-head">
        <h2>Analytics</h2>
        <p>Track project performance, delivery trends, and sprint efficiency.</p>
      </div>

      <div className="siq-analytics-filters">
        <select value={filters.project} onChange={(e) => setFilters({ ...filters, project: e.target.value, sprint: "" })}>
          <option value="">All Projects</option>
          {projects.map((p) => (
            <option key={p.id} value={p.id}>{p.name}</option>
          ))}
        </select>
        <select value={filters.sprint} onChange={(e) => setFilters({ ...filters, sprint: e.target.value })}>
          <option value="">All Sprints</option>
          {sprintOptions.map((s) => (
            <option key={s.id} value={s.id}>{s.name}</option>
          ))}
        </select>
        <select value={filters.assignee} onChange={(e) => setFilters({ ...filters, assignee: e.target.value })}>
          <option value="">All Members</option>
          {assigneeOptions.map((a) => (
            <option key={a} value={a}>{a}</option>
          ))}
        </select>
        <select value={filters.dateRange} onChange={(e) => setFilters({ ...filters, dateRange: e.target.value })}>
          <option value="7">Last 7 Days</option>
          <option value="30">Last 30 Days</option>
          <option value="90">Last 90 Days</option>
          <option value="all">All Time</option>
        </select>
        <button className="siq-analytics-reset" onClick={() => setFilters(DEFAULT_FILTERS)}>Reset Filters</button>
      </div>

      {!d.hasAnyTasks ? (
        <div className="siq-analytics-card" style={{ padding: 48 }}>
          <EmptyState label="Create tasks to start seeing analytics." />
        </div>
      ) : !d.hasFilteredTasks ? (
        <div className="siq-analytics-card" style={{ padding: 48 }}>
          <EmptyState label="No tasks match the current filters." />
        </div>
      ) : (
        <>
          {/* KPI ROW */}
          <div className="siq-analytics-kpis">
            <Kpi label="Total Tasks" value={d.kpis.totalTasks} />
            <Kpi label="Completion Rate" value={d.kpis.completionRate !== null ? `${d.kpis.completionRate.toFixed(0)}%` : "â€”"} />
            <Kpi label="Overdue Tasks" value={d.kpis.overdueTasks} />
            <Kpi label="Active Sprints" value={d.kpis.activeSprints} />
          </div>

          <div className="siq-analytics-grid">
            {/* GRAPH 1 â€” TASK COMPLETION TREND */}
            <div className="siq-analytics-card">
              <h3>Task Completion Trend</h3>
              <p className="sub">Completed vs. created tasks over time</p>
              {d.trend.insufficient ? (
                <EmptyState label="Not enough historical data to display the completion trend." />
              ) : (
                <>
                  <ResponsiveContainer width="100%" height={230}>
                    <LineChart data={d.trend.series} margin={{ top: 4, right: 8, left: -20, bottom: 0 }}>
                      <CartesianGrid stroke="#fdf0f5" vertical={false} />
                      <XAxis dataKey="date" tick={{ fontSize: 10, fill: "#8a6f7b" }} interval="preserveStartEnd" />
                      <YAxis tick={{ fontSize: 10, fill: "#8a6f7b" }} allowDecimals={false} />
                      <Tooltip contentStyle={{ fontSize: 12, borderRadius: 8, border: "1px solid #f3c6d5" }} />
                      <Legend wrapperStyle={{ fontSize: 11 }} />
                      <Line type="monotone" dataKey="created" name="Created Tasks" stroke="#f2a4c4" strokeWidth={2} dot={false} />
                      <Line type="monotone" dataKey="completed" name="Completed Tasks" stroke={PINK} strokeWidth={2.5} dot={false} />
                    </LineChart>
                  </ResponsiveContainer>
                  <p className="siq-analytics-note">
                    "Completed Tasks" uses each task's last-updated timestamp as a proxy for its completion date â€” the
                    app doesn't yet store a dedicated completion date.
                  </p>
                </>
              )}
            </div>

            {/* GRAPH 2 â€” TASK STATUS DISTRIBUTION */}
            <div className="siq-analytics-card">
              <h3>Task Status Distribution</h3>
              <p className="sub">Where current work stands</p>
              {d.statusDistribution.total === 0 ? (
                <EmptyState label="No status data available." />
              ) : (
                <>
                  <ResponsiveContainer width="100%" height={200}>
                    <PieChart>
                      <Pie
                        data={d.statusDistribution.data}
                        dataKey="count"
                        nameKey="name"
                        innerRadius={55}
                        outerRadius={82}
                        paddingAngle={2}
                      >
                        {d.statusDistribution.data.map((s) => (
                          <Cell key={s.key} fill={s.color} />
                        ))}
                      </Pie>
                      <Tooltip content={<DonutTooltip />} />
                    </PieChart>
                  </ResponsiveContainer>
                  <div className="siq-analytics-legend">
                    {d.statusDistribution.data.map((s) => (
                      <span key={s.key}>
                        <i style={{ background: s.color }} />
                        {s.name} â€” {s.count} ({s.pct.toFixed(0)}%)
                      </span>
                    ))}
                  </div>
                </>
              )}
            </div>

            {/* GRAPH 3 â€” PROJECT WORKLOAD */}
            <div className="siq-analytics-card">
              <h3>Project Workload</h3>
              <p className="sub">Total tasks per project, highest first</p>
              {d.projectWorkload.length === 0 ? (
                <EmptyState label="No project workload data available." />
              ) : (
                <ResponsiveContainer width="100%" height={Math.max(160, d.projectWorkload.length * 42)}>
                  <BarChart data={d.projectWorkload} layout="vertical" margin={{ top: 4, right: 24, left: 8, bottom: 0 }}>
                    <CartesianGrid stroke="#fdf0f5" horizontal={false} />
                    <XAxis type="number" tick={{ fontSize: 10, fill: "#8a6f7b" }} allowDecimals={false} />
                    <YAxis type="category" dataKey="name" tick={{ fontSize: 11, fill: INK }} width={150} />
                    <Tooltip contentStyle={{ fontSize: 12, borderRadius: 8, border: "1px solid #f3c6d5" }} formatter={(v) => [v, "Tasks"]} />
                    <Bar dataKey="total" fill={PINK} radius={[0, 6, 6, 0]} barSize={18} />
                  </BarChart>
                </ResponsiveContainer>
              )}
            </div>

            {/* GRAPH 4 â€” SPRINT PERFORMANCE */}
            <div className="siq-analytics-card">
              <h3>Sprint Performance</h3>
              <p className="sub">Planned vs. completed story points per sprint</p>
              {d.sprintPerformance.rows.length === 0 ? (
                <EmptyState label="No completed sprint data available." />
              ) : !d.sprintPerformance.hasStoryPointData ? (
                <EmptyState label="Story point data is not available." />
              ) : (
                <ResponsiveContainer width="100%" height={230}>
                  <BarChart data={d.sprintPerformance.rows} margin={{ top: 4, right: 8, left: -20, bottom: 0 }}>
                    <CartesianGrid stroke="#fdf0f5" vertical={false} />
                    <XAxis dataKey="name" tick={{ fontSize: 10, fill: "#8a6f7b" }} />
                    <YAxis tick={{ fontSize: 10, fill: "#8a6f7b" }} allowDecimals={false} />
                    <Tooltip contentStyle={{ fontSize: 12, borderRadius: 8, border: "1px solid #f3c6d5" }} />
                    <Legend wrapperStyle={{ fontSize: 11 }} />
                    <Bar dataKey="planned" name="Planned Points" fill="#f2a4c4" radius={[4, 4, 0, 0]} />
                    <Bar dataKey="completed" name="Completed Points" fill={PINK} radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              )}
            </div>
          </div>
        </>
      )}
    </div>
  );
}
