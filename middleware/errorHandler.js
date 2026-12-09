const { ZodError } = require('zod');

class ApiError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

const asyncHandler = (fn) => (req, res, next) => {
  Promise.resolve(fn(req, res, next)).catch(next);
};

function errorHandler(error, _req, res, _next) {
  if (error instanceof ZodError) {
    return res.status(400).json({ error: error.issues[0]?.message || 'Invalid input' });
  }
  if (error?.code === 11000) {
    return res.status(409).json({ error: 'This record already exists' });
  }
  const status = error instanceof ApiError ? error.status : error?.status === 413 ? 413 : 500;
  if (status >= 500) {
    console.error(error);
  }
  return res
    .status(status)
    .json({ error: status === 500 ? 'Something went wrong. Please try again.' : error.message });
}

function notFoundHandler(_req, res) {
  res.status(404).json({ error: 'API route not found' });
}

module.exports = {
  ApiError,
  asyncHandler,
  errorHandler,
  notFoundHandler,
};

