const express = require('express');
const router = express.Router();
const recommendationController = require('../controllers/recommendationController');
const { authenticateToken } = require('../middleware/authMiddleware');

const optionalAuth = (req, res, next) => {
  const authHeader = req.headers['authorization'];
  if (authHeader) {
    return authenticateToken(req, res, next);
  }
  next();
};

// Optional auth: can work with token (uses user profile) or without token (uses query params)
router.get('/', optionalAuth, recommendationController.getSmartRecommendations);

// Specific station score breakdown
router.get('/station/:id', optionalAuth, recommendationController.getSingleStationScore);

module.exports = router;
