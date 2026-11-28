"""Explainable analytics. Every result states the method used and the evidence behind it.
No trained model is used and no accuracy is claimed; where data is insufficient the result says so."""
from __future__ import annotations

import statistics
from datetime import date, datetime, timedelta, timezone
from typing import Optional

from .models import PastSprint, Sprint, Task

DONE = "DONE"
PRIORITY_WEIGHT = {"CRITICAL": 4, "HIGHEST": 4, "HIGH": 3, "MEDIUM": 2, "LOW": 1, "LOWEST": 0}


def parse_date(value: Optional[str]) -> Optional[date]:
    if not value:
        return None
    try:
        return datetime.fromisoformat(value.replace("Z", "+00:00")).date()
    except ValueError:
        try:
            return date.fromisoformat(value[:10])
        except ValueError:
            return None


def today_of(value: Optional[str]) -> date:
    return parse_date(value) or datetime.now(timezone.utc).date()


def points(task: Task) -> float:
    return float(task.storyPoints or 0)


# ---------------------------------------------------------------- sprint delay
def sprint_delay(sprint: Sprint, tasks: list[Task], history: list[PastSprint], today: Optional[str] = None) -> dict:
    now = today_of(today)
    start, end = parse_date(sprint.startDate), parse_date(sprint.endDate)
    scoped = [t for t in tasks if t.sprintId == sprint.id]
    total = sum(points(t) for t in scoped)
    done = sum(points(t) for t in scoped if t.status == DONE)
    remaining = total - done
    base = {
        "method": "velocity-extrapolation",
        "totalPoints": total, "completedPoints": done, "remainingPoints": remaining,
    }
    if not start or not end or end < start:
        return {**base, "riskLevel": "UNKNOWN", "riskScore": None, "factors": [],
                "message": "Sprint start/end dates are missing or invalid, so no prediction can be made."}
    if total == 0:
        return {**base, "riskLevel": "UNKNOWN", "riskScore": None, "factors": [],
                "message": "The sprint has no story points assigned, so no prediction can be made."}

    duration = (end - start).days + 1
    elapsed = max(0, min((now - start).days + 1, duration))
    days_left = max(0, (end - now).days)
    factors: list[dict] = []
    expected_done = total * (elapsed / duration)
    behind = expected_done - done

    result = {**base, "daysElapsed": elapsed, "daysLeft": days_left, "sprintLengthDays": duration}
    if remaining <= 0:
        return {**result, "riskLevel": "LOW", "riskScore": 0.0, "factors": [], "predictedCompletionDate": None,
                "message": "All planned story points are complete."}

    observed = done / elapsed if elapsed > 0 else 0.0
    required = remaining / days_left if days_left > 0 else float("inf")
    result["observedVelocityPerDay"] = round(observed, 2)
    result["requiredVelocityPerDay"] = None if days_left == 0 else round(required, 2)

    if now > end:
        factors.append({"factor": "past_deadline", "detail": f"Sprint ended {(now - end).days} day(s) ago with {remaining:g} point(s) open."})
        score = 1.0
    else:
        score = 0.0
        if elapsed >= 2 and observed > 0:
            days_needed = remaining / observed
            predicted = now + timedelta(days=int(days_needed + 0.999))
            result["predictedCompletionDate"] = predicted.isoformat()
            if predicted > end:
                score += min(0.6, ((predicted - end).days / max(duration, 1)) * 1.5 + 0.2)
                factors.append({"factor": "projected_overrun", "detail": f"At the observed {observed:.2f} pts/day, remaining work finishes about {predicted.isoformat()}, after the sprint end {end.isoformat()}."})
        elif elapsed >= 2:
            score += 0.5
            factors.append({"factor": "no_progress", "detail": f"{elapsed} day(s) in and no story points completed."})
        else:
            result["predictedCompletionDate"] = None
        if behind > 0 and total > 0:
            share = behind / total
            if share >= 0.15:
                score += min(0.3, share)
                factors.append({"factor": "behind_schedule", "detail": f"{done:g} of {expected_done:.1f} expected points done at this point of the sprint."})
        if days_left == 0:
            score += 0.2
            factors.append({"factor": "last_day", "detail": f"{remaining:g} point(s) still open on the final day."})
        in_progress_share = sum(points(t) for t in scoped if t.status in ("IN_PROGRESS", "IN_REVIEW", "TESTING")) / remaining
        if days_left <= 2 and in_progress_share < 0.3:
            score += 0.1
            factors.append({"factor": "work_not_started", "detail": "Most remaining points have not been started with the deadline close."})
        score = min(score, 1.0)

    if history:
        completion_rates = [h.completedPoints / h.plannedPoints for h in history if h.plannedPoints > 0]
        if completion_rates:
            result["historicalCompletionRate"] = round(statistics.mean(completion_rates), 2)
            result["historicalSprintsUsed"] = len(completion_rates)
    level = "HIGH" if score >= 0.6 else "MEDIUM" if score >= 0.3 else "LOW"
    result.update({"riskScore": round(score, 2), "riskLevel": level, "factors": factors,
                   "message": "Rule-based estimate from current progress; it is not a trained model."})
    result.setdefault("predictedCompletionDate", None)
    return result


