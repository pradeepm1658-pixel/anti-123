const db = require('../data/db');
const { convertUsdToInr } = require('../config/currencyConfig');

// Calculate Haversine distance in kilometers
function calculateHaversineDistance(lat1, lon1, lat2, lon2) {
  if (lat1 === undefined || lon1 === undefined || lat2 === undefined || lon2 === undefined) return 99999;
  const R = 6371; // Earth's radius in km
  const dLat = (lat2 - lat1) * (Math.PI / 180);
  const dLon = (lon2 - lon1) * (Math.PI / 180);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(lat1 * (Math.PI / 180)) *
    Math.cos(lat2 * (Math.PI / 180)) *
    Math.sin(dLon / 2) * Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(R * c * 10) / 10;
}

const getAllStations = (req, res) => {
  try {
    let stations = db.getStations();
    const { search, connector, status, minSpeed, maxPrice, lat, lng, radius } = req.query;

    const dataIssues = [];

    // Location-based 50 km radius filtering when lat & lng are supplied
    if (lat !== undefined && lng !== undefined) {
      const userLat = parseFloat(lat);
      const userLng = parseFloat(lng);

      if (isNaN(userLat) || isNaN(userLng) || userLat < -90 || userLat > 90 || userLng < -180 || userLng > 180) {
        return res.status(400).json({ success: false, message: 'Invalid latitude or longitude coordinates provided.' });
      }

      const radiusKm = parseFloat(radius) || 50.0;

      // Filter out stations with invalid or unverified coordinates
      stations = stations.filter(s => {
        if (!s || !s.coordinates || typeof s.coordinates.lat !== 'number' || typeof s.coordinates.lng !== 'number' || isNaN(s.coordinates.lat) || isNaN(s.coordinates.lng)) {
          dataIssues.push({
            stationId: s?.id,
            name: s?.name,
            issue: 'Station excluded: Missing, unverified or non-numeric geographic coordinates.'
          });
          return false;
        }

        const distKm = calculateHaversineDistance(userLat, userLng, s.coordinates.lat, s.coordinates.lng);
        s.distanceKm = distKm;

        // Estimated road travel time at 35 km/h urban average speed
        s.estimatedTravelMinutes = Math.max(2, Math.round((distKm / 35.0) * 60));
        s.travelTimeType = 'estimate_35kmh';

        // Estimated queue wait time
        const qCount = typeof s.queueCount === 'number' ? s.queueCount : 5;
        const totalPorts = Math.max(1, s.totalPorts || 4);
        const availPorts = Math.max(0, s.availablePorts || 0);
        if (availPorts > 0 && qCount === 0) {
          s.queueWaitMinutes = 0;
        } else {
          s.queueWaitMinutes = Math.max(0, Math.ceil((qCount - availPorts + 1) / totalPorts) * 20);
        }
        s.totalTimeToStartChargingMinutes = s.estimatedTravelMinutes + s.queueWaitMinutes;

        // Strict 50 km radius enforcement
        return distKm <= radiusKm;
      });

      // Sort nearby stations by distance ascending
      stations.sort((a, b) => a.distanceKm - b.distanceKm);

      return res.json({
        success: true,
        count: stations.length,
        radiusKm,
        userLocation: { lat: userLat, lng: userLng },
        dataIssues: dataIssues.length > 0 ? dataIssues : undefined,
        message: stations.length === 0 ? 'No EV charging stations found within 50 km of your current location' : undefined,
        stations
      });
    }

    // Default filters when no location is queried (e.g. global station directory / admin)
    if (search) {
      const q = search.toLowerCase();
      stations = stations.filter(s =>
        s.name.toLowerCase().includes(q) ||
        s.location.toLowerCase().includes(q) ||
        s.city.toLowerCase().includes(q)
      );
    }

    if (connector) {
      stations = stations.filter(s =>
        s.chargerTypes.some(c => c.toLowerCase() === connector.toLowerCase())
      );
    }

    if (status) {
      stations = stations.filter(s => s.operatingStatus.toLowerCase() === status.toLowerCase());
    }

    if (minSpeed) {
      stations = stations.filter(s => s.chargingSpeed >= parseFloat(minSpeed));
    }

    if (maxPrice) {
      stations = stations.filter(s => s.pricePerKWh <= parseFloat(maxPrice));
    }

    res.json({
      success: true,
      count: stations.length,
      stations
    });
  } catch (err) {
    console.error('Error fetching stations:', err);
    res.status(500).json({ success: false, message: 'Server error retrieving stations.' });
  }
};

