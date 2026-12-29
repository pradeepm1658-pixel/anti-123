// Smart EV Recommendation Module & Explainable AI Scoring

let selectedPriority = 'balanced';

// Calculate Haversine distance in km between two GPS coordinates
function calculateHaversineDistance(lat1, lon1, lat2, lon2) {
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
  return Math.round(d * 10) / 10;
}

// Client-side fallback scorer that mirrors the backend scoring engine exactly
function calculateClientStationScore(station, params = {}) {
  const userParams = window.getUserScoringParams ? window.getUserScoringParams() : {};
  const currentBattery = params.currentBattery !== undefined ? params.currentBattery : (userParams.currentBattery || 35);
  const targetBattery = params.targetBattery !== undefined ? params.targetBattery : (userParams.targetBattery || 80);
  const capacityKWh = params.capacityKWh !== undefined ? params.capacityKWh : (userParams.capacityKWh || 75);
  const vehicleMaxSpeedKW = params.vehicleMaxSpeedKW !== undefined ? params.vehicleMaxSpeedKW : (userParams.vehicleMaxSpeedKW || 150);
  const preferredConnector = params.preferredConnector || userParams.preferredConnector || 'CCS2';
  const nearestState = window.getNearestStationState ? window.getNearestStationState() : null;
  const activeCoords = (nearestState && nearestState.userCoords) || window.userCurrentLocation || null;
  const userLat = params.userLat !== undefined ? params.userLat : (userParams.userLat || (activeCoords ? activeCoords.lat : 11.0180));
  const userLng = params.userLng !== undefined ? params.userLng : (userParams.userLng || (activeCoords ? activeCoords.lng : 76.9640));

  const kmPerKWh = 6.0;
  const currentUsableKWh = (currentBattery / 100) * capacityKWh;
  const estimatedRemainingRangeKm = Math.round(currentUsableKWh * kmPerKWh);

  const batteryDeltaPercent = Math.max(0, targetBattery - currentBattery);
  const energyNeededKWh = Math.round(((batteryDeltaPercent / 100) * capacityKWh) * 10) / 10;

  // 1. Distance Calculation (Max 30 pts)
  const stationLat = (station.coordinates && station.coordinates.lat);
  const stationLng = (station.coordinates && station.coordinates.lng);
  const distanceKm = station.distanceKm !== undefined
    ? station.distanceKm
    : (stationLat && stationLng ? calculateHaversineDistance(userLat, userLng, stationLat, stationLng) : 99999);

  const isReachable = distanceKm <= estimatedRemainingRangeKm;
  let distanceScore = 5;
  if (!isReachable) {
    distanceScore = 2;
  } else if (distanceKm <= 2.5) {
    distanceScore = 30;
  } else if (distanceKm <= 5.0) {
    distanceScore = 26;
  } else if (distanceKm <= 8.0) {
    distanceScore = 21;
  } else if (distanceKm <= 12.0) {
    distanceScore = 16;
  } else if (distanceKm <= 20.0) {
    distanceScore = 10;
  }

  // 2. Availability Score (Max 25 pts)
  let availabilityScore = 0;
  const totalPorts = Math.max(1, station.totalPorts || 1);
  const availablePorts = Math.max(0, station.availablePorts !== undefined ? station.availablePorts : totalPorts);

  if (station.operatingStatus === 'Maintenance') {
    availabilityScore = 0;
  } else if (availablePorts === 0) {
    availabilityScore = 3;
  } else {
    const ratio = availablePorts / totalPorts;
    availabilityScore = Math.round(ratio * 25);
  }

  // 3. Charging Speed Score (Max 25 pts)
  const chargingSpeed = parseFloat(station.chargingSpeed || 50);
  const effectiveKW = Math.min(chargingSpeed, vehicleMaxSpeedKW);
  let speedScore = 7;
  if (effectiveKW >= 200) {
    speedScore = 25;
  } else if (effectiveKW >= 120) {
    speedScore = 22;
  } else if (effectiveKW >= 60) {
    speedScore = 17;
  } else if (effectiveKW >= 22) {
    speedScore = 12;
  }

  // 4. Connector Compatibility Score (Max 12 pts)
  const chargerTypes = Array.isArray(station.chargerTypes) ? station.chargerTypes : ['CCS2'];
  const supportsConnector = chargerTypes.some(
    c => c.toLowerCase() === preferredConnector.toLowerCase()
  );
  let connectorScore = supportsConnector ? 12 : 2;

  // 5. Price factor (Max 5 pts)
  const pricePerKWh = parseFloat(station.pricePerKWh || 20);
  const usdRate = window.getUsdToInrRate ? window.getUsdToInrRate() : 83.0;
  const lowPriceThreshold = Math.round(0.20 * usdRate * 100) / 100;
  const medPriceThreshold = Math.round(0.25 * usdRate * 100) / 100;
  const highPriceThreshold = Math.round(0.30 * usdRate * 100) / 100;

  let priceScore = 1;
  if (pricePerKWh <= lowPriceThreshold) {
    priceScore = 5;
  } else if (pricePerKWh <= medPriceThreshold) {
    priceScore = 4;
  } else if (pricePerKWh <= highPriceThreshold) {
    priceScore = 3;
  } else {
    priceScore = 1;
  }

  // 6. Rating bonus (Max 3 pts)
  const rating = parseFloat(station.rating || 4.5);
  let ratingScore = 1;
  if (rating >= 4.8) {
    ratingScore = 3;
  } else if (rating >= 4.5) {
    ratingScore = 2;
  } else {
    ratingScore = 1;
  }

  // Penalty if in Maintenance
  if (station.operatingStatus === 'Maintenance') {
    distanceScore = 0;
    speedScore = 0;
    connectorScore = 0;
    priceScore = 0;
    ratingScore = 0;
    availabilityScore = 0;
  }

  const preferenceScore = connectorScore + priceScore + ratingScore;
  const totalScore = Math.min(100, Math.max(0, distanceScore + availabilityScore + speedScore + preferenceScore));

  const chargingHours = energyNeededKWh / (effectiveKW * 0.85);
  const estimatedChargingMinutes = Math.max(5, Math.round(chargingHours * 60));
  const estimatedCost = Math.round((energyNeededKWh * pricePerKWh) * 100) / 100;

  return {
    ...station,
    distanceKm,
    isReachable,
    estimatedRemainingRangeKm,
    energyNeededKWh,
    effectiveKW,
    estimatedChargingMinutes,
    estimatedCost,
    scores: {
      totalScore,
      distanceScore,
      speedScore,
      priceScore,
      connectorScore,
      availabilityScore,
      ratingScore,
      preferenceScore,
      weights: {
        total: 100,
        distance: 30,
        speed: 25,
        availability: 25,
        connector: 12,
        price: 5,
        rating: 3,
        preference: 20
      }
    },
    supportsUserConnector: supportsConnector
  };
}

