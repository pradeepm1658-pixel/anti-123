const db = require('../data/db');

const getAllRoutes = (req, res) => {
  try {
    const routes = db.getRoutes();
    const stations = db.getStations();
    const stationMap = {};
    stations.forEach(s => { stationMap[s.id] = s; });

    const enriched = routes.map(r => ({
      ...r,
      stationsList: (r.supportedStations || []).map(stId => stationMap[stId]).filter(Boolean)
    }));

    res.json({ success: true, count: enriched.length, routes: enriched });
  } catch (err) {
    console.error('Error fetching routes:', err);
    res.status(500).json({ success: false, message: 'Server error retrieving routes.' });
  }
};

const getRouteById = (req, res) => {
  try {
    const route = db.findRouteById(req.params.id);
    if (!route) {
      return res.status(404).json({ success: false, message: 'Route not found.' });
    }
    res.json({ success: true, route });
  } catch (err) {
    console.error('Error getting route:', err);
    res.status(500).json({ success: false, message: 'Server error retrieving route.' });
  }
};

const createRoute = (req, res) => {
  try {
    const {
      name,
      originCity,
      destinationCity,
      distanceKm,
      supportedStations,
      routeCoordinates,
      recommendedVehicleTypes,
      status
    } = req.body;

    if (!name || !originCity || !destinationCity) {
      return res.status(400).json({ success: false, message: 'Route name, origin, and destination are required.' });
    }

    const newRoute = {
      id: 'rt_' + Date.now(),
      name: name.trim(),
      originCity: originCity.trim(),
      destinationCity: destinationCity.trim(),
      distanceKm: parseFloat(distanceKm) || 50.0,
      supportedStations: Array.isArray(supportedStations) ? supportedStations : [],
      routeCoordinates: Array.isArray(routeCoordinates) ? routeCoordinates : [],
      recommendedVehicleTypes: Array.isArray(recommendedVehicleTypes) ? recommendedVehicleTypes : ['All EV Models'],
      status: status || 'Active',
      createdAt: new Date().toISOString()
    };

    db.addRoute(newRoute);

    res.status(201).json({
      success: true,
      message: 'Charging corridor route created successfully.',
      route: newRoute
    });
  } catch (err) {
    console.error('Error creating route:', err);
    res.status(500).json({ success: false, message: 'Server error creating route.' });
  }
};

const updateRoute = (req, res) => {
  try {
    const routeId = req.params.id;
    const existing = db.findRouteById(routeId);
    if (!existing) {
      return res.status(404).json({ success: false, message: 'Route not found.' });
    }

    const updated = db.updateRoute(routeId, req.body);
    res.json({
      success: true,
      message: 'Route updated successfully.',
      route: updated
    });
  } catch (err) {
    console.error('Error updating route:', err);
    res.status(500).json({ success: false, message: 'Server error updating route.' });
  }
};

const deleteRoute = (req, res) => {
  try {
    const routeId = req.params.id;
    const deleted = db.deleteRoute(routeId);
    if (!deleted) {
      return res.status(404).json({ success: false, message: 'Route not found.' });
    }
    res.json({ success: true, message: 'Route deleted successfully.' });
  } catch (err) {
    console.error('Error deleting route:', err);
    res.status(500).json({ success: false, message: 'Server error deleting route.' });
  }
};

module.exports = {
  getAllRoutes,
  getRouteById,
  createRoute,
  updateRoute,
  deleteRoute
};
