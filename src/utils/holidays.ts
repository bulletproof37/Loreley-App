/**
 * Berechnet das Ostersonntag-Datum für ein gegebenes Jahr
 * Verwendet die Gaußsche Osterformel
 */
export function getEasterSunday(year: number): Date {
  const a = year % 19;
  const b = Math.floor(year / 100);
  const c = year % 100;
  const d = Math.floor(b / 4);
  const e = b % 4;
  const f = Math.floor((b + 8) / 25);
  const g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4);
  const k = c % 4;
  const l = (32 + 2 * e + 2 * i - h - k) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const month = Math.floor((h + l - 7 * m + 114) / 31) - 1;
  const day = ((h + l - 7 * m + 114) % 31) + 1;

  return new Date(year, month, day);
}

/**
 * Berechnet alle deutschen Feiertage (Rheinland-Pfalz) für ein Jahr
 */
export function getGermanHolidays(year: number): Map<string, string> {
  const holidays = new Map<string, string>();
  const easter = getEasterSunday(year);

  // Feste Feiertage
  holidays.set(`${year}-01-01`, 'Neujahr');
  holidays.set(`${year}-05-01`, 'Tag der Arbeit');
  holidays.set(`${year}-10-03`, 'Tag der Deutschen Einheit');
  holidays.set(`${year}-12-25`, '1. Weihnachtsfeiertag');
  holidays.set(`${year}-12-26`, '2. Weihnachtsfeiertag');

  // Bewegliche Feiertage (abhängig von Ostern)
  // Karfreitag: 2 Tage vor Ostersonntag
  const karfreitag = new Date(easter);
  karfreitag.setDate(easter.getDate() - 2);
  holidays.set(formatDateKey(karfreitag), 'Karfreitag');

  // Ostermontag: 1 Tag nach Ostersonntag
  const ostermontag = new Date(easter);
  ostermontag.setDate(easter.getDate() + 1);
  holidays.set(formatDateKey(ostermontag), 'Ostermontag');

  // Christi Himmelfahrt: 39 Tage nach Ostersonntag
  const himmelfahrt = new Date(easter);
  himmelfahrt.setDate(easter.getDate() + 39);
  holidays.set(formatDateKey(himmelfahrt), 'Christi Himmelfahrt');

  // Pfingstmontag: 50 Tage nach Ostersonntag
  const pfingstmontag = new Date(easter);
  pfingstmontag.setDate(easter.getDate() + 50);
  holidays.set(formatDateKey(pfingstmontag), 'Pfingstmontag');

  // Zusätzlich in Rheinland-Pfalz
  // Fronleichnam: 60 Tage nach Ostersonntag
  const fronleichnam = new Date(easter);
  fronleichnam.setDate(easter.getDate() + 60);
  holidays.set(formatDateKey(fronleichnam), 'Fronleichnam');

  // Allerheiligen: 1. November
  holidays.set(`${year}-11-01`, 'Allerheiligen');

  return holidays;
}

/**
 * Formatiert ein Datum als YYYY-MM-DD String
 */
function formatDateKey(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export interface SchoolHoliday {
  name: string;
  from: string; // erster Ferientag
  to: string;   // letzter Ferientag
}

// Schulferien Rheinland-Pfalz laut Bildungsministerium: https://bm.rlp.de/service/ferientermine
// Veröffentlicht bis Schuljahr 2029/30. Neue Termine hier ergänzen.
const SCHOOL_HOLIDAYS: SchoolHoliday[] = ([
  ['Weihnachtsferien', '2025-12-22', '2026-01-07'],
  ['Osterferien', '2026-03-30', '2026-04-10'],
  ['Sommerferien', '2026-06-29', '2026-08-07'],
  ['Herbstferien', '2026-10-05', '2026-10-16'],
  ['Weihnachtsferien', '2026-12-23', '2027-01-08'],
  ['Osterferien', '2027-03-22', '2027-04-02'],
  ['Sommerferien', '2027-06-28', '2027-08-06'],
  ['Herbstferien', '2027-10-04', '2027-10-15'],
  ['Weihnachtsferien', '2027-12-23', '2028-01-07'],
  ['Osterferien', '2028-04-10', '2028-04-21'],
  ['Sommerferien', '2028-07-03', '2028-08-11'],
  ['Herbstferien', '2028-10-09', '2028-10-20'],
  ['Weihnachtsferien', '2028-12-21', '2029-01-08'],
  ['Osterferien', '2029-03-26', '2029-04-06'],
  ['Sommerferien', '2029-07-16', '2029-08-24'],
  ['Herbstferien', '2029-10-22', '2029-11-02'],
  ['Weihnachtsferien', '2029-12-24', '2030-01-09'],
  ['Osterferien', '2030-04-15', '2030-04-30']
] as const).map(([name, from, to]) => ({ name, from, to }));

/** Ferien, die das Jahr berühren */
export function getSchoolHolidays(year: number): SchoolHoliday[] {
  return SCHOOL_HOLIDAYS.filter(v => v.from <= `${year}-12-31` && v.to >= `${year}-01-01`);
}

/** Feiertage zur Beschriftung; die beiden Weihnachtstage stehen direkt nebeneinander und werden zusammengefasst */
export function getHolidayLabels(year: number): { date: string; name: string }[] {
  return [...getGermanHolidays(year)]
    .filter(([date]) => date !== `${year}-12-26`)
    .map(([date, name]) => ({ date, name: date === `${year}-12-25` ? 'Weihnachten' : name }));
}

/** Name von Feiertag und/oder Ferien, sonst undefined */
export function getSpecialDayName(date: Date): string | undefined {
  const key = formatDateKey(date);
  const vacation = SCHOOL_HOLIDAYS.find(v => v.from <= key && key <= v.to)?.name;
  return [getGermanHolidays(date.getFullYear()).get(key), vacation].filter(Boolean).join(', ') || undefined;
}

/** Wochenende oder Feiertag: wird in der Timeline grau hinterlegt. Ferien stehen nur in der eigenen Zeile. */
export function isGreyDay(date: Date): boolean {
  return date.getDay() === 0 || date.getDay() === 6 || getGermanHolidays(date.getFullYear()).has(formatDateKey(date));
}
