const mongoose = require('mongoose');

const UserSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true },
  email: { type: String, required: true, unique: true, lowercase: true, trim: true },
  passwordHash: { type: String, required: true },
  role: { type: String, enum: ['user', 'admin'], default: 'user' },
  vehicle: {
    model: { type: String, default: 'Tesla Model 3 Long Range' },
    batteryCapacityKWh: { type: Number, default: 78.1 },
    currentBatteryPercent: { type: Number, default: 35 },
    targetBatteryPercent: { type: Number, default: 85 },
    preferredConnector: { type: String, default: 'CCS2' },
    maxChargingSpeedKW: { type: Number, default: 250 }
  },
  location: {
    name: { type: String, default: 'Downtown Silicon Center' },
    lat: { type: Number, default: 12.9716 },
    lng: { type: Number, default: 77.5946 }
  },
  createdAt: { type: Date, default: Date.now }
});

module.exports = mongoose.model('User', UserSchema);
