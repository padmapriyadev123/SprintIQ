import { useMemo, useState } from "react";
import { ResponsiveContainer, LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, Legend } from "recharts";

import ChartTooltip from "./ChartTooltip"; // <-- THIS WAS MISSING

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
  tasksForSprint,
  pointsMode,
  weight,
  completionDate,
  hasRealCompletionField,
  usesSprintIds,
} from "./chartUtils";

const MAX_DAYS = 120;
const AXIS = { fill: "var(--text-muted)", fontSize: 12 };

const MESSAGES = {
  none: "No active sprint available.",
  dates: "This sprint has missing or invalid dates, so a burndown cannot be drawn.",
  long: `This sprint is longer than ${MAX_DAYS} days, so it is not charted.`,
  empty: "This sprint has no tasks yet.",
};

export default function SprintBurndownChart({ sprints = [], tasks = [] }) {
  const activeSprints = useMemo(() => sprints.filter(isSprintActive), [sprints]);
  const [selectedId, setSelectedId] = useState(null);
  const sprint = activeSprints.find((s) => same(s.id, selectedId)) || activeSprints[0] || null;

  const model = useMemo(() => {
    if (!sprint) return { status: "none" };
    const start = parseDay(sprint.startDate);
    const end = parseDay(sprint.endDate);
    if (!start || !end || end < start) return { status: "dates" };
    const n = Math.round((end - start) / DAY_MS) + 1;
    if (n > MAX_DAYS) return { status: "long" };

    const scope = tasksForSprint(sprint, tasks);
    if (scope.length === 0) return { status: "empty" };

    const points = pointsMode(scope);
    const w = (t) => weight(t, points);
    const total = scope.reduce((sum, t) => sum + w(t), 0);

    const done = scope.filter(isDone);
    const dated = done.map((t) => ({ w: w(t), when: completionDate(t) })).filter((x) => x.when);
    const undated = done.filter((t) => !completionDate(t));
    const undatedW = undated.reduce((sum, t) => sum + w(t), 0);

    const today = startOfToday();
    const lastIdx = Math.min(n - 1, Math.round((today - start) / DAY_MS));

    const remainingAt = (i) => {
      const cutoff = endOfDay(addDays(start, i));
      const doneW = dated.filter((x) => x.when <= cutoff).reduce((sum, x) => sum + x.w, 0);
      return Math.max(0, total - doneW - (i === lastIdx ? undatedW : 0));
    };

    const rows = Array.from({ length: n }, (_, i) => {
      const ideal = n > 1 ? total * (1 - i / (n - 1)) : total;
      const row = { label: dayLabel(addDays(start, i)), ideal: Math.round(ideal * 10) / 10 };
      if (i <= lastIdx) row.actual = remainingAt(i);
      return row;
    });

    const started = lastIdx >= 0;
    const remainingNow = started ? remainingAt(lastIdx) : total;
    const idealNow = started ? rows[lastIdx].ideal : total;

    return {
      status: "ok",
      rows,
      total,
      remainingNow,
      diff: remainingNow - idealNow,
      started,
      points,
      undatedCount: undated.length,
      matchedBy: usesSprintIds(tasks) ? "sprint" : "project",
      usesUpdatedAt: done.some((t) => !hasRealCompletionField(t) && t.updatedAt),
    };
  }, [sprint, tasks]);

  const unit = model.points ? "story points" : "tasks";
  let schedule = null;
  if (model.status === "ok" && model.started) {
    if (model.diff > 0.5) schedule = { text: "Behind schedule", cls: "behind" };
    else if (model.diff < -0.5) schedule = { text: "Ahead of schedule", cls: "ahead" };
    else schedule = { text: "On track", cls: "ahead" };
  }

  return (
    <div className="card">
      <div className="chart-head">
        <h3>Sprint Burndown</h3>
        {activeSprints.length > 1 && (
          <select className="chart-select" value={sprint ? String(sprint.id) : ""} onChange={(e) => setSelectedId(e.target.value)}>
            {activeSprints.map((s) => (
              <option key={s.id} value={String(s.id)}>{s.name}</option>
            ))}
          </select>
        )}
      </div>

      {model.status !== "ok" ? (
        <div className="chart-empty">{MESSAGES[model.status]}</div>
      ) : (
        <>
          <div className="chart-summary">
            <span><b>{model.remainingNow}</b> of <b>{model.total}</b> {unit} remaining</span>
            {schedule && <span className={`chart-badge ${schedule.cls}`}>{schedule.text}</span>}
            {!model.started && <span className="chart-badge">Sprint has not started</span>}
          </div>

          <div className="chart-box" style={{width:"100%", height:"300px"}}>
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={model.rows} margin={{ top: 8, right: 12, left: -12, bottom: 0 }}>
                <CartesianGrid stroke="var(--border)" strokeDasharray="3 3" vertical={false} />
                <XAxis dataKey="label" tick={AXIS} tickLine={false} axisLine={{ stroke: "var(--border-strong)" }} minTickGap={24} />
                <YAxis tick={AXIS} tickLine={false} axisLine={false} allowDecimals={false} domain={[0, model.total]} />
                <Tooltip content={<ChartTooltip unit={` ${model.points ? "pts" : ""}`.trimEnd()} />} />
                <Legend verticalAlign="bottom" height={28} iconType="plainline" />
                <Line type="linear" dataKey="ideal" name="Ideal remaining" stroke="var(--chart-2)" strokeWidth={2} strokeDasharray="6 4" dot={false} />
                <Line type="stepAfter" dataKey="actual" name="Actual remaining" stroke="var(--primary)" strokeWidth={2.5} dot={{ r: 3 }} activeDot={{ r: 5 }} connectNulls={false} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </>
      )}
    </div>
  );
}
