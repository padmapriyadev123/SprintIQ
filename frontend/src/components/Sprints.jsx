import { SPRINT_STATUSES } from "../constants";
import { pretty, formatDate, daysUntil } from "../utils/helpers";

export default function Sprints({
  projects = [],
  sprints = [],
  sForm,
  setSForm,
  createSprint,
  deleteSprint,
  projectOf,
}) {
  return (
    <div>
      <h3 className="section-title">Create Sprint</h3>
      <div className="sprint-form">
        <input placeholder="Sprint Name" value={sForm.name} onChange={(e) => setSForm({ ...sForm, name: e.target.value })} />
        <select value={sForm.projectId} onChange={(e) => setSForm({ ...sForm, projectId: e.target.value })}>
          <option value="">Select Project</option>
          {projects.map((p) => (
            <option key={p.id} value={p.id}>{p.name}</option>
          ))}
        </select>
        <select value={sForm.status} onChange={(e) => setSForm({ ...sForm, status: e.target.value })}>
          {SPRINT_STATUSES.map((s) => (
            <option key={s} value={s}>{pretty(s)}</option>
          ))}
        </select>
        <label className="date-field">
          <span>Start</span>
          <input type="date" max="2100-12-31" value={sForm.startDate} onChange={(e) => setSForm({ ...sForm, startDate: e.target.value })} />
        </label>
        <label className="date-field">
          <span>End</span>
          <input type="date" max="2100-12-31" value={sForm.endDate} min={sForm.startDate || undefined} onChange={(e) => setSForm({ ...sForm, endDate: e.target.value })} />
        </label>
        <input placeholder="Goal" value={sForm.goal} onChange={(e) => setSForm({ ...sForm, goal: e.target.value })} />
        <button onClick={createSprint}>Create Sprint</button>
      </div>

      {sprints.length === 0 ? (
        <div className="card"><p className="muted">No sprints yet. Fill in the form above to plan your first one.</p></div>
      ) : (
        <div className="sprint-list">
          {sprints.map((s) => {
            const status = String(s.status || "ACTIVE").toUpperCase();
            const left = status === "ACTIVE" && s.endDate ? daysUntil(s.endDate) : null;
            return (
              <div key={s.id} className="card sprint-card">
                <div className="sprint-head">
                  <h4>{s.name}</h4>
                  <span className={`badge ${status.toLowerCase()}`}>{pretty(status)}</span>
                </div>
                <p className="muted">
                  {projectOf(s.projectId)?.name || "No project"} {"\u2022"} {formatDate(s.startDate)} {"\u2192"} {formatDate(s.endDate)}
                </p>
                {left !== null && (
                  <p className={`muted sprint-left ${left < 0 ? "late" : ""}`}>
                    {left < 0
                      ? `Ended ${Math.abs(left)} day${Math.abs(left) === 1 ? "" : "s"} ago`
                      : left === 0
                      ? "Ends today"
                      : `${left} day${left === 1 ? "" : "s"} left`}
                  </p>
                )}
                {s.goal && <p className="sprint-goal">{"\uD83C\uDFAF"} {s.goal}</p>}
                <button className="del" onClick={() => deleteSprint(s)}>Delete</button>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}