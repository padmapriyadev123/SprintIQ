import { useMemo } from "react";
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend } from "recharts";
import { isDone, assigneeName } from "./chartUtils";

const AXIS = { fill: "var(--text-muted)", fontSize: 12 };
const DONE_COLOR = "#34d399"; /* same green the app uses for the DONE status */

function WorkloadTooltip({ active, payload }) {
  if (!active || !payload || payload.length === 0) return null;
  const r = payload[0].payload;
  return (
    <div className="chart-tip">
      <div className="chart-tip-title">{r.name}</div>
      <div className="chart-tip-row">
        <span>Assigned</span>
        <b>{r.assigned}</b>
      </div>
      <div className="chart-tip-row">
        <span className="chart-tip-dot" style={{ background: DONE_COLOR }} />
        <span>Completed</span>
        <b>{r.completed}</b>
      </div>
      <div className="chart-tip-row">
        <span className="chart-tip-dot" style={{ background: "var(--primary)" }} />
        <span>Pending</span>
        <b>{r.pending}</b>
      </div>
    </div>
  );
}

/* members (optional): [{ id, name }] â€“ only needed if tasks store an assignee id instead of a name. */
export default function TeamWorkloadChart({ tasks = [], members = [] }) {
  const { rows, unassigned } = useMemo(() => {
    const map = new Map();
    let none = 0;
    tasks.forEach((t) => {
      const name = assigneeName(t, members);
      if (!name) {
        none += 1;
        return;
      }
      const r = map.get(name) || { name, assigned: 0, completed: 0, pending: 0 };
      r.assigned += 1;
      if (isDone(t)) r.completed += 1;
      else r.pending += 1;
      map.set(name, r);
    });
    return { rows: [...map.values()].sort((a, b) => b.assigned - a.assigned).slice(0, 10), unassigned: none };
  }, [tasks, members]);

  return (
    <div className="card">
      <div className="chart-head">
        <h3>Team Workload</h3>
      </div>

      {rows.length === 0 ? (
        <div className="chart-empty">No team workload data available.</div>
      ) : (
        <>
          <div className="chart-box" style={{ height: Math.max(220, rows.length * 46 + 70) }}>
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={rows} layout="vertical" margin={{ top: 4, right: 16, left: 0, bottom: 0 }} barSize={18}>
                <CartesianGrid stroke="var(--border)" strokeDasharray="3 3" horizontal={false} />
                <XAxis type="number" tick={AXIS} tickLine={false} axisLine={false} allowDecimals={false} />
                <YAxis
                  type="category"
                  dataKey="name"
                  tick={AXIS}
                  tickLine={false}
                  axisLine={false}
                  width={96}
                  tickFormatter={(s) => (s.length > 13 ? `${s.slice(0, 12)}â€¦` : s)}
                />
                <Tooltip content={<WorkloadTooltip />} cursor={{ fill: "rgba(232, 93, 143, 0.08)" }} />
                <Legend verticalAlign="bottom" height={28} iconType="circle" />
                <Bar dataKey="completed" name="Completed" stackId="w" fill={DONE_COLOR} />
                <Bar dataKey="pending" name="Pending" stackId="w" fill="var(--primary)" radius={[0, 6, 6, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>

          <table className="wl-table">
            <thead>
              <tr>
                <th>Member</th>
                <th>Assigned</th>
                <th>Completed</th>
                <th>Pending</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.name}>
                  <td>{r.name}</td>
                  <td>{r.assigned}</td>
                  <td>{r.completed}</td>
                  <td>{r.pending}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {unassigned > 0 && (
            <div className="chart-notes">
              <p>
                {unassigned} task{unassigned === 1 ? " has" : "s have"} no assignee and {unassigned === 1 ? "is" : "are"} not shown.
              </p>
            </div>
          )}
        </>
      )}
    </div>
  );
}

