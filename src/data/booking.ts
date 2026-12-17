export const bookingTimeZone = 'Asia/Kolkata';
export const bookingDuration = 20;
export const bookingWindow = 60;
const dayMs = 86_400_000;
const dateFormat = new Intl.DateTimeFormat('en-CA', {
  timeZone: bookingTimeZone, year: 'numeric', month: '2-digit', day: '2-digit',
});
const timeFormat = new Intl.DateTimeFormat('en-IN', {
  timeZone: bookingTimeZone, hour: 'numeric', minute: '2-digit', hour12: true,
});

export function bookingDate(date: Date) {
  const parts = dateFormat.formatToParts(date);
  const part = (type: string) => parts.find((item) => item.type === type)?.value;
  return `${part('year')}-${part('month')}-${part('day')}`;
}

export function bookingDates(now = new Date()) {
  const start = Date.parse(bookingDate(now) + 'T00:00:00Z');
  return Array.from({ length: bookingWindow }, (_, index) =>
    new Date(start + index * dayMs).toISOString().slice(0, 10),
  );
}

export function bookingSlots(date: string) {
  const open = Date.parse(date + 'T11:00:00+05:30');
  return Array.from({ length: (6 * 60) / bookingDuration }, (_, index) =>
    new Date(open + index * bookingDuration * 60_000).toISOString(),
  );
}

export function bookingTime(slot: string) {
  return timeFormat.format(new Date(slot)).toUpperCase();
}
