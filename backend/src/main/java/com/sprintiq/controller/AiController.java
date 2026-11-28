package com.sprintiq.controller;

import com.sprintiq.entity.AiPrediction;
import com.sprintiq.entity.Sprint;
import com.sprintiq.entity.Task;
import com.sprintiq.exception.ApiException;
import com.sprintiq.repository.AiPredictionRepository;
import com.sprintiq.repository.SprintRepository;
import com.sprintiq.repository.TaskRepository;
import com.sprintiq.security.UserPrincipal;
import com.sprintiq.service.AccessControlService;
import com.sprintiq.service.AiClient;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import java.time.Duration;
import java.time.Instant;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

/**
 * AI features for project members. Authorization happens HERE (project membership); the AI service only receives the
 * task/sprint fields it needs (no emails, no user ids, no credentials) over a shared-secret channel.
 */
@RestController
@RequestMapping("/api/ai")
public class AiController {
    public record AskRequest(@NotBlank @Size(max = 500) String question) {}

    private final AiClient ai;
    private final AccessControlService access;
    private final TaskRepository tasks;
    private final SprintRepository sprints;
    private final AiPredictionRepository predictions;

    public AiController(AiClient ai, AccessControlService access, TaskRepository tasks, SprintRepository sprints,
                        AiPredictionRepository predictions) {
        this.ai = ai; this.access = access; this.tasks = tasks; this.sprints = sprints; this.predictions = predictions;
    }

    @GetMapping("/sprints/{sprintId}/delay-risk")
    public Map<String, Object> delayRisk(@PathVariable String sprintId, @AuthenticationPrincipal UserPrincipal p) {
        Sprint s = sprint(p, sprintId);
        List<Task> all = tasks.findByProjectId(s.getProjectId());
        Map<String, Object> body = new LinkedHashMap<>();
        body.put("sprint", sprintMap(s));
        body.put("tasks", all.stream().filter(t -> sprintId.equals(t.getSprintId())).map(AiController::taskMap).toList());
        body.put("history", history(all, s.getProjectId(), sprintId));
        Map<String, Object> result = ai.post("/v1/sprint/delay-risk", body);
        return store(p, s.getProjectId(), sprintId, "SPRINT_DELAY_RISK", result);
    }

    @GetMapping("/sprints/{sprintId}/summary")
    public Map<String, Object> summary(@PathVariable String sprintId, @AuthenticationPrincipal UserPrincipal p) {
        Sprint s = sprint(p, sprintId);
        List<Task> all = tasks.findByProjectId(s.getProjectId());
        Map<String, Object> body = new LinkedHashMap<>();
        body.put("sprint", sprintMap(s));
        body.put("tasks", all.stream().filter(t -> sprintId.equals(t.getSprintId())).map(AiController::taskMap).toList());
        body.put("history", history(all, s.getProjectId(), sprintId));
        return ai.post("/v1/sprint/summary", body);
    }

    @GetMapping("/projects/{projectId}/risks")
    public Map<String, Object> risks(@PathVariable String projectId, @AuthenticationPrincipal UserPrincipal p) {
        access.requireMember(p, projectId);
        Map<String, Object> result = ai.post("/v1/project/risks", projectBody(projectId));
        return store(p, projectId, null, "PROJECT_RISKS", result);
    }

    @GetMapping("/projects/{projectId}/workload")
    public Map<String, Object> workload(@PathVariable String projectId, @AuthenticationPrincipal UserPrincipal p) {
        access.requireMember(p, projectId);
        return ai.post("/v1/project/workload", projectBody(projectId));
    }

    @GetMapping("/projects/{projectId}/priorities")
    public Map<String, Object> priorities(@PathVariable String projectId, @AuthenticationPrincipal UserPrincipal p) {
        access.requireMember(p, projectId);
        return ai.post("/v1/project/priorities", projectBody(projectId));
    }

    @GetMapping("/projects/{projectId}/forecast-evaluation")
    public Map<String, Object> evaluate(@PathVariable String projectId, @AuthenticationPrincipal UserPrincipal p) {
        access.requireMember(p, projectId);
        List<Task> all = tasks.findByProjectId(projectId);
        return ai.post("/v1/evaluate/velocity-forecast", Map.of("history", history(all, projectId, null)));
    }

