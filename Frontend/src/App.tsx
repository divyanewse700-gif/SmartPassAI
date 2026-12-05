import { useCallback, useEffect, useState } from 'react';
import './App.css';
import Visitors from './pages/visitors/AddVisitor';
import Passes from './pages/passes/GeneratePass';
import FaceRecognition from './pages/checkin/FaceRecognition';
import AnalyticsDashboard from './pages/dashboard/AnalyticsDashboard';
import TeamManagement from './pages/users/TeamManagement';
import DocumentAnalysis from './pages/documents/DocumentAnalysis';
import DocumentManagement from './pages/documents/DocumentManagement';
import QueueAdd from './components/QueueAdd';
import OrganizationRecordSelect from './components/OrganizationRecordSelect';
import Footer from './components/Footer';
import Register from './pages/auth/Register';
import { downloadVisitorPassPdf } from './utils/passPdf';
import { API_BASE_URL } from './utils/constants';

const nav = [
  { id: 'overview', label: 'Overview', icon: '◫', group: 'WORKSPACE', roles: ['ADMIN','STAFF'] },
  { id: 'analytics', label: 'Analytics', icon: '▥', group: 'WORKSPACE', roles: ['ADMIN','STAFF'] },
  { id: 'visits', label: 'Visits', icon: '▤', group: 'WORKSPACE', roles: ['ADMIN','STAFF','HOST'] },
  { id: 'visitors', label: 'Visitors', icon: '♙', group: 'WORKSPACE', roles: ['ADMIN','STAFF','HOST'] },
  { id: 'queue', label: 'Queue', icon: '☷', group: 'WORKSPACE', roles: ['ADMIN','STAFF'] },
  { id: 'desk', label: 'Front desk', icon: '⌂', group: 'OPERATIONS', roles: ['ADMIN','SECURITY'] },
  { id: 'passes', label: 'Passes', icon: '▧', group: 'OPERATIONS', roles: ['ADMIN','STAFF'] },
  { id: 'verify', label: 'Pass verification', icon: '✓', group: 'OPERATIONS', roles: ['ADMIN','SECURITY'] },
  { id: 'face', label: 'Face enrollment', icon: '◎', group: 'OPERATIONS', roles: ['ADMIN','STAFF','HOST'] },
  { id: 'document-library', label: 'Document library', icon: '▧', group: 'OPERATIONS', roles: ['ADMIN','STAFF'] },
  { id: 'documents', label: 'Document analysis', icon: '▧', group: 'OPERATIONS', roles: ['ADMIN','STAFF','HOST'] },
  { id: 'team', label: 'Team access', icon: '♧', group: 'OPERATIONS', roles: ['ADMIN'] },
];

async function request(path: string, token: string | undefined, options: RequestInit = {}) {
  const headers = { ...(options.body instanceof FormData ? {} : { 'Content-Type': 'application/json' }), ...(token ? { Authorization: `Bearer ${token}` } : {}), ...options.headers };
  let response: Response;
  try {
    response = await fetch(`${API_BASE_URL}${path}`, { ...options, headers });
  } catch {
    throw new Error('Cannot connect to the SmartPass backend. Start the backend server and check VITE_API_URL.');
  }
  const data = await response.json().catch(() => ({}));
  if (response.status === 401 && data.message === 'Invalid or expired token') {
    window.dispatchEvent(new Event('smartpass:auth-expired'));
  }
  if (!response.ok) {
    const message = data.message || (response.status === 404
      ? `API route not found: ${path}. Confirm the backend is updated and VITE_API_URL includes /api.`
      : `Request failed (${response.status})`);
    throw new Error(message);
  }
  return data;
}

function Icon({ children, className = '' }) { return <span className={`icon ${className}`} aria-hidden="true">{children}</span>; }
function Button({ children, variant = 'primary', ...props }) { return <button className={`button ${variant}`} {...props}>{children}</button>; }
function Field({ label, ...props }) { return <label className="field"><span>{label}</span><input {...props} /></label>; }
function Select({ label, children, ...props }) { return <label className="field"><span>{label}</span><select {...props}>{children}</select></label>; }
function PurposeField({ value, onChange }) {
  let storedSector = '';
  try {
    storedSector = JSON.parse(localStorage.getItem('smartpass-session') || 'null')?.organization?.type || '';
  } catch {
    storedSector = '';
  }
  const sector = String(storedSector || document.documentElement.dataset.sector || '').toUpperCase();
  const suggestions = {
    COLLEGE: ['Parent meeting', 'Campus guest', 'College event', 'Hostel visit', 'Library access', 'Laboratory access'],
    SOCIETY: ['Resident guest', 'Delivery', 'Food delivery', 'Cab pickup', 'Housekeeping staff', 'Driver entry'],
    HOSPITAL: ['Patient visitor', 'Patient attendant', 'Doctor appointment', 'Ward visit'],
  }[sector] || ['Meeting', 'Appointment', 'Guest visit'];
  return <label className="field"><span>Purpose of visit</span><input list="smartpass-purpose-suggestions" placeholder="Choose or enter a visit purpose" required value={value} onChange={onChange}/><datalist id="smartpass-purpose-suggestions">{suggestions.map((suggestion) => <option key={suggestion} value={suggestion}/>)}</datalist></label>;
}
function Badge({ children }) { const key = String(children || 'pending').toLowerCase().replaceAll('_', '-'); return <span className={`badge ${key}`}>{String(children || '—').replaceAll('_', ' ')}</span>; }
function Empty({ title, note }) { return <div className="empty"><div className="empty-icon">⌁</div><b>{title}</b><span>{note}</span></div>; }