const getStationById = (req, res) => {
  try {
    const station = db.findStationById(req.params.id);
    if (!station) {
      return res.status(404).json({ success: false, message: 'Charging station not found.' });
    }
    res.json({ success: true, station });
  } catch (err) {
    console.error('Error getting station details:', err);
    res.status(500).json({ success: false, message: 'Server error retrieving station.' });
  }
};

const createStation = (req, res) => {
  try {
    const {
      name,
      location,
      city,
      coordinates,
      chargerTypes,
      totalPorts,
      availablePorts,
      chargingSpeed,
      powerCategory,
      pricePerKWh,
      operatingStatus,
      operatingHours,
      amenities
    } = req.body;

    if (!name || !location || !chargingSpeed || !totalPorts) {
      return res.status(400).json({
        success: false,
        message: 'Name, location, chargingSpeed, and totalPorts are required.'
      });
    }

    const portsNum = parseInt(totalPorts, 10);
    const availNum = availablePorts !== undefined ? parseInt(availablePorts, 10) : portsNum;

    // Generate connectors
    const types = Array.isArray(chargerTypes) && chargerTypes.length > 0 ? chargerTypes : ['CCS2', 'Type 2'];
    const connectors = [];
    for (let i = 1; i <= portsNum; i++) {
      connectors.push({
        id: `conn_${Date.now()}_${i}`,
        slot: `Slot ${i}`,
        type: types[(i - 1) % types.length],
        powerKW: parseFloat(chargingSpeed),
        status: i <= availNum ? 'Available' : 'Occupied'
      });
    }

    const newStation = {
      id: 'st_' + Date.now(),
      name,
      location,
      city: city || 'Metropolis',
      coordinates: coordinates || { lat: 12.9750, lng: 77.6000 },
      chargerTypes: types,
      totalPorts: portsNum,
      availablePorts: Math.min(availNum, portsNum),
      chargingSpeed: parseFloat(chargingSpeed),
      powerCategory: powerCategory || (parseFloat(chargingSpeed) >= 150 ? 'Ultra-Fast DC' : 'Fast DC'),
      pricePerKWh: parseFloat(pricePerKWh) || convertUsdToInr(0.25),
      operatingStatus: operatingStatus || 'Online',
      operatingHours: operatingHours || '24/7',
      amenities: amenities || ['Restrooms', 'Free Wi-Fi'],
      rating: 4.8,
      reviewsCount: 1,
      connectors
    };

    db.addStation(newStation);

    res.status(201).json({
      success: true,
      message: 'Station created successfully.',
      station: newStation
    });
  } catch (err) {
    console.error('Error creating station:', err);
    res.status(500).json({ success: false, message: 'Server error creating station.' });
  }
};

