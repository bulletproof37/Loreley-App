import { useMemo } from 'react';
import { calculateNights } from '../../utils/dateUtils';
import { getHolidayLabels, getSchoolHolidays } from '../../utils/holidays';

interface SpecialDaysRowProps {
  year: number;
  dayWidth: number;
}

/** Zeile unter den Tagesnummern: oben die Schulferien, darunter die Feiertage (Rheinland-Pfalz) */
export default function SpecialDaysRow({ year, dayWidth }: SpecialDaysRowProps) {
  const { vacations, holidays } = useMemo(() => {
    const first = `${year}-01-01`;
    const last = `${year}-12-31`;
    const offset = (iso: string) => calculateNights(first, iso) * dayWidth;
    return {
      vacations: getSchoolHolidays(year).map(v => {
        const from = v.from < first ? first : v.from;
        const to = v.to > last ? last : v.to;
        return { ...v, left: offset(from), width: offset(to) - offset(from) + dayWidth };
      }),
      holidays: getHolidayLabels(year).map(h => ({ ...h, left: offset(h.date) }))
    };
  }, [year, dayWidth]);

  return (
    <div className="relative h-8 border-b border-gray-300 bg-gray-50 text-[10px] leading-4 whitespace-nowrap">
      {vacations.map(v => (
        <div key={v.from} className="absolute top-0 h-4 bg-gray-300 text-gray-800" style={{ left: v.left, width: v.width }}>
          <span className="sticky left-1 px-1">{v.name}</span>
        </div>
      ))}
      {holidays.map(h => (
        <div key={h.date} className="absolute bottom-0 h-4 border-l-2 border-gray-500 pl-0.5 font-medium text-gray-800" style={{ left: h.left }}>
          {h.name}
        </div>
      ))}
    </div>
  );
}
