import { useEffect, useMemo, useState } from "react";

const STORAGE_KEY = "siq-team-extra-members";

/* ==========================================================================
   THEME: change colors here, in ONE place.
   Everything below uses these variables, so no other edits are needed.
   ========================================================================== */
const CSS = `
.siq-team {
  /* ---- Light theme (green). Swap these values to re-theme. ---- */
  --siq-accent: #16a34a;
  --siq-accent-dark: #15803d;
  --siq-ink: #0f172a;
  --siq-muted: #64748b;
  --siq-surface: #ffffff;      /* cards, inputs */
  --siq-tint: #f0fdf4;         /* section backgrounds */
  --siq-border: #bbf7d0;
  --siq-track: #dcfce7;        /* empty part of progress bars */
  --siq-pending: #86efac;      /* pending part of workload bar */
  --siq-ring: rgba(22, 163, 74, 0.25);
  --siq-shadow: rgba(22, 163, 74, 0.10);
  --siq-shadow-hover: rgba(22, 163, 74, 0.20);
  --siq-danger: #c62828;

  color: var(--siq-ink);
}

/* ---- Dark theme: applies inside a ".dark" or [data-theme="dark"] ancestor ---- */
.dark .siq-team,
[data-theme="dark"] .siq-team {
  --siq-accent: #4ade80;
  --siq-accent-dark: #22c55e;
  --siq-ink: #f1f5f9;
  --siq-muted: #94a3b8;
  --siq-surface: #1e293b;
  --siq-tint: #172033;
  --siq-border: #334155;
  --siq-track: #334155;
  --siq-pending: #166534;
  --siq-ring: rgba(74, 222, 128, 0.30);
  --siq-shadow: rgba(0, 0, 0, 0.30);
  --siq-shadow-hover: rgba(0, 0, 0, 0.45);
  --siq-danger: #f87171;
}

/* ---- Team list ---- */
.siq-team-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(260px, 1fr));
  gap: 16px;
}

.siq-team-card {
  display: flex;
  flex-direction: column;
  gap: 10px;
  padding: 16px;
  background: var(--siq-surface);
  border: 1px solid var(--siq-border);
  border-radius: 12px;
  box-shadow: 0 1px 3px var(--siq-shadow);
  cursor: pointer;
  transition: box-shadow 0.15s, border-color 0.15s;
}
.siq-team-card:hover { box-shadow: 0 6px 18px var(--siq-shadow-hover); border-color: var(--siq-accent); }
.siq-team-card:focus-visible { outline: none; border-color: var(--siq-accent); box-shadow: 0 0 0 3px var(--siq-ring); }

.siq-team-card-top { display: flex; align-items: center; gap: 10px; }
.siq-team-avatar {
  width: 38px;
  height: 38px;
  flex-shrink: 0;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 13px;
  font-weight: 700;
  color: #fff;
  background: var(--siq-accent);
}
.siq-team-name { margin: 0; font-size: 15px; font-weight: 700; color: var(--siq-ink); }
.siq-team-sub { font-size: 12px; color: var(--siq-muted); }

.siq-team-barwrap { width: 100%; height: 8px; background: var(--siq-track); border-radius: 999px; overflow: hidden; }
.siq-team-bar { height: 100%; background: var(--siq-accent); border-radius: 999px; transition: width 0.2s; }
.siq-team-meta { display: flex; justify-content: space-between; font-size: 12px; color: var(--siq-muted); }

.siq-team-empty {
  padding: 48px 20px;
  text-align: center;
  background: var(--siq-tint);
  border: 1px dashed var(--siq-border);
  border-radius: 14px;
  color: var(--siq-muted);
}

/* ---- Detail view ---- */
.siq-team-back {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  height: 32px;
  padding: 0 12px;
  margin-bottom: 14px;
  font: inherit;
  font-size: 13px;
  font-weight: 600;
  color: var(--siq-ink);
  background: var(--siq-surface);
  border: 1px solid var(--siq-border);
  border-radius: 8px;
  cursor: pointer;
}
.siq-team-back:hover { background: var(--siq-tint); }
.siq-team-back:focus-visible { outline: none; box-shadow: 0 0 0 3px var(--siq-ring); }

.siq-team-detail-head h2 { margin: 0 0 2px; font-size: 20px; color: var(--siq-ink); }
.siq-team-detail-sub { margin: 0 0 18px; font-size: 13px; color: var(--siq-muted); }

.siq-team-summary {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(160px, 1fr));
  gap: 14px;
  margin-bottom: 20px;
}
.siq-team-summary-card {
  padding: 14px 16px;
  background: var(--siq-surface);
  border: 1px solid var(--siq-border);
  border-radius: 12px;
}
.siq-team-summary-card b { display: block; font-size: 22px; color: var(--siq-ink); }
.siq-team-summary-card span { font-size: 12px; color: var(--siq-muted); text-transform: uppercase; letter-spacing: 0.03em; }

.siq-team-section {
  padding: 16px;
  background: var(--siq-tint);
  border: 1px solid var(--siq-border);
  border-radius: 12px;
  margin-bottom: 20px;
}
.siq-team-section h3 { margin: 0 0 12px; font-size: 14px; color: var(--siq-ink); }
.siq-team-section-note { font-size: 12px; color: var(--siq-muted); margin: -6px 0 12px; }

.siq-team-add-row { display: flex; flex-wrap: wrap; gap: 10px; align-items: flex-end; }
.siq-team-add-field { display: flex; flex-direction: column; gap: 4px; flex: 1 1 160px; min-width: 140px; }
.siq-team-add-field label { font-size: 11px; font-weight: 700; letter-spacing: 0.03em; color: var(--siq-muted); text-transform: uppercase; }
.siq-team-add-field input {
  height: 38px;
  padding: 0 12px;
  font: inherit;
  font-size: 14px;
  color: var(--siq-ink);
  background: var(--siq-surface);
  border: 1px solid var(--siq-border);
  border-radius: 8px;
  outline: none;
}
.siq-team-add-field input:focus-visible { border-color: var(--siq-accent); box-shadow: 0 0 0 3px var(--siq-ring); }
.siq-team-add-btn {
  height: 38px;
  padding: 0 18px;
  font: inherit;
  font-size: 14px;
  font-weight: 600;
  color: #fff;
  background: var(--siq-accent);
  border: 0;
  border-radius: 8px;
  cursor: pointer;
  white-space: nowrap;
}
.siq-team-add-btn:hover { background: var(--siq-accent-dark); }
.siq-team-add-btn:focus-visible { outline: none; box-shadow: 0 0 0 3px var(--siq-ring); }
.siq-team-add-err { width: 100%; font-size: 12px; color: var(--siq-danger); margin: 6px 0 0; }

.siq-team-search {
  width: 100%;
  height: 38px;
  padding: 0 12px;
  margin-bottom: 16px;
  font: inherit;
  font-size: 14px;
  color: var(--siq-ink);
  background: var(--siq-surface);
  border: 1px solid var(--siq-border);
  border-radius: 8px;
  outline: none;
  box-sizing: border-box;
}
.siq-team-search:focus-visible { border-color: var(--siq-accent); box-shadow: 0 0 0 3px var(--siq-ring); }

.siq-team-members-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(230px, 1fr));
  gap: 14px;
  margin-bottom: 20px;
}
.siq-team-member-card {
  padding: 14px;
  background: var(--siq-surface);
  border: 1px solid var(--siq-border);
  border-radius: 12px;
  display: flex;
  flex-direction: column;
  gap: 10px;
}
.siq-team-member-top { display: flex; align-items: center; gap: 10px; min-width: 0; }
.siq-team-member-name { margin: 0; font-size: 14px; font-weight: 700; color: var(--siq-ink); }
.siq-team-member-role { display: block; font-size: 12px; color: var(--siq-muted); }
.siq-team-member-email { display: block; font-size: 12px; color: var(--siq-muted); overflow-wrap: anywhere; }
.siq-team-member-stats { display: flex; flex-wrap: wrap; gap: 10px; font-size: 12px; color: var(--siq-muted); }
.siq-team-member-stats b { color: var(--siq-ink); }
.siq-team-member-pct { font-size: 12px; font-weight: 600; color: var(--siq-muted); }

.siq-team-unassigned {
  padding: 16px;
  background: var(--siq-surface);
  border: 1px dashed var(--siq-border);
  border-radius: 12px;
  margin-bottom: 20px;
}
.siq-team-unassigned h3 { margin: 0 0 4px; font-size: 14px; color: var(--siq-ink); }
.siq-team-unassigned p { margin: 0 0 10px; font-size: 12px; color: var(--siq-muted); }
.siq-team-unassigned-stats { display: flex; flex-wrap: wrap; gap: 18px; font-size: 13px; color: var(--siq-ink); }

.siq-team-workload-row {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 8px 0;
  border-bottom: 1px solid var(--siq-border);
}
.siq-team-workload-row:last-child { border-bottom: none; }
.siq-team-workload-name { flex: 0 0 140px; font-size: 13px; font-weight: 600; color: var(--siq-ink); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.siq-team-workload-barwrap { flex: 1; height: 8px; background: var(--siq-track); border-radius: 999px; overflow: hidden; }
.siq-team-workload-stack { display: flex; height: 100%; border-radius: 999px; overflow: hidden; }
.siq-team-workload-done { height: 100%; background: var(--siq-accent); }
.siq-team-workload-pending { height: 100%; background: var(--siq-pending); }
.siq-team-workload-total { flex: 0 0 90px; text-align: right; font-size: 12px; color: var(--siq-muted); }

.siq-team-legend { display: flex; gap: 16px; margin-bottom: 8px; font-size: 12px; color: var(--siq-muted); }
.siq-team-legend i { display: inline-block; width: 10px; height: 10px; border-radius: 3px; margin-right: 6px; vertical-align: -1px; }

.siq-team-empty-members { font-size: 13px; color: var(--siq-muted); padding: 8px 0; }

@media (max-width: 480px) {
  .siq-team-add-row { flex-direction: column; align-items: stretch; }
  .siq-team-workload-name { flex-basis: 90px; }
}
`;