// Find a station by ID or object across all frontend and API data sources
async function resolveStation(stationOrId) {
  if (stationOrId && typeof stationOrId === 'object') {
    return stationOrId;
  }

  const idStr = String(stationOrId).trim();
  const rawIdNum = idStr.replace(/^st_/, '');

  const idMatches = (s) => {
    if (!s || !s.id) return false;
    const sId = String(s.id);
    return sId === idStr ||
           sId === `st_${idStr}` ||
           sId.replace(/^st_/, '') === rawIdNum ||
           sId.toLowerCase() === idStr.toLowerCase();
  };

  // 1. Check window.currentRecommendationsData recommendations
  const recs = window.currentRecommendationsData?.recommendations || [];
  let found = recs.find(idMatches);
  if (found) return found;

  // 2. Check bestRecommendation
  const best = window.currentRecommendationsData?.bestRecommendation;
  if (best && idMatches(best)) return best;

  // 3. Check window.allStations
  const allSt = window.allStations || [];
  found = allSt.find(idMatches);
  if (found) return found;

  // 4. Try fetching station score directly via API
  if (window.api && window.api.getStationScore) {
    try {
      const userParams = window.getUserScoringParams ? window.getUserScoringParams() : {};
      const res = await window.api.getStationScore(idStr, {
        battery: userParams.currentBattery,
        targetBattery: userParams.targetBattery,
        lat: userParams.userLat,
        lng: userParams.userLng
      });
      if (res && res.success && res.station) {
        return res.station;
      }
    } catch (e) {
      // Continue to next fallback
    }
  }

  // 5. Try fetching station details from API
  if (window.api && window.api.getStationById) {
    try {
      const res = await window.api.getStationById(idStr);
      if (res && res.success && res.station) {
        return res.station;
      }
    } catch (e) {
      // Station not found
    }
  }

  return null;
}

