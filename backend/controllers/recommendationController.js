const db = require('../data/db');
const { USD_TO_INR_RATE } = require('../config/currencyConfig');

// Calculate Haversine distance between two coordinates in kilometers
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
  const d = R * c;
  return Math.round(d * 10) / 10; // Round to 1 decimal place
}

// Score a single station based on user context, vehicle parameters, and smart queue metrics
function scoreSingleStation(station, params) {
  const {
    userLat = 12.9716,
    userLng = 77.5946,
    currentBattery = 35,
    targetBattery = 80,
    capacityKWh = 75,
    vehicleMaxSpeedKW = 150,
    preferredConnector = 'CCS2'
  } = params;

  // Validate coordinates
  const isCoordValid = station &&
    station.coordinates &&
    typeof station.coordinates.lat === 'number' &&
    typeof station.coordinates.lng === 'number' &&
    !isNaN(station.coordinates.lat) &&
    !isNaN(station.coordinates.lng);

  if (!isCoordValid) {
    return {
      ...station,
      isValid: false,
      dataIssue: 'Missing or non-numeric geographic coordinates',
      distanceKm: 99999,
      scores: { totalScore: 0 }
    };
  }

  // Vehicle estimated remaining range (approx 6.0 km per kWh)
  const kmPerKWh = 6.0;
  const currentUsableKWh = (currentBattery / 100) * capacityKWh;
  const estimatedRemainingRangeKm = Math.round(currentUsableKWh * kmPerKWh);

  // Energy needed to reach target percentage
  const batteryDeltaPercent = Math.max(0, targetBattery - currentBattery);
  const energyNeededKWh = Math.round(((batteryDeltaPercent / 100) * capacityKWh) * 10) / 10;

  // 1. Distance Calculation (Haversine)
  const distanceKm = calculateHaversineDistance(userLat, userLng, station.coordinates.lat, station.coordinates.lng);
  const isReachable = distanceKm <= estimatedRemainingRangeKm;

  // Estimated driving travel time at 35 km/h urban average speed
  const estimatedTravelMinutes = Math.max(2, Math.round((distanceKm / 35.0) * 60));
  const travelTimeType = 'estimate_35kmh';

  // 2. Queue Wait Time Calculation (Demonstration / Sample Queue Data)
  const queueCount = typeof station.queueCount === 'number' ? station.queueCount : 5;
  const totalPorts = Math.max(1, station.totalPorts || 4);
  const availablePorts = Math.max(0, station.availablePorts || 0);

  // Turnover assumption: ~20 mins per vehicle on fast charger
  let queueWaitMinutes = 0;
  if (availablePorts > 0 && queueCount === 0) {
    queueWaitMinutes = 0;
  } else if (availablePorts > 0 && queueCount <= availablePorts) {
    queueWaitMinutes = 5; // immediate slot or minimal staging
  } else {
    const vehiclesAhead = Math.max(0, queueCount - availablePorts + 1);
    queueWaitMinutes = Math.max(5, Math.ceil(vehiclesAhead / totalPorts) * 20);
  }

  // Total estimated time to arrive and begin charging
  const timeToStartChargingMinutes = estimatedTravelMinutes + queueWaitMinutes;

  // 3. Charging Speed & Connector Compatibility
  const isConnectorVerified = preferredConnector &&
    preferredConnector !== 'Unknown / Needs Verification' &&
    preferredConnector !== 'Other / Unknown' &&
    preferredConnector !== 'all';

  const chargerTypes = Array.isArray(station.chargerTypes) ? station.chargerTypes : ['CCS2'];
  const allStationTypes = [...chargerTypes];
  if (Array.isArray(station.connectors)) {
    station.connectors.forEach(c => {
      if (c && c.type && !allStationTypes.includes(c.type)) allStationTypes.push(c.type);
    });
  }

  const supportsConnector = !isConnectorVerified ? true : allStationTypes.some(c => {
    const cLow = c.toLowerCase().trim();
    const pLow = preferredConnector.toLowerCase().trim();
    if (cLow === pLow) return true;
    if ((pLow.includes('16a') || pLow.includes('socket')) && (cLow.includes('16a') || cLow.includes('socket'))) return true;
    if ((pLow.includes('ather') || pLow.includes('levc')) && (cLow.includes('ather') || cLow.includes('levc'))) return true;
    if ((pLow.includes('type 2') || pLow === 'type2') && (cLow.includes('type 2') || cLow === 'type2')) return true;
    if ((pLow.includes('ccs') || pLow === 'ccs2') && (cLow.includes('ccs') || cLow === 'ccs2')) return true;
    if (pLow.includes('chademo') && cLow.includes('chademo')) return true;
    return false;
  });

  // Calculate effective charging power based on compatible bay output
  let matchingSlotPowerKW = 0;
  if (Array.isArray(station.connectors)) {
    station.connectors.forEach(c => {
      const cTypeLow = (c.type || '').toLowerCase();
      const pLow = (preferredConnector || '').toLowerCase();
      const match = !isConnectorVerified || (cTypeLow === pLow) ||
        ((pLow.includes('16a') || pLow.includes('socket')) && (cTypeLow.includes('16a') || cTypeLow.includes('socket'))) ||
        ((pLow.includes('ather') || pLow.includes('levc')) && (cTypeLow.includes('ather') || cTypeLow.includes('levc'))) ||
        ((pLow.includes('type 2') || pLow === 'type2') && (cTypeLow.includes('type 2') || cTypeLow === 'type2')) ||
        ((pLow.includes('ccs') || pLow === 'ccs2') && (cTypeLow.includes('ccs') || cTypeLow === 'ccs2'));
      if (match && c.powerKW && c.powerKW > matchingSlotPowerKW) {
        matchingSlotPowerKW = c.powerKW;
      }
    });
  }

  const stationBaseSpeed = matchingSlotPowerKW > 0 ? matchingSlotPowerKW : parseFloat(station.chargingSpeed || 50);
  const effectiveKW = Math.min(stationBaseSpeed, vehicleMaxSpeedKW);
  const hasAvailableCompatibleConnector = supportsConnector && availablePorts > 0;

  // Charging Duration to target percentage
  const chargingHours = energyNeededKWh / (effectiveKW * 0.85);
  const estimatedChargingMinutes = Math.max(5, Math.round(chargingHours * 60));

  // Overall Total Turnaround Time (Travel + Wait + Charge)
  const totalTurnaroundMinutes = timeToStartChargingMinutes + estimatedChargingMinutes;

  // 4. Smart Scoring Engine (0 - 100)
  // Evaluates stations to charge sooner overall rather than always picking closest or shortest queue
  let score = 0;

  // A. Time Efficiency Score (Max 40 pts) - Rewards lowest timeToStartChargingMinutes
  let timeScore = 5;
  if (timeToStartChargingMinutes <= 15) {
    timeScore = 40;
  } else if (timeToStartChargingMinutes <= 25) {
    timeScore = 35;
  } else if (timeToStartChargingMinutes <= 35) {
    timeScore = 28;
  } else if (timeToStartChargingMinutes <= 50) {
    timeScore = 20;
  } else if (timeToStartChargingMinutes <= 70) {
    timeScore = 12;
  } else {
    timeScore = 5;
  }

  // B. Queue Congestion Score (Max 20 pts)
  let queueScore = 0;
  if (queueCount <= 2) {
    queueScore = 20;
  } else if (queueCount <= 5) {
    queueScore = 16;
  } else if (queueCount <= 8) {
    queueScore = 12;
  } else if (queueCount <= 12) {
    queueScore = 6;
  } else {
    queueScore = 0; // Heavy queue congestion penalty
  }

  // C. Charger Availability Score (Max 15 pts)
  let availabilityScore = 0;
  if (availablePorts > 0) {
    const ratio = availablePorts / totalPorts;
    availabilityScore = Math.round(ratio * 10) + 5; // Base 5 for open port
  } else {
    availabilityScore = 2; // All ports currently occupied
  }

  // D. Connector Compatibility Score (Max 15 pts)
  const connectorScore = supportsConnector ? 15 : 0;

  // E. Speed Score (Max 7 pts)
  let speedScore = 2;
  if (effectiveKW >= 150) {
    speedScore = 7;
  } else if (effectiveKW >= 100) {
    speedScore = 5;
  } else if (effectiveKW >= 50) {
    speedScore = 3;
  }

  // F. Price & Rating (Max 3 pts)
  const rating = parseFloat(station.rating || 4.5);
  const ratingScore = rating >= 4.8 ? 3 : (rating >= 4.5 ? 2 : 1);

  // Total Recommendation Score
  score = timeScore + queueScore + availabilityScore + connectorScore + speedScore + ratingScore;
  if (!isReachable) score = Math.min(score, 15); // Severe penalty if out of vehicle battery range

  // Maintenance penalty
  if (station.operatingStatus === 'Maintenance') {
    score = 0;
  }

  const totalScore = Math.min(100, Math.max(0, score));

  // Estimated Cost
  const pricePerKWh = parseFloat(station.pricePerKWh || 20);
  const estimatedCost = Math.round((energyNeededKWh * pricePerKWh) * 100) / 100;

  // Explainable AI Recommendation Rationale
  let recommendationReason = '';
  if (station.operatingStatus === 'Maintenance') {
    recommendationReason = 'Currently closed for scheduled maintenance.';
  } else if (hasAvailableCompatibleConnector && queueCount <= 6) {
    recommendationReason = `Shorter queue (${queueCount} vehicles), compatible ${preferredConnector} charger available, and lower estimated total waiting and travel time (${timeToStartChargingMinutes} mins to begin charging).`;
  } else if (hasAvailableCompatibleConnector) {
    recommendationReason = `Compatible ${preferredConnector} charger currently available with ${availablePorts} free port(s).`;
  } else if (queueCount <= 5) {
    recommendationReason = `Moderate queue of ${queueCount} vehicles with favorable estimated turnaround time.`;
  } else {
    recommendationReason = `Estimated ${timeToStartChargingMinutes} mins total time to start charging (driving: ${estimatedTravelMinutes} mins, queue: ${queueWaitMinutes} mins).`;
  }

  return {
    ...station,
    isValid: true,
    distanceKm,
    isReachable,
    estimatedRemainingRangeKm,
    energyNeededKWh,
    effectiveKW,
    estimatedTravelMinutes,
    roadTravelTimeMin: estimatedTravelMinutes,
    travelTimeType,
    queueCount,
    queueWaitMinutes,
    queueWaitTimeMin: queueWaitMinutes,
    timeToStartChargingMinutes,
    estimatedChargingMinutes,
    totalTurnaroundMinutes,
    estimatedCost,
    supportsUserConnector: supportsConnector,
    hasAvailableCompatibleConnector,
    recommendationReason,
    assumptions: 'Assumptions: Estimated urban driving speed ~35 km/h; ~20 min turnover per charging port. Queue counts are demonstration data.',
    scores: {
      totalScore,
      timeScore,
      queueScore,
      availabilityScore,
      connectorScore,
      speedScore,
      ratingScore,
      weights: {
        total: 100,
        timeEfficiency: 40,
        queueCongestion: 20,
        portAvailability: 15,
        connectorCompatibility: 15,
        chargingSpeed: 7,
        rating: 3
      }
    }
  };
}

