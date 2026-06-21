import React, { useEffect, useMemo, useRef, useState } from 'react';
import Logo from '../components/assets/img/new_logo.png';
import './designMockups.css';

const activeDevices = [
  {
    id: 'android-ime',
    name: 'Android emulator',
    role: 'Native IME socket',
    state: 'Active',
    heartbeat: '10s',
    detail: 'Foreground service owns background clipboard send.',
  },
  {
    id: 'desktop-mac',
    name: 'Mac desktop',
    role: 'Tray clipboard bridge',
    state: 'Active',
    heartbeat: '10s',
    detail: 'Rejoins room after service restart without Android restart.',
  },
];

const mergedDeviceSignals = [
  {
    id: 'android-ui',
    name: 'Android UI socket',
    role: 'Foreground preview',
    state: 'Merged',
    heartbeat: 'Snapshot',
    detail: 'Same device identity, no duplicate device row.',
  },
];

const disconnectedStates = [
  {
    title: 'No connected devices',
    body: 'The room is online, but no device heartbeat has arrived inside the active TTL window.',
    action: 'Start service',
  },
  {
    title: 'Clipboard stream empty',
    body: 'No clipboard event has been accepted in this room yet. The first accepted copy appears here.',
    action: 'Waiting',
  },
  {
    title: 'Backend unreachable',
    body: 'The app keeps the service controls visible and shows retry guidance instead of a red blocking banner.',
    action: 'Retry status',
  },
];

const clipboardEvents = [
  ['11:42:08', 'Desktop', 'Room broadcast accepted'],
  ['11:42:10', 'Android IME', 'Copied text emitted while app backgrounded'],
  ['11:42:11', 'Backend', 'Device snapshot kept one Android row'],
  ['11:42:15', 'Desktop', 'Remote clipboard applied after restart'],
];

const operationalStates = [
  {
    title: 'Auth entry',
    value: 'Sign in shell',
    copy: 'Single form surface with inline error room and a clear path back to account creation.',
    tone: 'neutral',
  },
  {
    title: 'Service state',
    value: 'Running',
    copy: 'Desktop and Android show the same room status, heartbeat cadence, and last sync marker.',
    tone: 'success',
  },
  {
    title: 'Device list',
    value: 'De-duped',
    copy: 'Foreground JS socket and native Android service collapse into one device identity.',
    tone: 'success',
  },
  {
    title: 'Offline path',
    value: 'Recoverable',
    copy: 'Offline becomes an inline state with retry, not a full-width red failure banner.',
    tone: 'warning',
  },
  {
    title: 'Runtime config',
    value: 'Environment-aware',
    copy: 'Emulator, tunnel, staging, and production URLs are readable before the service starts.',
    tone: 'neutral',
  },
  {
    title: 'Background IME',
    value: 'Socket-owned',
    copy: 'The IME/native service remains the designed path for background clipboard sending.',
    tone: 'success',
  },
];

const commandItems = [
  { label: 'View page mockups', meta: 'Signup, login, dashboard, profile, offline, settings' },
  { label: 'Open service dashboard', meta: 'Service running state' },
  { label: 'Review Android IME status', meta: 'Background socket ownership' },
  { label: 'Inspect connected devices', meta: 'Device de-duplication' },
  { label: 'Check runtime config', meta: 'Emulator and deployed backend paths' },
  { label: 'View auth entry mockup', meta: 'Login and signup shell' },
];

const runtimeRows = [
  ['Development', 'http://10.0.2.2:3010', 'Emulator default'],
  ['Tunnel test', 'cloudflared URL', 'Temporary public smoke path'],
  ['Staging', 'Configured deployed backend', 'Future shared QA lane'],
  ['Production', 'Configured deployed backend', 'Release path'],
];

const pageMockups = [
  {
    id: 'signup-page',
    eyebrow: 'Route /',
    title: 'Signup page',
    summary: 'First-run account creation with backend visibility and inline failure space.',
    variant: 'authSignup',
  },
  {
    id: 'login-page',
    eyebrow: 'Route /login',
    title: 'Login page',
    summary: 'Returning user path with stable layout, network error handling, and room continuity.',
    variant: 'authLogin',
  },
  {
    id: 'clipboard-page',
    eyebrow: 'Route /clipboard',
    title: 'Clipboard dashboard',
    summary: 'Primary service control page with device presence, clipboard stream, and socket status.',
    variant: 'dashboard',
  },
  {
    id: 'profile-popover',
    eyebrow: 'Navbar profile',
    title: 'Profile surface',
    summary: 'Account identity and logout controls without burying device context.',
    variant: 'profile',
  },
  {
    id: 'offline-page',
    eyebrow: 'Offline overlay',
    title: 'Server recovery',
    summary: 'Offline and backend-check states become recoverable page states, not a dead red bar.',
    variant: 'offline',
  },
  {
    id: 'settings-page',
    eyebrow: 'Runtime settings',
    title: 'Service settings',
    summary: 'Backend URL, heartbeat, and background socket ownership before production migration.',
    variant: 'settings',
  },
];