/* ========================================================================== */

const initials = (name) =>
  (name || "??")
    .trim()
    .split(/\s+/)
    .map((w) => w[0])
    .slice(0, 2)
    .join("")
    .toUpperCase() || "??";

const startOfToday = () => new Date().setHours(0, 0, 0, 0);

const normalize = (s) => (s || "").trim().toLowerCase();

function isOverdue(task) {
  if (!task.dueDate || task.status === "DONE") return false;
  const due = new Date(task.dueDate);
  return !isNaN(due.getTime()) && due.getTime() < startOfToday();
}

const tasksForProject = (project, tasks) =>
  tasks.filter((t) => String(t.projectId) === String(project.id));

// Every distinct assignee in the project's tasks, plus manually added members,
// grouped case-insensitively ("Priya" and "priya" are the same person).
function buildTeamMembers(project, tasks, extraMembers) {
  const projectTasks = tasksForProject(project, tasks);
  const people = new Map();

  const addPerson = (name, extra) => {
    const clean = (name || "").trim();
    if (!clean) return;
    const key = clean.toLowerCase();
    if (!people.has(key)) people.set(key, { name: clean, role: "", email: "" });
    if (extra) {
      const p = people.get(key);
      if (extra.role) p.role = extra.role;
      if (extra.email) p.email = extra.email;
    }
  };

  projectTasks.forEach((t) => addPerson(t.assignee));
  (extraMembers[project.id] || []).forEach((m) => addPerson(m.name, m));

  return Array.from(people.entries()).map(([key, person]) => {
    const memberTasks = projectTasks.filter((t) => normalize(t.assignee) === key);
    const assigned = memberTasks.length;
    const completed = memberTasks.filter((t) => t.status === "DONE").length;
    return {
      ...person,
      role: person.role || "No role set",
      assigned,
      completed,
      pending: assigned - completed,
      overdue: memberTasks.filter(isOverdue).length,
      pct: assigned > 0 ? Math.round((completed / assigned) * 100) : 0,
    };
  });
}

