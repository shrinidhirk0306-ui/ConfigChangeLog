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

// Connect to MongoDB
connectDB();

// Global Middlewares
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

if (process.env.NODE_ENV !== 'production') {
  app.use(morgan('dev'));
}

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

// Start Server (only if not running under a test runner)
if (process.env.NODE_ENV !== 'test') {
  app.listen(PORT, () => {
    console.log(`===============================================`);
    console.log(` ConfigChange Log Server running on port ${PORT}`);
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
