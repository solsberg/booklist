/**
 * Whether an error, or one it wraps, is an SQLite constraint failure such as
 * "SQLITE_CONSTRAINT_UNIQUE" or "SQLITE_CONSTRAINT_FOREIGNKEY". Drizzle may
 * wrap the driver's error, so this also looks at its cause.
 */
export function isConstraintError(error: unknown, code: string): boolean {
  if (!(error instanceof Error)) return false;
  if ((error as { code?: unknown }).code === code) return true;
  return isConstraintError(error.cause, code);
}
