import { useEffect, useState } from 'react';
import { api } from '../services/api';

type RecordKind = 'visitor' | 'host';

interface OrganizationRecord {
  _id: string;
  name?: string;
  fullName?: string;
  email?: string;
  phone?: string;
  role?: string;
}

interface OrganizationRecordSelectProps {
  kind: RecordKind;
  token: string;
  value: string;
  onChange: (id: string) => void;
  required?: boolean;
}

export default function OrganizationRecordSelect({
  kind,
  token,
  value,
  onChange,
  required = false,
}: OrganizationRecordSelectProps) {
  const [search, setSearch] = useState('');
  const [records, setRecords] = useState<OrganizationRecord[]>([]);
  const [selectedRecord, setSelectedRecord] = useState<OrganizationRecord | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const isVisitor = kind === 'visitor';
  const label = isVisitor ? 'Visitor' : 'Host';
  const recordName = (record: OrganizationRecord) => record.fullName || record.name || '';
  const recordDescription = (record: OrganizationRecord) =>
    isVisitor ? record.phone : record.email;

  useEffect(() => {
    let active = true;
    const timer = window.setTimeout(async () => {
      setLoading(true);
      setError('');
      const query = new URLSearchParams({ search });
      if (!isVisitor) query.set('role', 'VISIT_HOST');

      try {
        const path = isVisitor ? '/visitors' : '/users';
        const result = await api<{
          visitors?: OrganizationRecord[];
          users?: OrganizationRecord[];
        }>(`${path}?${query.toString()}`, token);

        if (active) {
          setRecords(isVisitor ? result.visitors || [] : result.users || []);
        }
      } catch (cause) {
        if (active) {
          setError(cause instanceof Error ? cause.message : `Could not load ${label.toLowerCase()}s.`);
        }
      } finally {
        if (active) setLoading(false);
      }
    }, 200);

    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [isVisitor, label, search, token]);

  useEffect(() => {
    if (!value) setSelectedRecord(null);
  }, [value]);

  const selectedIsListed = records.some((record) => record._id === value);
  const selectRecords =
    selectedRecord && value && !selectedIsListed
      ? [selectedRecord, ...records]
      : records;

  return (
    <div className="field">
      <span>Search {label.toLowerCase()}</span>
      <input
        type="search"
        value={search}
        onChange={(event) => setSearch(event.target.value)}
        placeholder={`Search ${isVisitor ? 'by name' : 'by organization member name or work email'}`}
        autoComplete="off"
      />
      <span>{label}</span>
      <select
        required={required}
        value={value}
        onChange={(event) => {
          const record = records.find((item) => item._id === event.target.value);
          if (record) setSelectedRecord(record);
          onChange(event.target.value);
        }}
      >
        <option value="">
          {loading ? 'Loading records…' : `Select a ${label.toLowerCase()}`}
        </option>
        {selectRecords.map((record) => (
          <option key={record._id} value={record._id}>
            {recordName(record)}
            {recordDescription(record) ? ` · ${recordDescription(record)}` : ''}
            {record.role ? ` · ${record.role}` : ''}
          </option>
        ))}
      </select>
      {error && <span className="alert error" role="alert">{error}</span>}
      {!loading && !error && !records.length && (
        <span className="muted small">
          {search
            ? `No matching ${isVisitor ? 'visitors' : 'eligible hosts'}. Check the spelling or use the account’s work email.`
            : isVisitor
              ? 'No visitors found. Register a visitor first.'
              : 'No hosts, staff, or administrators found for this organization.'}
        </span>
      )}
    </div>
  );
}
