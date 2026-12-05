import { useState, type FormEvent } from 'react';
import { api } from '../../services/api';
import OrganizationRecordSelect from '../../components/OrganizationRecordSelect';

type JourneyStep = 0 | 1 | 2 | 3 | 4 | 5;
type VisitStatus = 'PENDING' | 'APPROVED' | 'REJECTED' | 'CANCELLED' | 'COMPLETED';

interface VisitorRecord {
  _id: string;
}

interface VisitRecord {
  _id: string;
  status: VisitStatus;
}

interface PassRecord {
  passCode: string;
}

interface CheckInRecord {
  _id: string;
}

const steps = ['Visitor', 'Visit request', 'Approval', 'Pass', 'Check-in', 'Checkout'];
const initialVisitor = {
  fullName: '',
  phone: '',
  email: '',
  idProofType: 'AADHAAR',
  idProofNumber: '',
};
const defaultDateTime = (date: Date) => {
  const offset = date.getTimezoneOffset() * 60_000;
  return new Date(date.getTime() - offset).toISOString().slice(0, 16);
};

interface VisitorJourneyProps {
  token: string;
  organizationId?: string;
  flash: (message: string) => void;
}

export default function VisitorJourney({ token, organizationId, flash }: VisitorJourneyProps) {
  const [step, setStep] = useState<JourneyStep>(0);
  const [visitorForm, setVisitorForm] = useState(initialVisitor);
  const [visitForm, setVisitForm] = useState({
    hostId: '',
    purpose: '',
    visitDate: defaultDateTime(new Date(Date.now() + 60 * 60 * 1000)),
  });
  const [validFrom, setValidFrom] = useState(defaultDateTime(new Date()));
  const [validUntil, setValidUntil] = useState(defaultDateTime(new Date(Date.now() + 8 * 60 * 60 * 1000)));
  const [visitor, setVisitor] = useState<VisitorRecord | null>(null);
  const [visit, setVisit] = useState<VisitRecord | null>(null);
  const [pass, setPass] = useState<PassRecord | null>(null);
  const [qrCodeImage, setQrCodeImage] = useState('');
  const [checkIn, setCheckIn] = useState<CheckInRecord | null>(null);
  const [checkedOut, setCheckedOut] = useState(false);
  const [checkingOut, setCheckingOut] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  async function submitVisitor(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError('');
    setNotice('');
    try {
      const result = await api<{ visitor: VisitorRecord }>(`/visitors`, token, {
        method: 'POST',
        body: JSON.stringify({ ...visitorForm, organizationId }),
      });
      setVisitor(result.visitor);
      setStep(1);
      flash('Visitor registered.');
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not register visitor.');
    } finally {
      setBusy(false);
    }
  }

  async function submitVisit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!visitor) return;
    setBusy(true);
    setError('');
    try {
      const result = await api<{ visit: VisitRecord }>('/visits', token, {
        method: 'POST',
        body: JSON.stringify({
          organizationId,
          visitorId: visitor._id,
          hostId: visitForm.hostId,
          purpose: visitForm.purpose,
          visitDate: new Date(visitForm.visitDate).toISOString(),
        }),
      });
      setVisit(result.visit);
      setStep(2);
      flash('Visit request sent for approval.');
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not create visit request.');
    } finally {
      setBusy(false);
    }
  }

  async function refreshApproval() {
    if (!visit) return;
    setBusy(true);
    setError('');
    setNotice('');
    try {
      const result = await api<{ visits: VisitRecord[] }>('/visits', token);
      const updatedVisit = result.visits.find((item) => item._id === visit._id);
      if (!updatedVisit) {
        throw new Error('The visit request was not found. Refresh and try again.');
      }
      setVisit(updatedVisit);
      if (updatedVisit.status === 'APPROVED') {
        setStep(3);
        setNotice('Visit approved. You can now generate a pass.');
      } else if (updatedVisit.status === 'REJECTED' || updatedVisit.status === 'CANCELLED') {
        setNotice(`This visit is ${updatedVisit.status.toLowerCase()}. A pass cannot be generated.`);
      } else {
        setNotice('The host has not approved this visit yet.');
      }
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not refresh visit status.');
    } finally {
      setBusy(false);
    }
  }

  async function createPass(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!visitor || !visit) return;
    if (new Date(validUntil) <= new Date(validFrom)) {
      setError('Pass expiry must be later than its start time.');
      return;
    }
    setBusy(true);
    setError('');
    try {
      const result = await api<{ pass: PassRecord; qrCodeImage: string }>('/passes', token, {
        method: 'POST',
        body: JSON.stringify({
          organizationId,
          visitId: visit._id,
          visitorId: visitor._id,
          validFrom: new Date(validFrom).toISOString(),
          validUntil: new Date(validUntil).toISOString(),
        }),
      });
      setPass(result.pass);
      setQrCodeImage(result.qrCodeImage);
      setStep(4);
      flash('Visitor pass generated.');
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not generate visitor pass.');
    } finally {
      setBusy(false);
    }
  }

  async function verifyPass(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!pass) return;
    setBusy(true);
    setError('');
    try {
      const result = await api<{ checkIn: CheckInRecord }>('/pass-verification', token, {
        method: 'POST',
        body: JSON.stringify({ passCode: pass.passCode }),
      });
      setCheckIn(result.checkIn);
      setStep(5);
      flash('Pass verified and visitor checked in.');
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not verify pass.');
    } finally {
      setBusy(false);
    }
  }

  async function checkoutVisitor() {
    if (!checkIn) return;
    setCheckingOut(true);
    setError('');
    try {
      await api(`/checkouts/${encodeURIComponent(checkIn._id)}`, token, { method: 'PATCH' });
      setCheckIn(null);
      setCheckedOut(true);
      flash('Visitor checked out.');
      setNotice('Visit complete. The visitor has been checked out.');
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not check out visitor.');
    } finally {
      setCheckingOut(false);
    }
  }

  const activeStep = step === 5 && !checkIn ? 5 : step;

  return (
    <div className="space-y-6">
      <section className="rounded-3xl bg-gradient-to-r from-brand-950 to-indigo-800 p-6 text-white shadow-panel sm:p-8">
        <p className="text-xs font-bold uppercase tracking-[0.18em] text-indigo-200">Guided visitor journey</p>
        <h2 className="mt-2 text-3xl font-semibold tracking-tight">From arrival request to safe checkout.</h2>
        <p className="mt-2 max-w-2xl text-sm leading-6 text-indigo-100">Complete each step in order. Passes are only available after the host approves the visit.</p>
      </section>

      <nav aria-label="Visitor journey progress" className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-6">
        <ol className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-6">
          {steps.map((label, index) => {
            const complete = index < activeStep;
            const current = index === activeStep;
            return (
              <li key={label} aria-current={current ? 'step' : undefined} className={`flex items-center gap-2 rounded-xl px-2 py-2 text-xs font-semibold ${
                current ? 'bg-brand-50 text-brand-700' : complete ? 'text-emerald-700' : 'text-slate-400'
              }`}>
                <span className={`grid h-7 w-7 shrink-0 place-items-center rounded-full ${
                  current ? 'bg-brand-600 text-white' : complete ? 'bg-emerald-100 text-emerald-700' : 'bg-slate-100 text-slate-500'
                }`}>{complete ? '✓' : String(index + 1).padStart(2, '0')}</span>
                {label}
              </li>
            );
          })}
        </ol>
      </nav>

      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-7">
        {error && <div role="alert" className="mb-5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">{error}</div>}
        {notice && <div role="status" className="mb-5 rounded-xl border border-sky-200 bg-sky-50 px-4 py-3 text-sm text-sky-800">{notice}</div>}

        {step === 0 && (
          <form onSubmit={submitVisitor}>
            <StepHeading number="01" title="Register the visitor" description="Create the visitor profile before requesting a host visit."/>
            <div className="mt-6 grid gap-4 sm:grid-cols-2">
              <JourneyField label="Full name" required value={visitorForm.fullName} onChange={(value) => setVisitorForm({ ...visitorForm, fullName: value })}/>
              <JourneyField label="Phone number" type="tel" required value={visitorForm.phone} onChange={(value) => setVisitorForm({ ...visitorForm, phone: value })}/>
              <JourneyField label="Email address" type="email" value={visitorForm.email} onChange={(value) => setVisitorForm({ ...visitorForm, email: value })}/>
              <label className="block text-sm font-medium text-slate-700">
                ID proof type
                <select className="mt-2 w-full rounded-xl border border-slate-200 bg-white px-3 py-3 text-sm outline-none focus:border-brand-500 focus:ring-4 focus:ring-brand-100" value={visitorForm.idProofType} onChange={(event) => setVisitorForm({ ...visitorForm, idProofType: event.target.value })}>
                  <option value="AADHAAR">Aadhaar</option>
                  <option value="PAN">PAN</option>
                  <option value="PASSPORT">Passport</option>
                  <option value="DRIVING_LICENSE">Driving licence</option>
                  <option value="OTHER">Other</option>
                </select>
              </label>
              <div className="sm:col-span-2">
                <JourneyField label="ID proof number" value={visitorForm.idProofNumber} onChange={(value) => setVisitorForm({ ...visitorForm, idProofNumber: value })}/>
              </div>
            </div>
            <StepActions busy={busy} label="Save visitor & continue"/>
          </form>
        )}

        {step === 1 && visitor && (
          <form onSubmit={submitVisit}>
            <StepHeading number="02" title="Create a visit request" description="Add the host and appointment details. The host must approve before a pass can be issued."/>
            <div className="mt-6 grid gap-4 sm:grid-cols-2">
              <OrganizationRecordSelect kind="host" token={token} value={visitForm.hostId} onChange={(hostId) => setVisitForm({ ...visitForm, hostId })} required/>
              <JourneyField label="Purpose of visit" required value={visitForm.purpose} onChange={(value) => setVisitForm({ ...visitForm, purpose: value })} placeholder="Meeting, appointment, delivery…"/>
              <div className="sm:col-span-2">
                <JourneyField label="Visit date & time" type="datetime-local" required value={visitForm.visitDate} onChange={(value) => setVisitForm({ ...visitForm, visitDate: value })}/>
              </div>
            </div>
            <div className="mt-5 rounded-xl bg-slate-50 p-4 text-xs text-slate-500">Visitor record: <span className="font-mono text-slate-700">{visitor._id}</span></div>
            <StepActions busy={busy} label="Send approval request"/>
          </form>
        )}

        {step === 2 && visit && (
          <div>
            <StepHeading number="03" title="Wait for host approval" description="The host can approve or reject this request. Refresh to check the latest decision."/>
            <div className="mt-6 flex flex-col gap-4 rounded-2xl border border-amber-200 bg-amber-50 p-5 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <p className="text-sm font-semibold text-amber-900">Current status: {visit.status}</p>
                <p className="mt-1 text-xs text-amber-800">Pass generation is locked until the visit is approved.</p>
              </div>
              <button type="button" disabled={busy} onClick={refreshApproval} className="rounded-xl bg-white px-4 py-2.5 text-sm font-semibold text-amber-900 shadow-sm ring-1 ring-amber-200 hover:bg-amber-100 disabled:opacity-60">
                {busy ? 'Checking…' : 'Refresh approval status'}
              </button>
            </div>
          </div>
        )}

        {step === 3 && visit && (
          <form onSubmit={createPass}>
            <StepHeading number="04" title="Generate a QR pass" description="Set the pass validity window. The backend accepts pass creation only for approved visits."/>
            <div className="mt-6 grid gap-4 sm:grid-cols-2">
              <JourneyField label="Valid from" type="datetime-local" required value={validFrom} onChange={setValidFrom}/>
              <JourneyField label="Valid until" type="datetime-local" required value={validUntil} onChange={setValidUntil}/>
            </div>
            <StepActions busy={busy} label="Generate visitor pass"/>
          </form>
        )}

        {step === 4 && pass && (
          <form onSubmit={verifyPass}>
            <StepHeading number="05" title="Verify pass at the gate" description="Present the generated pass code at reception or security to record check-in."/>
            <div className="mt-6 flex flex-col items-center gap-5 rounded-2xl bg-slate-50 p-5 sm:flex-row">
              {qrCodeImage && <img className="h-36 w-36 rounded-xl bg-white p-2 shadow-sm" src={qrCodeImage} alt="Visitor pass QR code"/>}
              <div className="text-center sm:text-left">
                <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">Pass code</p>
                <p className="mt-2 font-mono text-xl font-bold tracking-wide text-slate-900">{pass.passCode}</p>
                <p className="mt-2 text-xs text-slate-500">Valid from {new Date(validFrom).toLocaleString()} to {new Date(validUntil).toLocaleString()}</p>
              </div>
            </div>
            <StepActions busy={busy} label="Verify pass & check in"/>
          </form>
        )}

        {step === 5 && checkIn && (
          <div>
            <StepHeading number="06" title="Visitor is checked in" description="When the visit is complete, record checkout to close the visit."/>
            <div className="mt-6 flex flex-col gap-4 rounded-2xl border border-emerald-200 bg-emerald-50 p-5 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <p className="text-sm font-semibold text-emerald-900">Entry recorded successfully</p>
                <p className="mt-1 text-xs text-emerald-800">Check-in record: <span className="font-mono">{checkIn._id}</span></p>
              </div>
              <button type="button" disabled={checkingOut} onClick={checkoutVisitor} className="rounded-xl bg-emerald-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-emerald-800 disabled:opacity-60">
                {checkingOut ? 'Checking out…' : 'Check out visitor'}
              </button>
            </div>
          </div>
        )}
        {step === 5 && checkedOut && (
          <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-5">
            <p className="text-sm font-semibold text-emerald-900">Visit complete</p>
            <p className="mt-1 text-xs text-emerald-800">Checkout was recorded successfully. The visitor journey is complete.</p>
          </div>
        )}
      </section>
    </div>
  );
}

