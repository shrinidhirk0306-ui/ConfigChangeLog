require('dotenv').config();
const dns = require('dns');
dns.setServers(['8.8.8.8', '1.1.1.1']);

if (process.env.NODE_ENV !== 'test' && !process.env.JWT_SECRET) {
  throw new Error('Fatal startup error: JWT_SECRET environment variable is missing. Configure JWT_SECRET in backend/.env.');
}

const express = require('express');
const cors = require('cors');
const morgan = require('morgan');
const connectDB = require('./config/db');
const apiRoutes = require('./routes');
const { errorHandler, notFound } = require('./middleware/errorHandler');

// Initialize Express application
const app = express();
const PORT = process.env.PORT || 5000;

// Connect to MongoDB (skip eager Atlas connection under unit/integration test runners)
if (process.env.NODE_ENV !== 'test') {
  connectDB();
}

// Global Middlewares
const allowedOrigins = new Set(
  (process.env.CORS_ORIGIN || '')
    .split(',')
    .map((origin) => origin.trim().replace(/\/+$/, ''))
    .filter(Boolean)
);
allowedOrigins.add('http://localhost:5173');

app.use(
  cors({
    origin: (origin, callback) => {
      // Allow requests without an Origin header (e.g., health checks, server-to-server, curl)
      if (!origin) {
        return callback(null, true);
      }
      const normalizedOrigin = origin.replace(/\/+$/, '');
      if (allowedOrigins.has(normalizedOrigin)) {
        return callback(null, true);
      }
      const corsError = new Error(`CORS policy: Origin '${origin}' is not allowed.`);
      corsError.statusCode = 403;
      return callback(corsError);
    },
    credentials: true,
  })
);
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

if (process.env.NODE_ENV !== 'production') {
  app.use(morgan('dev'));
}

// Ensure database connection is ready on serverless cold starts before running API queries
app.use('/api', async (req, res, next) => {
  if (process.env.NODE_ENV !== 'test' && req.path !== '/health') {
    const conn = await connectDB();
    if (!conn) {
      return res.status(503).json({
        success: false,
        message: 'Database connection is currently unavailable. Please verify MongoDB Atlas access.',
      });
    }
  }
  return next();
});

// API Routes
app.use('/api', apiRoutes);

// Root welcome endpoint
app.get('/', (req, res) => {
  res.json({
    message: 'Welcome to ConfigChange Log API',
    endpoints: {
      health: 'GET /api/health',
      settings: 'GET, POST /api/settings',
      settingById: 'GET /api/settings/:id',
      changes: 'GET, POST /api/changes',
      changeById: 'GET /api/changes/:id',
      approveChange: 'PATCH /api/changes/:id/approve',
      rejectChange: 'PATCH /api/changes/:id/reject',
      history: 'GET /api/history',
      dashboardStats: 'GET /api/dashboard/stats',
    },
  });
});

// Fallback & Error Handling Middlewares
app.use(notFound);
app.use(errorHandler);

// Start Server (only when running standalone outside test runners and Vercel serverless)
if (process.env.NODE_ENV !== 'test' && !process.env.VERCEL) {
  app.listen(PORT, '0.0.0.0', () => {
    console.log(`===============================================`);
    console.log(` ConfigChange Log Server running on 0.0.0.0:${PORT}`);
    console.log(` Environment: ${process.env.NODE_ENV || 'development'}`);
    console.log(` Health Check: http://localhost:${PORT}/api/health`);
    console.log(` Settings API: http://localhost:${PORT}/api/settings`);
    console.log(` Changes API:  http://localhost:${PORT}/api/changes`);
    console.log(` History API:  http://localhost:${PORT}/api/history`);
    console.log(` Dashboard:    http://localhost:${PORT}/api/dashboard/stats`);
    console.log(`===============================================`);
  });
}

module.exports = app;
