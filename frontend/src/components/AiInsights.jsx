import { useCallback, useEffect, useState } from "react";
import { aiApi } from "../services/api";
import { errorText } from "../utils/helpers";

const LEVEL_COLOR = { HIGH: "#ef4444", MEDIUM: "#f59e0b", LOW: "#10b981", UNKNOWN: "#9ca3af" };

function Level({ level }) {
  return (
    <span style={{ background: LEVEL_COLOR[level] || LEVEL_COLOR.UNKNOWN, color: "#fff", borderRadius: 999, padding: "2px 10px", fontSize: 12, fontWeight: 600 }}>
      {level}
    </span>
  );
}

/** Explainable AI panel. Shows the method and evidence behind every number; says so when data is insufficient. */
export default function AiInsights({ projects = [], sprints = [] }) {
  const [projectId, setProjectId] = useState("");
  const [sprintId, setSprintId] = useState("");
  const [risks, setRisks] = useState(null);
  const [workload, setWorkload] = useState(null);
  const [priorities, setPriorities] = useState(null);
  const [delay, setDelay] = useState(null);
  const [summary, setSummary] = useState(null);
  const [question, setQuestion] = useState("");
  const [answer, setAnswer] = useState(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!projectId && projects.length) setProjectId(projects[0].id);
  }, [projects, projectId]);

  const projectSprints = sprints.filter((s) => String(s.projectId) === String(projectId));
  useEffect(() => { setSprintId(projectSprints[0]?.id || ""); setRisks(null); setWorkload(null); setPriorities(null); setDelay(null); setSummary(null); setAnswer(null); setError(""); }, [projectId]); // eslint-disable-line react-hooks/exhaustive-deps

  const run = useCallback(async (fn) => {
    setBusy(true); setError("");
    try { await fn(); } catch (e) { setError(errorText(e)); } finally { setBusy(false); }
  }, []);

  const analyse = () => run(async () => {
    const [r, w, p] = await Promise.all([aiApi.risks(projectId), aiApi.workload(projectId), aiApi.priorities(projectId)]);
    setRisks(r); setWorkload(w); setPriorities(p);
  });
  const analyseSprint = () => run(async () => {
    const [d, s] = await Promise.all([aiApi.sprintDelay(sprintId), aiApi.sprintSummary(sprintId)]);
    setDelay(d); setSummary(s);
  });
  const ask = (e) => { e.preventDefault(); if (question.trim()) run(async () => setAnswer(await aiApi.ask(projectId, question.trim()))); };

  if (!projects.length) {
    return <div className="card" style={{ marginTop: 16 }}><h3 className="section-title">AI Insights</h3><p className="muted">Create a project to get AI-powered insights.</p></div>;
  }

  return (
    <div className="card" style={{ marginTop: 16 }} aria-label="AI insights">
      <h3 className="section-title">AI Insights</h3>
      <p className="muted">Explainable, data-driven analysis of your project. Methods are rule-based and shown with their evidence.</p>

      <div style={{ display: "flex", gap: 8, flexWrap: "wrap", margin: "12px 0" }}>
        <select aria-label="Project" value={projectId} onChange={(e) => setProjectId(e.target.value)}>
          {projects.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
        </select>
        <button onClick={analyse} disabled={busy || !projectId}>Analyse project</button>
        {projectSprints.length > 0 && (
          <>
            <select aria-label="Sprint" value={sprintId} onChange={(e) => setSprintId(e.target.value)}>
              {projectSprints.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
            </select>
            <button onClick={analyseSprint} disabled={busy || !sprintId}>Analyse sprint</button>
          </>
        )}
      </div>

      {busy && <p className="muted" role="status">Analysing…</p>}
      {error && <div className="error-banner" role="alert"><span>{error}</span></div>}

      {risks && (
        <section>
          <h4>Project health: {risks.healthScore}/100</h4>
          {risks.risks.length === 0 ? <p className="muted">No risks detected.</p> : (
            <ul>{risks.risks.map((r, i) => <li key={i}><Level level={r.severity} /> {r.detail}</li>)}</ul>
          )}
          <p className="muted" style={{ fontSize: 12 }}>{risks.message}</p>
        </section>
      )}

      {workload && (
        <section>
          <h4>Workload</h4>
          {workload.members.length === 0 ? <p className="muted">No open work.</p> : (
            <ul>{workload.members.map((m) => <li key={m.assignee}>{m.assignee}: {m.openPoints} pts · {m.openTasks} task(s)</li>)}</ul>
          )}
          {workload.flags.map((f, i) => <p key={i}><b>{f.assignee}</b> — {f.type.toLowerCase()}: {f.detail}</p>)}
          <p className="muted" style={{ fontSize: 12 }}>{workload.message}</p>
        </section>
      )}

      {priorities && priorities.recommendations.length > 0 && (
        <section>
          <h4>Suggested focus</h4>
          <ol>{priorities.recommendations.map((r) => <li key={r.taskId}>{r.title} <span className="muted">({r.reasons.join(", ") || "no signals"})</span></li>)}</ol>
          <p className="muted" style={{ fontSize: 12 }}>{priorities.message}</p>
        </section>
      )}

      {delay && (
        <section>
          <h4>Sprint delivery risk: <Level level={delay.riskLevel} /></h4>
          <p>{delay.completedPoints} of {delay.totalPoints} points done{delay.predictedCompletionDate ? ` · projected finish ${delay.predictedCompletionDate}` : ""}.</p>
          <ul>{delay.factors.map((f, i) => <li key={i}>{f.detail}</li>)}</ul>
          <p className="muted" style={{ fontSize: 12 }}>{delay.message}</p>
        </section>
      )}
      {summary && <section><h4>Sprint summary</h4><pre style={{ whiteSpace: "pre-wrap", font: "inherit" }}>{summary.summary}</pre><p className="muted" style={{ fontSize: 12 }}>{summary.message}</p></section>}

      <form onSubmit={ask} style={{ display: "flex", gap: 8, marginTop: 12 }}>
        <input aria-label="Ask about this project" placeholder="Ask: which tasks are overdue?" value={question} maxLength={500}
          onChange={(e) => setQuestion(e.target.value)} style={{ flex: 1 }} />
        <button type="submit" disabled={busy || !question.trim()}>Ask</button>
      </form>
      {answer && <pre style={{ whiteSpace: "pre-wrap", font: "inherit" }} aria-live="polite">{answer.answer}</pre>}
    </div>
  );
}