// Open Explainable AI Score Breakdown Modal for any station
async function openScoreExplanation(stationOrId) {
  let station = await resolveStation(stationOrId);

  // If station is not found, check if recommendations can be loaded first
  if (!station && window.refreshDashboardData && !window.currentRecommendationsData) {
    try {
      await window.refreshDashboardData();
      station = await resolveStation(stationOrId);
    } catch (e) {
      // Ignored
    }
  }

  if (!station) {
    showToast('Score breakdown details unavailable for this station: Station not found in network.', 'error');
    return;
  }

  // Ensure station has complete scoring details using the existing recommendation algorithm
  if (!station.scores || station.scores.connectorScore === undefined || station.scores.priceScore === undefined) {
    station = calculateClientStationScore(station);
  }

  const modal = document.getElementById('scoreModal');
  if (!modal) return;

  const s = station.scores;
  const userParams = window.getUserScoringParams ? window.getUserScoringParams() : {};
  const preferredConnector = userParams.preferredConnector || 'CCS2';

  // Station Header Info
  const nameEl = document.getElementById('scoreModalStationName');
  if (nameEl) {
    nameEl.textContent = `${station.name} — ${station.location || station.city || 'Charging Hub'}`;
  }

  // Overall Score & Badge
  const totalEl = document.getElementById('scoreModalTotal');
  if (totalEl) totalEl.textContent = `${s.totalScore}%`;

  const badgeEl = document.getElementById('scoreModalSuitabilityBadge');
  if (badgeEl) {
    if (station.operatingStatus === 'Maintenance') {
      badgeEl.textContent = '⛔ Under Maintenance';
      badgeEl.className = 'score-match-badge badge-danger';
    } else if (s.totalScore >= 85) {
      badgeEl.textContent = '🌟 Top Recommendation';
      badgeEl.className = 'score-match-badge badge-top';
    } else if (s.totalScore >= 70) {
      badgeEl.textContent = '⚡ Highly Suitable';
      badgeEl.className = 'score-match-badge badge-good';
    } else if (s.totalScore >= 50) {
      badgeEl.textContent = '✓ Moderate Match';
      badgeEl.className = 'score-match-badge badge-warn';
    } else {
      badgeEl.textContent = '⚠️ Low Suitability';
      badgeEl.className = 'score-match-badge badge-danger';
    }
  }

  // Overview Specs Grid
  const specDistEl = document.getElementById('scoreModalSpecDistance');
  if (specDistEl) specDistEl.textContent = `${station.distanceKm !== undefined ? station.distanceKm : '--'} km`;

  const specSpeedEl = document.getElementById('scoreModalSpecSpeed');
  if (specSpeedEl) specSpeedEl.textContent = `${station.chargingSpeed} kW`;

  const specPortsEl = document.getElementById('scoreModalSpecPorts');
  if (specPortsEl) specPortsEl.textContent = `${station.availablePorts} / ${station.totalPorts} Free`;

  const specPriceEl = document.getElementById('scoreModalSpecPrice');
  if (specPriceEl) specPriceEl.textContent = `${formatPricePerKWh ? formatPricePerKWh(station.pricePerKWh) : `₹${station.pricePerKWh}`}`;

  // Alert Box for offline or out-of-range warnings
  const alertBox = document.getElementById('scoreModalAlert');
  if (alertBox) {
    if (station.operatingStatus === 'Maintenance') {
      alertBox.style.display = 'block';
      alertBox.style.background = 'rgba(239, 68, 68, 0.15)';
      alertBox.style.border = '1px solid rgba(239, 68, 68, 0.35)';
      alertBox.style.color = '#fca5a5';
      alertBox.innerHTML = '<strong>⚠️ Station Offline:</strong> This location is undergoing equipment maintenance. Scoring reflects zero availability.';
    } else if (station.isReachable === false) {
      alertBox.style.display = 'block';
      alertBox.style.background = 'rgba(245, 158, 11, 0.15)';
      alertBox.style.border = '1px solid rgba(245, 158, 11, 0.35)';
      alertBox.style.color = '#fde68a';
      alertBox.innerHTML = `<strong>⚠️ Range Warning:</strong> Station distance (${station.distanceKm} km) exceeds estimated battery range (~${station.estimatedRemainingRangeKm || 50} km). A severe distance penalty has been applied.`;
    } else {
      alertBox.style.display = 'none';
    }
  }

  // ========================================================
  // Factor 1: Distance Score (Max 30 pts / 30%)
  // ========================================================
  const distPts = s.distanceScore !== undefined ? s.distanceScore : 0;
  const distPct = Math.round((distPts / 30) * 100);
  const valDistEl = document.getElementById('scoreValDistance');
  const barDistEl = document.getElementById('scoreBarDistance');
  const explDistEl = document.getElementById('scoreExplDistance');

  if (valDistEl) valDistEl.textContent = `${distPts} / 30 pts (${distPct}%)`;
  if (barDistEl) {
    barDistEl.style.width = `${Math.min(100, Math.max(0, distPct))}%`;
    barDistEl.style.backgroundColor = 'var(--cyan)';
  }
  if (explDistEl) {
    explDistEl.textContent = station.isReachable !== false
      ? `${station.distanceKm} km away. Vehicle has ~${station.estimatedRemainingRangeKm || 150} km estimated battery range remaining.`
      : `Station distance (${station.distanceKm} km) exceeds remaining vehicle range (${station.estimatedRemainingRangeKm} km)! Penalty applied.`;
  }

  // ========================================================
  // Factor 2: Charging Speed Score (Max 25 pts / 25%)
  // ========================================================
  const speedPts = s.speedScore !== undefined ? s.speedScore : 0;
  const speedPct = Math.round((speedPts / 25) * 100);
  const valSpeedEl = document.getElementById('scoreValSpeed');
  const barSpeedEl = document.getElementById('scoreBarSpeed');
  const explSpeedEl = document.getElementById('scoreExplSpeed');

  if (valSpeedEl) valSpeedEl.textContent = `${speedPts} / 25 pts (${speedPct}%)`;
  if (barSpeedEl) {
    barSpeedEl.style.width = `${Math.min(100, Math.max(0, speedPct))}%`;
    barSpeedEl.style.backgroundColor = 'var(--indigo)';
  }
  if (explSpeedEl) {
    explSpeedEl.textContent = `${station.chargingSpeed} kW station power output (Effective vehicle intake: ${station.effectiveKW || station.chargingSpeed} kW). Est. charge time: ~${station.estimatedChargingMinutes || 30} min.`;
  }

  // ========================================================
  // Factor 3: Charger Availability Score (Max 25 pts / 25%)
  // ========================================================
  const availPts = s.availabilityScore !== undefined ? s.availabilityScore : 0;
  const availPct = Math.round((availPts / 25) * 100);
  const valAvailEl = document.getElementById('scoreValAvail');
  const barAvailEl = document.getElementById('scoreBarAvail');
  const explAvailEl = document.getElementById('scoreExplAvail');

  if (valAvailEl) valAvailEl.textContent = `${availPts} / 25 pts (${availPct}%)`;
  if (barAvailEl) {
    barAvailEl.style.width = `${Math.min(100, Math.max(0, availPct))}%`;
    barAvailEl.style.backgroundColor = 'var(--primary)';
  }
  if (explAvailEl) {
    if (station.operatingStatus === 'Maintenance') {
      explAvailEl.textContent = 'Station is Under Maintenance. 0 bays operational.';
    } else if (station.availablePorts === 0) {
      explAvailEl.textContent = `All ${station.totalPorts} ports currently occupied. Waiting line expected.`;
    } else {
      const freePct = Math.round((station.availablePorts / station.totalPorts) * 100);
      explAvailEl.textContent = `${station.availablePorts} of ${station.totalPorts} ports free (${freePct}% unoccupied). Immediate access expected.`;
    }
  }

  // ========================================================
  // Factor 4: Connector Compatibility Score (Max 12 pts / 12%)
  // ========================================================
  const connPts = s.connectorScore !== undefined
    ? s.connectorScore
    : (station.supportsUserConnector ? 12 : 2);
  const connPct = Math.round((connPts / 12) * 100);
  const valConnEl = document.getElementById('scoreValConnector');
  const barConnEl = document.getElementById('scoreBarConnector');
  const explConnEl = document.getElementById('scoreExplConnector');

  if (valConnEl) valConnEl.textContent = `${connPts} / 12 pts (${connPct}%)`;
  if (barConnEl) {
    barConnEl.style.width = `${Math.min(100, Math.max(0, connPct))}%`;
    barConnEl.style.backgroundColor = 'var(--purple)';
  }
  if (explConnEl) {
    const typesStr = (station.chargerTypes || []).join(', ');
    explConnEl.textContent = station.supportsUserConnector || connPts >= 12
      ? `Full hardware match with preferred vehicle standard (${preferredConnector}). Supported ports: ${typesStr}.`
      : `Station ports (${typesStr}) do not natively match preferred connector (${preferredConnector}). Adapter required.`;
  }

  // ========================================================
  // Factor 5: Price Score (Max 5 pts / 5%)
  // ========================================================
  const pricePts = s.priceScore !== undefined ? s.priceScore : 3;
  const pricePct = Math.round((pricePts / 5) * 100);
  const valPriceEl = document.getElementById('scoreValPrice');
  const barPriceEl = document.getElementById('scoreBarPrice');
  const explPriceEl = document.getElementById('scoreExplPrice');

  if (valPriceEl) valPriceEl.textContent = `${pricePts} / 5 pts (${pricePct}%)`;
  if (barPriceEl) {
    barPriceEl.style.width = `${Math.min(100, Math.max(0, pricePct))}%`;
    barPriceEl.style.backgroundColor = 'var(--amber)';
  }
  if (explPriceEl) {
    const tariffStr = formatPricePerKWh ? formatPricePerKWh(station.pricePerKWh) : `₹${station.pricePerKWh}/kWh`;
    explPriceEl.textContent = `Tariff: ${tariffStr}. ${pricePts >= 4 ? 'Economical below-average price tier.' : pricePts === 3 ? 'Standard competitive market pricing.' : 'Higher peak tariff tier.'}`;
  }

  // ========================================================
  // Factor 6: Driver Rating & Reputation Score (Max 3 pts / 3%)
  // ========================================================
  const ratingPts = s.ratingScore !== undefined ? s.ratingScore : 2;
  const ratingPct = Math.round((ratingPts / 3) * 100);
  const valRatingEl = document.getElementById('scoreValRating');
  const barRatingEl = document.getElementById('scoreBarRating');
  const explRatingEl = document.getElementById('scoreExplRating');

  if (valRatingEl) valRatingEl.textContent = `${ratingPts} / 3 pts (${ratingPct}%)`;
  if (barRatingEl) {
    barRatingEl.style.width = `${Math.min(100, Math.max(0, ratingPct))}%`;
    barRatingEl.style.backgroundColor = '#38bdf8';
  }
  if (explRatingEl) {
    explRatingEl.textContent = `Driver Rating: ★ ${station.rating || 4.8} (${station.reviewsCount || 100}+ reviews). High reliability and amenities.`;
  }

  // Keep legacy elements populated for backward compatibility
  const valPrefEl = document.getElementById('scoreValPref');
  const barPrefEl = document.getElementById('scoreBarPref');
  const explPrefEl = document.getElementById('scoreExplPref');
  if (valPrefEl) valPrefEl.textContent = `${s.preferenceScore || (connPts + pricePts + ratingPts)} / 20 pts`;
  if (barPrefEl) barPrefEl.style.width = `${((s.preferenceScore || 15) / 20) * 100}%`;
  if (explPrefEl) explPrefEl.textContent = `Connector: ${connPts}/12, Price: ${pricePts}/5, Rating: ${ratingPts}/3`;

  // Reserve/Book Button in modal
  const bookBtn = document.getElementById('scoreModalBookBtn');
  if (bookBtn) {
    if (station.operatingStatus === 'Maintenance' || station.availablePorts === 0) {
      bookBtn.disabled = true;
      bookBtn.style.opacity = '0.5';
      bookBtn.style.cursor = 'not-allowed';
      bookBtn.title = station.operatingStatus === 'Maintenance' ? 'Station Under Maintenance' : 'All bays currently occupied';
    } else {
      bookBtn.disabled = false;
      bookBtn.style.opacity = '1';
      bookBtn.style.cursor = 'pointer';
      bookBtn.title = 'Book a charging slot at this station';
      bookBtn.onclick = () => {
        closeScoreModal();
        if (window.openBookingModal) {
          window.openBookingModal(station.id);
        }
      };
    }
  }

  modal.classList.add('active');
}