function computeTeamSummary(project, tasks, members) {
  const projectTasks = tasksForProject(project, tasks);
  const unassigned = projectTasks.filter((t) => normalize(t.assignee) === "");
  return {
    totalMembers: members.length,
    assignedCount: projectTasks.length - unassigned.length,
    completedCount: projectTasks.filter((t) => t.status === "DONE").length,
    unassignedCount: unassigned.length,
    unassignedCompleted: unassigned.filter((t) => t.status === "DONE").length,
    unassignedPending: unassigned.filter((t) => t.status !== "DONE").length,
  };
}

function TeamCard({ team, onClick }) {
  const progress = team.progress || 0;
  return (
    <div
      className="siq-team-card"
      role="button"
      tabIndex={0}
      onClick={onClick}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          onClick();
        }
      }}
    >
      <div className="siq-team-card-top">
        <div className="siq-team-avatar">{team.avatar || initials(team.name)}</div>
        <div>
          <h4 className="siq-team-name">{team.name}</h4>
          <span className="siq-team-sub">
            {team.key ? `${team.key} \u2022 ` : ""}
            {team.total || 0} task{team.total === 1 ? "" : "s"}
          </span>
        </div>
      </div>
      <div className="siq-team-barwrap">
        <div className="siq-team-bar" style={{ width: `${progress}%` }} />
      </div>
      <div className="siq-team-meta">
        <span>
          {team.done || 0} done / {team.pending || 0} pending
        </span>
        <span>{progress}%</span>
      </div>
    </div>
  );
}

