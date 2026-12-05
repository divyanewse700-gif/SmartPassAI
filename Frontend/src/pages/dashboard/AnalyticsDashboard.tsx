import { useEffect, useState } from 'react';
import { api } from '../../services/api';

interface StatRow {
  _id: string | number;
  visitors?: number;
  visits?: number;
}

interface AnalyticsResponse {
  stats: StatRow[];
}

function useAnalytics(path: string, token: string) {
  const [rows, setRows] = useState<StatRow[]>([]);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    setLoading(true);
    api<AnalyticsResponse>(path, token)
      .then((result) => {
        if (active) setRows(result.stats);
      })
      .catch((cause: unknown) => {
        if (active) setError(cause instanceof Error ? cause.message : 'Could not load analytics.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => { active = false; };
  }, [path, token]);

  return { rows, error, loading };
}

function MetricList({ title, description, rows, error, loading, valueName, formatLabel }: {
  title: string;
  description: string;
  rows: StatRow[];
  error: string;
  loading: boolean;
  valueName: 'visitors' | 'visits';
  formatLabel: (value: string | number) => string;
}) {
  const max = Math.max(...rows.map((row) => row[valueName] || 0), 1);
  return (
    <section className="panel analytics-panel">
      <div className="panel-heading">
        <div><h2>{title}</h2><p>{description}</p></div>
        <span className="analytics-live"><i/>From your organization</span>
      </div>
      {error ? <div className="alert error" role="alert">{error}</div>
        : loading ? <div className="analytics-loading">Loading organization data…</div>
          : rows.length ? <div className="analytics-bars">
            {rows.map((row) => {
              const value = row[valueName] || 0;
              return <div className="analytics-row" key={String(row._id)}>
                <span title={String(row._id)}>{formatLabel(row._id)}</span>
                <div className="analytics-track"><i style={{ width: `${Math.max(4, value / max * 100)}%` }}/></div>
                <b>{value}</b>
              </div>;
            })}
          </div> : <div className="analytics-loading">No records to chart yet.</div>}
    </section>
  );
}

export default function AnalyticsDashboard({ token }: { token: string }) {
  const daily = useAnalytics('/dashboard/visitor-stats', token);
  const purposes = useAnalytics('/dashboard/visit-purpose-stats', token);
  const hours = useAnalytics('/dashboard/peak-hours', token);

  return (
    <div className="analytics-page">
      <section className="analytics-intro">
        <div><span className="eyebrow">ORGANIZATION REPORTS</span><h2>Understand your visitor activity.</h2><p>Charts are based on visit records from your organization.</p></div>
        <span className="analytics-note"><i/> Backend report</span>
      </section>
      <MetricList title="Visits by day" description="Daily visit creation · all available records" {...daily} valueName="visitors" formatLabel={(value) => {
        const date = new Date(String(value));
        return Number.isNaN(date.getTime()) ? String(value) : new Intl.DateTimeFormat('en', { month: 'short', day: 'numeric' }).format(date);
      }}/>
      <div className="analytics-grid">
        <MetricList title="Visit purposes" description="Most common reasons for visits" {...purposes} valueName="visits" formatLabel={(value) => String(value)}/>
        <MetricList title="Peak hours" description="Visits by creation hour" {...hours} valueName="visits" formatLabel={(value) => `${String(value).padStart(2, '0')}:00`}/>
      </div>
      <p className="analytics-disclaimer">The backend reports visits by record creation time. It does not currently filter these reports by date range.</p>
    </div>
  );
}
