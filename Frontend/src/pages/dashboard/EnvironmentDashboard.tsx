import { useState } from 'react';

const dashboards = {
  COLLEGE: {
    name: 'College',
    color: 'indigo',
    icon: '▣',
    metrics: [
      ['Campus visits', '120', '+12 today'],
      ['Pending approvals', '18', 'Needs review'],
      ['Active passes', '85', 'Valid today'],
      ['Inside campus', '42', 'Current visitors'],
    ],
    activity: [
      ['Student visit', 'Engineering block · 10:24 AM', 'APPROVED'],
      ['Guest lecture', 'Auditorium · 10:08 AM', 'PENDING'],
      ['Parent meeting', 'Administration · 9:42 AM', 'CHECKED_IN'],
    ],
    actions: ['Register visitor', 'Review approvals', 'Campus pass desk'],
  },
  HOSPITAL: {
    name: 'Hospital',
    color: 'sky',
    icon: '+',
    metrics: [
      ['Visitor entries', '95', '+8 this hour'],
      ['Pending approvals', '15', 'Needs review'],
      ['Active passes', '63', 'Valid today'],
      ['Inside hospital', '22', 'Current visitors'],
    ],
    activity: [
      ['Patient relative', 'General ward · 10:24 AM', 'APPROVED'],
      ['Care team visit', 'Outpatient block · 10:08 AM', 'PENDING'],
      ['Service partner', 'Facilities desk · 9:42 AM', 'CHECKED_IN'],
    ],
    actions: ['Register visitor', 'Review approvals', 'Reception check-in'],
  },
  SOCIETY: {
    name: 'Society',
    color: 'orange',
    icon: '⌂',
    metrics: [
      ['Gate entries', '80', '+6 this hour'],
      ['Pending approvals', '12', 'Needs review'],
      ['Active passes', '45', 'Valid today'],
      ['Inside society', '32', 'Current guests'],
    ],
    activity: [
      ['Guest arrival', 'Tower B · 10:24 AM', 'APPROVED'],
      ['Delivery partner', 'Main gate · 10:08 AM', 'PENDING'],
      ['Household staff', 'Tower A · 9:42 AM', 'CHECKED_IN'],
    ],
    actions: ['Register guest', 'Call resident', 'Gate check-in'],
  },
} as const;

type DashboardType = keyof typeof dashboards;

const statusClass: Record<string, string> = {
  APPROVED: 'bg-emerald-50 text-emerald-700',
  PENDING: 'bg-amber-50 text-amber-700',
  CHECKED_IN: 'bg-sky-50 text-sky-700',
};

