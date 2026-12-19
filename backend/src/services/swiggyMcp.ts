import { SwiggyConnection } from '../models/SwiggyConnection.js';
import { decryptSecret, encryptSecret } from '../utils/secretBox.js';

export function getSwiggyMcpBaseUrl() {
  const configured = (process.env.SWIGGY_MCP_BASE_URL || 'https://mcp.swiggy.com').replace(/\/$/, '');
  const url = new URL(configured);
  const allowedHosts = new Set(['mcp.swiggy.com', 'mcp-staging.swiggy.com']);
  if (url.protocol !== 'https:' || !allowedHosts.has(url.hostname)) {
    throw new Error('SWIGGY_MCP_BASE_URL must use the official Swiggy MCP production or staging host over HTTPS.');
  }
  return url.origin;
}

export class SwiggyMcpError extends Error {
  constructor(message: string, public status?: number, public rpcCode?: number) {
    super(message);
    this.name = 'SwiggyMcpError';
  }
}

type TokenResponse = {
  access_token?: string;
  refresh_token?: string;
  expires_in?: number;
  error?: string;
  error_description?: string;
};

function configuredClientId() {
  const value = process.env.SWIGGY_CLIENT_ID;
  if (!value) throw new Error('Swiggy client is not configured.');
  return value;
}

async function readJsonResponse(response: Response): Promise<any> {
  const text = await response.text();
  if (!text) return {};
  try { return JSON.parse(text); } catch {
    // Streamable HTTP deployments may wrap JSON-RPC in SSE data frames.
    const dataLine = text.split(/\r?\n/).find((line) => line.startsWith('data:'));
    if (dataLine) {
      try { return JSON.parse(dataLine.slice(5).trim()); } catch { /* use the safe error below */ }
    }
    throw new SwiggyMcpError('Swiggy returned an unreadable response.', response.status);
  }
}

async function refreshConnection(connection: any): Promise<string> {
  const refreshToken = decryptSecret(connection.encryptedRefreshToken);
  const response = await fetch(`${getSwiggyMcpBaseUrl()}/auth/token`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ grant_type: 'refresh_token', refresh_token: refreshToken, client_id: configuredClientId() }),
    signal: AbortSignal.timeout(20_000),
  });
  const payload = await readJsonResponse(response) as TokenResponse;
  if (!response.ok || !payload.access_token) {
    throw new SwiggyMcpError(payload.error === 'invalid_grant' ? 'Your Swiggy session expired or was revoked. Disconnect and connect Swiggy again.' : (payload.error_description || 'Your Swiggy session could not be refreshed. Please reconnect.'), response.status);
  }

  // If the provider does not rotate the refresh token, the current one stays valid.
  const nextRefreshToken = payload.refresh_token || refreshToken;
  const expiresIn = Number(payload.expires_in || 0);
  if (!expiresIn) throw new SwiggyMcpError('Swiggy refresh response did not include token expiry.');

  connection.encryptedAccessToken = encryptSecret(payload.access_token);
  connection.encryptedRefreshToken = encryptSecret(nextRefreshToken);
  connection.accessTokenExpiresAt = new Date(Date.now() + expiresIn * 1000);
  await connection.save();
  return payload.access_token;
}

async function getFreshAccessToken(connection: any): Promise<string> {
  if (new Date(connection.accessTokenExpiresAt).getTime() <= Date.now() + 60_000) {
    return refreshConnection(connection);
  }
  return decryptSecret(connection.encryptedAccessToken);
}

async function postMcpJsonRpc(accessToken: string, body: Record<string, unknown>) {
  const response = await fetch(`${getSwiggyMcpBaseUrl()}/food`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
      Accept: 'application/json, text/event-stream',
    },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(30_000),
  });

  const envelope = await readJsonResponse(response);
  if (!response.ok) {
    throw new SwiggyMcpError(
      response.status === 419
        ? 'Your Swiggy session was revoked. Disconnect and connect Swiggy again.'
        : (envelope?.message || envelope?.error?.message || 'Swiggy request failed.'),
      response.status === 419 ? 401 : response.status,
    );
  }
  if (envelope?.error) {
    throw new SwiggyMcpError(
      envelope.error.message || 'Swiggy MCP request failed.',
      undefined,
      Number(envelope.error.code),
    );
  }
  return envelope;
}

