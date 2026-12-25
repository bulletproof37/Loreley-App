import { Booking, Settings } from '../types';
import { calculateNights } from '../utils/dateUtils';
import { formatDateDE } from './format';

export function drawBooking(
  doc: PDFKit.PDFDocument, booking: Booking, houseName: string, s: Settings, today = new Date()
): void {
  const companyName = s.company_name;
  const companyAddr = s.company_address;
  const companyZip = s.company_zip;
  const companyCity = s.company_city;
  const companyPhone = s.company_phone;
  const companyMobile = s.company_mobile;
  const companyEmail = s.company_email;

  const nights = calculateNights(booking.check_in, booking.check_out);
  const vatAmount = booking.total_price * 7 / 107;
  const statusLabel = booking.status === 'booking' ? 'Buchung' : 'Reservierung';
  
  const todayDE = `${String(today.getDate()).padStart(2,'0')}.${String(today.getMonth()+1).padStart(2,'0')}.${today.getFullYear()}`;

  const pageW = doc.page.width - 110; // nutzbare Breite

  // ── Titel ganz oben ────────────────────────────────────────────
  const titleLabel = booking.status === 'booking' ? 'Buchungsbestätigung' : 'Reservierungsbestätigung';
  doc.fontSize(20).font('Helvetica-Bold')
    .text(titleLabel, { align: 'center' });
  doc.fontSize(11).font('Helvetica')
    .text(`#${booking.id}  ·  ${statusLabel}`, { align: 'center' });

  doc.moveDown(1.5);
  doc.moveTo(55, doc.y).lineTo(55 + pageW, doc.y).strokeColor('#cccccc').stroke();
  doc.moveDown(1);

  // ── Firmen-Info + Datum (unterhalb Titel) ──────────────────────
  const contactParts: string[] = [];
  if (companyPhone)  contactParts.push(`Tel: ${companyPhone}`);
  if (companyMobile) contactParts.push(`Mobil: ${companyMobile}`);
  if (companyEmail)  contactParts.push(companyEmail);

  // Linke Spalte: Firmenname + Adresse
  const infoY = doc.y;
  doc.fontSize(11).font('Helvetica-Bold').text(companyName, 55, infoY, { width: pageW * 0.6 });
  doc.fontSize(10).font('Helvetica');
  if (companyAddr) doc.text(companyAddr, 55, doc.y, { width: pageW * 0.6 });
  if (companyZip || companyCity) doc.text(`${companyZip} ${companyCity}`.trim(), 55, doc.y, { width: pageW * 0.6 });
  if (contactParts.length) doc.text(contactParts.join('  ·  '), 55, doc.y, { width: pageW * 0.6 });
  const leftColEndY = doc.y; // unteres Ende der linken Spalte

  // Rechte Spalte: Datum (absolut positioniert auf Höhe infoY)
  doc.fontSize(10).font('Helvetica')
    .text(`Datum: ${todayDE}`, 55, infoY, { width: pageW, align: 'right' });

  // doc.y nach der rechten Spalte ist nur 1 Zeile tief — linke Spalte ist länger
  // → auf das untere Ende der längeren Spalte setzen
  doc.y = Math.max(leftColEndY, doc.y) + 18;

  doc.moveTo(55, doc.y).lineTo(55 + pageW, doc.y).strokeColor('#cccccc').stroke();
  doc.moveDown(1);

  // ── Ferienhaus & Zeitraum ──────────────────────────────────────
  const col2 = 200;
  const rowH  = 18;

  const row = (label: string, value: string) => {
    const y = doc.y;
    doc.fontSize(10).font('Helvetica-Bold').text(label, 55, y, { width: col2 - 10 });
    doc.fontSize(10).font('Helvetica').text(value, col2, y, { width: pageW - col2 + 55 });
    doc.y = y + rowH;
  };

  row('Ferienhaus:', houseName);
  row('Anreise:', formatDateDE(booking.check_in));
  row('Abreise:', formatDateDE(booking.check_out));
  row('Aufenthalt:', `${nights} ${nights === 1 ? 'Nacht' : 'Nächte'}`);
  if (booking.dog_count > 0) row('Hunde:', `${booking.dog_count}`);
  if (booking.guest_count) row('Personen:', `${booking.guest_count}`);

  doc.moveDown(1);
  doc.moveTo(55, doc.y).lineTo(55 + pageW, doc.y).strokeColor('#cccccc').stroke();
  doc.moveDown(1);

  // ── Gastdaten ──────────────────────────────────────────────────
  doc.fontSize(12).font('Helvetica-Bold').text('Gast');
  doc.moveDown(0.4);

  const guestName = [booking.guest_first_name, booking.guest_last_name].filter(Boolean).join(' ');
  if (guestName) row('Name:', guestName);
  if (booking.guest_street) row('Straße:', booking.guest_street);
  if (booking.guest_zip || booking.guest_city)
    row('Ort:', `${booking.guest_zip ?? ''} ${booking.guest_city ?? ''}`.trim());
  if (booking.guest_phone) row('Telefon:', booking.guest_phone);
  if (booking.guest_email) row('E-Mail:', booking.guest_email);

  doc.moveDown(1);
  doc.moveTo(55, doc.y).lineTo(55 + pageW, doc.y).strokeColor('#cccccc').stroke();
  doc.moveDown(1);

  // ── Preisübersicht ─────────────────────────────────────────────
  doc.fontSize(12).font('Helvetica-Bold').text('Preisübersicht');
  doc.moveDown(0.4);

  const fmt = (n: number) =>
    new Intl.NumberFormat('de-DE', { style: 'currency', currency: 'EUR' }).format(n);

  const priceRow = (label: string, value: string, bold = false) => {
    const y = doc.y;
    doc.fontSize(10).font(bold ? 'Helvetica-Bold' : 'Helvetica')
      .text(label, 55, y, { width: pageW - 100 });
    doc.fontSize(10).font(bold ? 'Helvetica-Bold' : 'Helvetica')
      .text(value, 55, y, { width: pageW, align: 'right' });
    doc.y = y + rowH;
  };

  priceRow(
    `Nachtpreis (${fmt(booking.price_per_night)} × ${nights} ${nights === 1 ? 'Nacht' : 'Nächte'})`,
    fmt(booking.price_per_night * nights)
  );
  priceRow(`Aufpreis erste Nacht`, fmt(booking.surcharge_first_night));
  if (booking.dog_count > 0) {
    priceRow(
      `Hundekosten (${booking.dog_count} × ${fmt(booking.price_per_dog_night)} × ${nights})`,
      fmt(booking.dog_count * booking.price_per_dog_night * nights)
    );
  }

  doc.moveDown(0.3);
  doc.moveTo(55, doc.y).lineTo(55 + pageW, doc.y).strokeColor('#999999').stroke();
  doc.moveDown(0.5);

  priceRow('Gesamtpreis (brutto)', fmt(booking.total_price), true);

  doc.fontSize(9).font('Helvetica').fillColor('#888888');
  const vatY = doc.y;
  doc.text(`davon MwSt. 7 %`, 55, vatY, { width: pageW - 100 });
  doc.text(fmt(vatAmount), 55, vatY, { width: pageW, align: 'right' });
  doc.fillColor('#000000');

  // ── Zahlungs- und Vor-Ort-Hinweise ────────────────────────────
  doc.moveDown(1.5);
  doc.moveTo(55, doc.y).lineTo(55 + pageW, doc.y).strokeColor('#cccccc').stroke();
  doc.moveDown(1);

  if (booking.status === 'reservation') {
    doc.fontSize(10).font('Helvetica')
      .text('Wir bitten um Anzahlung von 100 € innerhalb von 4 Tagen auf folgendes Konto unter Angabe von Anzahlung, Hausname, Zeitraum und Name, alternativ können Sie auch bereits den Gesamtbetrag überweisen.');
  } else {
    doc.fontSize(10).font('Helvetica')
      .text('Wir bitten um Überweisung der Restzahlung bis spätestens 4 Wochen vor Anreise auf folgendes Konto:');
  }

  doc.moveDown(0.6);
  doc.fontSize(10).font('Helvetica-Bold').text('Bankverbindung:');
  doc.moveDown(0.3);
  doc.fontSize(10).font('Helvetica').text(s.bank_holder);
  doc.text(`IBAN: ${s.bank_iban}`);
  doc.text(`BIC: ${s.bank_bic}  ·  ${s.bank_name}`);

  doc.moveDown(0.8);
  doc.fontSize(10).font('Helvetica-Bold').text('Vor Ort ist zusätzlich zu entrichten:');
  doc.moveDown(0.4);
  doc.fontSize(10).font('Helvetica')
    .text('Bettwäsche je Person  6,00 €  (wenn gewünscht)');
  doc.text('ggf. Hund  5,00 €  / Nacht');

  if (booking.notes) {
    doc.moveDown(1.5);
    doc.moveTo(55, doc.y).lineTo(55 + pageW, doc.y).strokeColor('#cccccc').stroke();
    doc.moveDown(1);
    doc.fontSize(12).font('Helvetica-Bold').text('Notizen');
    doc.moveDown(0.4);
    doc.fontSize(10).font('Helvetica').text(booking.notes);
  }

  // ── Footer ─────────────────────────────────────────────────────
  // Die Fußzeile steht im unteren Rand; ohne diese Zeile entstünde dafür eine neue Seite
  doc.page.margins.bottom = 0;
  doc.fontSize(9).font('Helvetica').fillColor('#aaaaaa')
    .text(`Buchung #${booking.id}  ·  Erstellt am ${todayDE}  ·  ${companyName}`,
      55, doc.page.height - 50, { width: pageW, align: 'center' });
}
