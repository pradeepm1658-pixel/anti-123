const mongoose = require('mongoose');

const BookingSchema = new mongoose.Schema({
  bookingCode: { type: String, required: true, unique: true },
  user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  userName: { type: String, required: true },
  userEmail: { type: String, required: true },
  station: { type: mongoose.Schema.Types.ObjectId, ref: 'Station', required: true },
  stationName: { type: String, required: true },
  stationLocation: { type: String, required: true },
  slot: { type: String, required: true },
  connectorType: { type: String, required: true },
  powerKW: { type: Number, required: true },
  date: { type: String, required: true },
  timeSlot: { type: String, required: true },
  batteryAtBooking: { type: Number, required: true },
  targetBattery: { type: Number, required: true },
  estimatedKWh: { type: Number, required: true },
  totalEstimatedPrice: { type: Number, required: true },
  status: {
    type: String,
    enum: ['Confirmed', 'Charging', 'Completed', 'Cancelled'],
    default: 'Confirmed'
  },
  qrToken: { type: String, required: true, unique: true },
  createdAt: { type: Date, default: Date.now },
  updatedAt: { type: Date, default: Date.now }
});

module.exports = mongoose.model('Booking', BookingSchema);
