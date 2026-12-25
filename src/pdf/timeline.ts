import { Block, Booking, House } from '../types';
import { calculateNights } from '../utils/dateUtils';
import { formatDateDE } from './format';

const MONTH_NAMES_DE = [
  'Januar', 'Februar', 'März', 'April', 'Mai', 'Juni',
  'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember'
];
export const MONTH_NAMES_ASCII = [
  'Januar', 'Februar', 'Maerz', 'April', 'Mai', 'Juni',
  'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember'
];

function numDaysInMonth(year: number, month: number): number {
  return new Date(year, month, 0).getDate();
}

function isWeekendDay(year: number, month: number, day: number): boolean {
  const dow = new Date(year, month - 1, day).getDay();
  return dow === 0 || dow === 6;
}

export function drawTimelinePage(
  doc: PDFKit.PDFDocument,
  pageMonths: number[],
  year: number,
  houses: House[],
  bookings: Booking[],
  blocks: Block[],
  companyName: string
): void {
  const mg = 25;
  const pageW = doc.page.width - 2 * mg;
  const x0 = mg;
  let y = mg;

  // ── Seitenkopf ────────────────────────────────────────────
  const monthLabel = pageMonths.map(m => MONTH_NAMES_DE[m - 1]).join(' & ');
  doc.fontSize(10).font('Helvetica-Bold').fillColor('#000000')
    .text(companyName, x0, y, { width: pageW * 0.55, lineBreak: false });
  doc.fontSize(10).font('Helvetica').fillColor('#555555')
    .text(`Jahresübersicht ${year}  ·  ${monthLabel}`, x0, y, { width: pageW, align: 'right', lineBreak: false });
  y += 17;
  doc.moveTo(x0, y).lineTo(x0 + pageW, y).strokeColor('#cccccc').lineWidth(0.5).stroke();
  y += 7;

  // ── Grid-Layout ───────────────────────────────────────────
  const two = pageMonths.length === 2;
  const houseColW = two ? 62 : 80;
  const gap = two ? 6 : 0;
  const panelW = two ? (pageW - houseColW - gap) / 2 : pageW - houseColW;
  const titleH = 14;
  const dayH = 13;
  const rowH = 16;
  const gridH = titleH + dayH + houses.length * rowH;
  const gridY = y;

  // Hausnamen-Spalte
  houses.forEach((house, hi) => {
    const hy = gridY + titleH + dayH + hi * rowH;
    if (hi % 2 === 0) {
      doc.rect(x0, hy, houseColW, rowH).fill('#f8f9fa');
    }
    doc.fillColor('#333333').fontSize(6.5).font('Helvetica')
      .text(house.name, x0 + 2, hy + 5, { width: houseColW - 4, lineBreak: false, ellipsis: true });
    doc.moveTo(x0, hy + rowH).lineTo(x0 + houseColW, hy + rowH)
      .strokeColor('#e5e7eb').lineWidth(0.3).stroke();
  });
  doc.rect(x0, gridY + titleH, houseColW, dayH + houses.length * rowH)
    .lineWidth(0.4).stroke('#b0b7c3');

  // Monatspanels
  pageMonths.forEach((month, mi) => {
    const panelX = x0 + houseColW + mi * (panelW + gap);
    const nd = numDaysInMonth(year, month);
    const dw = panelW / nd;
    const monthStartDate = new Date(year, month - 1, 1);
    const nextMonthStart = new Date(year, month, 1);
    const mStr = String(month).padStart(2, '0');
    const monthStartStr = `${year}-${mStr}-01`;
    const nextMonthStr = month < 12
      ? `${year}-${String(month + 1).padStart(2, '0')}-01`
      : `${year + 1}-01-01`;

    // Monatstitel
    doc.rect(panelX, gridY, panelW, titleH).fill('#dde3ee');
    doc.fontSize(9).font('Helvetica-Bold').fillColor('#111111')
      .text(MONTH_NAMES_DE[month - 1], panelX, gridY + 3, { width: panelW, align: 'center', lineBreak: false });

    // Tagesnummern-Zeile
    for (let d = 1; d <= nd; d++) {
      const dx = panelX + (d - 1) * dw;
      const we = isWeekendDay(year, month, d);
      doc.rect(dx, gridY + titleH, dw, dayH).fill(we ? '#e9ecf0' : '#f5f6f8');
      doc.fontSize(6).font('Helvetica').fillColor(we ? '#888888' : '#444444')
        .text(String(d), dx, gridY + titleH + 4, { width: dw, align: 'center', lineBreak: false });
    }

    // Hauszeilen
    houses.forEach((house, hi) => {
      const hy = gridY + titleH + dayH + hi * rowH;

      // Zeilenhintergrund + Wochenend-Spalten
      for (let d = 1; d <= nd; d++) {
        const dx = panelX + (d - 1) * dw;
        const we = isWeekendDay(year, month, d);
        if (we) {
          doc.rect(dx, hy, dw, rowH).fill(hi % 2 === 0 ? '#e9ecf0' : '#e4e8ef');
        } else if (hi % 2 !== 0) {
          doc.rect(dx, hy, dw, rowH).fill('#fafafa');
        }
        doc.moveTo(dx, hy).lineTo(dx, hy + rowH)
          .strokeColor('#e0e4ea').lineWidth(0.2).stroke();
      }
      doc.moveTo(panelX, hy + rowH).lineTo(panelX + panelW, hy + rowH)
        .strokeColor('#d1d5db').lineWidth(0.3).stroke();

      // Buchungsbalken
      bookings
        .filter(b => b.house_id === house.id && b.check_in < nextMonthStr && b.check_out > monthStartStr)
        .forEach(b => {
          const ci = new Date(b.check_in + 'T12:00:00');
          const co = new Date(b.check_out + 'T12:00:00');
          const lf = ci < monthStartDate ? 0 : ci.getDate() - 0.5;
          const rf = co.getTime() >= nextMonthStart.getTime() ? nd : co.getDate() - 0.5;
          const bx = panelX + lf * dw;
          const bw2 = (rf - lf) * dw;
          if (bw2 <= 0) return;
          const by = hy + 2; const bh = rowH - 4;
          const isBook = b.status === 'booking';
          doc.rect(bx, by, bw2, bh).fill(isBook ? '#3b82f6' : '#f59e0b');
          doc.rect(bx, by, bw2, bh).lineWidth(0.5).stroke('#00000022');
          if (bw2 > 14) {
            const name = [b.guest_first_name, b.guest_last_name].filter(Boolean).join(' ');
            doc.fontSize(5.5).font('Helvetica').fillColor(isBook ? '#ffffff' : '#1c1917')
              .text(name, bx + 1.5, by + 2.5, { width: bw2 - 3, lineBreak: false, ellipsis: true });
          }
        });

      // Sperrzeiten-Balken
      blocks
        .filter(bl => bl.house_id === house.id && bl.date_from < nextMonthStr && bl.date_to > monthStartStr)
        .forEach(bl => {
          const bf = new Date(bl.date_from + 'T12:00:00');
          const bt = new Date(bl.date_to + 'T12:00:00');
          const lf = bf < monthStartDate ? 0 : bf.getDate() - 1;
          const rf = bt.getTime() >= nextMonthStart.getTime() ? nd : bt.getDate() - 1;
          const bx = panelX + lf * dw;
          const bw2 = (rf - lf) * dw;
          if (bw2 <= 0) return;
          const by = hy + 2; const bh = rowH - 4;
          doc.rect(bx, by, bw2, bh).fill('#9ca3af');
          doc.rect(bx, by, bw2, bh).lineWidth(0.5).stroke('#00000022');
          if (bw2 > 14 && bl.description) {
            doc.fontSize(5.5).font('Helvetica').fillColor('#1f2937')
              .text(bl.description, bx + 1.5, by + 2.5, { width: bw2 - 3, lineBreak: false, ellipsis: true });
          }
        });
    });

    // Panel-Rahmen
    doc.rect(panelX, gridY, panelW, gridH).lineWidth(0.5).stroke('#aaaaaa');
  });

  y = gridY + gridH + 10;

  // ── Buchungsliste ─────────────────────────────────────────
  doc.moveTo(x0, y).lineTo(x0 + pageW, y).strokeColor('#cccccc').lineWidth(0.5).stroke();
  y += 7;
  doc.fontSize(9).font('Helvetica-Bold').fillColor('#000000')
    .text('Buchungen & Reservierungen', x0, y, { lineBreak: false });
  y += 13;

  // Relevante Buchungen für diese Seite
  const relevant = bookings.filter(b =>
    pageMonths.some(month => {
      const mStr2 = String(month).padStart(2, '0');
      const mStart = `${year}-${mStr2}-01`;
      const mEnd = month < 12
        ? `${year}-${String(month + 1).padStart(2, '0')}-01`
        : `${year + 1}-01-01`;
      return b.check_in < mEnd && b.check_out > mStart;
    })
  );

  // Tabellenspalten
  const c = {
    h: { x: x0, w: 110 },
    g: { x: x0 + 110, w: 160 },
    i: { x: x0 + 270, w: 80 },
    o: { x: x0 + 350, w: 80 },
    n: { x: x0 + 430, w: 50 },
    s: { x: x0 + 480, w: pageW - 480 },
  };

  doc.rect(x0, y, pageW, 13).fill('#dde3ee');
  doc.fontSize(7.5).font('Helvetica-Bold').fillColor('#000000');
  doc.text('Ferienhaus', c.h.x + 2, y + 3, { width: c.h.w, lineBreak: false });
  doc.text('Gast', c.g.x + 2, y + 3, { width: c.g.w, lineBreak: false });
  doc.text('Anreise', c.i.x + 2, y + 3, { width: c.i.w, lineBreak: false });
  doc.text('Abreise', c.o.x + 2, y + 3, { width: c.o.w, lineBreak: false });
  doc.text('Nächte', c.n.x + 2, y + 3, { width: c.n.w, lineBreak: false });
  doc.text('Status', c.s.x + 2, y + 3, { width: c.s.w, lineBreak: false });
  y += 13;

  if (relevant.length === 0) {
    doc.fontSize(8).font('Helvetica').fillColor('#9ca3af')
      .text('Keine Buchungen in diesem Zeitraum.', x0, y + 4, { lineBreak: false });
  } else {
    relevant.forEach((b, idx) => {
      // Lange Listen auf der nächsten Seite fortsetzen
      if (y + 12 > doc.page.height - mg) {
        doc.addPage();
        y = mg;
      }
      if (idx % 2 === 1) {
        doc.rect(x0, y, pageW, 12).fill('#f5f7fb');
      }
      const nights = calculateNights(b.check_in, b.check_out);
      const guestName = [b.guest_first_name, b.guest_last_name].filter(Boolean).join(' ');
      const isBook = b.status === 'booking';
      doc.fontSize(7).font('Helvetica').fillColor('#111111');
      doc.text(houses.find(h => h.id === b.house_id)?.name ?? '–', c.h.x + 2, y + 3, { width: c.h.w - 4, lineBreak: false, ellipsis: true });
      doc.text(guestName, c.g.x + 2, y + 3, { width: c.g.w - 4, lineBreak: false, ellipsis: true });
      doc.text(formatDateDE(b.check_in), c.i.x + 2, y + 3, { width: c.i.w - 4, lineBreak: false });
      doc.text(formatDateDE(b.check_out), c.o.x + 2, y + 3, { width: c.o.w - 4, lineBreak: false });
      doc.text(String(nights), c.n.x + 2, y + 3, { width: c.n.w - 4, lineBreak: false });
      doc.fillColor(isBook ? '#1d4ed8' : '#92400e')
        .text(isBook ? 'Buchung' : 'Reservierung', c.s.x + 2, y + 3, { width: c.s.w - 4, lineBreak: false });
      y += 12;
      doc.moveTo(x0, y).lineTo(x0 + pageW, y).strokeColor('#e5e7eb').lineWidth(0.3).stroke();
    });
  }
}
