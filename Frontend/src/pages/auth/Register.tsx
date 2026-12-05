import { useState, type FormEvent } from 'react';
import { api } from '../../services/api';
import Footer from '../../components/Footer';

interface RegistrationResult {
  token: string;
  user: {
    id: string;
    name: string;
    email: string;
    role: string;
    organizationId: string;
  };
}

interface RegisterProps {
  onRegistered: (result: RegistrationResult) => void;
  onBackToLogin: () => void;
}

const initialForm = {
  name: '',
  email: '',
  phone: '',
  password: '',
  confirmPassword: '',
  organizationName: '',
  organizationType: 'COLLEGE',
  organizationAddress: '',
  organizationContact: '',
};

const inputClass = 'mt-2 w-full rounded-xl border border-slate-200 bg-white px-3 py-3 text-sm text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-brand-500 focus:ring-4 focus:ring-brand-100';

const organizationTypes = [
  {
    value: 'COLLEGE',
    title: 'College',
    image: 'https://images.unsplash.com/photo-1562774053-701939374585?auto=format&fit=crop&w=960&q=85',
    alt: 'A real university campus building',
  },
  {
    value: 'HOSPITAL',
    title: 'Hospital',
    image: 'https://images.unsplash.com/photo-1586773860418-d37222d8fce3?auto=format&fit=crop&w=960&q=85',
    alt: 'A real hospital building',
  },
  {
    value: 'SOCIETY',
    title: 'Residential society',
    image: 'https://images.unsplash.com/photo-1460317442991-0ec209397118?auto=format&fit=crop&w=960&q=85',
    alt: 'A real residential apartment community',
  },
];

