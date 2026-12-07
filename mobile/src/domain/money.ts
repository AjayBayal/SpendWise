export function parsePaise(input: string): number {
  const match = /^(\d+)(?:\.(\d{1,2}))?$/.exec(input.trim());
  if (!match) throw new RangeError('Enter a positive INR amount with up to two decimals.');
  const paise = Number(match[1] + (match[2] ?? '').padEnd(2, '0'));
  if (!Number.isSafeInteger(paise) || paise <= 0) throw new RangeError('Amount is outside the supported range.');
  return paise;
}

export function sumPaise(values: Iterable<number>): number {
  let total = 0;
  for (const value of values) {
    if (!Number.isSafeInteger(value) || !Number.isSafeInteger(total + value)) {
      throw new RangeError('Invalid or overflowing paise total.');
    }
    total += value;
  }
  return total;
}

const grouping = new Intl.NumberFormat('en-IN');

export function paiseInput(paise: number): string {
  const amount = Math.abs(paise);
  return (paise < 0 ? '-' : '') + Math.floor(amount / 100) + '.' + String(amount % 100).padStart(2, '0');
}

export function formatPaise(paise: number): string {
  if (!Number.isSafeInteger(paise)) throw new RangeError('Invalid paise amount.');
  const amount = Math.abs(paise);
  return `${paise < 0 ? '−' : ''}₹${grouping.format(Math.floor(amount / 100))}.${String(amount % 100).padStart(2, '0')}`;
}