export default function EnvironmentDashboard() {
  const [selected, setSelected] = useState<DashboardType>('COLLEGE');
  const dashboard = dashboards[selected];

  return (
    <div className="space-y-6">
      <section className="flex flex-col justify-between gap-5 rounded-3xl bg-gradient-to-r from-brand-950 to-indigo-800 p-6 text-white shadow-panel sm:flex-row sm:items-end sm:p-8">
        <div>
          <span className="text-xs font-bold uppercase tracking-[0.18em] text-indigo-200">Environment preview</span>
          <h2 className="mt-2 text-3xl font-semibold tracking-tight">One system. Three environments.</h2>
          <p className="mt-2 max-w-xl text-sm leading-6 text-indigo-100">See how SmartPass can adapt visitor operations for campuses, hospitals, and residential communities.</p>
        </div>
        <span className="w-fit rounded-full border border-white/20 bg-white/10 px-3 py-1.5 text-xs text-indigo-100">Sample data · Preview only</span>
      </section>

      <div className="grid gap-3 md:grid-cols-3" role="tablist" aria-label="Dashboard environment">
        {(Object.keys(dashboards) as DashboardType[]).map((type) => {
          const item = dashboards[type];
          const active = selected === type;
          return (
            <button
              type="button"
              role="tab"
              aria-selected={active}
              key={type}
              onClick={() => setSelected(type)}
              className={`flex items-center gap-4 rounded-2xl border p-4 text-left transition focus:outline-none focus:ring-4 focus:ring-brand-100 ${
                active ? 'border-brand-500 bg-brand-50 shadow-sm' : 'border-slate-200 bg-white hover:border-slate-300'
              }`}
            >
              <span className={`grid h-12 w-12 place-items-center rounded-2xl text-xl font-bold ${
                active ? 'bg-brand-600 text-white' : 'bg-slate-100 text-slate-600'
              }`}>{item.icon}</span>
              <span>
                <span className="block text-sm font-semibold text-slate-900">{item.name} dashboard</span>
                <span className="mt-1 block text-xs text-slate-500">Role-based workspace preview</span>
              </span>
              {active && <span className="ml-auto h-2.5 w-2.5 rounded-full bg-brand-600" />}
            </button>
          );
        })}
      </div>

      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-7">
        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.16em] text-brand-600">{dashboard.name} workspace</p>
            <h3 className="mt-1 text-xl font-semibold text-slate-900">Good morning, front desk</h3>
            <p className="mt-1 text-sm text-slate-500">A quick view of arrivals, approvals, and access activity.</p>
          </div>
          <span className="w-fit rounded-lg bg-slate-100 px-3 py-2 text-xs font-medium text-slate-600">
            {new Intl.DateTimeFormat('en', { weekday: 'short', month: 'short', day: 'numeric' }).format(new Date())}
          </span>
        </div>

        <div className="mt-6 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {dashboard.metrics.map(([label, value, note]) => (
            <article key={label} className="rounded-2xl border border-slate-100 bg-slate-50 p-4">
              <p className="text-xs font-semibold text-slate-500">{label}</p>
              <p className="mt-3 text-3xl font-semibold tracking-tight text-slate-900">{value}</p>
              <p className="mt-2 text-xs text-slate-500">{note}</p>
            </article>
          ))}
        </div>

        <div className="mt-7 grid gap-6 xl:grid-cols-[1.4fr_0.8fr]">
          <section>
            <div className="flex items-center justify-between">
              <div>
                <h4 className="text-sm font-semibold text-slate-900">Recent activity</h4>
                <p className="mt-1 text-xs text-slate-500">Example entries for the selected environment</p>
              </div>
              <span className="rounded-full bg-slate-100 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wide text-slate-500">Preview</span>
            </div>
            <div className="mt-4 divide-y divide-slate-100 rounded-2xl border border-slate-100">
              {dashboard.activity.map(([name, location, status]) => (
                <div key={name} className="flex flex-wrap items-center justify-between gap-3 p-4">
                  <div>
                    <p className="text-sm font-medium text-slate-800">{name}</p>
                    <p className="mt-1 text-xs text-slate-500">{location}</p>
                  </div>
                  <span className={`rounded-full px-2.5 py-1 text-[10px] font-bold tracking-wide ${statusClass[status]}`}>{status.replace('_', ' ')}</span>
                </div>
              ))}
            </div>
          </section>
          <aside className="rounded-2xl bg-slate-50 p-5">
            <h4 className="text-sm font-semibold text-slate-900">Quick actions</h4>
            <p className="mt-1 text-xs text-slate-500">Common {dashboard.name.toLowerCase()} front desk tasks</p>
            <div className="mt-4 space-y-2">
              {dashboard.actions.map((action, index) => (
                <div key={action} className="flex items-center gap-3 rounded-xl border border-slate-200 bg-white p-3">
                  <span className="grid h-8 w-8 place-items-center rounded-lg bg-brand-50 text-xs font-bold text-brand-700">{index + 1}</span>
                  <span className="text-xs font-medium text-slate-700">{action}</span>
                  <span className="ml-auto text-slate-400" aria-hidden="true">→</span>
                </div>
              ))}
            </div>
          </aside>
        </div>
      </section>
    </div>
  );
}
