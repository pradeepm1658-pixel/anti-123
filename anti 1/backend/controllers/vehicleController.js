const db = require('../data/db');
const { standardConnectors } = require('../data/seedData');

const OFFICIAL_CATEGORIES = [
  { id: "Electric Scooter", name: "Electric Scooter", icon: "🛵", description: "Urban & commuter electric scooters" },
  { id: "Electric Bike", name: "Electric Bike", icon: "🏍️", description: "Electric motorcycles & sport bikes" },
  { id: "Electric Three-Wheeler", name: "Electric Three-Wheeler", icon: "🛺", description: "Passenger e-autos & cargo e-rickshaws" },
  { id: "Electric Car", name: "Electric Car", icon: "🚗", description: "Electric hatchbacks, sedans & SUVs" },
  { id: "Electric Commercial Vehicle", name: "Electric Commercial Vehicle", icon: "🚚", description: "Electric mini trucks, pickups & vans" }
];

// 1. Get all vehicles with optional category, brand, and search filters
const getAllVehicles = (req, res) => {
  try {
    const { category, brand, search } = req.query;
    const vehicles = db.getVehicles({ category, brand, search });

    // Grouping stats
    const categoryCounts = {};
    OFFICIAL_CATEGORIES.forEach(c => { categoryCounts[c.id] = 0; });
    vehicles.forEach(v => {
      const cat = v.category || 'Electric Car';
      categoryCounts[cat] = (categoryCounts[cat] || 0) + 1;
    });

    res.json({
      success: true,
      count: vehicles.length,
      categoryCounts,
      vehicles
    });
  } catch (err) {
    console.error('Error fetching vehicles:', err);
    res.status(500).json({ success: false, message: 'Server error retrieving vehicles catalogue.' });
  }
};

// 2. Get single vehicle by ID
const getVehicleById = (req, res) => {
  try {
    const vehicle = db.findVehicleById(req.params.id);
    if (!vehicle) {
      return res.status(404).json({ success: false, message: 'Vehicle model not found.' });
    }
    res.json({ success: true, vehicle });
  } catch (err) {
    console.error('Error getting vehicle by ID:', err);
    res.status(500).json({ success: false, message: 'Server error fetching vehicle details.' });
  }
};

// 3. Get official EV categories
const getCategories = (req, res) => {
  try {
    const allVehicles = db.getVehicles();
    const categoriesWithCounts = OFFICIAL_CATEGORIES.map(cat => ({
      ...cat,
      count: allVehicles.filter(v => v.category === cat.id).length
    }));

    res.json({
      success: true,
      categories: categoriesWithCounts
    });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Server error retrieving EV categories.' });
  }
};

// 4. Get list of unique brands, optionally filtered by category
const getBrands = (req, res) => {
  try {
    const { category } = req.query;
    const vehicles = db.getVehicles(category ? { category } : {});
    const brandSet = new Set();
    vehicles.forEach(v => {
      if (v.brand && v.brand.trim()) {
        brandSet.add(v.brand.trim());
      }
    });

    const sortedBrands = Array.from(brandSet).sort((a, b) => a.localeCompare(b));
    res.json({
      success: true,
      count: sortedBrands.length,
      brands: sortedBrands
    });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Server error retrieving EV brands.' });
  }
};

// 5. Get standard charging connectors
const getConnectors = (req, res) => {
  try {
    const connectors = db.getStandardConnectors();
    res.json({
      success: true,
      connectors
    });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Server error retrieving connectors.' });
  }
};

// 6. Create new vehicle (Admin or user custom model registration)
const createVehicle = (req, res) => {
  try {
    const {
      brand,
      model,
      category,
      batteryCapacityKWh,
      maxChargingSpeedKW,
      preferredConnector,
      compatibleConnectors,
      efficiencyKWhPerKm,
      rangeKm,
      isCustom
    } = req.body;

    if (!model || !model.trim()) {
      return res.status(400).json({ success: false, message: 'EV model name is required.' });
    }

    const newVehicle = db.addVehicle({
      brand: brand ? brand.trim() : 'Custom Brand',
      model: model.trim(),
      category: category || 'Electric Car',
      batteryCapacityKWh: parseFloat(batteryCapacityKWh) || 30.0,
      maxChargingSpeedKW: parseFloat(maxChargingSpeedKW) || 25.0,
      preferredConnector: preferredConnector || 'Unknown / Needs Verification',
      compatibleConnectors: Array.isArray(compatibleConnectors) ? compatibleConnectors : [preferredConnector || 'Unknown / Needs Verification'],
      efficiencyKWhPerKm: parseFloat(efficiencyKWhPerKm) || 0.12,
      rangeKm: parseInt(rangeKm, 10) || 200,
      isCustom: Boolean(isCustom)
    });

    res.status(201).json({
      success: true,
      message: 'Vehicle model created successfully.',
      vehicle: newVehicle
    });
  } catch (err) {
    console.error('Error creating vehicle:', err);
    res.status(500).json({ success: false, message: 'Server error adding vehicle model.' });
  }
};