export function Login({ onLogin, notice = '' }) {
  const [form, setForm] = useState({ email: '', password: '' }); const [busy, setBusy] = useState(false); const [error, setError] = useState('');
  const [showRegistration, setShowRegistration] = useState(false);
  async function submit(e) { e.preventDefault(); setBusy(true); setError(''); try { const result = await request('/auth/login', '', { method: 'POST', body: JSON.stringify({ ...form, email: form.email.trim().toLowerCase() }) }); onLogin(result); } catch (err) { setError(err.message); } finally { setBusy(false); } }
  if (showRegistration) return <Register onRegistered={onLogin} onBackToLogin={() => setShowRegistration(false)}/>;
  return (
    <main className="home-page">
      <header className="home-header">
        <a className="home-logo" href="/" aria-label="SmartPass home"><span className="home-logo-mark">S</span><span>smartpass<span>.</span></span></a>
        <div className="home-header-actions"><span><i/> Secure organization workspace</span><button type="button" onClick={() => setShowRegistration(true)}>Create account <b>↗</b></button></div>
      </header>
      <section className="home-intro">
        <div><span className="home-eyebrow">A WARMER WELCOME STARTS HERE</span><h1>Make every arrival <em>secure and seamless.</em></h1></div>
      </section>
      <section className="home-grid">
        <div className="home-login-card">
          <div className="home-login-kicker"><span className="home-live-dot"/> YOUR WORKSPACE</div>
          <form onSubmit={submit}>
            <div className="home-login-heading"><h2>Sign in</h2><p>Use your work account to continue.</p></div>
            {notice && <div className="auth-notice" role="status">{notice}</div>}
            {error && <div className="auth-error" role="alert">{error}</div>}
            <label className="home-field">Work email
              <input type="email" placeholder="you@company.com" autoComplete="username" required value={form.email} onChange={e => setForm({ ...form, email: e.target.value })}/>
            </label>
            <label className="home-field">Password
              <input type="password" placeholder="Enter your password" autoComplete="current-password" required value={form.password} onChange={e => setForm({ ...form, password: e.target.value })}/>
            </label>
            <button className="home-submit" disabled={busy}>{busy ? 'Signing in…' : 'Sign in'} <span aria-hidden="true">→</span></button>
          </form>
          <div className="home-register"><span>New to SmartPass?</span><button type="button" onClick={() => setShowRegistration(true)}>Create an organization account <b>↗</b></button></div>
          <div className="home-secure-note"><span>✓</span> Your organization’s information stays in its own workspace.</div>
        </div>
        <div className="home-preview-card">
          <div className="home-preview-top"><div><span className="home-preview-icon">✳</span><span><small>SMARTPASS WORKSPACE</small><b>A clearer front desk</b></span></div><span className="home-preview-tag">PRODUCT TOUR</span></div>
          <div className="home-summary"><div><span>VISIT REQUESTS</span><b>Review</b><small>Approve and prepare</small></div><span className="home-summary-arrow">→</span><div><span>ARRIVAL</span><b>Welcome</b><small>Verify and check in</small></div></div>
          <div className="home-activity-title"><span>ONE CONNECTED FLOW</span><span>01 — 03</span></div>
          <div className="home-activity-list">
            <div><span className="home-activity-number">01</span><span><b>Visitor requests</b><small>See who is expected and when</small></span><i>REQUEST</i></div>
            <div><span className="home-activity-number">02</span><span><b>Pass verification</b><small>Confirm arrivals at the front desk</small></span><i>VERIFY</i></div>
            <div><span className="home-activity-number">03</span><span><b>Organization records</b><small>Keep visit details together</small></span><i>RECORD</i></div>
          </div>
          <div className="home-preview-footer"><span><i/> Made for your team</span><span>SMARTPASS · VISITOR OPERATIONS</span></div>
        </div>
      </section>
      <footer className="home-footer"><span>SMARTPASS</span><span>© {new Date().getFullYear()} SmartPass. All rights reserved.</span><span>Simple visitor management for teams.</span></footer>
    </main>
  );
}