function StepHeading({ number, title, description }: { number: string; title: string; description: string }) {
  return (
    <div className="flex items-start gap-4">
      <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-brand-50 text-sm font-bold text-brand-700">{number}</span>
      <div>
        <h3 className="text-xl font-semibold text-slate-900">{title}</h3>
        <p className="mt-1 max-w-2xl text-sm leading-6 text-slate-500">{description}</p>
      </div>
    </div>
  );
}

function JourneyField({
  label,
  value,
  onChange,
  type = 'text',
  placeholder,
  required = false,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  type?: string;
  placeholder?: string;
  required?: boolean;
}) {
  return (
    <label className="block text-sm font-medium text-slate-700">
      {label}
      <input
        className="mt-2 w-full rounded-xl border border-slate-200 bg-white px-3 py-3 text-sm outline-none placeholder:text-slate-400 focus:border-brand-500 focus:ring-4 focus:ring-brand-100"
        type={type}
        placeholder={placeholder}
        required={required}
        value={value}
        onChange={(event) => onChange(event.target.value)}
      />
    </label>
  );
}

function StepActions({ busy, label }: { busy: boolean; label: string }) {
  return (
    <div className="mt-7 flex justify-end border-t border-slate-100 pt-5">
      <button type="submit" disabled={busy} className="rounded-xl bg-brand-600 px-5 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-brand-700 disabled:cursor-wait disabled:opacity-60">
        {busy ? 'Saving…' : label} <span aria-hidden="true">→</span>
      </button>
    </div>
  );
}
