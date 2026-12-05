import { useState, type FormEvent } from 'react';
import { api } from '../../services/api';
import OrganizationRecordSelect from '../../components/OrganizationRecordSelect';

interface FaceRecognitionProps {
  token: string;
}

export default function FaceRecognition({ token }: FaceRecognitionProps) {
  const [visitorId, setVisitorId] = useState('');
  const [faceImage, setFaceImage] = useState<File | null>(null);
  const [consent, setConsent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  async function enrollFace(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formElement = event.currentTarget;
    setError('');
    setMessage('');
    if (!faceImage) {
      setError('Choose a JPG or PNG image.');
      return;
    }
    if (faceImage.size > 5 * 1024 * 1024) {
      setError('The image must be 5 MB or smaller.');
      return;
    }
    if (!['image/jpeg', 'image/png'].includes(faceImage.type)) {
      setError('Only JPG and PNG images are supported.');
      return;
    }
    if (!consent) {
      setError('Confirm that the visitor has given consent before enrolling a face image.');
      return;
    }

    const body = new FormData();
    body.append('visitorId', visitorId);
    body.append('face', faceImage);
    body.append('consentConfirmed', 'true');
    setBusy(true);
    try {
      const result = await api<{ message: string }>('/visitors/register-face', token, { method: 'POST', body });
      setMessage(result.message);
      setVisitorId('');
      setFaceImage(null);
      setConsent(false);
      formElement.reset();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Face enrollment failed.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="face-page">
      <section className="face-intro">
        <div><span className="eyebrow">VISITOR BIOMETRIC RECORD</span><h2>Enroll a visitor face image.</h2><p>With consent, the face image is saved in the organization Document Library and its embedding is stored on the visitor record.</p></div>
        <span className="face-status"><i/> Enrollment API available</span>
      </section>
      <div className="face-grid">
        <section className="panel">
          <div className="panel-heading"><div><h2>Visitor and image</h2><p>JPG/PNG only · maximum 5 MB</p></div></div>
          {error && <div className="alert error" role="alert">{error}</div>}
          {message && <div className="alert face-success" role="status">{message}</div>}
          <form onSubmit={enrollFace}>
            <OrganizationRecordSelect kind="visitor" token={token} value={visitorId} onChange={setVisitorId} required/>
            <label className="field face-file"><span>FACE IMAGE</span><input type="file" required accept="image/jpeg,image/png" onChange={(event) => setFaceImage(event.target.files?.[0] || null)}/></label>
            <label className="face-consent"><input type="checkbox" checked={consent} onChange={(event) => setConsent(event.target.checked)}/><span>I confirm the visitor has been informed and has consented to face-image enrollment and biometric processing for the organization’s stated purpose.</span></label>
            <button type="submit" className="button primary" disabled={busy || !consent}>{busy ? 'Enrolling…' : 'Enroll face image →'}</button>
          </form>
        </section>
        <aside className="panel face-info">
          <span className="eyebrow">IMPORTANT</span>
          <h2>This is enrollment, not face verification.</h2>
          <p>The backend exposes an endpoint to save an image and embedding. It does not expose a face-matching, search, or verification endpoint.</p>
          <div className="face-info-row"><b>01</b><span>Register the visitor record first.</span></div>
          <div className="face-info-row"><b>02</b><span>Use the ID returned by visitor registration.</span></div>
          <div className="face-info-row"><b>03</b><span>Use pass verification or staff-assisted check-in for arrival.</span></div>
          <div className="face-warning">Uploaded biometric images and embeddings are retained by the backend. Apply your organization’s consent, access, retention, and deletion policies.</div>
        </aside>
      </div>
    </div>
  );
}