function App() {
  const [session, setSession] = useState(() => { try { return JSON.parse(localStorage.getItem('smartpass-session') || 'null'); } catch { return null; } });
  const [sessionExpired, setSessionExpired] = useState(false);
  const [page, setPage] = useState(() => ['ADMIN','STAFF'].includes(session?.user?.role) ? 'overview' : session?.user?.role === 'SECURITY' ? 'desk' : 'visits'); const [summary, setSummary] = useState(null); const [visits, setVisits] = useState([]); const [queues, setQueues] = useState([]); const [checkIns, setCheckIns] = useState([]); const [loading, setLoading] = useState(false); const [error, setError] = useState(''); const [toast, setToast] = useState('');
  const token = session?.token; const user = session?.user || {};
  const organization = session?.organization || {};
  useEffect(() => {
    const handleExpiredSession = () => {
      localStorage.removeItem('smartpass-session');
      setSession(null);
      setSessionExpired(true);
    };
    window.addEventListener('smartpass:auth-expired', handleExpiredSession);
    return () => window.removeEventListener('smartpass:auth-expired', handleExpiredSession);
  }, []);
  useEffect(() => {
    document.documentElement.dataset.sector = String(organization.type || 'organization').toLowerCase();
    return () => { delete document.documentElement.dataset.sector; };
  }, [organization.type]);
  const flash = (message) => { setToast(message); window.setTimeout(() => setToast(''), 3200); };
  const load = useCallback(async (quiet = false) => {
    if (!token) return; if (!quiet) setLoading(true); setError('');
    try {
      const [s, v, q, c] = await Promise.allSettled([
        (['ADMIN','STAFF'].includes(user.role) ? request('/dashboard/summary', token) : Promise.resolve({ summary: null })),         (['ADMIN','STAFF','HOST','SECURITY'].includes(user.role) ? request('/visits', token) : Promise.resolve({ visits: [] })), (['ADMIN','STAFF'].includes(user.role) ? request('/queues', token) : Promise.resolve({ queues: [] })), (['ADMIN','SECURITY'].includes(user.role) ? request('/checkins/active', token) : Promise.resolve({ checkIns: [] })),
      ]);
      const failures = [];
      if (s.status === 'fulfilled') setSummary(s.value.summary); else failures.push(s.reason.message);
      if (v.status === 'fulfilled') setVisits(v.value.visits || []); else failures.push(safeMessage(v.reason));
      if (q.status === 'fulfilled') setQueues(q.value.queues || []); else failures.push(safeMessage(q.reason));
      if (c.status === 'fulfilled') setCheckIns(c.value.checkIns || []); else failures.push(safeMessage(c.reason));
      setError(failures.join(' '));
    } finally { setLoading(false); }
  }, [token, user.role]);
  useEffect(() => { load(); }, [load]);
  useEffect(() => { if (!token) return; const timer = setInterval(() => load(true), 30000); return () => clearInterval(timer); }, [load, token]);
  useEffect(() => {
    if (!token || organization.type) return;
    let active = true;
    request('/organizations/current', token)
      .then((result) => {
        if (!active) return;
        const next = { ...session, organization: result.organization };
        localStorage.setItem('smartpass-session', JSON.stringify(next));
        setSession(next);
      })
      .catch((cause) => {
        if (active) setError(safeMessage(cause));
      });
    return () => { active = false; };
  }, [token, organization.type]);
  function login(data) { const next = { token: data.token, user: data.user, organization: data.organization }; localStorage.setItem('smartpass-session', JSON.stringify(next)); setSessionExpired(false); setSession(next); setPage(data.user.role === 'SECURITY' ? 'desk' : ['ADMIN','STAFF'].includes(data.user.role) ? 'overview' : 'visits'); }
  function logout() { localStorage.removeItem('smartpass-session'); setSessionExpired(false); setSession(null); setPage('overview'); }
  if (!session) return <Login onLogin={login} notice={sessionExpired ? 'Your session expired or is no longer valid. Sign in again to continue.' : ''}/>;
  if (!nav.some((item) => item.roles.includes(user.role))) {
    return <main className="no-access"><div className="panel"><div className="brand"><span className="brand-mark">S</span><span>smartpass<span className="brand-dot">.</span></span></div><h1>No frontend actions are available for this role yet.</h1><p>Your account role is <b>{user.role || 'unknown'}</b>. The backend currently does not expose visitor-management routes for this role.</p><button className="button primary" onClick={logout}>Sign out</button></div><Footer/></main>;
  }
  const pageTitles = { overview: ['Overview', 'Your organization’s current visitor activity.'], analytics: ['Analytics', 'Reports generated from your organization’s visit records.'], visits: ['Visits', 'Create requests and review visit status.'], visitors: ['Visitors', 'Register visitor records for upcoming visits.'], queue: ['Queue management', 'Manage the service queue for approved visits.'], desk: ['Front desk', 'Check visitors in and manage active arrivals.'], passes: ['Passes', 'Generate passes for approved visits.'], verify: ['Pass verification', 'Verify a visitor pass and record their check-in.'], face: ['Face enrollment', 'Upload a consented face image to a visitor record.'], 'document-library': ['Document library', 'Upload and manage private organization files.'], documents: ['Document analysis', 'Extract identity details into an existing visitor record.'], team: ['Team access', 'Create organization accounts with appropriate roles.'] };
  const selected = nav.find(item => item.id === page && item.roles.includes(user.role)) || nav.find(item => item.roles.includes(user.role))!;
  return <div className="app-shell"><aside className="sidebar"><div className="brand"><span className="brand-mark">S</span><span>smartpass<span className="brand-dot">.</span></span></div><div className="org-chip"><div className="org-avatar">{(organization.name || user.name || 'S').slice(0,1).toUpperCase()}</div><div className="org-name"><b>{organization.name || user.name || 'Workspace'}</b><span>{organization.type || user.role || 'TEAM MEMBER'}</span></div><span className="chevron">⌄</span></div><nav>{['WORKSPACE','OPERATIONS'].map(group => <div key={group}><div className="nav-label">{group}</div>{nav.filter(n => n.group === group && n.roles.includes(user.role)).map(item => <button key={item.id} onClick={() => setPage(item.id)} className={`nav-item ${page === item.id ? 'active' : ''}`}><Icon>{item.icon}</Icon>{item.label}{item.id === 'queue' && queues.filter(q => q.status === 'WAITING').length > 0 && <span className="nav-count">{queues.filter(q => q.status === 'WAITING').length}</span>}</button>)}</div>)}</nav><div className="sidebar-bottom"><div className="help-card"><div className="help-icon">✳</div><b>Need a hand?</b><span>Your front desk team is<br/>one message away.</span><button onClick={() => flash('Ask your workspace administrator for support.')}>Get support <span>↗</span></button></div><div className="profile-row"><div className="profile-avatar">{(user.name || 'U').slice(0,1).toUpperCase()}</div><div className="org-name"><b>{user.name || 'User'}</b><span>{user.role || 'MEMBER'}</span></div></div></div></aside>
  <main className="main-area"><header className="topbar"><div className="breadcrumb">Workspace <span>/</span> <b>{selected.label}</b></div><div className="top-actions"><span className="live-indicator"><i/> {organization.name || 'Organization'}{organization.type ? ` · ${organization.type}` : ''}</span><button className="icon-button" aria-label="Refresh data" onClick={() => load()} title="Refresh">↻</button><button type="button" className="top-logout" onClick={logout}><span aria-hidden="true">↗</span> Sign out</button><div className="top-avatar">{(user.name || 'U').slice(0,1).toUpperCase()}</div></div></header><section className="content"><div className="page-heading"><div><div className="eyebrow">SMARTPASS <span>·</span> {selected.group}</div><h1>{pageTitles[page][0]}{page === 'overview' && <span className="wave">✳</span>}</h1><p>{page === 'overview' && organization.name ? `${organization.name} · Live ${organization.type?.toLowerCase() || 'organization'} activity.` : pageTitles[page][1]}</p></div><div className="heading-actions"><div className="today-pill"><span>◷</span>{new Intl.DateTimeFormat('en', { weekday: 'short', month: 'short', day: 'numeric' }).format(new Date())}</div><Button variant="light" onClick={() => load()} disabled={loading}><span className={loading ? 'spin' : ''}>↻</span> Refresh</Button></div></div>
  {error && <div className="alert error">{error} <button onClick={() => load()}>Try again</button></div>}
  {page === 'overview' && <Overview summary={summary} visits={visits} queues={queues} checkIns={checkIns} onNavigate={setPage} loading={loading} role={user.role} organizationType={organization.type}/>}
  {page === 'analytics' && <AnalyticsDashboard token={token}/>}
  {page === 'visits' && <Visits visits={visits} token={token} reload={load} flash={flash} loading={loading} user={user}/>}
  {page === 'visitors' && <Visitors token={token} flash={flash}/>}
  {page === 'passes' && <Passes visits={visits} token={token} flash={flash}/>}
  {page === 'queue' && <Queue queues={queues} visits={visits} token={token} reload={load} flash={flash} loading={loading}/>}
  {page === 'desk' && <Desk checkIns={checkIns} visits={visits} token={token} reload={load} flash={flash} loading={loading}/>}
  {page === 'verify' && <Verify token={token} flash={flash}/>}
  {page === 'face' && <FaceRecognition token={token}/>}
  {page === 'document-library' && <DocumentManagement token={token} role={user.role}/>}
  {page === 'documents' && <DocumentAnalysis token={token}/>}
  {page === 'team' && <TeamManagement token={token} flash={flash}/>}
  </section><Footer/></main>{toast && <div className="toast"><span>✓</span>{toast}</div>}</div>;
}

