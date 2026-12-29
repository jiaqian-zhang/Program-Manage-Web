import Decimal from 'decimal.js';

// The current JSON contract uses numbers. Arithmetic is decimal and input is
// constrained to cents well below Number.MAX_SAFE_INTEGER; no FX conversion.
export const MAX_MONEY = 1_000_000_000_000;

export function validMoney(value: number, allowZero = false): boolean {
  return (
    Number.isFinite(value) &&
    value <= MAX_MONEY &&
    (allowZero ? value >= 0 : value > 0) &&
    new Decimal(value).decimalPlaces() <= 2
  );
}

export function addMoney(...values: number[]): number {
  return values
    .reduce((sum, value) => sum.plus(value), new Decimal(0))
    .toNumber();
}

export function subtractMoney(amount: number, received: number): number {
  return new Decimal(amount).minus(received).toNumber();
}
