import { COLS } from "../constants";

const dotColor = (type) => COLS[type]?.color || (type === "WARN" ? "#f59e0b" : "#6366f1");

function BellIcon() {
  return (
    <svg
      width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor"
      strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"
      style={{ verticalAlign: "-3px", marginRight: 8, color: "#e85d8f" }}
    >
      <path d="M6 9a6 6 0 0 1 12 0c0 6 2.5 7.5 2.5 7.5h-17S6 15 6 9z" />
      <path d="M10 20a2 2 0 0 0 4 0" />
    </svg>
  );
}

export default function Notifications({ notifications = [], clearNotifications }) {
  return (
    <div>
      <div className="notif-header">
        <h3>
          <BellIcon />
          Notifications ({notifications.length})
        </h3>
        <button
          type="button"
          onClick={clearNotifications}
          disabled={notifications.length === 0 || typeof clearNotifications !== "function"}
        >
          Clear All
        </button>
      </div>
      <div className="notif-list">
        {notifications.map((n) => (
          <div key={n.id} className="card notif-item">
            <div className="notif-dot" style={{ background: dotColor(n.type) }}></div>
            <div>
              <h4>{n.title}</h4>
              <p>{n.msg}</p>
              {n.time && <small className="muted">{n.time}</small>}
            </div>
          </div>
        ))}
        {notifications.length === 0 && (
          <div className="card">
            <p className="muted">You're all caught up. Task moves and sprint deadlines will show up here.</p>
          </div>
        )}
      </div>
    </div>
  );
}