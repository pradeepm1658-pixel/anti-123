const mongoose = require('mongoose');

const ReviewSchema = new mongoose.Schema({
  id: {
    type: String,
    required: true,
    unique: true
  },
  stationId: {
    type: String,
    required: true,
    ref: 'Station',
    index: true
  },
  userId: {
    type: String,
    required: true,
    ref: 'User',
    index: true
  },
  userName: {
    type: String,
    required: true
  },
  bookingId: {
    type: String,
    required: true,
    unique: true // Prevent duplicate reviews for the same completed booking
  },
  rating: {
    type: Number,
    required: true,
    min: 1,
    max: 5
  },
  comment: {
    type: String,
    required: true,
    minlength: 5,
    maxlength: 1500
  },
  createdAt: {
    type: Date,
    default: Date.now
  }
});

module.exports = mongoose.model('Review', ReviewSchema);