const updateStation = (req, res) => {
  try {
    const stationId = req.params.id;
    const existing = db.findStationById(stationId);
    if (!existing) {
      return res.status(404).json({ success: false, message: 'Station not found.' });
    }

    const {
      name,
      location,
      city,
      coordinates,
      chargerTypes,
      totalPorts,
      availablePorts,
      chargingSpeed,
      powerCategory,
      pricePerKWh,
      operatingStatus,
      operatingHours,
      amenities
    } = req.body;

    const updates = {};
    if (name) updates.name = name.trim();
    if (location) updates.location = location.trim();
    if (city) updates.city = city.trim();
    if (coordinates && coordinates.lat !== undefined && coordinates.lng !== undefined) {
      updates.coordinates = { lat: parseFloat(coordinates.lat), lng: parseFloat(coordinates.lng) };
    }
    if (chargerTypes && Array.isArray(chargerTypes) && chargerTypes.length > 0) updates.chargerTypes = chargerTypes;
    if (chargingSpeed !== undefined) updates.chargingSpeed = parseFloat(chargingSpeed);
    if (powerCategory) updates.powerCategory = powerCategory;
    if (pricePerKWh !== undefined) updates.pricePerKWh = parseFloat(pricePerKWh);
    if (operatingStatus) updates.operatingStatus = operatingStatus;
    if (operatingHours) updates.operatingHours = operatingHours;
    if (amenities && Array.isArray(amenities)) updates.amenities = amenities;

    if (totalPorts !== undefined) {
      const newTotal = parseInt(totalPorts, 10);
      updates.totalPorts = newTotal;
      const targetAvail = availablePorts !== undefined ? parseInt(availablePorts, 10) : (existing.availablePorts || newTotal);
      updates.availablePorts = Math.min(newTotal, Math.max(0, targetAvail));
      
      const types = updates.chargerTypes || existing.chargerTypes || ['CCS2', 'Type 2'];
      const speed = updates.chargingSpeed || existing.chargingSpeed || 120;
      const connectors = [];
      for (let i = 1; i <= newTotal; i++) {
        connectors.push({
          id: `conn_${stationId}_${i}`,
          slot: `Slot ${i}`,
          type: types[(i - 1) % types.length],
          powerKW: speed,
          status: i <= updates.availablePorts ? 'Available' : 'Occupied'
        });
      }
      updates.connectors = connectors;
    } else if (availablePorts !== undefined) {
      updates.availablePorts = Math.min(existing.totalPorts, Math.max(0, parseInt(availablePorts, 10)));
    }

    const updated = db.updateStation(stationId, updates);
    res.json({
      success: true,
      message: 'Station updated successfully.',
      station: updated
    });
  } catch (err) {
    console.error('Error updating station:', err);
    res.status(500).json({ success: false, message: 'Server error updating station.' });
  }
};

const updateAvailability = (req, res) => {
  try {
    const stationId = req.params.id;
    const { availablePorts, operatingStatus, toggleSlot } = req.body;

    const station = db.findStationById(stationId);
    if (!station) {
      return res.status(404).json({ success: false, message: 'Station not found.' });
    }

    const updates = {};
    if (operatingStatus) {
      updates.operatingStatus = operatingStatus;
    }

    if (availablePorts !== undefined) {
      const newAvail = Math.max(0, Math.min(station.totalPorts, parseInt(availablePorts, 10)));
      updates.availablePorts = newAvail;
      if (station.connectors && Array.isArray(station.connectors)) {
        station.connectors.forEach((conn, idx) => {
          conn.status = idx < newAvail ? 'Available' : 'Occupied';
        });
        updates.connectors = station.connectors;
      }
    }

    // Toggle specific slot
    if (toggleSlot && station.connectors) {
      const conn = station.connectors.find(c => c.slot === toggleSlot || c.id === toggleSlot);
      if (conn) {
        conn.status = conn.status === 'Available' ? 'Occupied' : 'Available';
        // Recount available ports
        updates.availablePorts = station.connectors.filter(c => c.status === 'Available').length;
        updates.connectors = station.connectors;
      }
    }

    const updated = db.updateStation(stationId, updates);

    res.json({
      success: true,
      message: 'Station availability updated successfully.',
      station: updated
    });
  } catch (err) {
    console.error('Error updating availability:', err);
    res.status(500).json({ success: false, message: 'Server error updating availability.' });
  }
};

const deleteStation = (req, res) => {
  try {
    const stationId = req.params.id;
    const deleted = db.deleteStation(stationId);
    if (!deleted) {
      return res.status(404).json({ success: false, message: 'Station not found.' });
    }
    res.json({ success: true, message: 'Station deleted successfully.' });
  } catch (err) {
    console.error('Error deleting station:', err);
    res.status(500).json({ success: false, message: 'Server error deleting station.' });
  }
};

module.exports = {
  getAllStations,
  getStationById,
  createStation,
  updateStation,
  updateAvailability,
  deleteStation
};