# ---------------------------------------------------------------- estimation
def estimate_task(story_points: float, history) -> dict:
    similar = [h.cycleDays for h in history if h.storyPoints == story_points]
    pool, basis = (similar, "same story points") if len(similar) >= 3 else ([], "")
    if not pool:
        near = [h.cycleDays for h in history if abs(h.storyPoints - story_points) <= 1]
        if len(near) >= 3:
            pool, basis = near, "story points within ±1"
    if not pool:
        return {"method": "historical-median", "sampleSize": len(similar), "estimateDays": None,
                "message": "Not enough completed tasks with a similar size (need at least 3) to estimate."}
    pool = sorted(pool)
    q = statistics.quantiles(pool, n=4, method="inclusive") if len(pool) >= 4 else [pool[0], statistics.median(pool), pool[-1]]
    return {"method": "historical-median", "basis": basis, "sampleSize": len(pool),
            "estimateDays": round(statistics.median(pool), 1), "rangeDays": [round(q[0], 1), round(q[2], 1)],
            "message": "Median of past cycle times; the range is the interquartile range of those samples."}


def evaluate_velocity_forecast(history: list[PastSprint]) -> dict:
    """Backtest of the forecaster 'next sprint completes the mean of previous sprints'. Reports real error on real history."""
    if len(history) < 4:
        return {"method": "rolling-mean-backtest", "sprintsEvaluated": 0, "meanAbsoluteError": None,
                "message": "At least 4 completed sprints are needed to evaluate the forecast."}
    errors, naive = [], []
    for i in range(3, len(history)):
        forecast = statistics.mean(h.completedPoints for h in history[:i])
        errors.append(abs(forecast - history[i].completedPoints))
        naive.append(abs(history[i - 1].completedPoints - history[i].completedPoints))
    return {"method": "rolling-mean-backtest", "sprintsEvaluated": len(errors),
            "meanAbsoluteError": round(statistics.mean(errors), 2),
            "baselineMeanAbsoluteError": round(statistics.mean(naive), 2),
            "message": "Error in story points on past sprints; baseline = repeating the previous sprint's result."}


