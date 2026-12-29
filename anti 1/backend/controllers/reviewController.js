const db = require('../data/db');

// 1. Get all reviews for a station
const getStationReviews = (req, res) => {
  try {
    const stationId = req.params.id;
    const station = db.findStationById(stationId);
    if (!station) {
      return res.status(404).json({ success: false, message: 'Station not found.' });
    }

    const reviews = db.findReviewsByStationId(stationId);
    // Sort descending by creation date
    reviews.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));

    // Compute distribution and average
    const distribution = { 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 };
    let sum = 0;
    reviews.forEach(r => {
      const star = Math.max(1, Math.min(5, Math.round(r.rating)));
      distribution[star] = (distribution[star] || 0) + 1;
      sum += r.rating;
    });

    const avgRating = reviews.length > 0
      ? Math.round((sum / reviews.length) * 10) / 10
      : (station.rating || 5.0);

    res.json({
      success: true,
      stationId,
      averageRating: avgRating,
      reviewsCount: reviews.length,
      distribution,
      reviews
    });
  } catch (err) {
    console.error('Error fetching station reviews:', err);
    res.status(500).json({ success: false, message: 'Server error retrieving reviews.' });
  }
};

// 2. Check user review eligibility for a station
const checkReviewEligibility = (req, res) => {
  try {
    const stationId = req.params.id;
    const user = req.user;

    const station = db.findStationById(stationId);
    if (!station) {
      return res.status(404).json({ success: false, message: 'Station not found.' });
    }

    // Find all bookings for this user at this station
    const userBookings = db.findBookingsByUserId(user.id).filter(b => b.stationId === stationId);
    const completedBookings = userBookings.filter(b => b.status === 'Completed');

    // Find which bookings have already been reviewed
    const stationReviews = db.findReviewsByStationId(stationId);
    const userReviews = stationReviews.filter(r => r.userId === user.id);
    const reviewedBookingIds = userReviews.map(r => r.bookingId).filter(Boolean);

    // Eligible bookings: completed but not yet reviewed
    const eligibleBookings = completedBookings.filter(b => !reviewedBookingIds.includes(b.id));
    const isEligible = eligibleBookings.length > 0;

    let reason = null;
    if (!isEligible) {
      if (completedBookings.length === 0) {
        reason = 'Only drivers with a verified completed charging session at this station can submit a review.';
      } else {
        reason = 'You have already reviewed all your completed charging sessions at this station.';
      }
    }

    res.json({
      success: true,
      stationId,
      isEligible,
      reason,
      totalCompletedBookings: completedBookings.length,
      eligibleBookings: eligibleBookings.map(b => ({
        id: b.id,
        date: b.date,
        timeSlot: b.timeSlot,
        slot: b.slot,
        powerKW: b.powerKW,
        estimatedKWh: b.estimatedKWh
      })),
      reviewedBookingIds
    });
  } catch (err) {
    console.error('Error checking review eligibility:', err);
    res.status(500).json({ success: false, message: 'Server error checking eligibility.' });
  }
};

