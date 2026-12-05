import { useEffect, useState, type FormEvent } from 'react';
import { api } from '../../services/api';
import { API_BASE_URL } from '../../utils/constants';

interface OrganizationDocument {
  _id: string;
  name: string;
  contentType: string;
  size: number;
  createdAt: string;
}

interface DocumentManagementProps {
  token: string;
  role: string;
}

const formatSize = (size: number) => {
  if (size < 1024 * 1024) return `${Math.max(1, Math.round(size / 1024))} KB`;
  return `${(size / (1024 * 1024)).toFixed(1)} MB`;
};

const formatDate = (value: string) =>
  new Intl.DateTimeFormat('en', { dateStyle: 'medium' }).format(new Date(value));

export default function DocumentManagement({ token, role }: DocumentManagementProps) {
  const [documents, setDocuments] = useState<OrganizationDocument[]>([]);
  const [file, setFile] = useState<File | null>(null);
  const [inputKey, setInputKey] = useState(0);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [previewDocument, setPreviewDocument] = useState<OrganizationDocument | null>(null);
  const [previewUrl, setPreviewUrl] = useState('');
  const [previewIsBlob, setPreviewIsBlob] = useState(false);
  const [previewLoading, setPreviewLoading] = useState(false);
  const [previewError, setPreviewError] = useState('');

  useEffect(() => () => {
    if (previewIsBlob && previewUrl) URL.revokeObjectURL(previewUrl);
  }, [previewIsBlob, previewUrl]);

  async function loadDocuments() {
    setError('');
    setLoading(true);
    try {
      const result = await api<{ documents: OrganizationDocument[] }>('/documents', token);
      setDocuments(result.documents);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not load organization documents.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    let active = true;
    api<{ documents: OrganizationDocument[] }>('/documents', token)
      .then((result) => {
        if (active) setDocuments(result.documents);
      })
      .catch((cause: unknown) => {
        if (active) {
          setError(cause instanceof Error ? cause.message : 'Could not load organization documents.');
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [token]);

  async function upload(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError('');
    setNotice('');
    if (!file) {
      setError('Choose a PDF, JPG, PNG, or DOCX file.');
      return;
    }

    const body = new FormData();
    body.append('document', file);
    setBusy('upload');
    try {
      const result = await api<{ document: OrganizationDocument }>('/documents', token, { method: 'POST', body });
      if (result.document) {
        setDocuments((current) => [
          result.document,
          ...current.filter((item) => item._id !== result.document._id),
        ].slice(0, 100));
      }
      setFile(null);
      setInputKey((key) => key + 1);
      setNotice('Document uploaded to your organization library.');
      void loadDocuments();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not upload the document.');
    } finally {
      setBusy('');
    }
  }

  async function download(document: OrganizationDocument) {
    setError('');
    setBusy(document._id);
    try {
      const result = await api<{ url: string; local?: boolean; name?: string }>(
        `/documents/${encodeURIComponent(document._id)}/download`,
        token,
      );
      if (result.local) {
        const response = await fetch(`${API_BASE_URL}${result.url}`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (!response.ok) {
          const data = await response.json().catch(() => ({}));
          throw new Error(data.message || 'Could not download the document.');
        }
        const objectUrl = URL.createObjectURL(await response.blob());
        const link = window.document.createElement('a');
        link.href = objectUrl;
        link.download = result.name || document.name;
        link.click();
        window.setTimeout(() => URL.revokeObjectURL(objectUrl), 1000);
      } else {
        window.location.assign(result.url);
      }
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not download the document.');
    } finally {
      setBusy('');
    }
  }

  async function preview(document: OrganizationDocument) {
    setPreviewDocument(document);
    setPreviewUrl('');
    setPreviewIsBlob(false);
    setPreviewError('');
    if (document.contentType === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document') {
      return;
    }

    setPreviewLoading(true);
    setBusy(document._id);
    try {
      const result = await api<{ url: string; local?: boolean }>(
        `/documents/${encodeURIComponent(document._id)}/preview`,
        token,
      );
      if (result.local) {
        const response = await fetch(`${API_BASE_URL}${result.url}`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (!response.ok) {
          const data = await response.json().catch(() => ({}));
          throw new Error(data.message || 'Could not preview the document.');
        }
        setPreviewUrl(URL.createObjectURL(await response.blob()));
        setPreviewIsBlob(true);
      } else {
        setPreviewUrl(result.url);
      }
    } catch (cause) {
      setPreviewError(cause instanceof Error ? cause.message : 'Could not preview the document.');
    } finally {
      setPreviewLoading(false);
      setBusy('');
    }
  }

  function closePreview() {
    setPreviewDocument(null);
    setPreviewUrl('');
    setPreviewIsBlob(false);
    setPreviewError('');
  }

  async function remove(document: OrganizationDocument) {
    if (!window.confirm(`Permanently delete "${document.name}"?`)) return;
    setError('');
    setNotice('');
    setBusy(document._id);
    try {
      await api(`/documents/${encodeURIComponent(document._id)}`, token, { method: 'DELETE' });
      setNotice('Document deleted.');
      await loadDocuments();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not delete the document.');
    } finally {
      setBusy('');
    }
  }

  return (
    <div className="document-page">
      <section className="panel document-intro">
        <span className="eyebrow">PRIVATE ORGANIZATION FILES</span>
        <h2>One secure place for your organization’s documents.</h2>
        <p>Files are stored privately and are only available to authorized members of your organization.</p>
      </section>

      <section className="panel">
        <div className="panel-heading">
          <div><h2>Upload a document</h2><p>PDF, JPG, PNG, or DOCX · 10 MB maximum</p></div>
        </div>
        {error && <div className="alert error" role="alert">{error}</div>}
        {notice && <div className="alert" role="status">{notice}</div>}
        <form className="document-upload-form" onSubmit={upload}>
          <label className="field document-file">
            <span>CHOOSE A FILE</span>
            <input
              key={inputKey}
              type="file"
              accept=".pdf,.jpg,.jpeg,.png,.docx,application/pdf,image/jpeg,image/png,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
              onChange={(event) => setFile(event.target.files?.[0] || null)}
              required
            />
          </label>
          <button className="button primary" disabled={busy === 'upload'}>
            {busy === 'upload' ? 'Uploading…' : 'Upload to library →'}
          </button>
        </form>
      </section>

      <div className={`document-library-layout ${previewDocument ? 'with-preview' : ''}`}>
      <section className="panel full-panel">
        <div className="panel-heading">
          <div><h2>Organization library</h2><p>{documents.length} recent {documents.length === 1 ? 'file' : 'files'}</p></div>
          <button className="text-button" type="button" onClick={loadDocuments}>Refresh</button>
        </div>
        {documents.length ? (
          <div className="table-wrap">
            <table>
              <thead><tr><th>FILE</th><th>TYPE</th><th>SIZE</th><th>UPLOADED</th><th>ACTIONS</th></tr></thead>
              <tbody>
                {documents.map((document) => (
                  <tr key={document._id}>
                    <td>{document.name}</td>
                    <td>{document.name.split('.').pop()?.toUpperCase() || 'FILE'}</td>
                    <td>{formatSize(document.size)}</td>
                    <td>{formatDate(document.createdAt)}</td>
                    <td>
                      <div className="row-actions">
                        <button className="button tiny-muted" type="button" disabled={busy === document._id} onClick={() => preview(document)}>
                          {busy === document._id && previewDocument?._id === document._id ? 'Loading…' : 'Preview'}
                        </button>
                        <button className="button tiny-muted" type="button" disabled={busy === document._id} onClick={() => download(document)}>
                          {busy === document._id ? '…' : 'Download'}
                        </button>
                        {role === 'ADMIN' && (
                          <button className="button tiny-muted" type="button" disabled={busy === document._id} onClick={() => remove(document)}>
                            Delete
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : loading
          ? <div className="empty"><div className="empty-icon">…</div><b>Loading documents</b><span>Fetching your organization files.</span></div>
          : <div className="empty"><div className="empty-icon">▧</div><b>No documents uploaded</b><span>Upload an organization file to see it here.</span></div>}
      </section>
      {previewDocument && (
        <aside className="panel document-preview-side" aria-label={`Preview ${previewDocument.name}`}>
          <div className="panel-heading document-preview-heading">
            <div><span className="eyebrow">DOCUMENT PREVIEW</span><h2 title={previewDocument.name}>{previewDocument.name}</h2><p>{formatSize(previewDocument.size)} · {formatDate(previewDocument.createdAt)}</p></div>
            <button className="close-button" type="button" onClick={closePreview} aria-label="Close preview">×</button>
          </div>
          <div className="document-preview-canvas">
            {previewError ? <div className="alert error" role="alert">{previewError}</div>
              : previewLoading ? <div className="empty"><b>Loading preview…</b></div>
                : previewDocument.contentType === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
                  ? <div className="document-preview-unsupported"><span>DOCX</span><b>Preview is not available for this file type.</b><small>Download the document to open it.</small></div>
                  : previewUrl && previewDocument.contentType === 'application/pdf'
                    ? <iframe src={previewUrl} title={`Preview of ${previewDocument.name}`} />
                    : previewUrl && previewDocument.contentType.startsWith('image/')
                      ? <img src={previewUrl} alt={`Preview of ${previewDocument.name}`} />
                      : <div className="empty"><b>Preview unavailable</b></div>}
          </div>
          <div className="document-preview-actions">
            <button className="button primary" type="button" disabled={busy === previewDocument._id} onClick={() => download(previewDocument)}>Download</button>
            <button className="button light" type="button" onClick={closePreview}>Close</button>
          </div>
        </aside>
      )}
      </div>
    </div>
  );
}
