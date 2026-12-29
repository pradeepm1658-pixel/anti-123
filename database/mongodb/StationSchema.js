const mongoose = require('mongoose');

const ConnectorSubSchema = new mongoose.Schema({
  slot: { type: String, required: true },
  type: { type: String, required: true },
  powerKW: { type: Number, required: true },
  status: { type: String, enum: ['Available', 'Occupied', 'Maintenance'], default: 'Available' }
});

const StationSchema = new mongoose.Schema({
  name: { type: String, required: true },
  location: { type: String, required: true },
  city: { type: String, default: 'Metropolis' },
  coordinates: {
    lat: { type: Number, required: true },
    lng: { type: Number, required: true }
  },
  chargerTypes: [{ type: String }],
  totalPorts: { type: Number, required: true, default: 4 },
  availablePorts: { type: Number, required: true, default: 4 },
  chargingSpeed: { type: Number, required: true },
  powerCategory: { type: String, default: 'Fast DC' },
  pricePerKWh: { type: Number, required: true, default: 20.75 },
  operatingStatus: { type: String, enum: ['Online', 'Busy', 'Maintenance'], default: 'Online' },
  operatingHours: { type: String, default: '24/7' },
  rating: { type: Number, default: 4.5 },
  reviewsCount: { type: Number, default: 0 },
  amenities: [{ type: String }],
  connectors: [ConnectorSubSchema],
  createdAt: { type: Date, default: Date.now },
  updatedAt: { type: Date, default: Date.now }
});

// Geo-spatial index for location queries
StationSchema.index({ 'coordinates.lat': 1, 'coordinates.lng': 1 });

module.exports = mongoose.model('Station', StationSchema);
