export function parseAllowedOrigins(raw: string | undefined): string[] {
  const values = (raw || 'http://localhost:5173')
    .split(',')
    .map((value) => value.trim())
    .filter(Boolean);

  if (values.length === 0) {
    throw new Error('CLIENT_ORIGIN must contain at least one allowed origin.');
  }

  const origins = values.map((value) => {
    let parsed: URL;
    try {
      parsed = new URL(value);
    } catch {
      throw new Error(`CLIENT_ORIGIN contains an invalid URL: ${value}`);
    }

    if (!['http:', 'https:'].includes(parsed.protocol) || parsed.pathname !== '/' || parsed.search || parsed.hash) {
      throw new Error(`CLIENT_ORIGIN entries must be plain http(s) origins without paths: ${value}`);
    }

    return parsed.origin;
  });

  return [...new Set(origins)];
}

export function isAllowedOrigin(origin: string, allowedOrigins: string[]): boolean {
  try {
    const parsed = new URL(origin);
    return parsed.origin === origin && allowedOrigins.includes(parsed.origin);
  } catch {
    return false;
  }
}

export function isValidBase64Key(value: string | undefined): boolean {
  if (!value) return false;
  const normalized = value.trim();
  const decoded = Buffer.from(normalized, 'base64');
  return decoded.length === 32 && decoded.toString('base64') === normalized;
}

export function isStrongJwtSecret(value: string | undefined): boolean {
  if (!value || value.length < 32) return false;
  if (/^(replace|change|generate|paste|your-|development|password|secret)/i.test(value)) return false;
  return true;
}

export function parseTrustProxy(value: string | undefined): false | number {
  if (!value || value === '0' || value.toLowerCase() === 'false') return false;
  if (!/^\d+$/.test(value)) {
    throw new Error('TRUST_PROXY must be 0, false, or a non-negative hop count such as 1.');
  }
  const hops = Number(value);
  if (!Number.isSafeInteger(hops) || hops < 1 || hops > 10) {
    throw new Error('TRUST_PROXY must be between 1 and 10 when enabled.');
  }
  return hops;
}