    /** Cycle time = createdAt to updatedAt of DONE tasks (updatedAt is the best completion proxy the data has). */
    @GetMapping("/projects/{projectId}/task-estimate")
    public Map<String, Object> estimate(@PathVariable String projectId, @RequestParam double storyPoints,
                                        @AuthenticationPrincipal UserPrincipal p) {
        access.requireMember(p, projectId);
        if (storyPoints < 0 || storyPoints > 1000) throw ApiException.badRequest("storyPoints is out of range.");
        List<Map<String, Object>> hist = new ArrayList<>();
        for (Task t : tasks.findByProjectId(projectId)) {
            if ("DONE".equals(t.getStatus()) && t.getStoryPoints() != null && t.getCreatedAt() != null && t.getUpdatedAt() != null) {
                double days = Duration.between(t.getCreatedAt(), t.getUpdatedAt()).toHours() / 24.0;
                if (days >= 0) hist.add(Map.of("storyPoints", t.getStoryPoints(), "cycleDays", days));
            }
        }
        return ai.post("/v1/task/estimate", Map.of("storyPoints", storyPoints, "history", hist));
    }

    @PostMapping("/projects/{projectId}/assistant")
    public Map<String, Object> ask(@PathVariable String projectId, @Valid @RequestBody AskRequest req,
                                   @AuthenticationPrincipal UserPrincipal p) {
        access.requireMember(p, projectId);
        Map<String, Object> body = projectBody(projectId);
        body.put("question", req.question());
        return ai.post("/v1/assistant/query", body);
    }

    // ------------------------------------------------------------------ helpers
    private Sprint sprint(UserPrincipal p, String id) {
        Sprint s = sprints.findById(id).orElseThrow(() -> ApiException.notFound("Sprint not found."));
        if (s.getProjectId() == null) {
            if (!p.isAdmin()) throw ApiException.forbidden("You do not have access to this sprint.");
            throw ApiException.badRequest("This sprint is not linked to a project.");
        }
        access.requireMember(p, s.getProjectId());
        return s;
    }

    private Map<String, Object> projectBody(String projectId) {
        Map<String, Object> body = new LinkedHashMap<>();
        body.put("tasks", tasks.findByProjectId(projectId).stream().map(AiController::taskMap).toList());
        body.put("sprints", sprints.findByProjectIdIn(List.of(projectId)).stream().map(AiController::sprintMap).toList());
        return body;
    }

    private Map<String, Object> store(UserPrincipal p, String projectId, String sprintId, String type, Map<String, Object> result) {
        AiPrediction a = new AiPrediction();
        a.setProjectId(projectId); a.setSprintId(sprintId); a.setType(type); a.setResult(result);
        a.setRequestedBy(p.getId()); a.setCreatedAt(Instant.now());
        predictions.save(a);
        return result;
    }

    /** Planned vs completed points of the project's other, COMPLETED sprints. */
    private List<Map<String, Object>> history(List<Task> projectTasks, String projectId, String excludeSprintId) {
        List<Map<String, Object>> out = new ArrayList<>();
        for (Sprint s : sprints.findByProjectIdIn(List.of(projectId))) {
            if (s.getId().equals(excludeSprintId) || !"COMPLETED".equalsIgnoreCase(s.getStatus())) continue;
            double planned = 0, done = 0;
            for (Task t : projectTasks) {
                if (!s.getId().equals(t.getSprintId()) || t.getStoryPoints() == null) continue;
                planned += t.getStoryPoints();
                if ("DONE".equals(t.getStatus())) done += t.getStoryPoints();
            }
            if (planned > 0) out.add(Map.of("name", String.valueOf(s.getName()), "plannedPoints", planned, "completedPoints", done));
        }
        return out;
    }

    static Map<String, Object> sprintMap(Sprint s) {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("id", s.getId()); m.put("name", s.getName()); m.put("startDate", s.getStartDate());
        m.put("endDate", s.getEndDate()); m.put("status", s.getStatus()); m.put("goal", s.getGoal());
        return m;
    }

    static Map<String, Object> taskMap(Task t) {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("id", t.getId()); m.put("title", t.getTitle()); m.put("status", t.getStatus());
        m.put("storyPoints", t.getStoryPoints()); m.put("assignee", t.getAssignee()); m.put("priority", t.getPriority());
        m.put("dueDate", t.getDueDate()); m.put("sprintId", t.getSprintId());
        m.put("createdAt", t.getCreatedAt() == null ? null : t.getCreatedAt().toString());
        m.put("updatedAt", t.getUpdatedAt() == null ? null : t.getUpdatedAt().toString());
        Object blocked = t.getExtra().get("blocked");
        m.put("blocked", blocked instanceof Boolean b ? b : null);
        return m;
    }
}
