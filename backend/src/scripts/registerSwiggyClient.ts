import 'dotenv/config';

const baseUrl = (process.env.SWIGGY_MCP_BASE_URL || 'https://mcp.swiggy.com').replace(/\/$/, '');
const redirectUri = process.env.SWIGGY_REDIRECT_URI;

if (!redirectUri) {
  throw new Error('Set SWIGGY_REDIRECT_URI in backend/.env before registering the OAuth client.');
}

const parsedBase = new URL(baseUrl);
if (parsedBase.protocol !== 'https:' || !['mcp.swiggy.com', 'mcp-staging.swiggy.com'].includes(parsedBase.hostname)) {
  throw new Error('SWIGGY_MCP_BASE_URL must be the official Swiggy MCP production or staging host.');
}

const callback = new URL(redirectUri);
if (callback.protocol !== 'https:' && !(callback.protocol === 'http:' && callback.hostname === 'localhost')) {
  throw new Error('Swiggy requires HTTPS callbacks, except localhost for local development.');
}

const response = await fetch(`${baseUrl}/auth/register`, {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({
    client_name: 'CampusLoop',
    redirect_uris: [redirectUri],
    grant_types: ['authorization_code', 'refresh_token'],
    response_types: ['code'],
    token_endpoint_auth_method: 'none',
  }),
  signal: AbortSignal.timeout(20_000),
});

const payload = await response.json() as { client_id?: string; error?: string; error_description?: string };
if (!response.ok || !payload.client_id) {
  throw new Error(payload.error_description || payload.error || `Swiggy OAuth client registration failed (${response.status}).`);
}

console.log('\nSwiggy OAuth client registered. Add this value to backend/.env:\n');
console.log(`SWIGGY_CLIENT_ID=${payload.client_id}`);
console.log('\nKeep the exact same SWIGGY_REDIRECT_URI registered with Swiggy. Do not commit backend/.env.\n');
