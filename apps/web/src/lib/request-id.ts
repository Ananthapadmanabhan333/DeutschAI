const VALID_REQUEST_ID = /^[A-Za-z0-9._-]{1,128}$/;

/** Reuse a well-formed inbound X-Request-ID (same rule as the backend) or create a new one. */
export function resolveRequestId(inbound: string | null | undefined): string {
  return inbound && VALID_REQUEST_ID.test(inbound) ? inbound : crypto.randomUUID();
}
