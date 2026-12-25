// Wird erst beim Klick geladen, weil die PDF-Bibliothek groß ist.
import * as pdfkit from 'pdfkit';
import Helvetica from 'pdfkit/standard-fonts/Helvetica';
import HelveticaBold from 'pdfkit/standard-fonts/HelveticaBold';
import { Block, Booking, House, Settings } from '../types';
import { downloadBlob } from '../lib/download';
import { drawBooking } from './booking';
import { drawTimelinePage, MONTH_NAMES_ASCII } from './timeline';

// Im Browser müssen die Schriften angemeldet werden (fehlt noch in den Typdefinitionen).
const { PDFDocument, registerStdFonts } = pdfkit as unknown as {
  PDFDocument: new (options?: PDFKit.PDFDocumentOptions) => PDFKit.PDFDocument;
  registerStdFonts: (...fonts: unknown[]) => void;
};
registerStdFonts(Helvetica, HelveticaBold);

function render(options: PDFKit.PDFDocumentOptions, draw: (doc: PDFKit.PDFDocument) => void): Promise<Blob> {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument(options);
    const chunks: BlobPart[] = [];
    doc.on('data', (chunk: Uint8Array<ArrayBuffer>) => chunks.push(chunk));
    doc.on('end', () => resolve(new Blob(chunks, { type: 'application/pdf' })));
    doc.on('error', reject);
    draw(doc);
    doc.end();
  });
}

export async function downloadBookingPdf(booking: Booking, houses: House[], settings: Settings): Promise<void> {
  const houseName = houses.find(h => h.id === booking.house_id)?.name ?? '–';
  const blob = await render({ margin: 55, size: 'A4' }, doc => drawBooking(doc, booking, houseName, settings));
  downloadBlob(blob, `${booking.status === 'booking' ? 'buchung' : 'reservierung'}-${booking.id}.pdf`);
}

export async function downloadTimelinePdf(
  year: number, months: number[], houses: House[], bookings: Booking[], blocks: Block[], settings: Settings
): Promise<void> {
  const blob = await render({ margin: 0, size: 'A4', layout: 'landscape' }, doc => {
    for (let i = 0; i < months.length; i += 2) {
      if (i > 0) doc.addPage();
      drawTimelinePage(doc, months.slice(i, i + 2), year, houses, bookings, blocks, settings.company_name);
    }
  });
  downloadBlob(blob, `timeline-${year}-${months.map(m => MONTH_NAMES_ASCII[m - 1]).join('-')}.pdf`);
}
