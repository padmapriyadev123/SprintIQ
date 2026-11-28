import { Component, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { PINK, PINK_DARK, INK } from "./boardConstants";
import {
  REPORT_TYPES,
  STATUS_ORDER,
  PRIORITY_META,
  DEFAULT_FILTERS,
  statusColor,
  statusLabel,
  fmtDate,
  applyFilters,
  buildProjectDetail,
  generateReportData,
} from "../utils/reportDataBuilders";
import { exportReport } from "../utils/reportExport";

/*
  WIRING (unchanged):

    <Reports tasks={tasks} projects={projects} sprints={sprints} teamMembers={teamMembers} />

  WHAT WAS FIXED IN THIS VERSION
  1. "Generate Report" was disabled whenever a Sprint/Burndown report was selected
     and no sprint was chosen. Sprint Report is the default type, so on a fresh
     page (or when no sprints exist) the button looked dead. It is now always
     clickable and shows a clear message when something is missing.
  2. The default date range no longer hides older tasks (starts at "All Time").
  3. A crash inside report generation or a report view no longer blanks the page;
     it shows an error message instead.
  4. Tasks created on the Board with a typed project name (no projectId) are matched
     to real projects by name, so project filters and reports include them.
  5. Custom date range is validated.
  6. Broken characters (em dash, en dash, middle dot) are fixed.
*/

/* ============================================================================
   STYLES
   ========================================================================= */

const CSS = `
.siq-rep { color: ${INK}; }
.siq-rep-head h2 { margin: 0 0 4px; font-size: 22px; font-weight: 700; color: ${INK}; }
.siq-rep-head p { margin: 0 0 18px; font-size: 13px; color: #8a6f7b; }

.siq-rep-card { background: #fff; border: 1px solid #f8d7e0; border-radius: 12px; padding: 18px; margin-bottom: 18px; }
.siq-rep-card h3 { margin: 0 0 2px; font-size: 15px; font-weight: 700; color: ${INK}; }
.siq-rep-card .sub { margin: 0 0 14px; font-size: 12px; color: #8a6f7b; }

.siq-rep-selector { display: flex; flex-wrap: wrap; gap: 10px; align-items: center; }
.siq-rep-selector select, .siq-rep-selector input {
  height: 38px; padding: 0 10px; font: inherit; font-size: 13px; color: ${INK};
  background: #fff; border: 1px solid #f3c6d5; border-radius: 8px; min-width: 150px;
}
.siq-rep-btn { height: 38px; padding: 0 18px; font: inherit; font-size: 13px; font-weight: 700; color: #fff; background: ${PINK}; border: none; border-radius: 8px; cursor: pointer; }
.siq-rep-btn:hover { background: ${PINK_DARK}; }
.siq-rep-btn.secondary { color: ${PINK}; background: #fff; border: 1.5px solid ${PINK}; }
.siq-rep-btn.secondary:hover { background: #fff0f5; }
.siq-rep-btn:disabled { opacity: 0.5; cursor: not-allowed; }

.siq-rep-kpis { display: grid; grid-template-columns: repeat(auto-fit, minmax(140px, 1fr)); gap: 12px; margin-bottom: 16px; }
.siq-rep-kpi { background: #fdf2f5; border-radius: 10px; padding: 12px 14px; }
.siq-rep-kpi b { display: block; font-size: 20px; color: ${INK}; }
.siq-rep-kpi span { font-size: 11px; color: #8a6f7b; }

.siq-rep-table-wrap { overflow-x: auto; }
.siq-rep-table { width: 100%; border-collapse: collapse; font-size: 12.5px; }
.siq-rep-table th { text-align: left; padding: 8px 10px; font-size: 10.5px; font-weight: 700; letter-spacing: 0.03em; color: #8a6f7b; border-bottom: 1px solid #f3c6d5; white-space: nowrap; }
.siq-rep-table td { padding: 8px 10px; border-bottom: 1px solid #fdf0f5; white-space: nowrap; }

.siq-rep-empty { padding: 26px 8px; text-align: center; color: #a88a97; font-size: 13px; }
.siq-rep-note { font-size: 11.5px; color: #a88a97; background: #fdf2f5; border-radius: 8px; padding: 8px 10px; margin-top: 10px; }
.siq-rep-note.error { color: #c62828; background: #fdecea; }
.siq-rep-formerr { width: 100%; margin: 4px 0 0; font-size: 12px; color: #c62828; }
.siq-rep-pill { display: inline-block; padding: 2px 10px; border-radius: 999px; font-size: 11px; font-weight: 700; color: #fff; }

.siq-rep-bar { height: 8px; border-radius: 999px; background: #fdf0f5; overflow: hidden; }
.siq-rep-bar > div { height: 100%; border-radius: 999px; }

.siq-rep-legend { display: flex; flex-wrap: wrap; gap: 10px 16px; margin-top: 10px; }
.siq-rep-legend span { display: flex; align-items: center; gap: 6px; font-size: 12px; color: #6b5b63; }
.siq-rep-legend i { width: 9px; height: 9px; border-radius: 3px; display: inline-block; }

.siq-rep-export-card { display: flex; flex-direction: column; gap: 10px; }
.siq-rep-export-head { display: flex; flex-wrap: wrap; justify-content: space-between; align-items: flex-start; gap: 12px; }
.siq-rep-export-buttons { display: flex; flex-wrap: wrap; gap: 8px; }
.siq-rep-export-buttons .siq-rep-btn { padding: 0 16px; min-width: 84px; }

@media print {
  .siq-rep-selector, .siq-rep-export-card { display: none !important; }
}

.dark .siq-rep-card, [data-theme="dark"] .siq-rep-card { background: #241a1f; border-color: #3d2c34; }
.dark .siq-rep-selector select, .dark .siq-rep-selector input, [data-theme="dark"] .siq-rep-selector select, [data-theme="dark"] .siq-rep-selector input { background: #2e2129; border-color: #4a3540; color: #f3e6ec; }
.dark .siq-rep-card h3, [data-theme="dark"] .siq-rep-card h3 { color: #f3e6ec; }
.dark .siq-rep-table td, [data-theme="dark"] .siq-rep-table td { border-color: #3d2c34; }
`;

/* ============================================================================
   SMALL UI PIECES
   ========================================================================= */

function EmptyState({ label }) {
  return <div className="siq-rep-empty">{label}</div>;
}
function Kpi({ label, value }) {
  return (
    <div className="siq-rep-kpi">
      <b>{value}</b>
      <span>{label}</span>
    </div>
  );
}
function PriorityPill({ priority }) {
  const p = PRIORITY_META[(priority || "").toUpperCase()];
  if (!p) return <span>&mdash;</span>;
  return <span className="siq-rep-pill" style={{ background: p.color }}>{p.label}</span>;
}

// Catches a crash inside any report view so the whole page never goes blank.
class ReportBoundary extends Component {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  componentDidCatch(err) {
    console.error("Report view crashed:", err);
  }
  render() {
    if (this.state.failed) {
      return (
        <div className="siq-rep-note error">
          This report could not be displayed. Change the filters, or click Reset Filters and generate again.
        </div>
      );
    }
    return this.props.children;
  }
}

/* ============================================================================
   REPORT VIEWS: each receives its already-computed `report` (the exact same
   object used for export).
   ========================================================================= */

function SprintReportView({ report }) {
  if (!report) return <EmptyState label="Choose a Sprint above, then click Generate Report." />;
  return (
    <div className="siq-rep-card">
      <h3>{report.sprint.name}</h3>
      <p className="sub">{fmtDate(report.sprint.startDate)} &ndash; {fmtDate(report.sprint.endDate)}</p>
      <div className="siq-rep-kpis">
        <Kpi label="Total Tasks" value={report.total} />
        <Kpi label="Completed" value={report.completed} />
        <Kpi label="Remaining" value={report.remaining} />
        <Kpi label="Completion %" value={`${report.pct.toFixed(0)}%`} />
        <Kpi label="Points Planned" value={report.spPlanned} />
        <Kpi label="Points Completed" value={report.spDone} />
      </div>
      {report.tasks.length === 0 ? (
        <EmptyState label="No tasks in this sprint." />
      ) : (
        <div className="siq-rep-table-wrap">
          <table className="siq-rep-table">
            <thead><tr><th>Task</th><th>Assignee</th><th>Status</th><th>Story Points</th><th>Due Date</th></tr></thead>
            <tbody>
              {report.tasks.map((t) => (
                <tr key={t.id}>
                  <td>{t.title}</td>
                  <td>{t.assignee || "Unassigned"}</td>
                  <td>{t.status}</td>
                  <td>{t.storyPoints ?? "\u2014"}</td>
                  <td>{fmtDate(t.dueDate)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

function BurndownReportView({ report }) {
  if (!report) return <EmptyState label="Choose a Sprint above, then click Generate Report." />;
  if (report.insufficient) {
    return (
      <div className="siq-rep-card">
        <h3>Burndown &mdash; {report.sprint.name}</h3>
        <EmptyState label="Insufficient historical data for this report. (Sprint needs valid start and end dates.)" />
      </div>
    );
  }

  const W = 700, H = 240, PAD = 40;
  const maxY = Math.max(report.totalPoints, 1);
  const xFor = (day) => PAD + (day / report.totalDays) * (W - PAD * 2);
  const yFor = (val) => H - PAD - (val / maxY) * (H - PAD * 2);
  const idealPath = report.ideal.map((p, i) => `${i === 0 ? "M" : "L"} ${xFor(p.day)} ${yFor(p.remaining)}`).join(" ");
  const todayX = xFor(report.todayOffset);
  const todayY = yFor(report.remainingToday);

  return (
    <div className="siq-rep-card">
      <h3>Burndown &mdash; {report.sprint.name}</h3>
      <p className="sub">Total story points: {report.totalPoints}</p>
      <svg viewBox={`0 0 ${W} ${H}`} width="100%" style={{ maxWidth: 720, display: "block" }}>
        <line x1={PAD} y1={H - PAD} x2={W - PAD} y2={H - PAD} stroke="#f1d9e6" />
        <line x1={PAD} y1={PAD / 2} x2={PAD} y2={H - PAD} stroke="#f1d9e6" />
        <path d={idealPath} fill="none" stroke="#f2a4c4" strokeWidth="2" strokeDasharray="5 4" />
        <circle cx={todayX} cy={todayY} r="6" fill={PINK} stroke="#fff" strokeWidth="2" />
        <text x={todayX} y={todayY - 14} fontSize="11" fill={PINK_DARK} textAnchor="middle" fontWeight="700">
          Today: {report.remainingToday} pts remaining
        </text>
      </svg>
      <div className="siq-rep-legend">
        <span><i style={{ background: "#f2a4c4" }} />Ideal (projected)</span>
        <span><i style={{ background: PINK }} />Actual (today only)</span>
      </div>
      <p className="siq-rep-note">
        Only a single &quot;remaining work today&quot; data point is shown for Actual. A true day-by-day actual burndown
        requires persisted daily status snapshots, which this application doesn&apos;t currently store, so no
        historical actual-remaining values are invented here.
      </p>
    </div>
  );
}

function VelocityReportView({ report }) {
  if (!report.hasData) return <EmptyState label="Insufficient historical data for this report. (No sprints with story points found.)" />;
  const max = Math.max(...report.rows.map((r) => Math.max(r.planned, r.completed)), 1);

  return (
    <div className="siq-rep-card">
      <h3>Velocity Report</h3>
      <p className="sub">Planned vs. completed story points per sprint</p>
      <div style={{ display: "flex", gap: 24, alignItems: "flex-end", overflowX: "auto", minHeight: 160, paddingBottom: 4 }}>
        {report.rows.map((r) => (
          <div key={r.id} style={{ textAlign: "center", minWidth: 80 }}>
            <div style={{ display: "flex", gap: 5, alignItems: "flex-end", height: 130, justifyContent: "center" }}>
              <div title={`Planned: ${r.planned}`} style={{ width: 18, height: Math.max((r.planned / max) * 120, 2), background: "#f2a4c4", borderRadius: "4px 4px 0 0" }} />
              <div title={`Completed: ${r.completed}`} style={{ width: 18, height: Math.max((r.completed / max) * 120, 2), background: PINK, borderRadius: "4px 4px 0 0" }} />
            </div>
            <div style={{ fontSize: 11, marginTop: 6, color: "#6b5b63" }}>{r.name}</div>
          </div>
        ))}
      </div>
      <div className="siq-rep-legend">
        <span><i style={{ background: "#f2a4c4" }} />Planned</span>
        <span><i style={{ background: PINK }} />Completed</span>
      </div>
    </div>
  );
}

function TeamWorkloadReportView({ report }) {
  if (report.rows.length === 0) return <EmptyState label="No team workload data available." />;

  return (
    <div className="siq-rep-card">
      <h3>Team Workload Report</h3>
      <p className="sub">
        Assigned, completed and overdue by member
        {report.unassignedCount ? ` \u2014 ${report.unassignedCount} task(s) unassigned` : ""}
      </p>
      {report.rows.map((r) => (
        <div key={r.name} style={{ display: "flex", alignItems: "center", gap: 12, padding: "8px 0" }}>
          <span style={{ width: 130, fontSize: 12.5, fontWeight: 600, flexShrink: 0 }}>{r.name}</span>
          <div style={{ flex: 1 }} className="siq-rep-bar">
            <div style={{ width: `${r.pct}%`, background: PINK }} />
          </div>
          <span style={{ width: 170, textAlign: "right", fontSize: 12, color: "#8a6f7b", flexShrink: 0 }}>
            {r.completed}/{r.assigned} done &middot; {r.overdue} overdue
          </span>
        </div>
      ))}
      <div className="siq-rep-table-wrap" style={{ marginTop: 14 }}>
        <table className="siq-rep-table">
          <thead><tr><th>Member</th><th>Assigned</th><th>Completed</th><th>Pending</th><th>Overdue</th><th>Completion %</th></tr></thead>
          <tbody>
            {report.rows.map((r) => (
              <tr key={r.name}>
                <td>{r.name}</td><td>{r.assigned}</td><td>{r.completed}</td><td>{r.pending}</td>
                <td style={{ color: r.overdue ? "#c62828" : INK, fontWeight: r.overdue ? 700 : 400 }}>{r.overdue}</td>
                <td>{r.pct.toFixed(0)}%</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function TaskStatusReportView({ report }) {
  if (report.total === 0) return <EmptyState label="No tasks match the current filters." />;

  return (
    <div className="siq-rep-card">
      <h3>Task Status Report</h3>
      <p className="sub">{report.total} task(s) total</p>
      <div className="siq-rep-kpis">
        {report.data.map((s) => (
          <Kpi key={s.key} label={s.label} value={`${s.count} (${s.pct.toFixed(0)}%)`} />
        ))}
      </div>
      <div className="siq-rep-table-wrap">
        <table className="siq-rep-table">
          <thead><tr><th>Task</th><th>Assignee</th><th>Status</th><th>Due Date</th></tr></thead>
          <tbody>
            {report.tasks.map((t) => (
              <tr key={t.id}>
                <td>{t.title}</td>
                <td>{t.assignee || "Unassigned"}</td>
                <td><span className="siq-rep-pill" style={{ background: statusColor(t.status) }}>{statusLabel(t.status)}</span></td>
                <td>{fmtDate(t.dueDate)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function CreatedVsCompletedReportView({ report }) {
  if (report.insufficient) return <EmptyState label="Insufficient historical data for this report." />;
  const max = Math.max(...report.series.map((r) => Math.max(r.created, r.completed)), 1);

  return (
    <div className="siq-rep-card">
      <h3>Created vs Completed Report</h3>
      <p className="sub">{report.totalCreated} created &middot; {report.totalCompleted} completed in range</p>
      <div style={{ display: "flex", gap: 6, alignItems: "flex-end", overflowX: "auto", minHeight: 150, paddingBottom: 4 }}>
        {report.series.map((r, i) => (
          <div key={i} style={{ textAlign: "center", minWidth: 26 }}>
            <div style={{ display: "flex", gap: 2, alignItems: "flex-end", height: 110, justifyContent: "center" }}>
              <div title={`Created: ${r.created}`} style={{ width: 8, height: Math.max((r.created / max) * 100, r.created ? 2 : 0), background: "#f2a4c4" }} />
              <div title={`Completed: ${r.completed}`} style={{ width: 8, height: Math.max((r.completed / max) * 100, r.completed ? 2 : 0), background: PINK }} />
            </div>
            <div style={{ fontSize: 9, marginTop: 4, color: "#8a6f7b" }}>{r.date}</div>
          </div>
        ))}
      </div>
      <div className="siq-rep-legend">
        <span><i style={{ background: "#f2a4c4" }} />Created</span>
        <span><i style={{ background: PINK }} />Completed</span>
      </div>
      <p className="siq-rep-note">
        &quot;Completed&quot; uses each task&apos;s last-updated timestamp as a proxy for its completion date, because this app
        doesn&apos;t store a dedicated completion-date field.
      </p>
    </div>
  );
}

function OverdueReportView({ report }) {
  return (
    <div className="siq-rep-card">
      <h3>Overdue Tasks Report</h3>
      <div className="siq-rep-kpis">
        <Kpi label="Total Overdue" value={report.total} />
        <Kpi label="Urgent" value={report.counts.URGENT} />
        <Kpi label="High" value={report.counts.HIGH} />
        <Kpi label="Medium" value={report.counts.MEDIUM} />
        <Kpi label="Low" value={report.counts.LOW} />
      </div>
      {report.total === 0 ? (
        <EmptyState label="No overdue tasks." />
      ) : (
        <div className="siq-rep-table-wrap">
          <table className="siq-rep-table">
            <thead><tr><th>Task</th><th>Project</th><th>Assignee</th><th>Priority</th><th>Due Date</th><th>Status</th><th>Days Overdue</th></tr></thead>
            <tbody>
              {report.overdue.map((t) => (
                <tr key={t.id}>
                  <td>{t.title}</td>
                  <td>{t.project || report.projectName(t.projectId)}</td>
                  <td>{t.assignee || "Unassigned"}</td>
                  <td><PriorityPill priority={t.priority} /></td>
                  <td>{fmtDate(t.dueDate)}</td>
                  <td>{t.status}</td>
                  <td style={{ color: "#c62828", fontWeight: 700 }}>{t.daysOverdue}d</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

function ProjectProgressReportView({ report, tasks, sprints, teamMembers }) {
  const [detailId, setDetailId] = useState(null);
  const detail = useMemo(
    () => (detailId ? buildProjectDetail(tasks, sprints, teamMembers, detailId) : null),
    [detailId, tasks, sprints, teamMembers]
  );
  const detailProject = report.rows.find((r) => String(r.id) === String(detailId));

  if (report.rows.length === 0) return <EmptyState label="No project data available." />;

  return (
    <>
      <div className="siq-rep-card">
        <h3>Project Progress Report</h3>
        <p className="sub">Click a project below to see its detail breakdown</p>
        <div className="siq-rep-table-wrap">
          <table className="siq-rep-table">
            <thead><tr><th>Project</th><th>Total</th><th>Completed</th><th>Pending</th><th>Completion %</th></tr></thead>
            <tbody>
              {report.rows.map((r) => (
                <tr key={r.id} style={{ cursor: "pointer" }} onClick={() => setDetailId(r.id)}>
                  <td style={{ color: PINK_DARK, fontWeight: detailId === r.id ? 700 : 600 }}>{r.name}</td>
                  <td>{r.total}</td><td>{r.completed}</td><td>{r.pending}</td><td>{r.pct.toFixed(0)}%</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {detail && detailProject && (
        <div className="siq-rep-card">
          <h3>{detailProject.name} &mdash; Detail</h3>
          <p className="sub">{detail.taskCount} task(s) total</p>
          <div className="siq-rep-kpis">
            {detail.statusBreakdown.map((s) => (
              <Kpi key={s.key} label={s.label} value={s.count} />
            ))}
          </div>
          <h4 style={{ margin: "12px 0 4px", fontSize: 13, color: INK }}>Sprints</h4>
          {detail.sprints.length === 0 ? (
            <p className="siq-rep-note">No sprints for this project.</p>
          ) : (
            <ul style={{ margin: 0, paddingLeft: 18, fontSize: 12.5 }}>
              {detail.sprints.map((s) => (
                <li key={s.id}>{s.name} &mdash; {fmtDate(s.startDate)} to {fmtDate(s.endDate)} ({s.status || "\u2014"})</li>
              ))}
            </ul>
          )}
          <h4 style={{ margin: "12px 0 4px", fontSize: 13, color: INK }}>Team Assignments</h4>
          {detail.assignees.length === 0 ? (
            <p className="siq-rep-note">No assignees on this project&apos;s tasks yet.</p>
          ) : (
            <p style={{ fontSize: 12.5, margin: 0 }}>{detail.assignees.join(", ")}</p>
          )}
        </div>
      )}
    </>
  );
}

/* ============================================================================
   EXPORT PANEL
   ========================================================================= */

function ExportPanel({ reportData, onExport, exportingFormat, exportError }) {
  const disabled = reportData.isEmpty || !!exportingFormat;
  return (
    <div className="siq-rep-card siq-rep-export-card">
      <div className="siq-rep-export-head">
        <div>
          <h3>Export Report</h3>
          <p className="sub">Download the currently generated report in your preferred format.</p>
        </div>
        <div className="siq-rep-export-buttons">
          <button className="siq-rep-btn" onClick={() => onExport("pdf")} disabled={disabled}>
            {exportingFormat === "pdf" ? "Generating..." : "PDF"}
          </button>
          <button className="siq-rep-btn" onClick={() => onExport("word")} disabled={disabled}>
            {exportingFormat === "word" ? "Generating..." : "Word"}
          </button>
          <button className="siq-rep-btn" onClick={() => onExport("csv")} disabled={disabled}>
            {exportingFormat === "csv" ? "Generating..." : "CSV"}
          </button>
          <button className="siq-rep-btn secondary" onClick={() => window.print()}>
            Print Report
          </button>
        </div>
      </div>
      {reportData.isEmpty && (
        <p className="siq-rep-note">Cannot export an empty report &mdash; {reportData.emptyMessage}</p>
      )}
      {exportError && <p className="siq-rep-note error">{exportError}</p>}
    </div>
  );
}

/* ============================================================================
   PAGE
   ========================================================================= */

// Start at "All Time" so older tasks are not silently hidden on first Generate.
const INITIAL_FILTERS = { ...DEFAULT_FILTERS, dateRange: "all" };

const normalize = (s) => String(s ?? "").trim().toLowerCase();

export default function Reports({ tasks = [], projects = [], sprints = [], teamMembers = [] }) {
  // Default to a report that needs no sprint, so Generate works immediately.
  const [reportType, setReportType] = useState("TASK_STATUS");
  const [filters, setFilters] = useState(INITIAL_FILTERS);
  const [generated, setGenerated] = useState(null);
  const [formError, setFormError] = useState("");
  const [exportingFormat, setExportingFormat] = useState(null);
  const [exportError, setExportError] = useState("");
  const resultsRef = useRef(null);

  const needsSprint = reportType === "SPRINT" || reportType === "BURNDOWN";

  // Tasks created on the Board with a typed project name may have no projectId.
  // Match them to a real project by name so project filters/reports include them.
  const normalizedTasks = useMemo(() => {
    const byName = new Map(projects.map((p) => [normalize(p.name), p]));
    return tasks.map((t) => {
      if (t.projectId !== undefined && t.projectId !== null && t.projectId !== "") return t;
      const match = byName.get(normalize(t.project));
      return match ? { ...t, projectId: match.id } : t;
    });
  }, [tasks, projects]);

  const assigneeOptions = useMemo(() => {
    const memberNames = (teamMembers || []).map((m) => (typeof m === "string" ? m : m?.name));
    const seen = new Map();
    [...memberNames, ...tasks.map((t) => t.assignee)]
      .map((n) => (n || "").trim())
      .filter(Boolean)
      .forEach((n) => { if (!seen.has(normalize(n))) seen.set(normalize(n), n); });
    return Array.from(seen.values()).sort((a, b) => a.localeCompare(b));
  }, [teamMembers, tasks]);

  const sprintOptions = filters.project
    ? sprints.filter((s) => String(s.projectId) === String(filters.project))
    : sprints;

  const handleGenerate = () => {
    if (needsSprint && !filters.sprint) {
      setFormError(
        sprints.length === 0
          ? "No sprints exist yet. Create a sprint first, or choose a different report type."
          : "Select a sprint to generate this report."
      );
      return;
    }
    if (filters.dateRange === "custom") {
      if (!filters.customStart || !filters.customEnd) {
        setFormError("Choose both a start and an end date for the custom range.");
        return;
      }
      if (filters.customStart > filters.customEnd) {
        setFormError("The start date must be before the end date.");
        return;
      }
    }
    setFormError("");
    setExportError("");
    setGenerated({ reportType, filters: { ...filters }, at: Date.now() });
  };

  const handleReset = () => {
    setFilters(INITIAL_FILTERS);
    setGenerated(null);
    setFormError("");
    setExportError("");
  };

  const changeType = (value) => {
    setReportType(value);
    setFormError("");
  };

  // ---- THE single source of truth for screen + every export format ----
  const { reportData, filteredTasks, generateError } = useMemo(() => {
    if (!generated) return { reportData: null, filteredTasks: [], generateError: "" };
    try {
      const gTasks = applyFilters(normalizedTasks, generated.filters);
      const data = generateReportData(generated.reportType, gTasks, projects, sprints, teamMembers, generated.filters);
      return { reportData: data, filteredTasks: gTasks, generateError: "" };
    } catch (err) {
      console.error("Report generation failed:", err);
      return {
        reportData: null,
        filteredTasks: [],
        generateError: "Could not generate this report. Try different filters, or check the browser console for details.",
      };
    }
  }, [generated, normalizedTasks, projects, sprints, teamMembers]);

  // Bring the generated report into view.
  useEffect(() => {
    if (generated && resultsRef.current) {
      resultsRef.current.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  }, [generated]);

  const handleExport = useCallback(
    async (format) => {
      if (!reportData || reportData.isEmpty) return;
      setExportError("");
      setExportingFormat(format);
      try {
        await exportReport(format, reportData, { projects, sprints });
      } catch (err) {
        console.error("Report export failed:", err);
        setExportError("Unable to generate the report file. Please try again.");
      } finally {
        setExportingFormat(null);
      }
    },
    [reportData, projects, sprints]
  );

  const renderReportBody = () => {
    if (generateError) return <div className="siq-rep-note error">{generateError}</div>;
    if (!generated || !reportData) {
      return <EmptyState label="Choose a report and filters, then click Generate Report." />;
    }
    switch (reportData.reportType) {
      case "SPRINT":
        return <SprintReportView report={reportData.data} />;
      case "BURNDOWN":
        return <BurndownReportView report={reportData.data} />;
      case "VELOCITY":
        return <VelocityReportView report={reportData.data} />;
      case "TEAM_WORKLOAD":
        return <TeamWorkloadReportView report={reportData.data} />;
      case "TASK_STATUS":
        return <TaskStatusReportView report={reportData.data} />;
      case "CREATED_VS_COMPLETED":
        return <CreatedVsCompletedReportView report={reportData.data} />;
      case "OVERDUE":
        return <OverdueReportView report={reportData.data} />;
      case "PROJECT_PROGRESS":
        return (
          <ProjectProgressReportView
            report={reportData.data}
            tasks={filteredTasks}
            sprints={sprints}
            teamMembers={teamMembers}
          />
        );
      default:
        return <div className="siq-rep-note error">Unknown report type.</div>;
    }
  };

  return (
    <div className="siq-rep">
      <style>{CSS}</style>

      <div className="siq-rep-head">
        <h2>Reports</h2>
        <p>Generate and analyze project, sprint and team reports.</p>
      </div>

      <div className="siq-rep-card">
        <h3>Select Report</h3>
        <p className="sub">Choose a report type and filters, then generate</p>
        <div className="siq-rep-selector">
          <select value={reportType} onChange={(e) => changeType(e.target.value)} aria-label="Report type">
            {REPORT_TYPES.map((r) => (
              <option key={r.value} value={r.value}>{r.label}</option>
            ))}
          </select>
          <select
            value={filters.project}
            onChange={(e) => setFilters({ ...filters, project: e.target.value, sprint: "" })}
            aria-label="Project"
          >
            <option value="">All Projects</option>
            {projects.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
          </select>
          <select
            value={filters.sprint}
            onChange={(e) => { setFilters({ ...filters, sprint: e.target.value }); setFormError(""); }}
            aria-label="Sprint"
          >
            <option value="">{needsSprint ? "Select Sprint" : "All Sprints"}</option>
            {sprintOptions.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
          </select>
          <select
            value={filters.assignee}
            onChange={(e) => setFilters({ ...filters, assignee: e.target.value })}
            aria-label="Assignee"
          >
            <option value="">All Assignees</option>
            {assigneeOptions.map((a) => <option key={a} value={a}>{a}</option>)}
          </select>
          <select
            value={filters.status}
            onChange={(e) => setFilters({ ...filters, status: e.target.value })}
            aria-label="Status"
          >
            <option value="">All Statuses</option>
            {STATUS_ORDER.map((k) => <option key={k} value={k}>{statusLabel(k)}</option>)}
          </select>
          <select
            value={filters.dateRange}
            onChange={(e) => { setFilters({ ...filters, dateRange: e.target.value }); setFormError(""); }}
            aria-label="Date range"
          >
            <option value="7">Last 7 Days</option>
            <option value="30">Last 30 Days</option>
            <option value="90">Last 90 Days</option>
            <option value="all">All Time</option>
            <option value="custom">Custom Range</option>
          </select>
          {filters.dateRange === "custom" && (
            <>
              <input
                type="date"
                value={filters.customStart}
                onChange={(e) => setFilters({ ...filters, customStart: e.target.value })}
                aria-label="Start date"
              />
              <input
                type="date"
                value={filters.customEnd}
                onChange={(e) => setFilters({ ...filters, customEnd: e.target.value })}
                aria-label="End date"
              />
            </>
          )}
          <button className="siq-rep-btn" onClick={handleGenerate}>Generate Report</button>
          <button className="siq-rep-btn secondary" onClick={handleReset}>Reset Filters</button>
          {formError && <p className="siq-rep-formerr" role="alert">{formError}</p>}
        </div>
      </div>

      <div ref={resultsRef}>
        {reportData && (
          <ExportPanel
            reportData={reportData}
            onExport={handleExport}
            exportingFormat={exportingFormat}
            exportError={exportError}
          />
        )}

        <ReportBoundary key={generated ? generated.at : "none"}>{renderReportBody()}</ReportBoundary>
      </div>
    </div>
  );
}