function SectorWorkspaceNote({ organizationType }) {
  const notes = {
    COLLEGE: {
      eyebrow: 'COLLEGE SMART PASS',
      title: 'A clear view of campus arrivals.',
      description: 'Coordinate guest visits, approvals, queues, passes and gate check-in from your college workspace.',
      icon: 'C',
    },
    SOCIETY: {
      eyebrow: 'SOCIETY SMART PASS',
      title: 'Welcome guests with confidence.',
      description: 'Keep resident-hosted visits, service queues, visitor passes and front desk arrivals together.',
      icon: 'S',
    },
    HOSPITAL: {
      eyebrow: 'HOSPITAL SMART PASS',
      title: 'Coordinate visitor access with care.',
      description: 'Manage visitor requests, approvals, passes and check-ins. Emergency access must follow your facility’s authorized manual process.',
      icon: 'H',
    },
  };
  const note = notes[organizationType] || {
    eyebrow: 'SMART PASS WORKSPACE',
    title: 'Manage arrivals from one place.',
    description: 'Create visitor records, review requests and coordinate secure arrivals.',
    icon: 'S',
  };

  return (
    <section className="sector-note" aria-label={`${note.eyebrow} overview`}>
      <div className="sector-note-mark" aria-hidden="true">{note.icon}</div>
      <div className="sector-note-copy">
        <span className="eyebrow">{note.eyebrow}</span>
        <h2>{note.title}</h2>
        <p>{note.description}</p>
      </div>
      <span className="sector-note-status"><i/> Organization data</span>
    </section>
  );
}

function Overview({ summary, visits, queues, checkIns, onNavigate, loading, role, organizationType }) {
  const environment = {
    COLLEGE: { visit: 'CAMPUS', current: 'GUESTS ON CAMPUS', queue: 'CAMPUS QUEUE' },
    HOSPITAL: { visit: 'HOSPITAL', current: 'GUESTS AT HOSPITAL', queue: 'HOSPITAL QUEUE' },
    SOCIETY: { visit: 'COMMUNITY', current: 'GUESTS ON SITE', queue: 'COMMUNITY QUEUE' },
  }[organizationType] || {
    visit: 'ORGANIZATION',
    current: 'GUESTS ON SITE',
    queue: 'ORGANIZATION QUEUE',
  };
  const cards = [
    { label: `TODAY’S ${environment.visit} VISITS`, value: summary?.todaysVisitors ?? '—', icon: '↗', tint: 'blue', delta: 'Records created today' },
    { label: environment.current, value: summary?.currentlyInside ?? '—', icon: '⌂', tint: 'mint', delta: 'Active check-ins' },
    { label: `${environment.queue} WAITING`, value: summary?.waitingInQueue ?? '—', icon: '☷', tint: 'amber', delta: 'Awaiting assistance' },
    { label: `COMPLETED ${environment.visit} VISITS`, value: summary?.completedVisits ?? '—', icon: '✓', tint: 'violet', delta: 'All-time completed' },
  ];
  const recent = visits.slice(0, 5);
  const actions = role === 'ADMIN'
    ? [{ id: 'verify', title: 'Verify a pass', note: 'Check in a visitor using a pass', icon: '▧', tint: 'q-blue' }, { id: 'desk', title: 'Front desk', note: 'View active arrivals and check in', icon: '⌂', tint: 'q-green' }, { id: 'queue', title: 'Manage the queue', note: `${queues.filter((queue) => queue.status === 'WAITING').length} waiting`, icon: '☷', tint: 'q-orange' }]
    : [{ id: 'visits', title: 'Visit requests', note: `${visits.length} visit records`, icon: '▤', tint: 'q-blue' }, { id: 'visitors', title: 'Register a visitor', note: 'Create a visitor record', icon: '♙', tint: 'q-green' }, { id: 'queue', title: 'Manage the queue', note: `${queues.filter((queue) => queue.status === 'WAITING').length} waiting`, icon: '☷', tint: 'q-orange' }];

  return <>
    <SectorWorkspaceNote organizationType={organizationType}/>
    <div className="stats-grid">{cards.map((card) => <article className="stat-card" key={card.label}><div className="stat-top"><span>{card.label}</span><span className={`stat-icon ${card.tint}`}>{card.icon}</span></div><div className="stat-value">{loading && card.value === '—' ? '…' : card.value}</div><div className="stat-foot"><span className="stat-dot"/> {card.delta}</div></article>)}</div>
    <div className="section-grid">
      <section className="panel visits-panel">
        <div className="panel-heading"><div><h2>Recent visits</h2><p>Live visitor and host records from your organization.</p></div><button className="text-button" onClick={() => onNavigate('visits')}>View records <span>→</span></button></div>
        {recent.length ? <div className="table-wrap"><table><thead><tr><th>VISITOR</th><th>HOST</th><th>PURPOSE</th><th>VISIT DATE</th><th>STATUS</th></tr></thead><tbody>{recent.map((visit) => <tr key={visit._id}><td>{personName(visit.visitorId, 'Visitor')}</td><td>{personName(visit.hostId, 'Host')}</td><td>{visit.purpose || '—'}</td><td>{formatDate(visit.visitDate)}</td><td><Badge>{visit.status}</Badge></td></tr>)}</tbody></table></div> : <Empty title={loading ? 'Loading visits…' : 'No visits yet'} note="Visit records from your organization appear here."/>}
      </section>
      <aside className="panel quick-panel"><div className="panel-heading"><div><h2>Quick actions</h2><p>Available for your role</p></div></div><div className="quick-list">{actions.map((action) => <button key={action.id} onClick={() => onNavigate(action.id)}><span className={`quick-icon ${action.tint}`}>{action.icon}</span><span><b>{action.title}</b><small>{action.note}</small></span><i>→</i></button>)}</div><div className="queue-callout"><div className="callout-mark">✓</div><div><b>Organization-scoped data</b><span>Counts and records are returned by the backend.</span></div></div></aside>
    </div>
    <div className={`bottom-grid ${role !== 'ADMIN' ? 'single' : ''}`}>
      {role === 'ADMIN' && <section className="panel compact-panel"><div className="panel-heading"><div><h2>Active check-ins</h2><p>Visitors currently checked in at your organization.</p></div><button className="text-button" onClick={() => onNavigate('desk')}>Front desk →</button></div>
        <div className="mini-list">{checkIns.slice(0, 3).map((entry) => <div className="mini-row" key={entry._id}><div className="visitor-avatar">V</div><div className="mini-person"><b>Visitor · {shortId(entry.visitorId)}</b><span>Checked in {formatTime(entry.checkInTime)}</span></div><span className="inside-pill"><i/> Inside</span></div>)}{!checkIns.length && <Empty title="No active check-ins" note="When visitors are checked in, their records appear here."/>}</div>
      </section>}
      <section className="panel compact-panel"><div className="panel-heading"><div><h2>Queue snapshot</h2><p>Current queue records</p></div><button className="text-button" onClick={() => onNavigate('queue')}>Manage queue →</button></div><div className="queue-summary"><div><b>{queues.filter((queue) => queue.status === 'WAITING').length}</b><span>Waiting</span></div><div><b>{queues.filter((queue) => ['CALLED','IN_PROGRESS'].includes(queue.status)).length}</b><span>In service</span></div><div><b>{queues.filter((queue) => queue.status === 'COMPLETED').length}</b><span>Completed</span></div></div><div className="queue-progress"><span>Completed entries</span><div><i style={{ width: `${Math.min(100, queues.length ? Math.round((queues.filter((queue) => queue.status === 'COMPLETED').length / queues.length) * 100) : 0)}%` }}/></div></div></section>
    </div>
  </>;
}

