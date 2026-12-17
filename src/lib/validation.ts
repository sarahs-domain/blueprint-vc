/** Limits approved in docs/PLAN.md §6. */
export const LIMITS = {
  roomMin: 0.5,
  roomMax: 100,
  itemMin: 0.05,
  itemMax: 50,
  nameMax: 150,
  maxItems: 200,
  openingMin: 0.3,
  openingMax: 5,
  maxOpenings: 20,
  passwordMin: 8,
} as const;

/** Parse a user-typed number; accepts a comma decimal separator. */
export function parseNumber(raw: string): number | null {
  const s = raw.trim().replace(",", ".");
  if (s === "" || !/^-?\d*\.?\d+$/.test(s)) return null;
  const n = Number(s);
  return Number.isFinite(n) ? n : null;
}

export function validateName(value: string, label = "Name"): string | null {
  const v = value.trim();
  if (!v) return `${label} is required.`;
  if (v.length > LIMITS.nameMax) return `${label} must be ${LIMITS.nameMax} characters or fewer.`;
  return null;
}

export function validateRange(raw: string, label: string, min: number, max: number, unit = "m"): string | null {
  const n = parseNumber(raw);
  if (raw.trim() === "") return `${label} is required.`;
  if (n === null) return `${label} must be a number.`;
  if (n <= 0) return `${label} must be greater than zero.`;
  if (n < min || n > max) return `${label} must be between ${min} and ${max} ${unit}.`;
  return null;
}

export const validateRoomDim = (raw: string, label: string) =>
  validateRange(raw, label, LIMITS.roomMin, LIMITS.roomMax);

export function validateEmail(value: string): string | null {
  const v = value.trim();
  if (!v) return "Email is required.";
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v)) return "Enter a valid email address.";
  return null;
}

export function validatePassword(value: string): string | null {
  if (!value) return "Password is required.";
  if (value.length < LIMITS.passwordMin) return `Password must be at least ${LIMITS.passwordMin} characters.`;
  return null;
}
