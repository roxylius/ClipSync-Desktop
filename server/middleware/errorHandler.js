const errorHandler = (err, req, res, _next) => {
  console.error(err.stack || err.message || err);
  const status = err.status || 500;
  const message = err.message || 'Internal Server Error';
  res.status(status).json({ message });
};

module.exports = errorHandler;