function Visits({ visits, token, reload, flash, loading, user }) {
  const [filter, setFilter] = useState('ALL');
  const [busy, setBusy] = useState('');
  const [showForm, setShowForm] = useState(false);
  const [issuedPass, setIssuedPass] = useState(null);
  const [flowNotice, setFlowNotice] = useState('');
  const [flowError, setFlowError] = useState(false);
  const [form, setForm] = useState({
    visitorName: '',
    visitorPhone: '',
    visitorEmail: '',
    hostId: '',
    purpose: '',
    visitDate: '',
  });
  const [message, setMessage] = useState('');
  const isHost = user.role === 'HOST';
  const canCreateQueueAndPass = ['ADMIN', 'STAFF'].includes(user.role);
  const filtered = filter === 'ALL' ? visits : visits.filter((visit) => visit.status === filter);

  async function saveIssuedPassPdf() {
    if (!issuedPass?.pass || !issuedPass.qrCodeImage) return;
    try {
      await downloadVisitorPassPdf({
        qrCodeImage: issuedPass.qrCodeImage,
        passCode: issuedPass.pass.passCode,
        visitorName: personName(issuedPass.visit.visitorId, 'Visitor'),
        purpose: issuedPass.visit.purpose,
        queueNumber: issuedPass.queue?.queueNumber,
        validFrom: issuedPass.pass.validFrom,
        validUntil: issuedPass.pass.validUntil,
      });
    } catch (cause) {
      setFlowNotice(safeMessage(cause));
      setFlowError(true);
    }
  }

  async function update(id, status) {
    setBusy(id);
    setMessage('');
    setFlowNotice('');
    setFlowError(false);
    try {
      await request(`/visits/${id}/status`, token, {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      });

      if (status === 'APPROVED' && canCreateQueueAndPass) {
        const visit = visits.find((item) => item._id === id);
        let queueAdded = false;
        try {
          if (!visit) throw new Error('Visit details are unavailable. Refresh and try again.');
          const visitorId = typeof visit.visitorId === 'object' ? visit.visitorId?._id : visit.visitorId;
          if (!visitorId) throw new Error('The visitor record is missing from this visit.');

          const scheduledAt = new Date(visit.visitDate);
          if (Number.isNaN(scheduledAt.getTime())) throw new Error('This visit has no valid scheduled time.');

          const queueResult = await request('/queues', token, {
            method: 'POST',
            body: JSON.stringify({
              visitId: visit._id,
              visitorId,
              serviceType: visit.purpose || 'Reception',
              priority: 'NORMAL',
            }),
          });
          queueAdded = true;

          const validFrom = new Date(Math.max(scheduledAt.getTime(), Date.now()));
          const validUntil = new Date(validFrom.getTime() + 4 * 60 * 60 * 1000);
          const passResult = await request('/passes', token, {
            method: 'POST',
            body: JSON.stringify({
              visitId: visit._id,
              validFrom: validFrom.toISOString(),
              validUntil: validUntil.toISOString(),
            }),
          });

          setIssuedPass({ ...passResult, visit, queue: queueResult.queue });
          flash('Visit approved, added to the queue, and QR pass generated.');
        } catch (cause) {
          const completed = queueAdded ? 'The visit was approved and added to the queue' : 'The visit was approved';
          const failedStep = queueAdded ? 'QR pass generation' : 'queue setup';
          setFlowNotice(`${completed}, but ${failedStep} failed: ${safeMessage(cause)}`);
          setFlowError(true);
          flash(`Visit approved. ${queueAdded ? 'Pass' : 'Queue and pass'} needs follow-up.`);
          reload(true);
          return;
        }
      } else if (status === 'APPROVED') {
        setFlowNotice('Visit approved. An administrator or staff member must add it to the queue and generate the QR pass.');
        flash('Visit approved. Staff follow-up is required for queue and pass setup.');
      } else {
        flash(`Visit ${status.toLowerCase()}.`);
      }
      reload(true);
    } catch (cause) {
      setMessage(safeMessage(cause));
    } finally {
      setBusy('');
    }
  }

  async function create(event) {
    event.preventDefault();
    setMessage('');
    setBusy('create');
    try {
      await request('/visits', token, {
        method: 'POST',
        body: JSON.stringify({
          visitor: {
            fullName: form.visitorName,
            phone: form.visitorPhone,
            email: form.visitorEmail,
          },
          ...(isHost ? {} : { hostId: form.hostId }),
          purpose: form.purpose,
          visitDate: new Date(form.visitDate).toISOString(),
        }),
      });
      setShowForm(false);
      setForm({ visitorName: '', visitorPhone: '', visitorEmail: '', hostId: '', purpose: '', visitDate: '' });
      flash('Visit request created.');
      reload(true);
    } catch (cause) {
      setMessage(safeMessage(cause));
    } finally {
      setBusy('');
    }
  }

  return <>
    {flowNotice && <div className={`alert ${flowError ? 'error' : 'info'}`} role={flowError ? 'alert' : 'status'}>{flowNotice}</div>}
    {issuedPass?.pass && (
      <section className="panel auto-pass-card" role="status" aria-live="polite">
        {issuedPass.qrCodeImage && <img src={issuedPass.qrCodeImage} alt={`QR code for pass ${issuedPass.pass.passCode}`}/>}
        <div className="auto-pass-copy">
          <span className="eyebrow">QUEUE AND PASS READY</span>
          <h2>{personName(issuedPass.visit.visitorId, 'Visitor')}</h2>
          <p>{issuedPass.visit.purpose} · Queue #{String(issuedPass.queue?.queueNumber || '').padStart(3, '0')}</p>
          <code>{issuedPass.pass.passCode}</code>
          <small>Valid {formatDateTime(issuedPass.pass.validFrom)} to {formatDateTime(issuedPass.pass.validUntil)}</small>
        </div>
        <div className="auto-pass-actions">
          <button type="button" className="button light" onClick={saveIssuedPassPdf}>Download pass PDF</button>
          <button type="button" className="text-button" onClick={() => navigator.clipboard?.writeText(issuedPass.pass.passCode)}>Copy code</button>
        </div>
      </section>
    )}
    <div className="toolbar">
      <div className="filter-tabs">
        {['ALL', 'PENDING', 'APPROVED', 'REJECTED', 'CANCELLED', 'COMPLETED'].map((status) => (
          <button className={filter === status ? 'selected' : ''} onClick={() => setFilter(status)} key={status}>
            {status === 'ALL' ? 'All visits' : titleCase(status)}
            <span>{status === 'ALL' ? visits.length : visits.filter((visit) => visit.status === status).length}</span>
          </button>
        ))}
      </div>
      <Button onClick={() => setShowForm(!showForm)}>＋ New visit</Button>
    </div>
    {showForm && (
      <form className="panel form-panel" onSubmit={create}>
        <div className="panel-heading">
          <div><h2>Create visit request</h2><p>Enter the guest and appointment details.</p></div>
          <button type="button" className="close-button" onClick={() => setShowForm(false)}>×</button>
        </div>
        <div className="form-grid">
          <Field label="Visitor name" required value={form.visitorName} onChange={(event) => setForm({ ...form, visitorName: event.target.value })}/>
          <Field label="Visitor phone" type="tel" required value={form.visitorPhone} onChange={(event) => setForm({ ...form, visitorPhone: event.target.value })}/>
          <Field label="Visitor email (optional)" type="email" value={form.visitorEmail} onChange={(event) => setForm({ ...form, visitorEmail: event.target.value })}/>
          {isHost
            ? <div className="field"><span>HOST</span><strong>{user.name || 'Your signed-in account'} (you)</strong></div>
            : <OrganizationRecordSelect kind="host" token={token} value={form.hostId} onChange={(hostId) => setForm({ ...form, hostId })} required/>}
          <PurposeField value={form.purpose} onChange={(event) => setForm({ ...form, purpose: event.target.value })}/>
          <Field label="Visit date & time" type="datetime-local" required value={form.visitDate} onChange={(event) => setForm({ ...form, visitDate: event.target.value })}/>
        </div>
        {message && <div className="alert error" role="alert">{message}</div>}
        <div className="form-actions">
          <span className="muted small">
            {isHost
              ? 'Your account is automatically set as the host; the guest is added to your organization.'
              : 'The guest is added to your organization and the selected employee is assigned as host.'}
          </span>
          <Button disabled={busy === 'create'}>{busy === 'create' ? 'Creating…' : 'Create request →'}</Button>
        </div>
      </form>
    )}
    <section className="panel full-panel">
      <div className="panel-heading">
        <div><h2>Visit records</h2><p>{filtered.length} {filtered.length === 1 ? 'record' : 'records'} in this view · Up to 100 recent records.</p></div>
        <span className="table-meta"><i className="live-dot"/> Refreshed automatically</span>
      </div>
      {filtered.length ? (
        <div className="table-wrap">
          <table>
            <thead><tr><th>VISITOR</th><th>HOST</th><th>PURPOSE</th><th>DATE</th><th>STATUS</th><th>ACTIONS</th></tr></thead>
            <tbody>{filtered.map((visit) => (
              <tr key={visit._id}>
                <td>{personName(visit.visitorId, 'Visitor')}</td>
                <td>{personName(visit.hostId, 'Host')}</td>
                <td>{visit.purpose || '—'}</td>
                <td>{formatDate(visit.visitDate)}</td>
                <td><Badge>{visit.status}</Badge></td>
                <td><div className="row-actions">
                  {visit.status === 'PENDING' && <>
                    <Button variant="tiny" disabled={busy === visit._id} onClick={() => update(visit._id, 'APPROVED')}>Approve</Button>
                    <Button variant="tiny-muted" disabled={busy === visit._id} onClick={() => update(visit._id, 'REJECTED')}>Decline</Button>
                  </>}
                  {visit.status === 'APPROVED' && <span className="muted small">Ready for arrival</span>}
                </div></td>
              </tr>
            ))}</tbody>
          </table>
        </div>
      ) : <Empty title={loading ? 'Loading visits…' : 'No visits in this view'} note="When visitors are scheduled, their details will appear here."/>}
    </section>
  </>;
}

