const express = require('express');
const cors = require('cors');
const morgan = require('morgan');

const apiRoutes = require('./routes');
const { redirectAndTrack } = require('./controllers/trackingController');
const { notFound, errorHandler } = require('./middleware/errorHandler');

const app = express();

// Behind a local proxy/none - trust loopback so req.ip is sensible.
app.set('trust proxy', true);

// Core middleware.
app.use(
  cors({
    origin: process.env.CLIENT_URL || 'http://localhost:5173',
    credentials: true,
  })
);
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
if (process.env.NODE_ENV !== 'test') {
  app.use(morgan('dev'));
}

// Root info route.
app.get('/', (_req, res) => {
  res.json({
    service: 'LinkEagle API',
    docs: 'See README.md',
    health: '/api/health',
  });
});

// Versionless API surface (auth, links, campaigns, analytics, conversions).
app.use('/api', apiRoutes);

// Public short-link redirect + click tracking. Must stay AFTER /api so that
// application routes are never shadowed by a short code.
app.get('/:code', redirectAndTrack);

// 404 + centralised error handling.
app.use(notFound);
app.use(errorHandler);

module.exports = app;
