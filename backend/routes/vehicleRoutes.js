const express = require('express');
const router = express.Router();
const vehicleController = require('../controllers/vehicleController');
const { authenticateToken, requireAdmin } = require('../middleware/authMiddleware');

// Public / Catalogue routes
router.get('/categories', vehicleController.getCategories);
router.get('/brands', vehicleController.getBrands);
router.get('/connectors', vehicleController.getConnectors);
router.get('/', vehicleController.getAllVehicles);
router.get('/:id', vehicleController.getVehicleById);

// Driver Garage routes (Authenticated)
router.get('/garage/my-vehicles', authenticateToken, vehicleController.getUserGarage);
router.post('/garage/add', authenticateToken, vehicleController.addUserGarageVehicle);
router.put('/garage/:vehicleId/activate', authenticateToken, vehicleController.setActiveGarageVehicle);
router.delete('/garage/:vehicleId', authenticateToken, vehicleController.removeUserGarageVehicle);

// Admin Vehicle Management routes
router.post('/', authenticateToken, requireAdmin, vehicleController.createVehicle);
router.put('/:id', authenticateToken, requireAdmin, vehicleController.updateVehicle);
router.delete('/:id', authenticateToken, requireAdmin, vehicleController.deleteVehicle);

module.exports = router;
