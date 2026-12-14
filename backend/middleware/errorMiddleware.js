const ApiError = require('../utils/ApiError');

const notFound = (req, res, next) => {
  next(new ApiError(404, `Route not found: ${req.originalUrl}`));
};

// eslint-disable-next-line no-unused-vars
const errorHandler = (err, req, res, next) => {
  let statusCode = err.statusCode;
  let message = err.message || 'Internal server error';

  if (!statusCode) {
    if (err.name === 'ValidationError' || err.name === 'CastError') {
      statusCode = 400;
      if (err.name === 'CastError') message = 'Invalid resource ID.';
    } else if (err.name === 'MulterError') {
      statusCode = 400;
      if (err.code === 'LIMIT_FILE_SIZE') message = 'Image file size must not exceed 5MB.';
      else if (err.code === 'LIMIT_FILE_COUNT') message = 'You can upload up to 5 images at once.';
    } else if (err.name === 'JsonWebTokenError' || err.name === 'TokenExpiredError') {
      statusCode = 401;
      message = 'Invalid or expired token. Please log in again.';
    } else {
      statusCode = 500;
    }
  }

  if (process.env.NODE_ENV !== 'production' && process.env.NODE_ENV !== 'test') {
    console.error('Error:', err);
  }

  const payload = {
    success: false,
    message,
  };
  if (err.details) payload.details = err.details;
  if (process.env.NODE_ENV !== 'production') {
    payload.stack = err.stack;
  }
  res.status(statusCode).json(payload);
};

module.exports = { notFound, errorHandler };
