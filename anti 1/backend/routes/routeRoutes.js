const express = require('express');
const router = express.Router();
const routeController = require('../controllers/routeController');
const { authenticateToken, requireAdmin } = require('../middleware/authMiddleware');

router.get('/', routeController.getAllRoutes);
router.get('/:id', routeController.getRouteById);

// Admin-only management
router.post('/', authenticateToken, requireAdmin, routeController.createRoute);
router.put('/:id', authenticateToken, requireAdmin, routeController.updateRoute);
router.delete('/:id', authenticateToken, requireAdmin, routeController.deleteRoute);

module.exports = router;
