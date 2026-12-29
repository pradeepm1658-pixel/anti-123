const express = require('express');
const router = express.Router();
const reportController = require('../controllers/reportController');
const { authenticateToken, requireAdmin } = require('../middleware/authMiddleware');

// Drivers can create reports
router.post('/', authenticateToken, reportController.createReport);

// Admin can view, update, and delete reports
router.get('/', authenticateToken, requireAdmin, reportController.getAllReports);
router.put('/:id', authenticateToken, requireAdmin, reportController.updateReportStatus);
router.delete('/:id', authenticateToken, requireAdmin, reportController.deleteReport);

module.exports = router;
