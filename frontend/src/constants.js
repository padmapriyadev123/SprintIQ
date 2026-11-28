export const COLS = {
  TODO: { label: "TODO", color: "#9ca3af" },
  IN_PROGRESS: { label: "IN PROGRESS", color: "#fbbf24" },
  IN_REVIEW: { label: "IN REVIEW", color: "#a78bfa" },
  TESTING: { label: "TESTING", color: "#60a5fa" },
  DONE: { label: "DONE", color: "#34d399" },
};

export const NAV = [
  { id: "dashboard", label: "Dashboard", group: "main" },
  { id: "backlog", label: "Backlog", group: "main" },
  { id: "board", label: "Board", group: "main" },
  { id: "projects", label: "Projects", group: "main" },
  { id: "sprints", label: "Sprints", group: "main" },
  { id: "calendar", label: "Calendar", group: "main" },
  { id: "analytics", label: "Analytics", group: "main" },
  { id: "team", label: "Team", group: "workspace" },
  { id: "reports", label: "Reports", group: "workspace" },
];

export const SPRINT_STATUSES = ["ACTIVE", "PLANNED", "COMPLETED"];

export const RING_RADIUS = 40;
export const RING_CIRC = 2 * Math.PI * RING_RADIUS;

// ADD THIS - Your Sidebar needs it
export const ROLE_PERMISSIONS = {
  ADMIN: ["dashboard", "backlog", "board", "projects", "sprints", "calendar", "analytics", "team", "reports"],
  PRODUCT_OWNER: ["dashboard", "backlog", "board", "projects", "sprints", "analytics", "reports"],
  SCRUM_MASTER: ["dashboard", "backlog", "board", "sprints", "calendar", "team", "reports"],
  DEVELOPER: ["dashboard", "backlog", "board", "sprints", "calendar"],
  TESTER: ["dashboard", "board", "sprints", "calendar", "reports"],
};