# ---------------------------------------------------------------- risks / workload
def project_risks(tasks: list[Task], sprints: list[Sprint], today: Optional[str] = None) -> dict:
    now = today_of(today)
    open_tasks = [t for t in tasks if t.status != DONE]
    risks = []

    overdue = [t for t in open_tasks if (d := parse_date(t.dueDate)) and d < now]
    if overdue:
        risks.append({"type": "OVERDUE_TASKS", "severity": "HIGH" if len(overdue) >= 3 else "MEDIUM",
                      "detail": f"{len(overdue)} open task(s) are past their due date.", "taskIds": [t.id for t in overdue if t.id]})
    unassigned = [t for t in open_tasks if not (t.assignee or "").strip()]
    if unassigned and len(unassigned) / max(len(open_tasks), 1) >= 0.3:
        risks.append({"type": "UNASSIGNED_WORK", "severity": "MEDIUM",
                      "detail": f"{len(unassigned)} of {len(open_tasks)} open task(s) have no assignee.", "taskIds": [t.id for t in unassigned if t.id]})
    blocked = [t for t in open_tasks if t.blocked]
    if blocked:
        risks.append({"type": "BLOCKED_TASKS", "severity": "HIGH", "detail": f"{len(blocked)} task(s) are flagged as blocked.",
                      "taskIds": [t.id for t in blocked if t.id]})
    unestimated = [t for t in open_tasks if not t.storyPoints]
    if unestimated and len(unestimated) / max(len(open_tasks), 1) >= 0.4:
        risks.append({"type": "UNESTIMATED_WORK", "severity": "LOW",
                      "detail": f"{len(unestimated)} open task(s) have no story points, which weakens any forecast.", "taskIds": []})
    stale = [t for t in open_tasks if t.status == "IN_PROGRESS" and (u := parse_date(t.updatedAt)) and (now - u).days >= 7]
    if stale:
        risks.append({"type": "STALE_IN_PROGRESS", "severity": "MEDIUM",
                      "detail": f"{len(stale)} task(s) have been In Progress without updates for 7+ days.", "taskIds": [t.id for t in stale if t.id]})
    for s in sprints:
        if (s.status or "").upper() == "ACTIVE" and (e := parse_date(s.endDate)) and e < now:
            risks.append({"type": "SPRINT_PAST_END", "severity": "MEDIUM", "detail": f"Sprint '{s.name}' is still active {(now - e).days} day(s) after its end date.", "taskIds": []})

    order = {"HIGH": 2, "MEDIUM": 1, "LOW": 0}
    risks.sort(key=lambda r: -order[r["severity"]])
    penalty = sum({"HIGH": 25, "MEDIUM": 12, "LOW": 5}[r["severity"]] for r in risks)
    return {"method": "rule-based", "healthScore": max(0, 100 - penalty), "risks": risks,
            "message": "Health score = 100 minus a fixed penalty per detected risk (HIGH 25, MEDIUM 12, LOW 5)." if tasks else "No tasks to analyse."}


def workload(tasks: list[Task]) -> dict:
    open_tasks = [t for t in tasks if t.status != DONE]
    per: dict[str, dict] = {}
    for t in open_tasks:
        who = (t.assignee or "").strip() or "Unassigned"
        entry = per.setdefault(who, {"assignee": who, "openTasks": 0, "openPoints": 0.0})
        entry["openTasks"] += 1
        entry["openPoints"] += points(t)
    members = [v for k, v in per.items() if k != "Unassigned"]
    out = {"method": "relative-to-mean", "members": sorted(per.values(), key=lambda v: -v["openPoints"]), "flags": []}
    if len(members) < 2:
        out["message"] = "At least two assigned team members are needed to compare workload."
        return out
    mean = statistics.mean(m["openPoints"] for m in members)
    if mean > 0:
        for m in members:
            ratio = m["openPoints"] / mean
            m["ratioToTeamMean"] = round(ratio, 2)
            if ratio >= 1.5:
                out["flags"].append({"assignee": m["assignee"], "type": "OVERLOADED", "detail": f"{m['openPoints']:g} open points = {ratio:.1f}x the team mean ({mean:.1f})."})
            elif ratio <= 0.5:
                out["flags"].append({"assignee": m["assignee"], "type": "UNDERUSED", "detail": f"{m['openPoints']:g} open points = {ratio:.1f}x the team mean ({mean:.1f})."})
    out["message"] = "Flags: >=1.5x the team mean is overloaded, <=0.5x is underused."
    return out


# ---------------------------------------------------------------- priorities / summary
def recommend_priorities(tasks: list[Task], today: Optional[str] = None, limit: int = 10) -> dict:
    now = today_of(today)
    ranked = []
    for t in tasks:
        if t.status == DONE:
            continue
        score, why = 0.0, []
        w = PRIORITY_WEIGHT.get((t.priority or "").upper())
        if w is not None:
            score += w * 10
            why.append(f"priority {t.priority}")
        d = parse_date(t.dueDate)
        if d:
            days = (d - now).days
            if days < 0:
                score += 40; why.append(f"overdue by {-days} day(s)")
            elif days <= 3:
                score += 25; why.append(f"due in {days} day(s)")
            elif days <= 7:
                score += 10; why.append(f"due in {days} day(s)")
        if t.blocked:
            score += 15; why.append("blocked (needs unblocking)")
        if t.status in ("IN_PROGRESS", "IN_REVIEW", "TESTING"):
            score += 5; why.append("already in flight")
        ranked.append({"taskId": t.id, "title": t.title, "score": score, "reasons": why})
    ranked.sort(key=lambda r: -r["score"])
    return {"method": "weighted-score", "recommendations": ranked[:limit],
            "message": "Score = priority x10 + due-date urgency + blocked +15 + in-flight +5. Adjust to your team's judgment."}