const getSmartRecommendations = (req, res) => {
  try {
    const user = req.user;
    const stations = db.getStations();

    // Query parameters or fallback to user profile / defaults
    const currentBattery = parseFloat(req.query.battery || (user && user.vehicle ? user.vehicle.currentBatteryPercent : 35));
    const targetBattery = parseFloat(req.query.targetBattery || (user && user.vehicle ? user.vehicle.targetBatteryPercent : 80));
    const capacityKWh = parseFloat(req.query.capacity || (user && user.vehicle ? user.vehicle.batteryCapacityKWh : 75));
    const vehicleMaxSpeedKW = parseFloat(req.query.maxSpeed || (user && user.vehicle ? user.vehicle.maxChargingSpeedKW : 150));
    const preferredConnector = req.query.connector || (user && user.vehicle ? user.vehicle.preferredConnector : 'CCS2');

    // Location coordinates from request or fallback
    let userLat = parseFloat(req.query.lat);
    let userLng = parseFloat(req.query.lng);

    if (isNaN(userLat) || isNaN(userLng)) {
      if (user && user.location && typeof user.location.lat === 'number') {
        userLat = user.location.lat;
        userLng = user.location.lng;
      } else {
        // Explicit default (Bangalore) only if nothing else provided
        userLat = 12.9716;
        userLng = 77.5946;
      }
    }

    const scoringParams = {
      userLat,
      userLng,
      currentBattery,
      targetBattery,
      capacityKWh,
      vehicleMaxSpeedKW,
      preferredConnector
    };

    const dataIssues = [];

    // Filter & score stations within 50 km radius
    const scoredStations = [];
    const MAX_RADIUS_KM = 50.0;

    stations.forEach(station => {
      // Validate coordinates
      if (!station || !station.coordinates || typeof station.coordinates.lat !== 'number' || typeof station.coordinates.lng !== 'number' || isNaN(station.coordinates.lat) || isNaN(station.coordinates.lng)) {
        dataIssues.push({
          stationId: station?.id,
          name: station?.name,
          issue: 'Missing or unverified geographic coordinates. Excluded from recommendations.'
        });
        return;
      }

      const scored = scoreSingleStation(station, scoringParams);

      // Strict 50 km radius check: stations further than 50 km MUST NOT appear
      if (scored.distanceKm <= MAX_RADIUS_KM) {
        scoredStations.push(scored);
      }
    });

    // Sort by Total Score descending (prioritizing overall fastest charge time & queue availability)
    scoredStations.sort((a, b) => b.scores.totalScore - a.scores.totalScore);

    const isConnectorVerified = preferredConnector &&
      preferredConnector !== 'Unknown / Needs Verification' &&
      preferredConnector !== 'Other / Unknown' &&
      preferredConnector !== 'all';

    // Strict Compatibility Filter: Do not recommend incompatible charging stations when connector is verified
    let compatibleStations = scoredStations;
    if (isConnectorVerified) {
      compatibleStations = scoredStations.filter(s => s.supportsUserConnector);
    }

    // Assign Highlight Badges on compatible stations
    if (compatibleStations.length > 0 && compatibleStations[0].scores.totalScore > 30) {
      compatibleStations[0].badge = 'Best Match';
      compatibleStations[0].isBestMatch = true;
    }

    // Identify fastest available station among compatible candidates
    const availableStations = compatibleStations.filter(s => s.availablePorts > 0 && s.operatingStatus === 'Online');
    if (availableStations.length > 0) {
      const fastest = [...availableStations].sort((a, b) => b.chargingSpeed - a.chargingSpeed)[0];
      if (fastest && fastest.id !== (compatibleStations[0] && compatibleStations[0].id)) {
        fastest.badge = 'Fastest Charge';
      }

      const closest = [...availableStations].sort((a, b) => a.distanceKm - b.distanceKm)[0];
      if (closest && closest.id !== (compatibleStations[0] && compatibleStations[0].id) && (!fastest || closest.id !== fastest.id)) {
        closest.badge = 'Closest Station';
      }

      const cheapest = [...availableStations].sort((a, b) => a.pricePerKWh - b.pricePerKWh)[0];
      if (cheapest && !cheapest.badge) {
        cheapest.badge = 'Best Value';
      }
    }

    const currentUsableKWh = (currentBattery / 100) * capacityKWh;
    const estimatedRemainingRangeKm = Math.round(currentUsableKWh * 6.0);
    const batteryDeltaPercent = Math.max(0, targetBattery - currentBattery);
    const energyNeededKWh = Math.round(((batteryDeltaPercent / 100) * capacityKWh) * 10) / 10;

    const bestRecommendation = compatibleStations.length > 0 ? compatibleStations[0] : null;

    let responseMessage = undefined;
    if (isConnectorVerified && compatibleStations.length === 0) {
      responseMessage = `No charging stations with compatible ${preferredConnector} connectors found within ${MAX_RADIUS_KM} km of your location.`;
    } else if (!isConnectorVerified) {
      responseMessage = 'Connector type unverified for this custom vehicle. Displaying nearby stations with verification notice.';
    } else if (compatibleStations.length === 0) {
      responseMessage = `No EV charging stations found within ${MAX_RADIUS_KM} km of your current location.`;
    }

    res.json({
      success: true,
      meta: {
        currentBattery,
        targetBattery,
        capacityKWh,
        estimatedRemainingRangeKm,
        energyNeededKWh,
        preferredConnector,
        isConnectorVerified,
        userLocation: { lat: userLat, lng: userLng },
        radiusKm: MAX_RADIUS_KM,
        totalStationsInRadius: scoredStations.length,
        compatibleStationsCount: compatibleStations.length,
        totalStationsEvaluated: stations.length,
        dataIssues: dataIssues.length > 0 ? dataIssues : undefined,
        compatibilityNotice: !isConnectorVerified ? 'Connector standard is unverified for this custom vehicle. Please confirm plug compatibility before connecting.' : undefined,
        queueDemoNotice: 'Queue counts and waiting times are demonstration data unless live queue sensors are connected.'
      },
      message: responseMessage,
      bestRecommendation,
      recommendations: compatibleStations
    });
  } catch (err) {
    console.error('Recommendation engine error:', err);
    res.status(500).json({ success: false, message: 'Error generating recommendations.' });
  }
};

