// Date-only deadlines belong to the user's local calendar, not UTC midnight.
export function calendarDate(date: Date): string {
  return `${date.getFullYear()}-${String(date.getMonth()+1).padStart(2,"0")}-${String(date.getDate()).padStart(2,"0")}`;
}
export function calendarDaysFrom(date: Date, days: number): string {
  const next=new Date(date);next.setDate(next.getDate()+days);return calendarDate(next);
}
