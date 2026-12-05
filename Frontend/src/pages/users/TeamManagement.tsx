import { useEffect, useState, type FormEvent } from 'react';
import { api } from '../../services/api';

interface CreatedUser {
  id?: string;
  _id?: string;
  name: string;
  email: string;
  phone: string;
  role: string;
  organizationId: string;
}

interface TeamManagementProps {
  token: string;
  flash: (message: string) => void;
}

const initialForm = { name: '', email: '', phone: '', password: '', role: 'STAFF' };

export default function TeamManagement({ token, flash }: TeamManagementProps) {
  const [form, setForm] = useState(initialForm);
  const [created, setCreated] = useState<CreatedUser | null>(null);
  const [users, setUsers] = useState<CreatedUser[]>([]);
  const [search, setSearch] = useState('');
  const [refresh, setRefresh] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [listError, setListError] = useState('');

  useEffect(() => {
    let active = true;
    const timer = window.setTimeout(async () => {
      setListError('');
      try {
        const result = await api<{ users: CreatedUser[] }>(
          `/users?search=${encodeURIComponent(search)}`,
          token,
        );
        if (active) setUsers(result.users);
      } catch (cause) {
        if (active) {
          setListError(cause instanceof Error ? cause.message : 'Could not load team members.');
        }
      }
    }, 200);

    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [refresh, search, token]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError('');
    setCreated(null);
    try {
      const result = await api<{ user: CreatedUser }>('/users', token, {
        method: 'POST',
        body: JSON.stringify(form),
      });
      setCreated(result.user);
      setForm(initialForm);
      setRefresh((current) => current + 1);
      flash('Team member created.');
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not create team member.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="team-page">
      <section className="panel team-intro">
        <span className="eyebrow">ORGANIZATION ACCESS</span>
        <h2>Add a team member</h2>
        <p>Create a staff, host, security, or resident account and search your organization’s current team.</p>
      </section>
      <div className="team-grid">
        <section className="panel">
          <div className="panel-heading"><div><h2>New account</h2><p>Credentials and access role</p></div></div>
          {error && <div className="alert error" role="alert">{error}</div>}
          <form onSubmit={submit}>
            <label className="field"><span>FULL NAME</span><input required autoComplete="name" value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} placeholder="Team member name"/></label>
            <label className="field"><span>WORK EMAIL</span><input required type="email" autoComplete="email" value={form.email} onChange={(event) => setForm({ ...form, email: event.target.value })} placeholder="name@organization.com"/></label>
            <label className="field"><span>PHONE</span><input required type="tel" autoComplete="tel" value={form.phone} onChange={(event) => setForm({ ...form, phone: event.target.value })} placeholder="Contact number"/></label>
            <label className="field"><span>TEMPORARY PASSWORD</span><input required type="password" autoComplete="new-password" minLength={8} value={form.password} onChange={(event) => setForm({ ...form, password: event.target.value })} placeholder="At least 8 characters"/></label>
            <label className="field"><span>ROLE</span><select value={form.role} onChange={(event) => setForm({ ...form, role: event.target.value })}><option value="STAFF">Staff</option><option value="HOST">Host</option><option value="SECURITY">Security</option><option value="RESIDENT">Resident (no app routes yet)</option></select></label>
            <div className="team-submit"><span>Account is created in the signed-in organization.</span><button className="button primary" disabled={busy}>{busy ? 'Creating…' : 'Create account →'}</button></div>
          </form>
        </section>
        <aside className="panel team-result">
          <div className="team-result-icon">＋</div>
          {created ? <>
            <span className="eyebrow">ACCOUNT CREATED</span><h2>{created.name}</h2><p>{created.email}</p>
            <div className="team-role">{created.role}</div>
          </> : <>
            <span className="eyebrow">ROLE ACCESS</span><h2>Use the role that fits their work.</h2>
            <div className="team-role-guide"><b>Staff</b><span>Visits, visitors, queues, passes, dashboard and face enrollment.</span></div>
            <div className="team-role-guide"><b>Host</b><span>Visits, visitor registration and face enrollment.</span></div>
            <div className="team-role-guide"><b>Security</b><span>Front desk, check-ins, checkout and pass verification.</span></div>
            <div className="team-role-guide"><b>Resident</b><span>The backend accepts this role but currently grants it no visitor-management routes.</span></div>
          </>}
        </aside>
      </div>
      <section className="panel full-panel">
        <div className="panel-heading">
          <div>
            <h2>Organization team</h2>
            <p>Search team members by name or work email.</p>
          </div>
          <span className="table-meta">{users.length} shown · Up to 50 matches</span>
        </div>
        <label className="field">
          <span>SEARCH TEAM</span>
          <input
            type="search"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search by name or email"
          />
        </label>
        {listError && <div className="alert error" role="alert">{listError}</div>}
        {!listError && users.length > 0 && (
          <div className="table-wrap">
            <table>
              <thead><tr><th>NAME</th><th>WORK EMAIL</th><th>ROLE</th></tr></thead>
              <tbody>
                {users.map((user) => (
                  <tr key={user.id || user._id}>
                    <td>{user.name}</td>
                    <td>{user.email}</td>
                    <td>{user.role}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {!listError && !users.length && (
          <div className="empty">
            <b>{search ? 'No matching team members' : 'No team members found'}</b>
            <span>{search ? 'Try another name or email.' : 'Create an account to add a team member.'}</span>
          </div>
        )}
      </section>
    </div>
  );
}