function Queue({ queues, visits, token, reload, flash, loading }) {
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');
  const groups = [['WAITING','Waiting'],['CALLED','Called'],['IN_PROGRESS','In service'],['COMPLETED','Completed'],['CANCELLED','Cancelled']];

  async function transition(queue, status) {
    setBusy(queue._id);
    setError('');
    try {
      await request(`/queues/${queue._id}/status`, token, { method: 'PATCH', body: JSON.stringify({ status }) });
      flash(`Queue status updated to ${titleCase(status)}.`);
      reload(true);
    } catch (cause) {
      setError(cause.message);
    } finally {
      setBusy('');
    }
  }

  return <>
    <QueueAdd visits={visits} queues={queues} token={token} refresh={() => reload(true)} flash={flash}/>
    <div className="queue-banner"><div><div className="eyebrow">ORGANIZATION QUEUE</div><h2>{queues.filter((queue) => queue.status === 'WAITING').length} <span>visitors waiting</span></h2><p>Queue status is refreshed every 30 seconds.</p></div><div className="banner-clock">◷ <span>Live</span><i/></div></div>
    {error && <div className="alert error" role="alert">{error}</div>}
    <div className="kanban">{groups.map(([status, label]) => {
      const entries = queues.filter((queue) => queue.status === status);
      return <section className="queue-column" key={status}>
        <div className="column-heading"><span className={`column-dot ${status.toLowerCase()}`}/><b>{label}</b><span className="column-count">{entries.length}</span></div>
        {entries.length ? entries.map((queue) => <article className="queue-card" key={queue._id}>
          <div className="queue-card-top"><span className="queue-number">#{String(queue.queueNumber).padStart(3, '0')}</span><Badge>{queue.priority}</Badge></div>
          <h3>Visitor · {shortId(queue.visitorId)}</h3><p>{queue.serviceType || 'Service'}</p>
          <div className="queue-card-meta"><span>Visit · {shortId(queue.visitId)}</span><span>{formatTime(queue.joinedAt)}</span></div>
          {status === 'WAITING' && <Button variant="queue-action" disabled={busy === queue._id} onClick={() => transition(queue, 'CALLED')}>Call next <span>→</span></Button>}
          {status === 'CALLED' && <Button variant="queue-action" disabled={busy === queue._id} onClick={() => transition(queue, 'IN_PROGRESS')}>Start service <span>→</span></Button>}
          {status === 'IN_PROGRESS' && <Button variant="queue-action done" disabled={busy === queue._id} onClick={() => transition(queue, 'COMPLETED')}>Complete <span>✓</span></Button>}
        </article>) : <div className="column-empty">{loading ? 'Loading…' : 'No entries'}</div>}
      </section>;
    })}</div>
  </>;
}

