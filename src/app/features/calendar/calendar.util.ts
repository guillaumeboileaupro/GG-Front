export type CalendarCell = {
  date: Date;
  inCurrentMonth: boolean;
  isToday: boolean;
};

export function startOfDay(date: Date) {
  const d = new Date(date);
  d.setHours(0, 0, 0, 0);
  return d;
}

export function endOfDay(date: Date) {
  const d = new Date(date);
  d.setHours(23, 59, 59, 999);
  return d;
}

export function startOfWeek(date: Date) {
  const d = startOfDay(date);
  const day = d.getDay();
  const diff = day === 0 ? -6 : 1 - day; // Monday
  d.setDate(d.getDate() + diff);
  return d;
}

export function endOfWeek(date: Date) {
  const d = startOfWeek(date);
  d.setDate(d.getDate() + 6);
  return endOfDay(d);
}

export function startOfMonth(date: Date) {
  return new Date(date.getFullYear(), date.getMonth(), 1, 0, 0, 0, 0);
}

export function endOfMonth(date: Date) {
  return new Date(date.getFullYear(), date.getMonth() + 1, 0, 23, 59, 59, 999);
}

export function startOfYear(date: Date) {
  return new Date(date.getFullYear(), 0, 1, 0, 0, 0, 0);
}

export function endOfYear(date: Date) {
  return new Date(date.getFullYear(), 11, 31, 23, 59, 59, 999);
}

export function addDays(date: Date, days: number) {
  const d = new Date(date);
  d.setDate(d.getDate() + days);
  return d;
}

export function addMonths(date: Date, months: number) {
  const d = new Date(date);
  const day = d.getDate();
  d.setDate(1);
  d.setMonth(d.getMonth() + months);
  const lastDay = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate();
  d.setDate(Math.min(day, lastDay));
  return d;
}

export function sameDay(a: Date, b: Date) {
  return a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
}

export function formatDayLabel(date: Date, locale?: string) {
  return date.toLocaleDateString(locale, { weekday: "short", day: "2-digit" });
}

export function formatMonthTitle(date: Date, locale?: string) {
  return date.toLocaleDateString(locale, { month: "long", year: "numeric" });
}

export function formatYearTitle(date: Date) {
  return date.getFullYear().toString();
}

export function formatTime(date: Date, locale?: string) {
  return date.toLocaleTimeString(locale, { hour: "2-digit", minute: "2-digit" });
}

export function buildMonthCells(current: Date): CalendarCell[] {
  const start = startOfWeek(startOfMonth(current));
  const end = endOfWeek(endOfMonth(current));
  const cells: CalendarCell[] = [];
  let cursor = new Date(start);
  while (cursor <= end) {
    cells.push({
      date: new Date(cursor),
      inCurrentMonth: cursor.getMonth() === current.getMonth(),
      isToday: sameDay(cursor, new Date())
    });
    cursor = addDays(cursor, 1);
  }
  return cells;
}

export function buildYearMonths(current: Date) {
  const months: Date[] = [];
  for (let i = 0; i < 12; i += 1) {
    months.push(new Date(current.getFullYear(), i, 1));
  }
  return months;
}