function closeScoreModal() {
  const modal = document.getElementById('scoreModal');
  if (modal) modal.classList.remove('active');
}

// Setup backdrop click and Escape key listeners on document ready
if (typeof document !== 'undefined') {
  document.addEventListener('DOMContentLoaded', () => {
    const modal = document.getElementById('scoreModal');
    if (modal) {
      modal.addEventListener('click', (e) => {
        if (e.target === modal) {
          closeScoreModal();
        }
      });
    }

    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        closeScoreModal();
      }
    });
  });
}

function renderSmartRecommendationView(stations) {
  const container = document.getElementById('recommendationsListContainer');
  if (!container) return;

  const stationList = stations || window.currentRecommendationsData?.recommendations || [];
  const user = window.currentUser;
  const userVeh = user?.vehicle;
  const preferredConnector = userVeh?.preferredConnector;
  const isConnectorVerified = preferredConnector &&
    preferredConnector !== 'Unknown / Needs Verification' &&
    preferredConnector !== 'Other / Unknown' &&
    preferredConnector !== 'all';

  if (!stationList || stationList.length === 0) {
    const emptyTitle = (isConnectorVerified && preferredConnector)
      ? `No charging stations with compatible ${preferredConnector} connectors found within 50 km`
      : `No EV charging stations found within 50 km of your current location`;
    const emptyNotice = (isConnectorVerified && preferredConnector)
      ? `All candidate stations in your area were evaluated for ${preferredConnector} compatibility. Non-matching stations are excluded to prevent charging failures.`
      : `All candidate stations were evaluated using the Haversine formula within a 50 km radius threshold.`;

    container.innerHTML = `
      <div style="grid-column: 1 / -1; text-align: center; padding: 48px 20px; background: var(--bg-card); border-radius: var(--radius-lg); border: 1px dashed var(--border-subtle);">
        <div style="font-size: 2.4rem; margin-bottom: 10px;">🔌</div>
        <h3 style="color: var(--text-main); font-size: 1.15rem; margin-bottom: 8px;">${emptyTitle}</h3>
        <p style="color: var(--text-dim); font-size: 0.88rem; max-width: 540px; margin: 0 auto 16px;">
          ${emptyNotice}
        </p>
        <div style="display: flex; gap: 10px; justify-content: center; flex-wrap: wrap;">
          <button class="btn-primary btn-sm" onclick="openProfileModal()">⚙️ Change Vehicle Settings</button>
          <button class="btn-secondary btn-sm" onclick="window.findNearestStation(true)">🔄 Refresh Location</button>
        </div>
      </div>
    `;
    return;
  }

  let verificationBanner = '';
  if (!isConnectorVerified) {
    verificationBanner = `
      <div style="grid-column: 1 / -1; padding: 12px 16px; background: rgba(245, 158, 11, 0.08); border: 1px solid rgba(245, 158, 11, 0.3); border-radius: var(--radius-md); margin-bottom: 14px; display: flex; align-items: center; justify-content: space-between; gap: 12px; flex-wrap: wrap;">
        <div style="display: flex; align-items: center; gap: 10px;">
          <span style="font-size: 1.3rem;">⚠️</span>
          <div>
            <strong style="color: var(--amber); font-size: 0.86rem;">Compatibility Needs Verification:</strong>
            <span style="color: var(--text-muted); font-size: 0.8rem; margin-left: 4px;">Connector standard is unverified for this vehicle. Confirm plug type before connecting.</span>
          </div>
        </div>
        <button class="btn-secondary btn-sm" onclick="openProfileModal()" style="font-size: 0.74rem; white-space: nowrap;">Specify Connector ➔</button>
      </div>
    `;
  }

  container.innerHTML = verificationBanner + stationList.map((st, index) => {
    const s = st.scores || calculateClientStationScore(st).scores;
    const rank = index + 1;
    const isTop = rank === 1;

    return `
      <div class="station-card" style="${isTop ? 'border-color: rgba(16, 185, 129, 0.45); background: linear-gradient(135deg, rgba(16, 185, 129, 0.08), var(--bg-card));' : ''}">
        <div style="display: flex; justify-content: space-between; align-items: flex-start; margin-bottom: 12px;">
          <div style="display: flex; align-items: center; gap: 12px;">
            <div style="
              width: 32px;
              height: 32px;
              border-radius: 50%;
              background: ${isTop ? 'linear-gradient(135deg, #10b981, #06b6d4)' : 'var(--bg-elevated)'};
              color: ${isTop ? '#0b0f19' : 'var(--text-main)'};
              display: flex;
              align-items: center;
              justify-content: center;
              font-weight: 800;
              font-size: 0.9rem;
            ">
              #${rank}
            </div>
            <div>
              <h3 style="font-size: 1.15rem; font-weight: 700; color: var(--text-main);">${st.name}</h3>
              <p style="font-size: 0.8rem; color: var(--text-muted);">${st.location}</p>
            </div>
          </div>
          <div style="text-align: right;">
            <div style="font-size: 1.3rem; font-weight: 800; color: var(--primary);">${s.totalScore}%</div>
            <div style="font-size: 0.7rem; color: var(--text-dim); text-transform: uppercase;">Suitability Score</div>
          </div>
        </div>

        <!-- 4-Factor Score Progress Bars Preview -->
        <div style="background: rgba(0,0,0,0.25); border-radius: var(--radius-md); padding: 12px; margin-bottom: 14px; border: 1px solid var(--border-subtle);">
          <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 10px; font-size: 0.78rem;">
            <div>
              <div style="display: flex; justify-content: space-between; margin-bottom: 3px;">
                <span style="color: var(--text-muted);">📍 Distance (${st.distanceKm} km)</span>
                <span style="color: var(--cyan); font-weight: 600;">${s.distanceScore}/30</span>
              </div>
              <div style="height: 5px; background: rgba(255,255,255,0.08); border-radius: 3px; overflow: hidden;">
                <div style="width: ${(s.distanceScore / 30) * 100}%; height: 100%; background: var(--cyan);"></div>
              </div>
            </div>

            <div>
              <div style="display: flex; justify-content: space-between; margin-bottom: 3px;">
                <span style="color: var(--text-muted);">🟢 Availability (${st.availablePorts}/${st.totalPorts})</span>
                <span style="color: var(--primary); font-weight: 600;">${s.availabilityScore}/25</span>
              </div>
              <div style="height: 5px; background: rgba(255,255,255,0.08); border-radius: 3px; overflow: hidden;">
                <div style="width: ${(s.availabilityScore / 25) * 100}%; height: 100%; background: var(--primary);"></div>
              </div>
            </div>

            <div>
              <div style="display: flex; justify-content: space-between; margin-bottom: 3px;">
                <span style="color: var(--text-muted);">⚡ Speed (${st.chargingSpeed} kW)</span>
                <span style="color: var(--indigo); font-weight: 600;">${s.speedScore}/25</span>
              </div>
              <div style="height: 5px; background: rgba(255,255,255,0.08); border-radius: 3px; overflow: hidden;">
                <div style="width: ${(s.speedScore / 25) * 100}%; height: 100%; background: var(--indigo);"></div>
              </div>
            </div>

            <div>
              <div style="display: flex; justify-content: space-between; margin-bottom: 3px;">
                <span style="color: var(--text-muted);">🎯 Preference & Price</span>
                <span style="color: var(--purple); font-weight: 600;">${s.preferenceScore}/20</span>
              </div>
              <div style="height: 5px; background: rgba(255,255,255,0.08); border-radius: 3px; overflow: hidden;">
                <div style="width: ${(s.preferenceScore / 20) * 100}%; height: 100%; background: var(--purple);"></div>
              </div>
            </div>
          </div>
        </div>

        <div class="station-card-footer">
          <div style="font-size: 0.82rem; color: var(--text-muted);">
            Est. Charge Time: <strong style="color: var(--text-main);">${st.estimatedChargingMinutes} min</strong> • 
            Cost: <strong style="color: var(--primary);">${formatCurrency(st.estimatedCost)}</strong>
          </div>
          <div style="display: flex; gap: 8px;">
            <button class="btn-outline-primary btn-sm" onclick="window.openScoreExplanation('${st.id}')" title="View Scoring Breakdown">
              📊 Score
            </button>
            <button class="btn-primary btn-sm" onclick="window.openBookingModal('${st.id}')" ${st.availablePorts === 0 || st.operatingStatus === 'Maintenance' ? 'disabled style="opacity:0.5; cursor:not-allowed;"' : ''}>
              Book Slot
            </button>
          </div>
        </div>
      </div>
    `;
  }).join('');
}

window.openScoreExplanation = openScoreExplanation;
window.closeScoreModal = closeScoreModal;
window.renderSmartRecommendationView = renderSmartRecommendationView;
window.calculateClientStationScore = calculateClientStationScore;
window.resolveStation = resolveStation;

