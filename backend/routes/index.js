const express = require('express');
const router = express.Router();

const authRoutes = require('./authRoutes');
const settingsRoutes = require('./settingsRoutes');
const changesRoutes = require('./changesRoutes');
const historyRoutes = require('./historyRoutes');
const dashboardRoutes = require('./dashboardRoutes');

// Health check endpoint (Public)
router.get('/health', (req, res) => {
  res.status(200).json({
    status: 'ok',
    service: 'ConfigChange Log API',
    timestamp: new Date().toISOString(),
    uptime: process.uptime(),
  });
});

// Mount module routers
router.use('/auth', authRoutes);
router.use('/settings', settingsRoutes);
router.use('/changes', changesRoutes);
router.use('/history', historyRoutes);
router.use('/dashboard', dashboardRoutes);

module.exports = router;
