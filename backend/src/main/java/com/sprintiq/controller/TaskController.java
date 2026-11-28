package com.sprintiq.controller;

import com.sprintiq.entity.Task;
import com.sprintiq.security.UserPrincipal;
import com.sprintiq.service.TaskService;
import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

/** Role- and membership-based rules live in TaskService. */
@RestController
@RequestMapping("/api/tasks")
public class TaskController {
    private final TaskService tasks;

    public TaskController(TaskService tasks) { this.tasks = tasks; }

    @GetMapping
    public List<Task> all(@AuthenticationPrincipal UserPrincipal p) { return tasks.listVisible(p); }

    @GetMapping("/{id}")
    public Task one(@PathVariable String id, @AuthenticationPrincipal UserPrincipal p) { return tasks.get(p, id); }

    @PostMapping
    public ResponseEntity<Task> create(@RequestBody Task t, @AuthenticationPrincipal UserPrincipal p) {
        return ResponseEntity.status(HttpStatus.CREATED).body(tasks.create(p, t));
    }

    @PutMapping("/{id}")
    public Task update(@PathVariable String id, @RequestBody Task t, @AuthenticationPrincipal UserPrincipal p) {
        return tasks.update(p, id, t);
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> delete(@PathVariable String id, @AuthenticationPrincipal UserPrincipal p) {
        tasks.delete(p, id);
        return ResponseEntity.noContent().build();
    }
}
