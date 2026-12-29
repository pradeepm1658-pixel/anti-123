const express = require('express');
const router = express.Router();
const stationController = require('../controllers/stationController');
const reviewController = require('../controllers/reviewController');
const { authenticateToken, requireAdmin } = require('../middleware/authMiddleware');

router.get('/', stationController.getAllStations);
router.get('/:id', stationController.getStationById);
router.post('/', authenticateToken, requireAdmin, stationController.createStation);
router.put('/:id', authenticateToken, requireAdmin, stationController.updateStation);
router.put('/:id/availability', authenticateToken, requireAdmin, stationController.updateAvailability);
router.delete('/:id', authenticateToken, requireAdmin, stationController.deleteStation);

// Reviews & Ratings routes
router.get('/:id/reviews', reviewController.getStationReviews);
router.get('/:id/reviews/eligibility', authenticateToken, reviewController.checkReviewEligibility);
router.post('/:id/reviews', authenticateToken, reviewController.addStationReview);

module.exports = router;

