import type { ErrorRequestHandler } from 'express';
import mongoose from 'mongoose';
import { AiServiceError } from '../services/aiAssistant.js';
import { SwiggyMcpError } from '../services/swiggyMcp.js';

export const errorHandler: ErrorRequestHandler = (error: unknown, req, res, _next) => {
  const err = error as { code?: number; status?: number; statusCode?: number; type?: string };
  const requestId = String(res.getHeader('x-request-id') || 'unavailable');

  if (err?.code === 11000) {
    res.status(409).json({ message: 'This record already exists.', requestId });
    return;
  }

  if (err?.type === 'entity.too.large') {
    res.status(413).json({ message: 'Request body is too large.', requestId });
    return;
  }

  if (err?.type === 'entity.parse.failed') {
    res.status(400).json({ message: 'Request body contains invalid JSON.', requestId });
    return;
  }

  if (error instanceof mongoose.Error.ValidationError || error instanceof mongoose.Error.CastError) {
    res.status(400).json({ message: 'Some of the submitted details are invalid. Check them and try again.', requestId });
    return;
  }

  // Swiggy failures belong to the connected account, not to the CampusLoop session, so never relay a 401.
  if (error instanceof SwiggyMcpError) {
    const swiggyStatus = error.status === 409 || error.status === 401 ? 409 : error.status === 429 ? 429 : 502;
    res.status(swiggyStatus).json({ message: error.message, requestId });
    return;
  }

  // A bad or exhausted OpenAI key must not look like an expired CampusLoop session.
  if (error instanceof AiServiceError) {
    console.error(JSON.stringify({ level: 'error', requestId, errorName: error.name, detail: error.message }));
    res.status(502).json({ message: 'The AI assistant is temporarily unavailable. Please try again shortly.', requestId });
    return;
  }

  const status = Number(err?.status || err?.statusCode || 500);
  if (status >= 400 && status < 500) {
    res.status(status).json({ message: 'The request could not be processed.', requestId });
    return;
  }

  // Keep the server log useful for correlation without logging bodies or upstream credentials.
  console.error(JSON.stringify({
    level: 'error',
    requestId,
    method: req.method,
    path: req.path,
    errorName: error instanceof Error ? error.name : 'UnknownError',
  }));

  res.status(500).json({ message: 'Something went wrong. Please try again.', requestId });
};
