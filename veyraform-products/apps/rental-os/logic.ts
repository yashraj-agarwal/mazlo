export const DAY_MS = 86_400_000;
const validAmount = (value: number) => Number.isSafeInteger(value) && value >= 0;

export function rentalPrice(start: string, end: string, dailyRate: number, discount = 0, taxBasisPoints = 0) {
  const duration = new Date(end).getTime() - new Date(start).getTime();
  if (!Number.isFinite(duration) || duration <= 0) throw new Error('Return due must be after the rental starts.');
  if (![dailyRate, discount, taxBasisPoints].every(validAmount) || taxBasisPoints > 10000) throw new Error('Amounts must be non-negative integer minor units; tax must be between 0 and 100%.');
  const rentalDays = Math.ceil(duration / DAY_MS);
  if (rentalDays > 3650) throw new Error('A rental period cannot exceed ten years.');
  const subtotal = rentalDays * dailyRate;
  if (!Number.isSafeInteger(subtotal)) throw new Error('Rental amount exceeds supported precision.');
  if (discount > subtotal) throw new Error('Discount cannot exceed the rental subtotal.');
  const tax = Number((BigInt(subtotal - discount) * BigInt(taxBasisPoints) + 5000n) / 10000n);
  const total = subtotal - discount + tax;
  if (!Number.isSafeInteger(total)) throw new Error('Rental amount exceeds supported precision.');
  return { rentalDays, subtotal, tax, total };
}

export function returnSettlement(input: { endAt: string; returnedAt: string; dailyRate: number; total: number; damageCharge: number; depositPaid: number; rentalPaid: number; depositRefunded?: number }) {
  if (!Number.isFinite(Date.parse(input.returnedAt)) || !Number.isFinite(Date.parse(input.endAt))) throw new Error('Return dates must be valid.');
  const lateDays = Math.max(0, Math.ceil((Date.parse(input.returnedAt) - Date.parse(input.endAt)) / DAY_MS));
  const lateCharge = lateDays * input.dailyRate;
  const extraCharges = lateCharge + input.damageCharge;
  if (![lateCharge, extraCharges, input.total + extraCharges].every(Number.isSafeInteger)) throw new Error('Return amount exceeds supported precision.');
  const availableDeposit = Math.max(0, input.depositPaid - (input.depositRefunded ?? 0));
  const depositApplied = Math.min(availableDeposit, extraCharges + Math.max(0, input.total - input.rentalPaid));
  return { lateDays, lateCharge, depositApplied, depositRefundDue: Math.max(0, availableDeposit - depositApplied), balanceDue: Math.max(0, input.total + extraCharges - input.rentalPaid - depositApplied) };
}

export const bookingTransitions: Record<string, readonly string[]> = {
  enquiry: ['enquiry', 'confirmed', 'cancelled'], confirmed: ['confirmed', 'dispatched', 'cancelled'],
  dispatched: ['dispatched', 'returned'], returned: ['returned'], cancelled: ['cancelled'],
};

export function intervalsOverlap(aStart: string, aEnd: string, bStart: string, bEnd: string) {
  return Date.parse(aStart) < Date.parse(bEnd) && Date.parse(bStart) < Date.parse(aEnd);
}