function CommandPalette() {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [selected, setSelected] = useState(0);
  const inputRef = useRef(null);

  const results = useMemo(() => {
    const normalized = query.trim().toLowerCase();
    if (!normalized) return commandItems;
    return commandItems.filter((item) =>
      `${item.label} ${item.meta}`.toLowerCase().includes(normalized),
    );
  }, [query]);

  useEffect(() => {
    const handleKeyDown = (event) => {
      const isCommand = (event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k';
      if (isCommand) {
        event.preventDefault();
        setOpen((current) => !current);
        return;
      }

      if (!open) return;

      if (event.key === 'Escape') {
        setOpen(false);
      } else if (event.key === 'ArrowDown') {
        event.preventDefault();
        setSelected((current) => Math.min(current + 1, Math.max(results.length - 1, 0)));
      } else if (event.key === 'ArrowUp') {
        event.preventDefault();
        setSelected((current) => Math.max(current - 1, 0));
      } else if (event.key === 'Enter') {
        setOpen(false);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [open, results.length]);

  useEffect(() => {
    if (!open) return;
    setSelected(0);
    const timer = window.setTimeout(() => inputRef.current?.focus(), 0);
    return () => window.clearTimeout(timer);
  }, [open]);

  useEffect(() => {
    setSelected(0);
  }, [query]);

  return (
    <>
      <button className="csd-search-pill" type="button" onClick={() => setOpen(true)}>
        <span className="csd-search-dot" aria-hidden="true" />
        <span className="csd-search-copy">Search mockups</span>
        <span className="csd-kbd">Ctrl K</span>
      </button>

      <div className={`csd-command ${open ? 'is-open' : ''}`} aria-hidden={!open}>
        <button
          className="csd-command-backdrop"
          type="button"
          aria-label="Close command palette"
          onClick={() => setOpen(false)}
        />
        <section className="csd-command-panel" role="dialog" aria-modal="true" aria-label="Mockup command palette">
          <div className="csd-command-field">
            <span className="csd-search-dot" aria-hidden="true" />
            <input
              ref={inputRef}
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              aria-label="Search mockup states"
              placeholder="Search mockup states"
            />
            <span className="csd-kbd">Esc</span>
          </div>
          <div className="csd-command-results">
            <p className="csd-command-group">Suggested</p>
            {results.length > 0 ? (
              results.map((item, index) => (
                <button
                  className={`csd-command-item ${selected === index ? 'is-active' : ''}`}
                  key={item.label}
                  type="button"
                  onMouseEnter={() => setSelected(index)}
                  onClick={() => setOpen(false)}
                >
                  <span>{item.label}</span>
                  <small>{item.meta}</small>
                </button>
              ))
            ) : (
              <p className="csd-command-empty">No matching mockup state.</p>
            )}
          </div>
          <footer className="csd-command-foot">
            <span>Arrow keys navigate</span>
            <span>Enter opens</span>
          </footer>
        </section>
      </div>
    </>
  );
}

function DeviceGlyph({ type }) {
  return <span className={`csd-device-glyph csd-device-glyph--${type}`} aria-hidden="true" />;
}

function HeroWorkbench() {
  return (
    <section className="csd-hero" id="dashboard">
      <div className="csd-hero-copy">
        <p className="csd-label">Design mockup phase</p>
        <h1>Clipboard sync, under control.</h1>
        <p>
          A product-led interface for the desktop app, Android IME service, device presence,
          and backend room state. Built as a review surface before production migration.
        </p>
        <div className="csd-actions">
          <a className="csd-btn csd-btn--primary" href="#states">
            Review states
          </a>
          <a className="csd-link" href="#runtime">
            Runtime matrix
          </a>
        </div>
      </div>

      <figure className="csd-workbench" aria-label="ClipSync dashboard mockup">
        <div className="csd-workbench-top">
          <div>
            <span className="csd-status-dot csd-status-dot--success" />
            <strong>Service running</strong>
          </div>
          <span className="csd-chip">Room qemu-system</span>
        </div>

        <div className="csd-sync-diagram">
          <div className="csd-node">
            <DeviceGlyph type="desktop" />
            <span>Desktop</span>
          </div>
          <div className="csd-pulse-line" aria-hidden="true" />
          <div className="csd-node csd-node--core">
            <span>Backend room</span>
            <small>snapshot + TTL</small>
          </div>
          <div className="csd-pulse-line" aria-hidden="true" />
          <div className="csd-node">
            <DeviceGlyph type="mobile" />
            <span>Android IME</span>
          </div>
        </div>

        <div className="csd-workbench-grid">
          <section className="csd-panel csd-panel--devices">
            <header>
              <span>Connected devices</span>
              <strong>2 active</strong>
            </header>
            <div className="csd-device-list">
              {activeDevices.map((device) => (
                <article className="csd-device-row" key={device.id}>
                  <DeviceGlyph type={device.id === 'desktop-mac' ? 'desktop' : 'mobile'} />
                  <div>
                    <strong>{device.name}</strong>
                    <span>{device.role}</span>
                  </div>
                  <mark>{device.state}</mark>
                </article>
              ))}
            </div>
            <div className="csd-merge-note">
              <span>Folded signal</span>
              <strong>{mergedDeviceSignals[0].name}</strong>
              <p>{mergedDeviceSignals[0].detail}</p>
            </div>
          </section>

          <section className="csd-panel csd-panel--stream">
            <header>
              <span>Clipboard stream</span>
              <strong>Live</strong>
            </header>
            <ol className="csd-event-list">
              {clipboardEvents.map(([time, source, event]) => (
                <li key={`${time}-${source}`}>
                  <time>{time}</time>
                  <strong>{source}</strong>
                  <span>{event}</span>
                </li>
              ))}
            </ol>
          </section>
        </div>
      </figure>
    </section>
  );
}

function OperationalStates() {
  return (
    <section className="csd-section" id="states">
      <div className="csd-section-head">
        <h2>Every runtime state has a place.</h2>
        <p>
          The mockups cover the states that mattered during Android, backend, and desktop
          verification: background sync, de-duplication, offline recovery, and environment config.
        </p>
      </div>
      <div className="csd-state-grid">
        {operationalStates.map((state, index) => (
          <article className={`csd-state-card csd-state-card--${state.tone}`} key={state.title} style={{ '--i': index }}>
            <span>{state.title}</span>
            <strong>{state.value}</strong>
            <p>{state.copy}</p>
          </article>
        ))}
      </div>
    </section>
  );
}

function EmptyAndOfflineStates() {
  return (
    <section className="csd-section csd-empty-section" id="empty">
      <div className="csd-section-head">
        <h2>Empty states stay operational.</h2>
        <p>
          The mockup includes concrete surfaces for the moments that used to look broken:
          no devices, no clipboard events, and backend offline.
        </p>
      </div>
      <div className="csd-empty-grid">
        {disconnectedStates.map((state) => (
          <article className="csd-empty-card" key={state.title}>
            <span className="csd-empty-glyph" aria-hidden="true" />
            <div>
              <strong>{state.title}</strong>
              <p>{state.body}</p>
            </div>
            <button type="button">{state.action}</button>
          </article>
        ))}
      </div>
    </section>
  );
}

function PageCanvas({ page }) {
  return (
    <article className={`csd-page-card csd-page-card--${page.variant}`} id={page.id}>
      <header className="csd-page-card-head">
        <div>
          <span>{page.eyebrow}</span>
          <h3>{page.title}</h3>
        </div>
        <p>{page.summary}</p>
      </header>
      <div className="csd-screen" aria-label={`${page.title} mockup`}>
        {page.variant === 'authSignup' ? <SignupPageMockup /> : null}
        {page.variant === 'authLogin' ? <LoginPageMockup /> : null}
        {page.variant === 'dashboard' ? <DashboardPageMockup /> : null}
        {page.variant === 'profile' ? <ProfilePageMockup /> : null}
        {page.variant === 'offline' ? <OfflinePageMockup /> : null}
        {page.variant === 'settings' ? <SettingsPageMockup /> : null}
      </div>
    </article>
  );
}

function MockupTopbar({ trailing = 'Profile' }) {
  return (
    <div className="csd-screen-topbar">
      <div className="csd-screen-brand">
        <img src={Logo} alt="" />
        <strong>ClipSync</strong>
      </div>
      <div className="csd-screen-links">
        <span>{trailing}</span>
        <span>Logout</span>
      </div>
    </div>
  );
}

function SignupPageMockup() {
  return (
    <div className="csd-auth-layout">
      <div className="csd-auth-pitch">
        <span className="csd-mini-label">New room</span>
        <strong>Pair desktop and Android with one account.</strong>
        <p>Signup creates the identity used by device presence, room joins, and socket snapshots.</p>
      </div>
      <form className="csd-mini-form">
        <label>
          <span>Name</span>
          <input value="Pocket Mac" readOnly />
        </label>
        <label>
          <span>Email</span>
          <input value="designer@clipsync.local" readOnly />
        </label>
        <label>
          <span>Password</span>
          <input value="************" readOnly />
        </label>
        <button className="csd-btn csd-btn--primary" type="button">Create account</button>
        <small>Already have an account? Login</small>
      </form>
    </div>
  );
}

function LoginPageMockup() {
  return (
    <div className="csd-auth-layout csd-auth-layout--login">
      <div className="csd-auth-pitch">
        <span className="csd-mini-label">Existing room</span>
        <strong>Return to the same sync identity.</strong>
        <p>Login keeps socket joins predictable across desktop restarts and Android background service reconnects.</p>
      </div>
      <form className="csd-mini-form">
        <label>
          <span>Email</span>
          <input value="same-account@clipsync.local" readOnly />
        </label>
        <label>
          <span>Password</span>
          <input value="************" readOnly />
        </label>
        <div className="csd-inline-alert">Network error appears inline with retry guidance.</div>
        <button className="csd-btn csd-btn--primary" type="button">Login</button>
        <small>Need a room? Signup</small>
      </form>
    </div>
  );
}

function DashboardPageMockup() {
  return (
    <div className="csd-dashboard-screen">
      <MockupTopbar />
      <div className="csd-dashboard-grid">
        <section className="csd-service-card">
          <div>
            <span className="csd-status-dot csd-status-dot--success" />
            <strong>Service running</strong>
          </div>
          <button className="csd-link" type="button">Stop service</button>
        </section>
        <section className="csd-service-card csd-service-card--status">
          <span>Backend</span>
          <strong>Online</strong>
          <small>Room qemu-system</small>
        </section>
        <section className="csd-page-panel">
          <header>
            <span>Connected devices</span>
            <strong>2 active</strong>
          </header>
          <div className="csd-device-list">
            {activeDevices.map((device) => (
              <article className="csd-device-row" key={`page-${device.id}`}>
                <DeviceGlyph type={device.id === 'desktop-mac' ? 'desktop' : 'mobile'} />
                <div>
                  <strong>{device.name}</strong>
                  <span>{device.role}</span>
                </div>
                <mark>{device.state}</mark>
              </article>
            ))}
          </div>
        </section>
        <section className="csd-page-panel">
          <header>
            <span>Clipboard stream</span>
            <strong>Live</strong>
          </header>
          <ol className="csd-event-list">
            {clipboardEvents.slice(0, 3).map(([time, source, event]) => (
              <li key={`page-${time}-${source}`}>
                <time>{time}</time>
                <strong>{source}</strong>
                <span>{event}</span>
              </li>
            ))}
          </ol>
        </section>
      </div>
    </div>
  );
}

function ProfilePageMockup() {
  return (
    <div className="csd-profile-screen">
      <MockupTopbar trailing="Profile open" />
      <div className="csd-profile-card">
        <span className="csd-mini-label">Signed in as</span>
        <strong>Pocket Mac</strong>
        <p>designer@clipsync.local</p>
        <dl>
          <div>
            <dt>Device identity</dt>
            <dd>desktop-mac</dd>
          </div>
          <div>
            <dt>Room</dt>
            <dd>qemu-system</dd>
          </div>
        </dl>
        <button className="csd-link" type="button">Logout</button>
      </div>
    </div>
  );
}

function OfflinePageMockup() {
  return (
    <div className="csd-offline-screen">
      <MockupTopbar trailing="Status" />
      <section className="csd-offline-state">
        <span className="csd-status-dot csd-status-dot--warning" />
        <h4>Backend unreachable</h4>
        <p>The app keeps local controls visible, shows the last known room snapshot, and retries server status.</p>
        <div className="csd-recovery-actions">
          <button className="csd-btn csd-btn--primary" type="button">Retry status</button>
          <button className="csd-link" type="button">Keep service running</button>
        </div>
      </section>
    </div>
  );
}

function SettingsPageMockup() {
  return (
    <div className="csd-settings-screen">
      <MockupTopbar trailing="Runtime" />
      <div className="csd-settings-grid">
        <section className="csd-setting-row">
          <span>Backend URL</span>
          <strong>http://10.0.2.2:3010</strong>
          <small>Emulator development default</small>
        </section>
        <section className="csd-setting-row">
          <span>Heartbeat</span>
          <strong>10 seconds</strong>
          <small>Native foreground-service socket owns liveness</small>
        </section>
        <section className="csd-setting-row">
          <span>Background path</span>
          <strong>Android IME socket</strong>
          <small>Clipboard sends continue when React UI is backgrounded</small>
        </section>
      </div>
    </div>
  );
}

function PageMockupGallery() {
  return (
    <section className="csd-section csd-page-gallery" id="pages">
      <div className="csd-section-head">
        <h2>Every page gets its own mockup.</h2>
        <p>
          These canvases translate the current desktop routes and related UI surfaces into
          production-ready targets before replacing the old screens.
        </p>
      </div>
      <div className="csd-page-grid">
        {pageMockups.map((page) => (
          <PageCanvas page={page} key={page.id} />
        ))}
      </div>
    </section>
  );
}

function AuthPreview() {
  return (
    <section className="csd-section csd-auth-section" id="auth">
      <div className="csd-auth-copy">
        <h2>Account entry without the old gradient shell.</h2>
        <p>
          The redesigned auth surface makes the backend dependency visible and keeps error
          handling inline, so signup failures do not feel like the app broke.
        </p>
      </div>
      <div className="csd-auth-stack">
        <form className="csd-auth-card">
          <div className="csd-form-mode">
            <strong>Create account</strong>
            <span>Signup</span>
          </div>
          <label>
            <span>Workspace name</span>
            <input value="Pocket Mac" readOnly />
            <small>Shown after signup and reused in device labels.</small>
          </label>
          <label>
            <span>Email address</span>
            <input value="designer@clipsync.local" readOnly />
            <small>Use the same account on Android and desktop.</small>
          </label>
          <label>
            <span>Password</span>
            <input value="************" readOnly />
            <small className="csd-error-text">Network error appears here with retry guidance.</small>
          </label>
          <button className="csd-btn csd-btn--primary" type="button">
            Create account
          </button>
        </form>
        <form className="csd-auth-card csd-auth-card--compact">
          <div className="csd-form-mode">
            <strong>Return to sync</strong>
            <span>Login</span>
          </div>
          <label>
            <span>Email address</span>
            <input value="same-account@clipsync.local" readOnly />
            <small>Same identity across Android and desktop rooms.</small>
          </label>
          <label>
            <span>Password</span>
            <input value="************" readOnly />
            <small>Inline auth errors keep the shell stable.</small>
          </label>
          <button className="csd-link csd-auth-secondary" type="button">
            Sign in
          </button>
        </form>
      </div>
    </section>
  );
}

function RuntimeMatrix() {
  return (
    <section className="csd-section csd-runtime" id="runtime">
      <div className="csd-section-head">
        <h2>Runtime config stays readable.</h2>
        <p>
          Environment selection becomes a first-class settings surface instead of a hidden
          hardcoded URL path.
        </p>
      </div>
      <div className="csd-table-shell">
        <table className="csd-spec-table">
          <thead>
            <tr>
              <th>Mode</th>
              <th>Backend URL</th>
              <th>Use</th>
            </tr>
          </thead>
          <tbody>
            {runtimeRows.map(([mode, url, use]) => (
              <tr key={mode}>
                <th scope="row">{mode}</th>
                <td>{url}</td>
                <td>{use}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

function DesignMockups() {
  useEffect(() => {
    if (!window.location.hash.includes('section=pages')) return;
    const timer = window.setTimeout(() => {
      document.getElementById('pages')?.scrollIntoView({ block: 'start' });
    }, 120);
    return () => window.clearTimeout(timer);
  }, []);

  return (
    <div className="csd-page">
      <header className="csd-nav">
        <a className="csd-brand" href="#dashboard" aria-label="ClipSync mockups home">
          <img src={Logo} alt="" />
          <span>ClipSync</span>
        </a>
        <CommandPalette />
        <nav className="csd-nav-links" aria-label="Mockup sections">
          <a href="#pages">Pages</a>
          <a href="#states">States</a>
          <a href="#auth">Auth</a>
          <a href="#runtime">Runtime</a>
        </nav>
      </header>

      <main>
        <HeroWorkbench />
        <PageMockupGallery />
        <OperationalStates />
        <EmptyAndOfflineStates />
        <AuthPreview />
        <RuntimeMatrix />
      </main>

      <footer className="csd-footer">
        <p>Design the sync path like it is always running.</p>
        <div>
          <span>ClipSync mockups</span>
          <span>Preview route: /#/mockups</span>
        </div>
      </footer>

      <aside className="csd-sticky-bar" aria-label="Mockup phase status">
        <span>Mockup phase only. Production UI stays unchanged.</span>
        <a href="#dashboard">Top</a>
      </aside>
    </div>
  );
}

export default DesignMockups;