const getSingleStationScore = (req, res) => {
  try {
    const stationId = req.params.id;
    const station = db.findStationById(stationId);
    if (!station) {
      return res.status(404).json({ success: false, message: 'Charging station not found.' });
    }

    const user = req.user;
    const currentBattery = parseFloat(req.query.battery || (user && user.vehicle ? user.vehicle.currentBatteryPercent : 35));
    const targetBattery = parseFloat(req.query.targetBattery || (user && user.vehicle ? user.vehicle.targetBatteryPercent : 80));
    const capacityKWh = parseFloat(req.query.capacity || (user && user.vehicle ? user.vehicle.batteryCapacityKWh : 75));
    const vehicleMaxSpeedKW = parseFloat(req.query.maxSpeed || (user && user.vehicle ? user.vehicle.maxChargingSpeedKW : 150));
    const preferredConnector = req.query.connector || (user && user.vehicle ? user.vehicle.preferredConnector : 'CCS2');
    const userLat = parseFloat(req.query.lat || (user && user.location ? user.location.lat : 12.9716));
    const userLng = parseFloat(req.query.lng || (user && user.location ? user.location.lng : 77.5946));

    const scored = scoreSingleStation(station, {
      userLat,
      userLng,
      currentBattery,
      targetBattery,
      capacityKWh,
      vehicleMaxSpeedKW,
      preferredConnector
    });

    res.json({
      success: true,
      station: scored
    });
  } catch (err) {
    console.error('Error calculating station score:', err);
    res.status(500).json({ success: false, message: 'Error calculating station score.' });
  }
};

module.exports = {
  getSmartRecommendations,
  getSingleStationScore,
  scoreSingleStation,
  calculateHaversineDistance
};
