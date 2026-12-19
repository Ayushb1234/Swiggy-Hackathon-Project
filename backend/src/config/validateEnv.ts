import {
  isStrongJwtSecret,
  isValidBase64Key,
  parseAllowedOrigins,
  parseTrustProxy,
} from './security.js';

export function validateEnvironment(env: NodeJS.ProcessEnv = process.env): void {
  const problems: string[] = [];
  const nodeEnv = env.NODE_ENV || 'development';
  const isProduction = nodeEnv === 'production';

  if (!env.MONGODB_URI?.trim()) {
    problems.push('MONGODB_URI is required.');
  }

  if (!isStrongJwtSecret(env.JWT_SECRET)) {
    problems.push('JWT_SECRET must be at least 32 characters and must not be a placeholder. Generate a random secret.');
  }

  let origins: string[] = [];
  try {
    origins = parseAllowedOrigins(env.CLIENT_ORIGIN);
  } catch (error) {
    problems.push(error instanceof Error ? error.message : 'CLIENT_ORIGIN is invalid.');
  }

  if (isProduction && origins.some((origin) => !origin.startsWith('https://'))) {
    problems.push('Every CLIENT_ORIGIN must use HTTPS in production.');
  }

  try {
    parseTrustProxy(env.TRUST_PROXY);
  } catch (error) {
    problems.push(error instanceof Error ? error.message : 'TRUST_PROXY is invalid.');
  }

  if (env.SWIGGY_TOKEN_ENCRYPTION_KEY && !isValidBase64Key(env.SWIGGY_TOKEN_ENCRYPTION_KEY)) {
    problems.push('SWIGGY_TOKEN_ENCRYPTION_KEY must be a base64-encoded 32-byte key.');
  }

  if (env.ANALYTICS_HMAC_KEY && !isValidBase64Key(env.ANALYTICS_HMAC_KEY)) {
    problems.push('ANALYTICS_HMAC_KEY must be a base64-encoded 32-byte key.');
  }

  if (env.SWIGGY_CLIENT_ID) {
    if (!env.SWIGGY_REDIRECT_URI) problems.push('SWIGGY_REDIRECT_URI is required when SWIGGY_CLIENT_ID is configured.');
    if (!isValidBase64Key(env.SWIGGY_TOKEN_ENCRYPTION_KEY)) {
      problems.push('A valid SWIGGY_TOKEN_ENCRYPTION_KEY is required when Swiggy OAuth is configured.');
    }
    if (isProduction && env.SWIGGY_REDIRECT_URI && !env.SWIGGY_REDIRECT_URI.startsWith('https://')) {
      problems.push('SWIGGY_REDIRECT_URI must use HTTPS in production.');
    }
  }

  const port = Number(env.PORT || 4000);
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    problems.push('PORT must be an integer between 1 and 65535.');
  }

  if (problems.length > 0) {
    throw new Error(`CampusLoop configuration is invalid:\n- ${problems.join('\n- ')}`);
  }
}
