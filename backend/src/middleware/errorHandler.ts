import type { ErrorRequestHandler } from 'express';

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