function SummaryCard({ label, value }) {
  return (
    <div className="siq-team-summary-card">
      <b>{value}</b>
      <span>{label}</span>
    </div>
  );
}

function MemberCard({ member }) {
  return (
    <div className="siq-team-member-card">
      <div className="siq-team-member-top">
        <div className="siq-team-avatar">{initials(member.name)}</div>
        <div>
          <h4 className="siq-team-member-name">{member.name}</h4>
          <span className="siq-team-member-role">{member.role}</span>
          {member.email && <span className="siq-team-member-email">{member.email}</span>}
        </div>
      </div>
      <div className="siq-team-member-stats">
        <span>Assigned: <b>{member.assigned}</b></span>
        <span>Completed: <b>{member.completed}</b></span>
        <span>Pending: <b>{member.pending}</b></span>
        <span>Overdue: <b>{member.overdue}</b></span>
      </div>
      <div className="siq-team-barwrap">
        <div className="siq-team-bar" style={{ width: `${member.pct}%` }} />
      </div>
      <span className="siq-team-member-pct">{member.pct}% complete</span>
    </div>
  );
}

function TeamDetails({ team, tasks, extraMembers, setExtraMembers, onBack }) {
  const [searchTerm, setSearchTerm] = useState("");
  const [newMember, setNewMember] = useState({ name: "", role: "", email: "" });
  const [addError, setAddError] = useState("");

  const members = useMemo(
    () => buildTeamMembers(team, tasks, extraMembers),
    [team, tasks, extraMembers]
  );

  const summary = useMemo(
    () => computeTeamSummary(team, tasks, members),
    [team, tasks, members]
  );

  const maxWorkload = useMemo(
    () => Math.max(1, ...members.map((m) => m.assigned)),
    [members]
  );

  const filteredMembers = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    if (!q) return members;
    return members.filter((m) => m.name.toLowerCase().includes(q));
  }, [members, searchTerm]);

  const handleAddMember = () => {
    const name = newMember.name.trim();
    if (!name) {
      setAddError("Enter a member name.");
      return;
    }
    if (members.some((m) => m.name.toLowerCase() === name.toLowerCase())) {
      setAddError("That person is already on this team.");
      return;
    }
    setAddError("");
    setExtraMembers((prev) => ({
      ...prev,
      [team.id]: [
        ...(prev[team.id] || []),
        { name, role: newMember.role.trim(), email: newMember.email.trim() },
      ],
    }));
    setNewMember({ name: "", role: "", email: "" });
  };

  const onEnter = (e) => e.key === "Enter" && handleAddMember();

  return (
    <div>
      <button className="siq-team-back" onClick={onBack}>
        &larr; Back to Teams
      </button>

      <div className="siq-team-detail-head">
        <h2>{team.name}</h2>
        <p className="siq-team-detail-sub">Manage team members and monitor workload.</p>
      </div>

      <div className="siq-team-summary">
        <SummaryCard label="Total Members" value={summary.totalMembers} />
        <SummaryCard label="Assigned Tasks" value={summary.assignedCount} />
        <SummaryCard label="Completed Tasks" value={summary.completedCount} />
        <SummaryCard label="Unassigned Tasks" value={summary.unassignedCount} />
      </div>

      <div className="siq-team-section">
        <h3>Add Member</h3>
        <div className="siq-team-add-row">
          <div className="siq-team-add-field">
            <label htmlFor="siq-tm-name">Name</label>
            <input
              id="siq-tm-name"
              value={newMember.name}
              onChange={(e) => setNewMember((f) => ({ ...f, name: e.target.value }))}
              onKeyDown={onEnter}
            />
          </div>
          <div className="siq-team-add-field">
            <label htmlFor="siq-tm-role">Role</label>
            <input
              id="siq-tm-role"
              value={newMember.role}
              onChange={(e) => setNewMember((f) => ({ ...f, role: e.target.value }))}
              onKeyDown={onEnter}
            />
          </div>
          <div className="siq-team-add-field">
            <label htmlFor="siq-tm-email">Email (optional)</label>
            <input
              id="siq-tm-email"
              type="email"
              value={newMember.email}
              onChange={(e) => setNewMember((f) => ({ ...f, email: e.target.value }))}
              onKeyDown={onEnter}
            />
          </div>
          <button className="siq-team-add-btn" onClick={handleAddMember}>
            + Add Member
          </button>
          {addError && <p className="siq-team-add-err">{addError}</p>}
        </div>
      </div>

      <input
        className="siq-team-search"
        placeholder="Search team members..."
        value={searchTerm}
        onChange={(e) => setSearchTerm(e.target.value)}
        aria-label="Search team members"
      />

      <div className="siq-team-members-grid">
        {filteredMembers.length === 0 && (
          <p className="siq-team-empty-members">
            {members.length === 0
              ? "No members yet. Add one above."
              : "No members match your search."}
          </p>
        )}
        {filteredMembers.map((m) => (
          <MemberCard key={m.name.toLowerCase()} member={m} />
        ))}
      </div>

      <div className="siq-team-unassigned">
        <h3>Unassigned</h3>
        <p>Work with no assignee &mdash; kept visible so it isn&apos;t lost in workload tracking.</p>
        <div className="siq-team-unassigned-stats">
          <span>{summary.unassignedCount} tasks</span>
          <span>{summary.unassignedCompleted} completed</span>
          <span>{summary.unassignedPending} pending</span>
        </div>
      </div>

      <div className="siq-team-section">
        <h3>Team Workload</h3>
        <p className="siq-team-section-note">Completed vs. pending tasks per member</p>
        {members.length > 0 && (
          <div className="siq-team-legend">
            <span><i style={{ background: "var(--siq-accent)" }} />Completed</span>
            <span><i style={{ background: "var(--siq-pending)" }} />Pending</span>
          </div>
        )}
        {members.length === 0 && <p className="siq-team-empty-members">No members yet.</p>}
        {members.map((m) => (
          <div key={m.name.toLowerCase()} className="siq-team-workload-row">
            <span className="siq-team-workload-name" title={m.name}>{m.name}</span>
            <div className="siq-team-workload-barwrap">
              <div
                className="siq-team-workload-stack"
                style={{ width: `${(m.assigned / maxWorkload) * 100}%` }}
              >
                <div
                  className="siq-team-workload-done"
                  style={{ width: m.assigned ? `${(m.completed / m.assigned) * 100}%` : 0 }}
                />
                <div
                  className="siq-team-workload-pending"
                  style={{ width: m.assigned ? `${(m.pending / m.assigned) * 100}%` : 0 }}
                />
              </div>
            </div>
            <span className="siq-team-workload-total">
              {m.completed} done / {m.pending} left
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

export default function Team({ projectStats = [], tasks = [] }) {
  const [selectedTeamId, setSelectedTeamId] = useState(null);

  // Manually added members are saved in this browser (localStorage) until a
  // team-membership API exists. They survive reloads and tab switches.
  const [extraMembers, setExtraMembers] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem(STORAGE_KEY)) || {};
    } catch {
      return {};
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(extraMembers));
    } catch {
      /* storage unavailable: members just won't persist */
    }
  }, [extraMembers]);

  const selectedTeam = useMemo(
    () => projectStats.find((p) => String(p.id) === String(selectedTeamId)) || null,
    [projectStats, selectedTeamId]
  );

  return (
    <div className="siq-team">
      <style>{CSS}</style>

      {!selectedTeam ? (
        projectStats.length === 0 ? (
          <div className="siq-team-empty">No teams yet. Create a project to see it here.</div>
        ) : (
          <div className="siq-team-grid">
            {projectStats.map((p) => (
              <TeamCard key={p.id} team={p} onClick={() => setSelectedTeamId(p.id)} />
            ))}
          </div>
        )
      ) : (
        <TeamDetails
          team={selectedTeam}
          tasks={tasks}
          extraMembers={extraMembers}
          setExtraMembers={setExtraMembers}
          onBack={() => setSelectedTeamId(null)}
        />
      )}
    </div>
  );
}