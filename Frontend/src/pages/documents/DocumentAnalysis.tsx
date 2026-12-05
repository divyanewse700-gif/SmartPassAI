import { useState, type FormEvent } from 'react';
import { api } from '../../services/api';
import OrganizationRecordSelect from '../../components/OrganizationRecordSelect';

interface DocumentAnalysisProps {
  token: string;
}

interface UpdatedVisitor {
  _id: string;
  fullName: string;
  idProofType?: string;
  idProofNumber?: string;
}

export default function DocumentAnalysis({ token }: DocumentAnalysisProps) {
  const [visitorId, setVisitorId] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [visitor, setVisitor] = useState<UpdatedVisitor | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError('');
    setVisitor(null);
    if (!file) {
      setError('Choose a JPG or PNG document image.');
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setError('The image must be 5 MB or smaller.');
      return;
    }
    const body = new FormData();
    body.append('visitorId', visitorId);
    body.append('document', file);
    setBusy(true);
    try {
      const result = await api<{ visitor: UpdatedVisitor }>('/documents/analyze', token, { method: 'POST', body });
      setVisitor(result.visitor);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not analyze the document.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="document-page">
      <section className="panel document-intro">
        <span className="eyebrow">VISITOR DOCUMENTS</span><h2>Read a document into a visitor record.</h2>
        <p>Upload an image to extract identity details and update the matching visitor record. JPG/PNG only, up to 5 MB.</p>
      </section>
      <div className="document-grid">
        <section className="panel">
          <div className="panel-heading"><div><h2>Analyze document image</h2><p>Requires an existing visitor ID</p></div></div>
          {error && <div className="alert error" role="alert">{error}</div>}
          <form onSubmit={submit}>
            <OrganizationRecordSelect kind="visitor" token={token} value={visitorId} onChange={setVisitorId} required/>
            <label className="field document-file"><span>DOCUMENT IMAGE</span><input required type="file" accept="image/jpeg,image/png" onChange={(event) => setFile(event.target.files?.[0] || null)}/></label>
            <p className="document-privacy">Only submit documents you are authorized to process. The backend stores the uploaded image path on the visitor record.</p>
            <button className="button primary" disabled={busy}>{busy ? 'Analyzing…' : 'Analyze and update visitor →'}</button>
          </form>
        </section>
        <aside className="panel document-result">
          <span className="eyebrow">{visitor ? 'VISITOR UPDATED' : 'HOW IT WORKS'}</span>
          {visitor ? <><h2>{visitor.fullName}</h2><p>Visitor record updated successfully.</p><div className="document-detail"><span>Document type</span><b>{visitor.idProofType || 'Not detected'}</b></div><div className="document-detail"><span>Document number</span><b>{visitor.idProofNumber || 'Not detected'}</b></div><code>{visitor._id}</code></>
            : <><h2>OCR + document extraction</h2><p>The API returns the visitor record with extracted fields. It does not return a separate preview or confidence score.</p><div className="document-step"><b>01</b><span>Enter the existing visitor ID.</span></div><div className="document-step"><b>02</b><span>Upload the authorized JPG or PNG image.</span></div><div className="document-step"><b>03</b><span>Review the fields saved to the visitor record.</span></div></>}
        </aside>
      </div>
    </div>
  );
}
