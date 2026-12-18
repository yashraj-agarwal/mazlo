const indianDate = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Asia/Kolkata', year: 'numeric', month: '2-digit', day: '2-digit',
});

export function bookingDate(now = new Date()) {
  return indianDate.format(now);
}

export const callWindows = ['11 AM–1 PM', '1–3 PM', '3–5 PM'] as const;
