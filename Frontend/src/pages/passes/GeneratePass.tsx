import { useState, type FormEvent } from 'react';
import { api } from '../../services/api';
import { downloadVisitorPassPdf } from '../../utils/passPdf';

interface VisitorSummary {
  fullName?: string;
}

interface VisitSummary {
  _id: string;
  purpose: string;
  visitDate: string;
  visitorId?: string | VisitorSummary;
  status: string;
}

interface PassRecord {
  passCode: string;
  status: string;
  validFrom: string;
  validUntil: string;
}

interface CreatedPassResponse {
  pass: PassRecord;
  qrCodeImage?: string;
}

interface PassesProps {
  visits: VisitSummary[];
  token: string;
  flash: (message: string) => void;
}

export default function Passes({ visits, token, flash }: PassesProps) {
  const approved = visits.filter((visit) => visit.status === 'APPROVED');
  const [form, setForm] = useState({ visitId: '', validFrom: '', validUntil: '' });
  const [created, setCreated] = useState<CreatedPassResponse | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const selectedVisit = approved.find((visit) => visit._id === form.visitId);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError('');
    setCreated(null);

    if (new Date(form.validUntil) <= new Date(form.validFrom)) {
      setError('Pass expiry must be later than its start time.');
      return;
    }

    setBusy(true);
    try {
      const data = await api<CreatedPassResponse>('/passes', token, {
        method: 'POST',
        body: JSON.stringify({
          ...form,
          validFrom: new Date(form.validFrom).toISOString(),
          validUntil: new Date(form.validUntil).toISOString(),
        }),
      });
      setCreated(data);
      flash('Pass generated.');
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not generate the pass.');
    } finally {
      setBusy(false);
    }
  }

  async function copyPassCode() {
    const passCode = created?.pass?.passCode;
    if (!passCode) return;
    try {
      await navigator.clipboard.writeText(passCode);
      flash('Pass code copied.');
    } catch {
      setError('Could not copy the pass code. Select and copy it instead.');
    }
  }

  async function savePassPdf() {
    if (!created?.pass) return;
    setError('');
    try {
      await downloadVisitorPassPdf({
        qrCodeImage: created.qrCodeImage || '',
        passCode: created.pass.passCode,
        visitorName: personName(selectedVisit?.visitorId),
        purpose: selectedVisit?.purpose || 'Visitor entry',
        validFrom: created.pass.validFrom,
        validUntil: created.pass.validUntil,
      });
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not download the pass PDF.');
    }
  }

  return (
    <div className="pass-grid">
      <section className="panel">
        <div className="panel-heading">
          <div>
            <h2>Generate visitor pass</h2>
            <p>Issue a time-limited QR pass after a visit has been approved.</p>
          </div>
        </div>
        {error && <div className="alert error" role="alert">{error}</div>}
        {!approved.length && (
          <div className="alert info" role="status">
            There are no approved visits available. Approve a visit request first.
          </div>
        )}
        <form className="pass-form" onSubmit={submit}>
          <label className="field">
            <span>Approved visit</span>
            <select required value={form.visitId} onChange={(event) => setForm({ ...form, visitId: event.target.value })}>
              <option value="">Select an approved visit</option>
              {approved.map((visit) => (
                <option key={visit._id} value={visit._id}>
                  {visit.purpose} · {personName(visit.visitorId)} · {formatDate(visit.visitDate)}
                </option>
              ))}
            </select>
          </label>
          <label className="field">
            <span>Valid from</span>
            <input type="datetime-local" required value={form.validFrom} onChange={(event) => setForm({ ...form, validFrom: event.target.value })}/>
          </label>
          <label className="field">
            <span>Valid until</span>
            <input type="datetime-local" required value={form.validUntil} onChange={(event) => setForm({ ...form, validUntil: event.target.value })}/>
          </label>
          <button className="button primary" disabled={busy || !approved.length}>
            {busy ? 'Generating…' : 'Generate pass'}
          </button>
        </form>
      </section>

      <aside className="panel pass-result" aria-live="polite">
        <div className="eyebrow">PASS PREVIEW</div>
        {created?.pass ? (
          <div className="issued-pass">
            <div className="issued-pass-heading">
              <div>
                <span className="pass-label">UNIQUE PASS CODE</span>
                <h2 className="issued-pass-code">{created.pass.passCode}</h2>
              </div>
              <span className={`badge ${created.pass.status.toLowerCase()}`}>{titleCase(created.pass.status)}</span>
            </div>
            {created.qrCodeImage && <img src={created.qrCodeImage} alt={`QR code for pass ${created.pass.passCode}`}/>}
            <div className="pass-details">
              <div><span>Visitor</span><b>{personName(selectedVisit?.visitorId)}</b></div>
              <div><span>Visit purpose</span><b>{selectedVisit?.purpose || 'Visitor entry'}</b></div>
              <div><span>Valid from</span><b>{formatDateTime(created.pass.validFrom)}</b></div>
              <div><span>Valid until</span><b>{formatDateTime(created.pass.validUntil)}</b></div>
            </div>
            <p className="pass-help">Show this QR code at reception. Security verifies it against the visit and time window.</p>
            <div className="pass-actions">
              <button type="button" className="button light" onClick={copyPassCode}>Copy pass code</button>
              <button type="button" className="button light" onClick={savePassPdf} disabled={!created.qrCodeImage}>Download pass PDF</button>
            </div>
          </div>
        ) : (
          <>
            <div className="qr-placeholder">QR</div>
            <h2>QR code appears here</h2>
            <p>The backend creates a unique pass code and QR image after successful generation.</p>
          </>
        )}
      </aside>
    </div>
  );
}

function personName(value?: string | VisitorSummary) {
  return value && typeof value === 'object' ? value.fullName || 'Visitor' : 'Visitor';
}

function titleCase(value: string) {
  return value.toLowerCase().replaceAll('_', ' ').replace(/\b\w/g, (letter) => letter.toUpperCase());
}

function formatDate(value?: string) {
  if (!value) return 'Not set';
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? 'Not set' : new Intl.DateTimeFormat('en', { month: 'short', day: 'numeric', year: 'numeric' }).format(date);
}

function formatDateTime(value?: string) {
  if (!value) return 'Not set';
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? 'Not set'
    : new Intl.DateTimeFormat('en', { month: 'short', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit' }).format(date);
}
