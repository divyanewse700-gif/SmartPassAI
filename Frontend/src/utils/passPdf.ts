export interface VisitorPassPdfDetails {
  qrCodeImage: string;
  passCode: string;
  visitorName: string;
  purpose: string;
  queueNumber?: number | string;
  validFrom: string;
  validUntil: string;
}

export async function createVisitorPassPdfBlob(details: VisitorPassPdfDetails) {
  if (!details.qrCodeImage) throw new Error('The QR code image is not available.');
  const jpeg = await imageAsJpeg(details.qrCodeImage);
  const pdf = createPdf(details, jpeg);
  return new Blob([pdf], { type: 'application/pdf' });
}

export async function downloadVisitorPassPdf(details: VisitorPassPdfDetails) {
  const blob = await createVisitorPassPdfBlob(details);
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  const safeCode = details.passCode.replace(/[^a-zA-Z0-9-]/g, '-');

  link.href = url;
  link.download = `SmartPass-${safeCode}.pdf`;
  link.style.display = 'none';
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 15000);
}

function imageAsJpeg(source: string) {
  return new Promise<Uint8Array>((resolve, reject) => {
    const image = new Image();
    image.onload = () => {
      try {
        const canvas = document.createElement('canvas');
        const size = 360;
        canvas.width = size;
        canvas.height = size;
        const context = canvas.getContext('2d');
        if (!context) throw new Error('Could not prepare the QR code for the PDF.');
        context.fillStyle = '#ffffff';
        context.fillRect(0, 0, size, size);
        context.imageSmoothingEnabled = false;
        context.drawImage(image, 0, 0, size, size);

        const base64 = canvas.toDataURL('image/jpeg', 0.94).split(',')[1];
        const binary = atob(base64);
        const bytes = new Uint8Array(binary.length);
        for (let index = 0; index < binary.length; index += 1) {
          bytes[index] = binary.charCodeAt(index);
        }
        resolve(bytes);
      } catch (cause) {
        reject(cause instanceof Error ? cause : new Error('Could not prepare the QR code for the PDF.'));
      }
    };
    image.onerror = () => reject(new Error('Could not load the QR code image.'));
    image.src = source;
  });
}

function createPdf(details: VisitorPassPdfDetails, jpeg: Uint8Array) {
  const encoder = new TextEncoder();
  const chunks: Uint8Array[] = [];
  const offsets = [0];
  let length = 0;

  function appendText(value: string) {
    const bytes = encoder.encode(value);
    chunks.push(bytes);
    length += bytes.length;
  }

  function appendBytes(value: Uint8Array) {
    chunks.push(value);
    length += value.length;
  }

  function startObject(number: number) {
    offsets[number] = length;
    appendText(`${number} 0 obj\n`);
  }

  const purposeLines = wrapAscii(details.purpose || 'Visitor entry', 38).slice(0, 3);
  const content = [
    '0.055 0.42 0.47 rg 0 760 595 82 re f',
    '1 1 1 rg',
    text(50, 802, 24, 'SMARTPASS'),
    text(50, 778, 11, 'VISITOR ACCESS PASS'),
    '0.08 0.12 0.18 rg',
    text(50, 724, 10, 'PASS CODE'),
    text(50, 697, 20, details.passCode),
    '0.82 G 0.8 w 50 678 m 545 678 l S',
    '0.08 0.12 0.18 rg',
    text(50, 648, 10, 'VISITOR'),
    text(50, 628, 14, details.visitorName || 'Visitor'),
    text(50, 590, 10, 'PURPOSE'),
    ...purposeLines.map((line, index) => text(50, 570 - index * 17, 12, line)),
    text(50, 500, 10, 'QUEUE NUMBER'),
    text(50, 480, 13, details.queueNumber ? `#${String(details.queueNumber).padStart(3, '0')}` : 'Not assigned'),
    text(50, 440, 10, 'VALID FROM'),
    text(50, 420, 11, formatPdfDate(details.validFrom)),
    text(50, 390, 10, 'VALID UNTIL'),
    text(50, 370, 11, formatPdfDate(details.validUntil)),
    '0.96 0.97 0.98 rg 326 360 220 310 re f',
    '0.82 G 0.8 w 326 360 220 310 re S',
    'q 200 0 0 200 336 415 cm /QR Do Q',
    '0.35 0.39 0.45 rg',
    text(326, 385, 9, 'Scan this QR code at the gate.'),
    '0.82 G 0.8 w 50 78 m 545 78 l S',
    '0.35 0.39 0.45 rg',
    text(50, 56, 9, 'Present this pass during the validity window. Security verifies it against the visit.'),
  ].join('\n');
  const contentBytes = encoder.encode(content);

  appendText('%PDF-1.4\n');
  startObject(1);
  appendText('<< /Type /Catalog /Pages 2 0 R >>\nendobj\n');
  startObject(2);
  appendText('<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n');
  startObject(3);
  appendText('<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 4 0 R >> /XObject << /QR 5 0 R >> >> /Contents 6 0 R >>\nendobj\n');
  startObject(4);
  appendText('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>\nendobj\n');
  startObject(5);
  appendText(`<< /Type /XObject /Subtype /Image /Width 360 /Height 360 /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${jpeg.length} >>\nstream\n`);
  appendBytes(jpeg);
  appendText('\nendstream\nendobj\n');
  startObject(6);
  appendText(`<< /Length ${contentBytes.length} >>\nstream\n`);
  appendBytes(contentBytes);
  appendText('\nendstream\nendobj\n');

  const crossReferenceOffset = length;
  appendText('xref\n0 7\n0000000000 65535 f \n');
  for (let object = 1; object <= 6; object += 1) {
    appendText(`${String(offsets[object]).padStart(10, '0')} 00000 n \n`);
  }
  appendText(`trailer\n<< /Size 7 /Root 1 0 R >>\nstartxref\n${crossReferenceOffset}\n%%EOF`);

  const result = new Uint8Array(length);
  let cursor = 0;
  for (const chunk of chunks) {
    result.set(chunk, cursor);
    cursor += chunk.length;
  }
  return result;
}

function text(x: number, y: number, size: number, value: string) {
  const safe = toAscii(value).replace(/[\\()]/g, '\\$&');
  return `BT /F1 ${size} Tf ${x} ${y} Td (${safe}) Tj ET`;
}

function toAscii(value: string) {
  return String(value ?? '').normalize('NFKD').replace(/[^\x20-\x7e]/g, '?');
}

function wrapAscii(value: string, maxLength: number) {
  const words = toAscii(value).split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let line = '';
  for (const word of words) {
    const candidate = line ? `${line} ${word}` : word;
    if (candidate.length > maxLength && line) {
      lines.push(line);
      line = word;
    } else {
      line = candidate;
    }
  }
  if (line) lines.push(line);
  return lines.length ? lines : ['Visitor entry'];
}

function formatPdfDate(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return 'Not set';
  return new Intl.DateTimeFormat('en', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  }).format(date);
}
