import { useMemo } from "react";
import { ResponsiveContainer, BarChart, Bar, Cell, XAxis, YAxis, CartesianGrid, Tooltip } from "recharts";
import ChartTooltip from "./ChartTooltip";
import { 
  DAY_MS, 
  same, 
  parseDay, 
  endOfDay, 
  startOfToday, 
  addDays, 
  dayLabel, 
  isDone, 
  isSprintActive, 
  isSprintCompleted, // <-- WAS MISSING
  tasksForSprint, 
  pointsMode, 
  weight, 
  completionDate,
  usesSprintIds // <-- WAS MISSING
} from "./chartUtils";

const AXIS = { fill: "var(--text-muted)", fontSize: 12 };
const MAX_SPRINTS = 8;

export default function SprintVelocityChart({ sprints = [], tasks = [] }) {
  const model = useMemo(() => {
    const today = startOfToday();
    const started = sprints
      .map((s) => ({ s, start: parseDay(s.startDate), end: parseDay(s.endDate) }))
      .filter((x) => x.start && x.end && x.start <= today)
      .sort((a, b) => a.start - b.start)
      .slice(-MAX_SPRINTS);

    if (started.length === 0) return { status: "none" };

    const bySprintId = usesSprintIds(tasks);
    const points = pointsMode(tasks);
    const nameCount = started.reduce((acc, x) => ({ ...acc, [x.s.name]: (acc[x.s.name] || 0) + 1 }), {});

    const rows = started.map(({ s, start, end }) => {
      const cutoff = endOfDay(end);
      const done = (bySprintId ? tasks.filter((t) => same(t.sprintId, s.id)) : tasks.filter((t) => same(t.projectId, s.projectId))).filter(isDone);
      const counted = bySprintId
        ? done
        : done.filter((t) => {
            const d = completionDate(t);
            return d && d >= start && d <= cutoff;
          });

      const value = counted.reduce((sum, t) => sum + weight(t, points), 0);
      const finished = isSprintCompleted(s) || end < today;
      return {
        label: nameCount[s.name] > 1 ? `${s.name} (${dayLabel(start)})` : s.name,
        value,
        finished,
      };
    });

    const finishedRows = rows.filter((r) => r.finished);
    const average = finishedRows.length ? Math.round((finishedRows.reduce((sum, r) => sum + r.value, 0) / finishedRows.length) * 10) / 10 : null;

    return {
      status: "ok",
      rows,
      points,
      average,
      finishedCount: finishedRows.length,
      undatedDone: bySprintId ? 0 : tasks.filter((t) => isDone(t) && !completionDate(t)).length,
      bySprintId,
    };
  }, [sprints, tasks]);

  const unit = model.points ? "story points" : "tasks";

  return (
    <div className="card block">
      <div className="chart-head"><h3>Sprint Velocity</h3></div>
      {model.status !== "ok" ? (
        <div className="chart-empty">Not enough sprint history.</div>
      ) : (
        <>
          <div className="chart-summary">
            {model.average !== null ? (
              <span>Average velocity: <b>{model.average}</b> {unit} per finished sprint ({model.finishedCount} finished)</span>
            ) : (
              <span>No sprint has finished yet. Lighter bars are sprints still in progress.</span>
            )}
          </div>
          <div className="chart-box" style={{width:"100%", height:"300px"}}>
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={model.rows} margin={{ top: 8, right: 12, left: -12, bottom: 0 }} barCategoryGap="28%">
                <CartesianGrid stroke="var(--border)" strokeDasharray="3 3" vertical={false} />
                <XAxis dataKey="label" tick={AXIS} tickLine={false} axisLine={{ stroke: "var(--border-strong)" }} tickFormatter={(s) => (s.length > 14 ? `${s.slice(0, 13)}â€¦` : s)} />
                <YAxis tick={AXIS} tickLine={false} axisLine={false} allowDecimals={false} />
                <Tooltip content={<ChartTooltip />} cursor={{ fill: "rgba(232, 93, 143, 0.08)" }} />
                <Bar dataKey="value" name={`Completed ${unit}`} radius={[6, 6, 0, 0]}>
                  {model.rows.map((r, i) => (<Cell key={i} fill="var(--primary)" fillOpacity={r.finished ? 1 : 0.5} />))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
          <div className="chart-notes">
            {!model.bySprintId && (<p>Work is counted for the sprint whose dates contain the task's completion day (same project), because tasks are not linked to a sprint yet.</p>)}
            {model.undatedDone > 0 && (<p>{model.undatedDone} completed task{model.undatedDone === 1 ? " has" : "s have"} no completion date and not counted.</p>)}
          </div>
        </>
      )}
    </div>
  );
}