function Desk({ checkIns, visits, token, reload, flash, loading }) {
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');
  const [selectedVisit, setSelectedVisit] = useState('');
  const approvedVisits = visits.filter((visit) => visit.status === 'APPROVED');

  async function checkIn(event) {
    event.preventDefault();
    if (!selectedVisit) return;
    setBusy('check-in');
    setError('');
    try {
      await request('/checkins', token, { method: 'POST', body: JSON.stringify({
        visitId: selectedVisit,
      }) });
      flash('Visitor checked in successfully.');
      setSelectedVisit('');
      reload(true);
    } catch (cause) {
      setError(cause.message);
    } finally {
      setBusy('');
    }
  }

  async function checkout(id) {
    setBusy(id);
    setError('');
    try {
      await request(`/checkouts/${id}`, token, { method: 'PATCH' });
      flash('Visitor checked out successfully.');
      reload(true);
    } catch (cause) {
      setError(cause.message);
    } finally {
      setBusy('');
    }
  }

  return <>
    <div className="desk-summary"><div className="desk-summary-icon">⌂</div><div><b>{checkIns.length} <span>visitors on site</span></b><p>Active check-ins at your organization</p></div><span className="inside-pill"><i/> Live</span></div>
    {error && <div className="alert error" role="alert">{error}</div>}
    <section className="panel checkin-panel">
      <div className="panel-heading"><div><h2>Check in an approved visit</h2><p>Only visits with approved status can be checked in.</p></div></div>
      {approvedVisits.length ? <form className="checkin-form" onSubmit={checkIn}>
        <label className="field"><span>APPROVED VISIT</span><select required value={selectedVisit} onChange={(event) => setSelectedVisit(event.target.value)}><option value="">Select a visit</option>{approvedVisits.map((visit) => <option key={visit._id} value={visit._id}>{visit.purpose} · {personName(visit.visitorId, 'Visitor')} · {formatDate(visit.visitDate)}</option>)}</select></label>
        <button className="button primary" disabled={busy === 'check-in' || !selectedVisit}>{busy === 'check-in' ? 'Checking in…' : 'Check in visitor →'}</button>
      </form> : <p className="muted small">No approved visits are available to check in.</p>}
    </section>
    <section className="panel full-panel">
      <div className="panel-heading"><div><h2>Active check-ins</h2><p>Backend records include visitor and visit IDs, not populated names.</p></div><span className="table-meta"><i className="live-dot"/> Live status</span></div>
      {checkIns.length ? <div className="table-wrap"><table><thead><tr><th>VISITOR</th><th>VISIT PURPOSE</th><th>CHECKED IN</th><th>DURATION</th><th>STATUS</th><th/></tr></thead><tbody>{checkIns.map((checkIn) => <tr key={checkIn._id}><td>{personName(checkIn.visitorId, 'Visitor')}</td><td>{personName(checkIn.visitId, 'Visit')}</td><td>{formatTime(checkIn.checkInTime)}</td><td>{duration(checkIn.checkInTime)}</td><td><Badge>CHECKED_IN</Badge></td><td><Button variant="tiny-muted" disabled={busy === checkIn._id} onClick={() => checkout(checkIn._id)}>{busy === checkIn._id ? '…' : 'Check out'}</Button></td></tr>)}</tbody></table></div> : <Empty title={loading ? 'Loading check-ins…' : 'No active visitors'} note="Newly checked-in visitors will appear here."/>}
    </section>
  </>;
}