async function rawToolCall(accessToken: string, name: string, args: Record<string, unknown>) {
  // Swiggy uses stateless Streamable HTTP, but the MCP client still follows
  // the documented initialize -> initialized -> tools/list -> tools/call flow.
  await postMcpJsonRpc(accessToken, {
    jsonrpc: '2.0',
    id: 1,
    method: 'initialize',
    params: {
      protocolVersion: '2025-03-26',
      capabilities: {},
      clientInfo: { name: 'CampusLoop', version: '1.0.0' },
    },
  });

  await postMcpJsonRpc(accessToken, {
    jsonrpc: '2.0',
    method: 'notifications/initialized',
  });

  const toolListEnvelope = await postMcpJsonRpc(accessToken, {
    jsonrpc: '2.0',
    id: 2,
    method: 'tools/list',
    params: {},
  });
  const availableTools = toolListEnvelope?.result?.tools;
  if (!Array.isArray(availableTools) || !availableTools.some((tool: any) => tool?.name === name)) {
    throw new SwiggyMcpError(`The connected Swiggy account does not currently expose the ${name} tool.`, 403);
  }

  const envelope = await postMcpJsonRpc(accessToken, {
    jsonrpc: '2.0',
    id: 3,
    method: 'tools/call',
    params: { name, arguments: args },
  });

  const result = envelope?.result ?? envelope;
  if (result?.isError) {
    const message = Array.isArray(result.content)
      ? result.content.find((item: any) => item.type === 'text')?.text
      : undefined;
    throw new SwiggyMcpError(message || 'Swiggy could not complete that request.');
  }

  let payload = result?.structuredContent ?? result?.data ?? result;
  if (!result?.structuredContent && Array.isArray(result?.content)) {
    const textBlock = result.content.find((item: any) => item.type === 'text')?.text;
    if (typeof textBlock === 'string') {
      try { payload = JSON.parse(textBlock); } catch { /* structured content is preferred */ }
    }
  }
  if (payload?.success === false) {
    throw new SwiggyMcpError(payload?.error?.message || payload?.message || 'Swiggy tool returned an error.');
  }
  return payload?.data ?? payload;
}

export async function callSwiggyForUser(userId: string, name: string, args: Record<string, unknown>) {
  const connection = await SwiggyConnection.findOne({ userId }).select('+encryptedAccessToken +encryptedRefreshToken');
  if (!connection) throw new SwiggyMcpError('Connect your Swiggy account first.', 409);

  let accessToken = await getFreshAccessToken(connection);
  try {
    return await rawToolCall(accessToken, name, args);
  } catch (error) {
    const authFailure = error instanceof SwiggyMcpError && (error.status === 401 || error.rpcCode === -32001);
    if (!authFailure) throw error;
    accessToken = await refreshConnection(connection);
    return rawToolCall(accessToken, name, args);
  }
}

export async function revokeSwiggySession(userId: string) {
  const connection = await SwiggyConnection.findOne({ userId }).select('+encryptedAccessToken +encryptedRefreshToken');
  if (!connection) return;
  try {
    const accessToken = await getFreshAccessToken(connection);
    await fetch(`${getSwiggyMcpBaseUrl()}/auth/logout`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${accessToken}` },
      signal: AbortSignal.timeout(10_000),
    });
  } catch {
    // Local disconnect must still remove the stored connection if Swiggy is unavailable.
  }
  await SwiggyConnection.deleteOne({ _id: connection._id });
}

export async function exchangeAuthorizationCode(code: string, verifier: string, redirectUri: string) {
  const response = await fetch(`${getSwiggyMcpBaseUrl()}/auth/token`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      grant_type: 'authorization_code',
      code,
      code_verifier: verifier,
      client_id: configuredClientId(),
      redirect_uri: redirectUri,
    }),
    signal: AbortSignal.timeout(20_000),
  });
  const payload = await readJsonResponse(response) as TokenResponse;
  if (!response.ok || !payload.access_token) {
    throw new SwiggyMcpError(payload.error_description || payload.error || 'Could not complete Swiggy authorization.', response.status);
  }
  const expiresIn = Number(payload.expires_in || 0);
  if (!expiresIn) throw new SwiggyMcpError('Swiggy authorization response did not include token expiry.');
  return {
    accessToken: payload.access_token,
    refreshToken: payload.refresh_token || payload.access_token,
    expiresAt: new Date(Date.now() + expiresIn * 1000),
  };
}

export function swiggyIntegrationConfigured() {
  const redirectUri = process.env.SWIGGY_REDIRECT_URI;
  const key = process.env.SWIGGY_TOKEN_ENCRYPTION_KEY;
  let validRedirect = false;
  try {
    if (redirectUri) {
      const parsed = new URL(redirectUri);
      validRedirect = parsed.protocol === 'https:' || (parsed.protocol === 'http:' && parsed.hostname === 'localhost');
    }
  } catch { validRedirect = false; }
  return Boolean(process.env.SWIGGY_CLIENT_ID && validRedirect && key && Buffer.from(key, 'base64').length === 32);
}
