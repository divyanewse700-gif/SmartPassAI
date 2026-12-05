import { useEffect, useState, type FormEvent, type InputHTMLAttributes } from 'react';
import { api } from '../../services/api';

interface VisitorForm {
  fullName: string;
  phone: string;
  email: string;
  idProofType: string;
  idProofNumber: string;
}

interface VisitorRecord {
  _id: string;
  fullName: string;
  phone: string;
  email?: string;
  idProofType?: string;
}

interface AddVisitorProps {
  token: string;
  flash: (message: string) => void;
}

const initialForm: VisitorForm = {
  fullName: '',
  phone: '',
  email: '',
  idProofType: 'AADHAAR',
  idProofNumber: '',
};

export default function Visitors({ token, flash }: AddVisitorProps) {
  const [form, setForm] = useState(initialForm);
  const [visitor, setVisitor] = useState<VisitorRecord | null>(null);
  const [visitors, setVisitors] = useState<VisitorRecord[]>([]);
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
        const result = await api<{ visitors: VisitorRecord[] }>(
          `/visitors?search=${encodeURIComponent(search)}`,
          token,
        );
        if (active) setVisitors(result.visitors);
      } catch (cause) {
        if (active) {
          setListError(cause instanceof Error ? cause.message : 'Could not load visitors.');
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
    setVisitor(null);
    try {
      const data = await api<{ visitor: VisitorRecord }>('/visitors', token, {
        method: 'POST',
        body: JSON.stringify(form),
      });
      setVisitor(data.visitor);
      setForm(initialForm);
      setRefresh((current) => current + 1);
      flash('Visitor registered.');
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not register visitor.');
    } finally {
      setBusy(false);
    }
  }

  const field = (
    name: keyof VisitorForm,
    label: string,
    props: InputHTMLAttributes<HTMLInputElement> = {},
  ) => (
    <label className="field" key={name}>
      <span>{label}</span>
      <input
        {...props}
        required={props.required}
        value={form[name]}
        onChange={(event) => setForm({ ...form, [name]: event.target.value })}
      />
    </label>
  );

  return (
    <>
      <div className="visitor-create-grid">
        <section className="panel">
          <div className="panel-heading">
            <div>
              <h2>New visitor record</h2>
              <p>Enter the details needed to create a visitor profile.</p>
            </div>
          </div>
          {error && <div className="alert error" role="alert">{error}</div>}
          <form className="form-grid" onSubmit={submit}>
            {field('fullName', 'Full name', {
              placeholder: 'Visitor’s full name',
              autoComplete: 'name',
              required: true,
            })}
            {field('phone', 'Phone', {
              type: 'tel',
              placeholder: 'Contact number',
              autoComplete: 'tel',
              required: true,
            })}
            {field('email', 'Email', {
              type: 'email',
              placeholder: 'name@example.com',
              autoComplete: 'email',
            })}
            <label className="field">
              <span>ID proof type</span>
              <select
                value={form.idProofType}
                onChange={(event) => setForm({ ...form, idProofType: event.target.value })}
              >
                <option value="AADHAAR">Aadhaar</option>
                <option value="PAN">PAN</option>
                <option value="PASSPORT">Passport</option>
                <option value="DRIVING_LICENSE">Driving licence</option>
                <option value="OTHER">Other</option>
              </select>
            </label>
            <div className="span-two">
              {field('idProofNumber', 'ID proof number', { placeholder: 'Document number' })}
            </div>
            <div className="form-actions span-two">
              <span className="muted small">The API requires a name and phone number.</span>
              <button className="button primary" disabled={busy}>
                {busy ? 'Saving…' : 'Save visitor'}
              </button>
            </div>
          </form>
        </section>
        <aside className="panel visitor-result">
          <div className="eyebrow">VISITOR RECORD</div>
          {visitor ? (
            <>
              <h2>Visitor registered</h2>
              <p>{visitor.fullName} · {visitor.phone}</p>
            </>
          ) : (
            <>
              <h2>What happens next?</h2>
              <p>Choose an existing visitor when creating a visit request, or search for their record below.</p>
            </>
          )}
        </aside>
      </div>
      <section className="panel full-panel">
        <div className="panel-heading">
          <div>
            <h2>Organization visitors</h2>
            <p>Search existing visitor records in your organization.</p>
          </div>
          <span className="table-meta">{visitors.length} shown · Up to 50 matches</span>
        </div>
        <label className="field">
          <span>SEARCH VISITORS</span>
          <input
            type="search"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search by visitor name"
          />
        </label>
        {listError && <div className="alert error" role="alert">{listError}</div>}
        {!listError && visitors.length > 0 && (
          <div className="table-wrap">
            <table>
              <thead><tr><th>NAME</th><th>PHONE</th><th>EMAIL</th><th>ID PROOF TYPE</th></tr></thead>
              <tbody>
                {visitors.map((item) => (
                  <tr key={item._id}>
                    <td>{item.fullName}</td>
                    <td>{item.phone}</td>
                    <td>{item.email || '—'}</td>
                    <td>{item.idProofType?.replaceAll('_', ' ') || '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {!listError && !visitors.length && (
          <div className="empty">
            <b>{search ? 'No matching visitors' : 'No visitors yet'}</b>
            <span>{search ? 'Try another name.' : 'Newly registered visitors will appear here.'}</span>
          </div>
        )}
      </section>
    </>
  );
}
