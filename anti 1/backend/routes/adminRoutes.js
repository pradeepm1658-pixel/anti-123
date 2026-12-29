const express = require('express');
const router = express.Router();
const adminController = require('../controllers/adminController');
const reviewController = require('../controllers/reviewController');
const { authenticateToken, requireAdmin } = require('../middleware/authMiddleware');

router.use(authenticateToken);
router.use(requireAdmin);

router.get('/stats', adminController.getAdminStats);
router.get('/users', adminController.getAllUsers);
router.get('/bookings', adminController.getAllBookings);
router.get('/reviews', reviewController.getAllReviews);
router.delete('/reviews/:id', reviewController.deleteReview);
router.post('/reset', adminController.resetDatabase);

// Admin EV Models Management
const vehicleController = require('../controllers/vehicleController');
router.get('/vehicles', vehicleController.getAllVehicles);
router.post('/vehicles', vehicleController.createVehicle);
router.put('/vehicles/:id', vehicleController.updateVehicle);
router.delete('/vehicles/:id', vehicleController.deleteVehicle);

module.exports = router;
