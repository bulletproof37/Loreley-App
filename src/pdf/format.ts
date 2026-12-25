/** ISO-Datum (YYYY-MM-DD) → TT.MM.JJJJ */
export function formatDateDE(iso: string): string {
  const [y, m, d] = iso.split('-');
  return `${d}.${m}.${y}`;
}
