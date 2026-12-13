// Detects a database that does not have the connection-requests migration (20261213110000) yet, so
// Connections keeps working without the requests section instead of failing.
type DatabaseError = { code?: string | null } | null | undefined;
const missingCodes = new Set(["42703", "42P01", "42883", "PGRST200", "PGRST202", "PGRST204", "PGRST205"]);

export function isMissingConnectionRequests(error: DatabaseError) {
  return Boolean(error?.code && missingCodes.has(error.code));
}