def sprint_summary(sprint: Sprint, tasks: list[Task], history: list[PastSprint], today: Optional[str] = None) -> dict:
    d = sprint_delay(sprint, tasks, history, today)
    scoped = [t for t in tasks if t.sprintId == sprint.id]
    by_status: dict[str, int] = {}
    for t in scoped:
        by_status[t.status] = by_status.get(t.status, 0) + 1
    lines = [f"Sprint '{sprint.name or 'Unnamed'}': {len(scoped)} task(s); " + ", ".join(f"{n} {s.replace('_', ' ').lower()}" for s, n in sorted(by_status.items())) + "."]
    if d["totalPoints"]:
        lines.append(f"{d['completedPoints']:g} of {d['totalPoints']:g} story points completed ({d['completedPoints'] / d['totalPoints']:.0%}).")
    if d.get("riskLevel") not in (None, "UNKNOWN"):
        lines.append(f"Delivery risk: {d['riskLevel']}.")
        lines += [f"- {f['detail']}" for f in d["factors"]]
    elif d.get("message"):
        lines.append(d["message"])
    return {"method": "template", "summary": "\n".join(lines), "data": {"byStatus": by_status, "delay": d},
            "message": "Generated deterministically from your data; no language model is involved."}


# ---------------------------------------------------------------- assistant
def assistant(question: str, tasks: list[Task], sprints: list[Sprint], today: Optional[str] = None) -> dict:
    q = question.lower()
    now = today_of(today)
    if any(k in q for k in ("overdue", "late", "past due")):
        items = [t for t in tasks if t.status != DONE and (d := parse_date(t.dueDate)) and d < now]
        return {"intent": "overdue_tasks", "answer": f"{len(items)} open task(s) are overdue." + ("".join(f"\n- {t.title} (due {t.dueDate[:10]})" for t in items[:10])),
                "method": "rule-based-intent"}
    if any(k in q for k in ("workload", "overload", "who is busy", "capacity")):
        w = workload(tasks)
        ans = "\n".join(f"- {m['assignee']}: {m['openPoints']:g} pts, {m['openTasks']} task(s)" for m in w["members"]) or "No open work."
        if w["flags"]:
            ans += "\n" + "\n".join(f"Flag: {f['assignee']} {f['type'].lower()} - {f['detail']}" for f in w["flags"])
        return {"intent": "workload", "answer": ans, "method": "rule-based-intent"}
    if any(k in q for k in ("risk", "health", "problem")):
        r = project_risks(tasks, sprints, today)
        ans = f"Health score {r['healthScore']}/100." + "".join(f"\n- [{x['severity']}] {x['detail']}" for x in r["risks"])
        return {"intent": "risks", "answer": ans, "method": "rule-based-intent"}
    if any(k in q for k in ("priorit", "next", "focus", "should we work")):
        rec = recommend_priorities(tasks, today, 5)
        ans = "\n".join(f"{i + 1}. {x['title']} ({', '.join(x['reasons']) or 'no signals'})" for i, x in enumerate(rec["recommendations"])) or "Nothing open."
        return {"intent": "priorities", "answer": ans, "method": "rule-based-intent"}
    if any(k in q for k in ("how many", "count", "status", "progress", "done", "summary")):
        by: dict[str, int] = {}
        for t in tasks:
            by[t.status] = by.get(t.status, 0) + 1
        done = by.get(DONE, 0)
        return {"intent": "status", "answer": f"{len(tasks)} task(s): " + ", ".join(f"{n} {s.replace('_', ' ').lower()}" for s, n in sorted(by.items())) + (f". {done / len(tasks):.0%} done." if tasks else "."),
                "method": "rule-based-intent"}
    return {"intent": "unknown", "method": "rule-based-intent",
            "answer": "I can answer questions about overdue tasks, workload, project risks, priorities and task status/progress. Try e.g. 'which tasks are overdue?'."}