function Verify({ token, flash }) {
  const [code, setCode] = useState('');
  const [faceImage, setFaceImage] = useState(null);
  const [idDocument, setIdDocument] = useState(null);
  const [consentConfirmed, setConsentConfirmed] = useState(false);
  const [fileInputKey, setFileInputKey] = useState(0);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState(null);
  const [error, setError] = useState('');
  const [passes, setPasses] = useState([]);
  const [passesLoading, setPassesLoading] = useState(true);
  const [passesError, setPassesError] = useState('');

  async function loadPasses() {
    setPassesLoading(true);
    setPassesError('');
    try {
      const data = await request('/passes', token);
      setPasses(data.passes || []);
    } catch (cause) {
      setPassesError(safeMessage(cause));
    } finally {
      setPassesLoading(false);
    }
  }

  useEffect(() => { loadPasses(); }, [token]);

  async function submit(event) {
    event.preventDefault();
    if (!faceImage || !idDocument || !consentConfirmed) {
      setError('Add the visitor face image and ID document, then confirm consent.');
      return;
    }
    setBusy(true);
    setError('');
    setResult(null);
    try {
      const body = new FormData();
      body.append('passCode', code.trim().toUpperCase());
      body.append('face', faceImage);
      body.append('idDocument', idDocument);
      body.append('consentConfirmed', 'true');
      const response = await request('/pass-verification/complete', token, {
        method: 'POST',
        body,
      });
      setResult(response);
      flash(response.message || 'Pass verified and visitor checked in.');
      setFaceImage(null);
      setIdDocument(null);
      setConsentConfirmed(false);
      setFileInputKey((key) => key + 1);
      await loadPasses();
    } catch (cause) {
      setError(safeMessage(cause));
    } finally {
      setBusy(false);
    }
  }

  return <>
    <div className="verify-layout">
      <section className="verify-card">
        <div className="verify-illustration"><div className="scan-frame"><i/><b>▧</b></div><span className="scan-spark spark-one">✳</span><span className="scan-spark spark-two">✦</span></div>
        <div className="eyebrow">SECURE ARRIVAL</div>
        <h2>Verify a visitor pass</h2>
        <p>Verify the pass and match the visitor’s enrolled face. Their ID document is saved only after both checks succeed.</p>
        <form onSubmit={submit}>
          <label className="field"><span>PASS CODE</span><div className="code-input"><span>SP-</span><input value={code.replace(/^SP-/i,'')} onChange={event=>setCode(`SP-${event.target.value}`)} placeholder="A1B2C3D4E5F6" required/><button type="button" onClick={()=>{navigator.clipboard?.readText().then(text=>setCode(text.trim())).catch(()=>{});}} title="Paste code">▣</button></div></label>
          <label className="field"><span>VISITOR FACE IMAGE</span><input key={`face-${fileInputKey}`} type="file" accept="image/jpeg,image/png" capture="user" required onChange={event=>setFaceImage(event.target.files?.[0] || null)}/><small>JPG/PNG, up to 5 MB. The visitor must have a consented face enrollment.</small></label>
          <label className="field"><span>VISITOR ID DOCUMENT</span><input key={`document-${fileInputKey}`} type="file" accept=".pdf,.jpg,.jpeg,.png,.docx,application/pdf,image/jpeg,image/png,application/vnd.openxmlformats-officedocument.wordprocessingml.document" required onChange={event=>setIdDocument(event.target.files?.[0] || null)}/><small>PDF, JPG, PNG, or DOCX, up to 10 MB.</small></label>
          <label className="face-consent"><input type="checkbox" checked={consentConfirmed} onChange={event=>setConsentConfirmed(event.target.checked)}/><span>I confirm the visitor consents to face matching and saving this ID document to their organization record.</span></label>
          <Button disabled={busy||!code.trim()||!faceImage||!idDocument||!consentConfirmed}>{busy?'Checking face and pass…':'Verify, save ID & check in'} <span>→</span></Button>
        </form>
        {error&&<div className="alert error" role="alert">{error}</div>}
        {result&&<div className="verify-success"><span>✓</span><div><b>Pass verified</b><small>{result.message||'Visitor checked in successfully.'}</small></div></div>}
      </section>
      <aside className="verify-side"><div className="side-lock">⌑</div><h3>Verify before saving.</h3><p>The ID document is saved to the visitor record only after the pass is valid and the uploaded face matches the enrolled face.</p><div className="side-divider"/><div className="side-detail"><span>01</span><div><b>Match the face</b><small>Visitor must have an enrolled face image.</small></div></div><div className="side-detail"><span>02</span><div><b>Verify the pass</b><small>Only an active pass within its time window is accepted.</small></div></div><div className="side-detail"><span>03</span><div><b>Save and check in</b><small>ID document and verification record are stored for this organization.</small></div></div></aside>
    </div>
    <section className="panel full-panel verification-pass-list">
      <div className="panel-heading"><div><h2>Recently generated passes</h2><p>Passes created for visits in your organization. Select a code to verify it.</p></div><button className="text-button" type="button" onClick={loadPasses} disabled={passesLoading}>Refresh</button></div>
      {passesError && <div className="alert error" role="alert">{passesError}</div>}
      {passesLoading ? <Empty title="Loading passes…" note="Fetching recently generated passes."/> : passes.length ? <div className="table-wrap"><table><thead><tr><th>PASS CODE</th><th>VISITOR</th><th>PURPOSE</th><th>VALID UNTIL</th><th>STATUS</th><th/></tr></thead><tbody>{passes.map((pass) => <tr key={pass._id}><td><b className="pass-code-cell">{pass.passCode}</b></td><td>{personName(pass.visitorId, 'Visitor')}</td><td>{pass.visitId?.purpose || 'Visitor entry'}</td><td>{formatDateTime(pass.validUntil)}</td><td><Badge>{pass.status}</Badge></td><td><button className="button tiny-muted" type="button" onClick={() => {setCode(pass.passCode);setError('');setResult(null);}}>Use code</button></td></tr>)}</tbody></table></div> : <Empty title="No passes generated yet" note="Create a pass from the Passes page. It will appear here for quick verification."/>}
    </section>
  </>;
}

function formatDate(value){if(!value)return '—';const d=new Date(value);return Number.isNaN(d.getTime())?'—':new Intl.DateTimeFormat('en',{month:'short',day:'numeric',year:'numeric'}).format(d)}
function formatTime(value){if(!value)return '—';const d=new Date(value);return Number.isNaN(d.getTime())?'—':new Intl.DateTimeFormat('en',{hour:'numeric',minute:'2-digit'}).format(d)}
function formatDateTime(value){if(!value)return 'Not set';const d=new Date(value);return Number.isNaN(d.getTime())?'Not set':new Intl.DateTimeFormat('en',{month:'short',day:'numeric',year:'numeric',hour:'numeric',minute:'2-digit'}).format(d)}
function duration(value){if(!value)return '—';const minutes=Math.max(0,Math.floor((Date.now()-new Date(value).getTime())/60000));return minutes<60?`${minutes} min`: `${Math.floor(minutes/60)}h ${minutes%60}m`}
function safeMessage(error) { return error instanceof Error ? error.message : 'A request failed. Refresh to try again.'; }
function recordId(value) { if(typeof value==='string')return value; if(value&&typeof value==='object'&&'_id' in value)return String(value._id); return ''; }
function personName(value, fallback) {
  if (!value || typeof value !== 'object') return fallback;
  if ('fullName' in value) return value.fullName;
  if ('name' in value) return value.name;
  if ('purpose' in value) return value.purpose;
  return fallback;
}
function shortId(value) { const id=recordId(value); return id?id.slice(-8).toUpperCase():'—'; }
function titleCase(value){return value.toLowerCase().replaceAll('_',' ').replace(/\b\w/g,c=>c.toUpperCase())}

export default App;