// 7. Update vehicle details (Admin)
const updateVehicle = (req, res) => {
  try {
    const updated = db.updateVehicle(req.params.id, req.body);
    if (!updated) {
      return res.status(404).json({ success: false, message: 'Vehicle model not found.' });
    }
    res.json({
      success: true,
      message: 'Vehicle model updated successfully.',
      vehicle: updated
    });
  } catch (err) {
    console.error('Error updating vehicle:', err);
    res.status(500).json({ success: false, message: 'Server error updating vehicle model.' });
  }
};

// 8. Delete vehicle model (Admin)
const deleteVehicle = (req, res) => {
  try {
    const deleted = db.deleteVehicle(req.params.id);
    if (!deleted) {
      return res.status(404).json({ success: false, message: 'Vehicle model not found.' });
    }
    res.json({
      success: true,
      message: 'Vehicle model removed successfully.'
    });
  } catch (err) {
    console.error('Error deleting vehicle:', err);
    res.status(500).json({ success: false, message: 'Server error deleting vehicle model.' });
  }
};

// 9. Get user's saved garage vehicles
const getUserGarage = (req, res) => {
  try {
    const garage = db.getUserGarage(req.user.id);
    if (!garage) {
      return res.status(404).json({ success: false, message: 'User not found.' });
    }
    res.json({
      success: true,
      activeVehicle: garage.activeVehicle,
      vehicles: garage.vehicles
    });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Server error fetching user garage.' });
  }
};

// 10. Add vehicle to user's saved garage
const addUserGarageVehicle = (req, res) => {
  try {
    const { vehicle, makeActive } = req.body;
    if (!vehicle || !vehicle.model) {
      return res.status(400).json({ success: false, message: 'Vehicle data is required.' });
    }

    const updatedUser = db.addUserVehicle(req.user.id, vehicle, makeActive);
    if (!updatedUser) {
      return res.status(404).json({ success: false, message: 'User not found.' });
    }

    const { passwordHash: _, ...safeUser } = updatedUser;
    res.json({
      success: true,
      message: `${vehicle.model} added to your EV garage successfully.`,
      user: safeUser,
      activeVehicle: safeUser.vehicle,
      vehicles: safeUser.vehicles
    });
  } catch (err) {
    console.error('Error adding vehicle to garage:', err);
    res.status(500).json({ success: false, message: 'Server error adding vehicle to garage.' });
  }
};

// 11. Set active garage vehicle
const setActiveGarageVehicle = (req, res) => {
  try {
    const vehicleId = req.params.vehicleId;
    const updatedUser = db.setActiveUserVehicle(req.user.id, vehicleId);
    if (!updatedUser) {
      return res.status(404).json({ success: false, message: 'Vehicle not found in garage.' });
    }

    const { passwordHash: _, ...safeUser } = updatedUser;
    res.json({
      success: true,
      message: `Active vehicle switched to ${safeUser.vehicle.model}.`,
      user: safeUser,
      activeVehicle: safeUser.vehicle
    });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Server error setting active vehicle.' });
  }
};

// 12. Remove vehicle from user's garage
const removeUserGarageVehicle = (req, res) => {
  try {
    const vehicleId = req.params.vehicleId;
    const updatedUser = db.removeUserVehicle(req.user.id, vehicleId);
    if (!updatedUser) {
      return res.status(404).json({ success: false, message: 'User not found.' });
    }

    const { passwordHash: _, ...safeUser } = updatedUser;
    res.json({
      success: true,
      message: 'Vehicle removed from your garage.',
      user: safeUser,
      activeVehicle: safeUser.vehicle,
      vehicles: safeUser.vehicles
    });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Server error removing vehicle from garage.' });
  }
};

module.exports = {
  OFFICIAL_CATEGORIES,
  getAllVehicles,
  getVehicleById,
  getCategories,
  getBrands,
  getConnectors,
  createVehicle,
  updateVehicle,
  deleteVehicle,
  getUserGarage,
  addUserGarageVehicle,
  setActiveGarageVehicle,
  removeUserGarageVehicle
};