export default function Register({ onRegistered, onBackToLogin }: RegisterProps) {
  const [form, setForm] = useState(initialForm);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  function update(field: keyof typeof initialForm, value: string) {
    setForm((current) => ({ ...current, [field]: value }));
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError('');

    if (form.password !== form.confirmPassword) {
      setError('Passwords do not match.');
      return;
    }

    if (new TextEncoder().encode(form.password).length > 72) {
      setError('Password must be no more than 72 UTF-8 bytes.');
      return;
    }

    setBusy(true);
    try {
      const { confirmPassword: _confirmPassword, ...registration } = form;
      const result = await api<RegistrationResult>('/auth/register', undefined, {
        method: 'POST',
        body: JSON.stringify(registration),
      });
      onRegistered(result);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not create your account.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="registration-page min-h-screen bg-slate-50 px-4 py-8 sm:px-6 lg:py-12">
      <div className="registration-content mx-auto max-w-5xl">
        <div className="registration-nav mb-8 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 text-xl font-extrabold tracking-tight text-slate-900">
            <span className="grid h-10 w-10 place-items-center rounded-xl bg-brand-600 text-lg text-white shadow-lg shadow-brand-600/20">S</span>
            smartpass<span className="text-brand-600">.</span>
          </div>
          <button type="button" onClick={onBackToLogin} className="text-sm font-semibold text-brand-700 hover:text-brand-950">Already have an account? Sign in</button>
        </div>

        <form onSubmit={submit} className="registration-card overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-panel">
          <header className="registration-hero bg-gradient-to-r from-brand-950 to-indigo-800 px-6 py-7 text-white sm:px-9">
            <p className="registration-kicker text-xs font-bold uppercase tracking-[0.18em] text-indigo-200">SMARTPASS WORKSPACE · SECURE SIGN-UP</p>
            <h1 className="mt-2 text-3xl font-semibold tracking-tight">Create your SmartPass workspace</h1>
            <p className="mt-2 max-w-2xl text-sm leading-6 text-indigo-100">Set up visitor access for your organization and create its administrator account.</p>
          </header>

          <div className="grid gap-8 p-6 sm:p-9 lg:grid-cols-2">
            {error && <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700 lg:col-span-2" role="alert">{error}</div>}

            <section>
              <div className="mb-5">
                <p className="text-xs font-bold uppercase tracking-[0.16em] text-brand-600">Organization</p>
                <h2 className="mt-1 text-lg font-semibold text-slate-900">Tell us about your workspace</h2>
              </div>
              <div className="space-y-4">
                <label className="block text-sm font-medium text-slate-700">
                  Organization name
                  <input className={inputClass} required autoComplete="organization" value={form.organizationName} onChange={(event) => update('organizationName', event.target.value)} placeholder="e.g. Northview College"/>
                </label>
                <fieldset className="registration-type-fieldset">
                  <legend className="text-sm font-medium text-slate-700">Organization type</legend>
                  <div className="registration-type-grid mt-2 grid grid-cols-3 gap-3" role="group" aria-label="Choose an organization type">
                    {organizationTypes.map((type) => {
                      const selected = form.organizationType === type.value;
                      return (
                        <button
                          key={type.value}
                          type="button"
                          aria-pressed={selected}
                          data-org-type={type.value.toLowerCase()}
                          onClick={() => update('organizationType', type.value)}
                          className={`registration-type-card group overflow-hidden rounded-xl border-2 text-left transition focus:outline-none focus:ring-4 focus:ring-brand-100 ${selected ? 'border-brand-600 shadow-sm' : 'border-slate-200 hover:border-brand-300'}`}
                        >
                          <span className="registration-type-image"><img src={type.image} alt={type.alt} loading="lazy" /></span>
                          <span className={`registration-type-title block px-2 py-2 text-center text-xs font-semibold leading-4 ${selected ? 'bg-brand-50 text-brand-800' : 'bg-white text-slate-700'}`}>{type.title}</span>
                        </button>
                      );
                    })}
                  </div>
                </fieldset>
                <label className="block text-sm font-medium text-slate-700">
                  Organization address
                  <textarea className={`${inputClass} min-h-24 resize-y`} required autoComplete="street-address" value={form.organizationAddress} onChange={(event) => update('organizationAddress', event.target.value)} placeholder="Full organization address"/>
                </label>
                <label className="block text-sm font-medium text-slate-700">
                  Organization contact number
                  <input className={inputClass} required type="tel" value={form.organizationContact} onChange={(event) => update('organizationContact', event.target.value)} placeholder="Reception or main contact"/>
                </label>
              </div>
            </section>

            <section>
              <div className="mb-5">
                <p className="text-xs font-bold uppercase tracking-[0.16em] text-brand-600">Administrator</p>
                <h2 className="mt-1 text-lg font-semibold text-slate-900">Create your admin account</h2>
              </div>
              <div className="space-y-4">
                <label className="block text-sm font-medium text-slate-700">
                  Full name
                  <input className={inputClass} required autoComplete="name" value={form.name} onChange={(event) => update('name', event.target.value)} placeholder="Your name"/>
                </label>
                <label className="block text-sm font-medium text-slate-700">
                  Work email
                  <input className={inputClass} required type="email" autoComplete="email" value={form.email} onChange={(event) => update('email', event.target.value)} placeholder="you@organization.com"/>
                </label>
                <label className="block text-sm font-medium text-slate-700">
                  Phone number
                  <input className={inputClass} required type="tel" autoComplete="tel" value={form.phone} onChange={(event) => update('phone', event.target.value)} placeholder="Your contact number"/>
                </label>
                <label className="block text-sm font-medium text-slate-700">
                  Password
                  <input className={inputClass} required type="password" autoComplete="new-password" minLength={8} maxLength={72} value={form.password} onChange={(event) => update('password', event.target.value)} placeholder="At least 8 characters"/>
                  <span className="mt-1 block text-xs font-normal text-slate-400">Use at least 8 characters. Maximum 72 bytes.</span>
                </label>
                <label className="block text-sm font-medium text-slate-700">
                  Confirm password
                  <input className={inputClass} required type="password" autoComplete="new-password" minLength={8} maxLength={72} value={form.confirmPassword} onChange={(event) => update('confirmPassword', event.target.value)} placeholder="Enter your password again"/>
                </label>
              </div>
            </section>
          </div>

          <footer className="flex flex-col-reverse items-stretch justify-between gap-4 border-t border-slate-100 bg-slate-50 px-6 py-5 sm:flex-row sm:items-center sm:px-9">
            <p className="max-w-xl text-xs leading-5 text-slate-500">By creating an account, you become the initial administrator for this organization. Registration does not enroll biometric data.</p>
            <button type="submit" disabled={busy} className="rounded-xl bg-brand-600 px-6 py-3 text-sm font-semibold text-white shadow-lg shadow-brand-600/20 transition hover:bg-brand-700 focus:outline-none focus:ring-4 focus:ring-brand-100 disabled:cursor-wait disabled:opacity-60">
              {busy ? 'Creating workspace…' : 'Create workspace & account'} <span aria-hidden="true">→</span>
            </button>
          </footer>
        </form>
      </div>
      <Footer />
    </main>
  );
}
