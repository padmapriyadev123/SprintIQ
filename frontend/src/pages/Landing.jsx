import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import './landing.css';

/* ---------------------------------------------------------------------- */
/* Icons — small hand-drawn line icons, no external icon library required */
/* ---------------------------------------------------------------------- */

const Icon = {
  logo: (p) => (
    <svg viewBox="0 0 24 24" width="17" height="17" fill="none" {...p}>
      <path d="M4 15L10 5L14 11L20 4" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx="20" cy="4" r="2" fill="currentColor" />
    </svg>
  ),
  menu: (p) => (
    <svg viewBox="0 0 24 24" width="20" height="20" fill="none" {...p}>
      <path d="M4 7h16M4 12h16M4 17h16" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
    </svg>
  ),
  close: (p) => (
    <svg viewBox="0 0 24 24" width="20" height="20" fill="none" {...p}>
      <path d="M5 5l14 14M19 5L5 19" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
    </svg>
  ),
  project: (p) => (
    <svg viewBox="0 0 24 24" width="21" height="21" fill="none" {...p}>
      <rect x="3.5" y="4.5" width="17" height="15" rx="2.5" stroke="currentColor" strokeWidth="1.8" />
      <path d="M8 4.5V3M16 4.5V3M3.5 9.5h17" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
    </svg>
  ),
  backlog: (p) => (
    <svg viewBox="0 0 24 24" width="21" height="21" fill="none" {...p}>
      <path d="M4 6.5h16M4 12h16M4 17.5h10" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
      <circle cx="19" cy="17.5" r="1.6" fill="currentColor" />
    </svg>
  ),
  sprint: (p) => (
    <svg viewBox="0 0 24 24" width="21" height="21" fill="none" {...p}>
      <path d="M4 19L10 8l4 6 6-9" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  ),
  board: (p) => (
    <svg viewBox="0 0 24 24" width="21" height="21" fill="none" {...p}>
      <rect x="3.5" y="4" width="17" height="16" rx="2" stroke="currentColor" strokeWidth="1.8" />
      <path d="M9 4v16M15 4v16" stroke="currentColor" strokeWidth="1.8" />
    </svg>
  ),
  calendar: (p) => (
    <svg viewBox="0 0 24 24" width="21" height="21" fill="none" {...p}>
      <rect x="3.5" y="5" width="17" height="15" rx="2.2" stroke="currentColor" strokeWidth="1.8" />
      <path d="M3.5 9.5h17M8 3v3.5M16 3v3.5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
    </svg>
  ),
  analytics: (p) => (
    <svg viewBox="0 0 24 24" width="21" height="21" fill="none" {...p}>
      <path d="M4 20V10M11 20V4M18 20v-7" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
    </svg>
  ),
  reports: (p) => (
    <svg viewBox="0 0 24 24" width="21" height="21" fill="none" {...p}>
      <path d="M6 3.5h9l3 3V20a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1V4.5a1 1 0 0 1 1-1Z" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" />
      <path d="M8.5 12h7M8.5 15.5h7" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
    </svg>
  ),
  team: (p) => (
    <svg viewBox="0 0 24 24" width="21" height="21" fill="none" {...p}>
      <circle cx="9" cy="8" r="3" stroke="currentColor" strokeWidth="1.8" />
      <path d="M3.5 19c0-3 2.5-5 5.5-5s5.5 2 5.5 5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
      <circle cx="17.5" cy="7.5" r="2.3" stroke="currentColor" strokeWidth="1.6" />
      <path d="M15.2 12.3c2.6-.3 5 1.5 5.3 3.9" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
    </svg>
  ),
  admin: (p) => (
    <svg viewBox="0 0 24 24" width="20" height="20" fill="none" {...p}>
      <path d="M12 3l7 3v5c0 5-3 8.5-7 10-4-1.5-7-5-7-10V6l7-3Z" stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round" />
      <path d="M9.5 12l1.8 1.8L14.5 10" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  ),
  compass: (p) => (
    <svg viewBox="0 0 24 24" width="20" height="20" fill="none" {...p}>
      <circle cx="12" cy="12" r="8.2" stroke="currentColor" strokeWidth="1.7" />
      <path d="M14.8 9.2L13 13l-3.8 1.8L11 11l3.8-1.8Z" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" />
    </svg>
  ),
  cycle: (p) => (
    <svg viewBox="0 0 24 24" width="20" height="20" fill="none" {...p}>
      <path d="M4.5 12a7.5 7.5 0 0 1 12.7-5.4M19.5 12a7.5 7.5 0 0 1-12.7 5.4" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
      <path d="M17.2 3.8v3.3h-3.3M6.8 20.2v-3.3h3.3" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  ),
  code: (p) => (
    <svg viewBox="0 0 24 24" width="20" height="20" fill="none" {...p}>
      <path d="M9 8L4.5 12 9 16M15 8l4.5 4-4.5 4" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  ),
  check: (p) => (
    <svg viewBox="0 0 24 24" width="20" height="20" fill="none" {...p}>
      <circle cx="12" cy="12" r="8.2" stroke="currentColor" strokeWidth="1.7" />
      <path d="M8.5 12.3l2.3 2.3 4.7-5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  ),
  arrow: (p) => (
    <svg viewBox="0 0 24 24" width="16" height="16" fill="none" {...p}>
      <path d="M5 12h13M13 6l6 6-6 6" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  ),
};

const FEATURES = [
  { icon: 'project', title: 'Project Management', text: 'Organize every initiative with clear ownership, timelines, and scope in one connected view.' },
  { icon: 'backlog', title: 'Backlog Management', text: 'Capture, prioritize, and refine user stories before they ever reach a sprint.' },
  { icon: 'sprint', title: 'Sprint Planning', text: 'Set sprint goals, estimate capacity, and commit to work your team can actually deliver.' },
  { icon: 'board', title: 'Agile Board', text: 'Move tasks from to-do to done on a Kanban board built for daily standups.' },
  { icon: 'calendar', title: 'Calendar', text: "See sprint dates, ceremonies, and deadlines laid out across your team's schedule." },
  { icon: 'analytics', title: 'Analytics', text: 'Track velocity, burndown, and cycle time to understand how your team really works.' },
  { icon: 'reports', title: 'Reports', text: 'Generate sprint and release reports your stakeholders can actually follow.' },
  { icon: 'team', title: 'Team Collaboration', text: "Comment, mention, and share updates without leaving the task you're working on." },
];

const ROLES = [
  { icon: 'admin', tag: 'Full access', title: 'Admin', text: 'Manage the complete SprintIQ workspace, users, projects, and system operations.', style: 1 },
  { icon: 'compass', tag: 'Product', title: 'Product Owner', text: 'Manage product requirements, backlog, priorities, and product direction.', style: 2 },
  { icon: 'cycle', tag: 'Process', title: 'Scrum Master', text: 'Manage sprints, Agile workflows, ceremonies, and team coordination.', style: 3 },
  { icon: 'code', tag: 'Delivery', title: 'Developer', text: 'Work on development tasks, track progress, and collaborate with the team.', style: 4 },
  { icon: 'check', tag: 'Quality', title: 'Tester', text: 'Validate tasks, perform testing, and ensure software quality.', style: 5 },
];

const FLOW = [
  { n: 1, title: 'Create Project', text: 'Set up a workspace for what you\u2019re building.' },
  { n: 2, title: 'Plan Backlog', text: 'Write and prioritize the work ahead.' },
  { n: 3, title: 'Start Sprint', text: 'Commit to a scoped, time-boxed goal.' },
  { n: 4, title: 'Manage Tasks', text: 'Move work across the board as it happens.' },
  { n: 5, title: 'Track Progress', text: 'Watch velocity and burndown in real time.' },
  { n: 6, title: 'Deliver', text: 'Ship the sprint and start the next one.' },
];

export default function Landing() {
  const [menuOpen, setMenuOpen] = useState(false);
  const navigate = useNavigate();

  const scrollTo = (id) => (e) => {
    e.preventDefault();
    setMenuOpen(false);
    document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  return (
    <div className="siq">
      {/* ============================== NAVBAR ============================== */}
      <header className="siq__nav">
        <div className="siq__container siq__nav-row">
          <a href="#top" className="siq__logo" onClick={scrollTo('top')}>
            <span className="siq__logo-mark"><Icon.logo /></span>
            SprintIQ
          </a>

          <nav className="siq__nav-links">
            <a href="#top" onClick={scrollTo('top')}>Home</a>
            <a href="#features" onClick={scrollTo('features')}>Features</a>
            <a href="#roles" onClick={scrollTo('roles')}>Roles</a>
            <a href="#how-it-works" onClick={scrollTo('how-it-works')}>How It Works</a>
          </nav>

          <div className="siq__nav-actions">
            <Link to="/login" className="siq__btn siq__btn--ghost">Login</Link>
            <Link to="/register" className="siq__btn siq__btn--primary">Get Started</Link>
            <button
              className="siq__nav-toggle"
              aria-label="Toggle menu"
              aria-expanded={menuOpen}
              onClick={() => setMenuOpen((v) => !v)}
            >
              {menuOpen ? <Icon.close /> : <Icon.menu />}
            </button>
          </div>
        </div>

        {menuOpen && (
          <div className="siq__mobile-menu">
            <div className="siq__container">
              <a href="#top" onClick={scrollTo('top')}>Home</a>
              <a href="#features" onClick={scrollTo('features')}>Features</a>
              <a href="#roles" onClick={scrollTo('roles')}>Roles</a>
              <a href="#how-it-works" onClick={scrollTo('how-it-works')}>How It Works</a>
              <Link to="/login" onClick={() => setMenuOpen(false)}>Login</Link>
              <Link to="/register" onClick={() => setMenuOpen(false)}>Get Started</Link>
            </div>
          </div>
        )}
      </header>

      {/* ============================== HERO ================================ */}
      <section id="top" className="siq__hero">
        <div className="siq__hero-glow siq__hero-glow--a" />
        <div className="siq__hero-glow siq__hero-glow--b" />

        <div className="siq__container siq__hero-grid">
          <div>
            <span className="siq__hero-badge">
              <Icon.sprint width="14" height="14" /> Built for Agile teams
            </span>
            <h1>Build. Manage. Deliver. Better.</h1>
            <p className="siq__lede">
              SprintIQ brings Agile teams, projects, sprints, and tasks together in one powerful workspace.
            </p>
            <div className="siq__hero-actions">
              <Link to="/register" className="siq__btn siq__btn--primary siq__btn--lg">
                Get Started <Icon.arrow />
              </Link>
              <a href="#features" onClick={scrollTo('features')} className="siq__btn siq__btn--outline siq__btn--lg">
                Explore SprintIQ
              </a>
            </div>
          </div>

          <div className="siq__hero-visual" aria-hidden="true">
            <div className="siq__float siq__float--board">
              <div className="siq__float-title">
                Sprint 14 Board <Icon.board width="15" height="15" />
              </div>
              <div className="siq__task"><span className="siq__task-dot" style={{ background: '#e43575' }} /> Design review</div>
              <div className="siq__task"><span className="siq__task-dot" style={{ background: '#f0578c' }} /> API integration</div>
              <div className="siq__task"><span className="siq__task-dot" style={{ background: '#f9a8c7' }} /> QA pass</div>
            </div>

            <div className="siq__float siq__float--sprint">
              <div className="siq__float-title">Sprint Progress</div>
              <svg className="siq__progress-ring" viewBox="0 0 80 80">
                <circle cx="40" cy="40" r="32" fill="none" stroke="#fde6ee" strokeWidth="8" />
                <circle
                  cx="40" cy="40" r="32" fill="none" stroke="#e43575" strokeWidth="8"
                  strokeDasharray="201" strokeDashoffset="62" strokeLinecap="round"
                  transform="rotate(-90 40 40)"
                />
              </svg>
              <div style={{ textAlign: 'center', fontSize: 13, fontWeight: 600, color: '#211118' }}>
                8 / 12 tasks
              </div>
            </div>

            <div className="siq__float siq__float--chart">
              <div className="siq__float-title">Velocity</div>
              <div className="siq__bars">
                <div className="siq__bar" style={{ height: '40%' }} />
                <div className="siq__bar" style={{ height: '65%' }} />
                <div className="siq__bar" style={{ height: '50%' }} />
                <div className="siq__bar" style={{ height: '85%' }} />
                <div className="siq__bar" style={{ height: '70%' }} />
              </div>
            </div>

            <div className="siq__float siq__float--badge" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <span style={{ width: 8, height: 8, borderRadius: '50%', background: '#22c55e', display: 'inline-block' }} />
              <span style={{ fontSize: 12.5, fontWeight: 600 }}>Sprint 14 Active</span>
            </div>
          </div>
        </div>
      </section>

      {/* ============================ FEATURES =============================== */}
      <section id="features" className="siq__section">
        <div className="siq__container">
          <div className="siq__section-head">
            <span className="siq__eyebrow">What's inside</span>
            <h2>Everything an Agile team needs, connected.</h2>
          </div>

          <div className="siq__feature-grid">
            {FEATURES.map((f) => {
              const IconComp = Icon[f.icon];
              return (
                <div className="siq__feature-card" key={f.title}>
                  <div className="siq__feature-icon"><IconComp /></div>
                  <h3>{f.title}</h3>
                  <p>{f.text}</p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* ============================== ROLES ================================= */}
      <section id="roles" className="siq__section siq__section--tint">
        <div className="siq__container">
          <div className="siq__section-head siq__section-head--center">
            <span className="siq__eyebrow">Built for how teams actually work</span>
            <h2>One Platform. Five Powerful Roles.</h2>
          </div>

          <div className="siq__roles">
            {ROLES.map((r) => {
              const IconComp = Icon[r.icon];
              return (
                <div className={`siq__role-card siq__role-card--${r.style}`} key={r.title}>
                  <span className="siq__role-badge">{r.tag}</span>
                  <div className="siq__role-icon"><IconComp /></div>
                  <h3>{r.title}</h3>
                  <p>{r.text}</p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* =========================== HOW IT WORKS ============================= */}
      <section id="how-it-works" className="siq__section">
        <div className="siq__container">
          <div className="siq__section-head siq__section-head--center">
            <span className="siq__eyebrow">The SprintIQ flow</span>
            <h2>How SprintIQ Works</h2>
          </div>

          <div className="siq__flow">
            <div className="siq__flow-line">
              <svg preserveAspectRatio="none">
                <path d="M0,1 L1000,1" vectorEffect="non-scaling-stroke" />
              </svg>
            </div>
            <div className="siq__flow-steps">
              {FLOW.map((s) => (
                <div className="siq__flow-step" key={s.n}>
                  <div className="siq__flow-node">{s.n}</div>
                  <div>
                    <h4>{s.title}</h4>
                    <p>{s.text}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* ========================= WORKSPACE PREVIEW =========================== */}
      <section className="siq__section siq__section--tint">
        <div className="siq__container">
          <div className="siq__section-head siq__section-head--center">
            <span className="siq__eyebrow">Take a look inside</span>
            <h2>Your Agile Workspace</h2>
            <p className="siq__lede" style={{ margin: '14px auto 0' }}>
              A preview of the SprintIQ workspace &mdash; the same board and sprint tools your team uses every day.
            </p>
          </div>

          <div className="siq__preview">
            <div className="siq__preview-top">
              <div className="siq__preview-dots"><span /><span /><span /></div>
              <span style={{ fontSize: 12.5, color: '#6b5560', fontWeight: 500 }}>app.sprintiq.com/board</span>
              <span style={{ width: 40 }} />
            </div>

            <div className="siq__preview-body">
              <div className="siq__preview-side">
                <div className="siq__preview-side-icon"><Icon.project width="17" height="17" /></div>
                <div className="siq__preview-side-icon siq__preview-side-icon--active"><Icon.board width="17" height="17" /></div>
                <div className="siq__preview-side-icon"><Icon.backlog width="17" height="17" /></div>
                <div className="siq__preview-side-icon"><Icon.calendar width="17" height="17" /></div>
                <div className="siq__preview-side-icon"><Icon.analytics width="17" height="17" /></div>
                <div className="siq__preview-side-icon"><Icon.team width="17" height="17" /></div>
              </div>

              <div className="siq__preview-main">
                <div className="siq__preview-heading">
                  <h4>Product Launch &middot; Sprint 14</h4>
                  <span>8 of 12 tasks complete</span>
                </div>
                <div className="siq__preview-sprint-bar"><div className="siq__preview-sprint-fill" /></div>

                <div className="siq__kanban">
                  <div className="siq__kanban-col">
                    <h5><span>2</span> To Do</h5>
                    <div className="siq__kcard">
                      <span className="siq__kcard-tag">Backlog</span>
                      <p>Set up onboarding flow</p>
                      <div className="siq__kcard-foot"><span className="siq__avatar">RA</span></div>
                    </div>
                    <div className="siq__kcard">
                      <span className="siq__kcard-tag">Design</span>
                      <p>Mobile nav redesign</p>
                      <div className="siq__kcard-foot"><span className="siq__avatar">SK</span></div>
                    </div>
                  </div>

                  <div className="siq__kanban-col">
                    <h5><span>3</span> In Progress</h5>
                    <div className="siq__kcard">
                      <span className="siq__kcard-tag">API</span>
                      <p>Sprint report endpoint</p>
                      <div className="siq__kcard-foot"><span className="siq__avatar">DV</span></div>
                    </div>
                    <div className="siq__kcard">
                      <span className="siq__kcard-tag">QA</span>
                      <p>Regression test suite</p>
                      <div className="siq__kcard-foot"><span className="siq__avatar">TS</span></div>
                    </div>
                  </div>

                  <div className="siq__kanban-col">
                    <h5><span>3</span> Done</h5>
                    <div className="siq__kcard">
                      <span className="siq__kcard-tag">Done</span>
                      <p>Backlog grooming</p>
                      <div className="siq__kcard-foot"><span className="siq__avatar">PO</span></div>
                    </div>
                    <div className="siq__kcard">
                      <span className="siq__kcard-tag">Done</span>
                      <p>Sprint 13 retro</p>
                      <div className="siq__kcard-foot"><span className="siq__avatar">SM</span></div>
                    </div>
                  </div>
                </div>
              </div>

              <div className="siq__preview-aside">
                <h5>Velocity</h5>
                <div className="siq__bars" style={{ height: 100, marginBottom: 24 }}>
                  <div className="siq__bar" style={{ height: '45%' }} />
                  <div className="siq__bar" style={{ height: '60%' }} />
                  <div className="siq__bar" style={{ height: '55%' }} />
                  <div className="siq__bar" style={{ height: '80%' }} />
                  <div className="siq__bar" style={{ height: '66%' }} />
                </div>
                <h5>Burndown</h5>
                <svg viewBox="0 0 160 70" width="100%" height="70">
                  <polyline
                    points="0,6 30,18 60,26 90,40 120,50 160,64"
                    fill="none" stroke="#e43575" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"
                  />
                  <polyline
                    points="0,6 160,64"
                    fill="none" stroke="#f9a8c7" strokeWidth="1.6" strokeDasharray="4 5"
                  />
                </svg>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ================================ CTA ================================== */}
      <section className="siq__section">
        <div className="siq__container">
          <div className="siq__cta">
            <h2>Ready to Run Your Next Sprint?</h2>
            <p>Plan smarter. Collaborate better. Deliver faster with SprintIQ.</p>
            <div className="siq__cta-actions">
              <Link to="/register" className="siq__btn siq__btn--primary siq__btn--lg">Get Started</Link>
              <Link to="/login" className="siq__btn siq__btn--outline siq__btn--lg">Login</Link>
            </div>
          </div>
        </div>
      </section>

      {/* ============================== FOOTER ================================= */}
      <footer className="siq__footer">
        <div className="siq__container">
          <div className="siq__footer-row">
            <span className="siq__logo">
              <span className="siq__logo-mark"><Icon.logo /></span>
              SprintIQ
            </span>
            <ul className="siq__footer-links">
              <li><a href="#features" onClick={scrollTo('features')}>Features</a></li>
              <li><a href="#roles" onClick={scrollTo('roles')}>Roles</a></li>
              <li><a href="#how-it-works" onClick={scrollTo('how-it-works')}>How It Works</a></li>
              <li><Link to="/login">Login</Link></li>
              <li><Link to="/register">Get Started</Link></li>
            </ul>
          </div>
          <div className="siq__footer-bottom">&copy; 2026 SprintIQ. All rights reserved.</div>
        </div>
      </footer>
    </div>
  );
}