// 3. Add a new verified review for a station
const addStationReview = (req, res) => {
  try {
    const stationId = req.params.id;
    const user = req.user;
    const { rating, comment, bookingId } = req.body;

    const station = db.findStationById(stationId);
    if (!station) {
      return res.status(404).json({ success: false, message: 'Charging station not found.' });
    }

    // Input validation
    const numRating = parseInt(rating, 10);
    if (isNaN(numRating) || numRating < 1 || numRating > 5) {
      return res.status(400).json({ success: false, message: 'Star rating must be an integer between 1 and 5.' });
    }

    if (!comment || typeof comment !== 'string' || comment.trim().length < 5) {
      return res.status(400).json({ success: false, message: 'Review comment must be at least 5 characters long.' });
    }

    // Verify completed booking requirement
    const userBookings = db.findBookingsByUserId(user.id).filter(b => b.stationId === stationId);
    const completedBookings = userBookings.filter(b => b.status === 'Completed');

    if (completedBookings.length === 0) {
      return res.status(403).json({
        success: false,
        message: 'Reviews are only permitted for users with a verified completed charging session at this station.'
      });
    }

    // Check duplicate review prevention
    const existingStationReviews = db.findReviewsByStationId(stationId);
    const userReviews = existingStationReviews.filter(r => r.userId === user.id);
    const reviewedBookingIds = new Set(userReviews.map(r => r.bookingId).filter(Boolean));

    let targetBooking = null;
    if (bookingId) {
      targetBooking = completedBookings.find(b => b.id === bookingId);
      if (!targetBooking) {
        return res.status(400).json({
          success: false,
          message: 'The selected booking is not a verified completed session for this station.'
        });
      }
      if (reviewedBookingIds.has(targetBooking.id)) {
        return res.status(400).json({
          success: false,
          message: 'A review has already been submitted for this completed booking.'
        });
      }
    } else {
      // Auto-associate with the first unreviewed completed booking
      targetBooking = completedBookings.find(b => !reviewedBookingIds.has(b.id));
      if (!targetBooking) {
        return res.status(400).json({
          success: false,
          message: 'You have already reviewed all your completed charging sessions at this station.'
        });
      }
    }

    // Create the review
    const newReview = {
      id: 'rev_' + Date.now(),
      stationId: station.id,
      userId: user.id,
      userName: user.name || 'Verified EV Driver',
      bookingId: targetBooking.id,
      rating: numRating,
      comment: comment.trim(),
      createdAt: new Date().toISOString()
    };

    db.addReview(newReview);

    // Recalculate station average rating & total reviews count
    const allReviews = db.findReviewsByStationId(station.id);
    const sum = allReviews.reduce((acc, r) => acc + r.rating, 0);
    const updatedRating = Math.round((sum / allReviews.length) * 10) / 10;
    const updatedReviewsCount = allReviews.length;

    const updatedStation = db.updateStation(station.id, {
      rating: updatedRating,
      reviewsCount: updatedReviewsCount
    });

    res.status(201).json({
      success: true,
      message: 'Review submitted successfully!',
      review: newReview,
      station: updatedStation
    });
  } catch (err) {
    console.error('Error submitting review:', err);
    res.status(500).json({ success: false, message: 'Server error processing review.' });
  }
};

// 4. Admin: Get all reviews across all stations
const getAllReviews = (req, res) => {
  try {
    const reviews = db.getReviews();
    const stations = db.getStations();
    const stationMap = {};
    stations.forEach(s => { stationMap[s.id] = s.name; });

    const enriched = reviews.map(r => ({
      ...r,
      stationName: stationMap[r.stationId] || 'Station'
    }));

    res.json({ success: true, count: enriched.length, reviews: enriched });
  } catch (err) {
    console.error('Error fetching all reviews:', err);
    res.status(500).json({ success: false, message: 'Server error retrieving reviews.' });
  }
};

// 5. Admin: Moderate / Delete an inappropriate review
const deleteReview = (req, res) => {
  try {
    const reviewId = req.params.id;
    const review = db.findReviewById(reviewId);
    if (!review) {
      return res.status(404).json({ success: false, message: 'Review not found.' });
    }

    const stationId = review.stationId;
    db.deleteReview(reviewId);

    // Recalculate station average rating & total reviews count
    if (stationId) {
      const remainingReviews = db.findReviewsByStationId(stationId);
      const avg = remainingReviews.length > 0
        ? Math.round((remainingReviews.reduce((sum, r) => sum + r.rating, 0) / remainingReviews.length) * 10) / 10
        : 5.0;
      db.updateStation(stationId, {
        rating: avg,
        reviewsCount: remainingReviews.length
      });
    }

    res.json({
      success: true,
      message: 'Review removed successfully.'
    });
  } catch (err) {
    console.error('Error deleting review:', err);
    res.status(500).json({ success: false, message: 'Server error moderating review.' });
  }
};

module.exports = {
  getStationReviews,
  checkReviewEligibility,
  addStationReview,
  getAllReviews,
  deleteReview
};

