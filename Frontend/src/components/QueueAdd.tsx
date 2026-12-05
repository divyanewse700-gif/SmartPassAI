import { useState } from 'react';
import { api } from '../services/api';

export default function QueueAdd({ visits, queues, token, refresh, flash }) {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [form, setForm] = useState({ visitId: '', serviceType: 'Reception', priority: 'NORMAL' });
  const approvedVisits = visits.filter(item => item.status === 'APPROVED');
  const queuedVisitIds = new Set(queues.map(item => recordId(item.visitId)));
  const approved = approvedVisits.filter(item => !queuedVisitIds.has(item._id));
  const availabilityNote = approved.length
    ? `${approved.length} approved visits available`
    : approvedVisits.length
      ? 'All approved visits are already in the queue.'
      : 'Approve a visit before adding it to the queue.';
  async function submit(event) {
    event.preventDefault(); setBusy(true); setError('');
    try {
      const visit = approved.find(item => item._id === form.visitId);
      if (!visit) throw new Error('Select an approved visit.');
      await api('/queues', token, { method: 'POST', body: JSON.stringify({ ...form, visitorId: recordId(visit.visitorId) }) });
      setForm({ visitId: '', serviceType: 'Reception', priority: 'NORMAL' });
      setOpen(false); flash('Approved visit added to the queue.'); refresh();
    } catch (err) { setError(err.message); } finally { setBusy(false); }
  }
  return <section className="panel queue-create"><div className="panel-heading"><div><h2>Add an approved visit to the queue</h2><p>Queue entries can only be created for visits with approved status.</p></div><button className="button light" onClick={() => setOpen(!open)}>{open ? 'Close' : '＋ Add to queue'}</button></div>
    {open && <form className="queue-create-form" onSubmit={submit}>{error && <div className="alert error span-all">{error}</div>}
      <label className="field"><span>Approved visit</span><select required value={form.visitId} onChange={event => setForm({ ...form, visitId: event.target.value })}><option value="">Select a visit</option>{approved.map(item => <option value={item._id} key={item._id}>{item.purpose} · {personName(item.visitorId)} · {formatDate(item.visitDate)}</option>)}</select></label>
      <label className="field"><span>Service type</span><input required value={form.serviceType} onChange={event => setForm({ ...form, serviceType: event.target.value })}/></label>
      <label className="field"><span>Priority</span><select value={form.priority} onChange={event => setForm({ ...form, priority: event.target.value })}><option value="NORMAL">Normal</option><option value="PRIORITY">Priority</option><option value="EMERGENCY">Emergency</option></select></label>
      <div className="queue-add-footer"><span>{availabilityNote}</span><button className="button primary" disabled={busy || !approved.length}>{busy ? 'Adding…' : 'Add to queue'}</button></div>
    </form>}
  </section>;
}

function recordId(value) {
  if (typeof value === 'string') return value;
  return value && typeof value === 'object' && '_id' in value ? String(value._id) : '';
}

function personName(value) {
  return value && typeof value === 'object' && 'fullName' in value ? value.fullName : 'Visitor';
}

function formatDate(value) {
  if (!value) return '—';
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? '—' : new Intl.DateTimeFormat('en', { month: 'short', day: 'numeric' }).format(date);
}
