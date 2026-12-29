const express = require('express');
const cors = require('cors');
const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '.env') });

const authRoutes = require('./routes/authRoutes');
const stationRoutes = require('./routes/stationRoutes');
const recommendationRoutes = require('./routes/recommendationRoutes');
const bookingRoutes = require('./routes/bookingRoutes');
const adminRoutes = require('./routes/adminRoutes');
const vehicleRoutes = require('./routes/vehicleRoutes');
const reportRoutes = require('./routes/reportRoutes');
const routeRoutes = require('./routes/routeRoutes');
const notificationRoutes = require('./routes/notificationRoutes');
const currencyConfig = require('./config/currencyConfig');

const app = express();
const PORT = process.env.PORT || 5000;

// CORS configuration (supports same-origin, local dev, and optional split deployment via CORS_ORIGIN)
const allowedOrigins = (process.env.CORS_ORIGIN || '')
  .split(',')
  .map(o => o.trim().replace(/\/$/, ''))
  .filter(Boolean);

const corsOptions = {
  origin(origin, callback) {
    // Allow same-origin and non-browser requests with no Origin header
    if (!origin) return callback(null, true);
    const normalized = origin.replace(/\/$/, '');
    if (allowedOrigins.length > 0) {
      if (allowedOrigins.includes('*') || allowedOrigins.includes(normalized)) {
        return callback(null, true);
      }
      return callback(new Error(`CORS policy blocked origin: ${origin}`));
    }
    return callback(null, true);
  },
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization']
};

// Middleware
app.use(cors(corsOptions));
app.options('*', cors(corsOptions));
app.use(express.json());

// API Routes
app.use('/api/auth', authRoutes);
app.use('/api/stations', stationRoutes);
app.use('/api/recommendations', recommendationRoutes);
app.use('/api/bookings', bookingRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api/vehicles', vehicleRoutes);
app.use('/api/reports', reportRoutes);
app.use('/api/routes', routeRoutes);
app.use('/api/notifications', notificationRoutes);

// Health check endpoint
app.get('/api/health', (req, res) => {
  res.json({
    status: 'online',
    timestamp: new Date().toISOString(),
    service: 'EV Charging Station Management & Smart Recommendation API',
    version: '1.0.0',
    environment: process.env.VERCEL ? 'vercel-serverless' : (process.env.NODE_ENV || 'development'),
    database: process.env.VERCEL ? 'json-tmp-ephemeral' : 'json-local',
    config: {
      jwtConfigured: Boolean(process.env.JWT_SECRET),
      googleMapsConfigured: Boolean(process.env.GOOGLE_MAPS_API_KEY),
      corsRestricted: allowedOrigins.length > 0
    }
  });
});

// Client configuration endpoint (Google Maps API key and Currency Config)
app.get('/api/config', (req, res) => {
  res.json({
    success: true,
    googleMapsApiKey: process.env.GOOGLE_MAPS_API_KEY || '',
    currency: {
      symbol: currencyConfig.CURRENCY_SYMBOL,
      code: currencyConfig.CURRENCY_CODE,
      usdToInrRate: currencyConfig.USD_TO_INR_RATE
    }
  });
});

// 404 handler for unknown API routes (all HTTP methods)
app.all('/api/*', (req, res) => {
  res.status(404).json({ success: false, message: 'API route not found' });
});

// Serve static frontend assets only when running outside Vercel serverless
// (On Vercel, frontend/ is served directly from the Edge CDN via outputDirectory)
if (!process.env.VERCEL) {
  const frontendPath = path.join(__dirname, '..', 'frontend');
  app.use(express.static(frontendPath));

  app.get('*', (req, res) => {
    res.sendFile(path.join(frontendPath, 'index.html'));
  });
}

// Error handling middleware
app.use((err, req, res, next) => {
  if (err && err.message && err.message.startsWith('CORS policy blocked origin:')) {
    return res.status(403).json({ success: false, message: err.message });
  }
  if (err instanceof SyntaxError && err.status === 400 && 'body' in err) {
    return res.status(400).json({ success: false, message: 'Invalid JSON request payload.' });
  }
  console.error('Unhandled application error:', err);
  res.status(500).json({
    success: false,
    message: 'Internal server error occurred',
    error: process.env.NODE_ENV === 'development' ? err.message : undefined
  });
});

if (require.main === module) {
  app.listen(PORT, () => {
    console.log(`====================================================`);
    console.log(`⚡ EV Charging & Recommendation API Server Started!`);
    console.log(`🚀 Server running on: http://localhost:${PORT}`);
    console.log(`🖥️  Frontend accessible on: http://localhost:${PORT}`);
    console.log(`📡 API Health: http://localhost:${PORT}/api/health`);
    console.log(`====================================================`);
  });
}

module.exports = app;
