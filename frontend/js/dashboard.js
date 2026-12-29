// EV User Dashboard Module - VoltNex
// Supports live location telemetry, 50 km radius nearby station discovery,
// smart queue recommendations, and Google Maps turn-by-turn navigation.

let currentRecommendationsData = null;
let activeStationFilter = 'all';

async function initDashboard() {
  setupBatterySlider();
  setupLocationSelector();
  await refreshDashboardData();
}

// Listen to user changes (e.g. login/switch)
window.addEventListener('ev_user_changed', () => {
  refreshDashboardData();
});

async function refreshDashboardData() {
  const user = window.currentUser;
  const vehicle = user ? user.vehicle : {
    model: "Tesla Model 3 Long Range",
    batteryCapacityKWh: 78.1,
    currentBatteryPercent: 25,
    targetBatteryPercent: 85,
    preferredConnector: "CCS2",
    maxChargingSpeedKW: 250
  };

  const batterySlider = document.getElementById('batterySlider');
  const currentBattery = batterySlider ? parseFloat(batterySlider.value) : (vehicle.currentBatteryPercent || 25);
  const targetBattery = vehicle.targetBatteryPercent || 85;

  // Read active coordinates from nearestStation state, live GPS, or topbar selection
  const nearestState = window.getNearestStationState ? window.getNearestStationState() : null;
  let lat = 11.0180; // Default baseline if nothing selected
  let lng = 76.9640;

  if (nearestState && nearestState.userCoords && typeof nearestState.userCoords.lat === 'number') {
    lat = nearestState.userCoords.lat;
    lng = nearestState.userCoords.lng;
  } else if (window.userCurrentLocation && typeof window.userCurrentLocation.lat === 'number') {
    lat = window.userCurrentLocation.lat;
    lng = window.userCurrentLocation.lng;
  } else {
    const locSelect = document.getElementById('topbarLocationSelect');
    if (locSelect && locSelect.value && locSelect.value.includes(',')) {
      const coords = locSelect.value.split(',');
      lat = parseFloat(coords[0]);
      lng = parseFloat(coords[1]);
    }
  }

  // Update location badge in UI
  updateLocationStatusUi();

  try {
    const res = await api.getRecommendations({
      battery: currentBattery,
      targetBattery: targetBattery,
      capacity: vehicle.batteryCapacityKWh,
      maxSpeed: vehicle.maxChargingSpeedKW,
      connector: vehicle.preferredConnector,
      lat,
      lng
    });

    if (res.success) {
      currentRecommendationsData = res;
      window.currentRecommendationsData = res;
      window.allStations = res.recommendations || [];

      renderTelemetryCard(vehicle, currentBattery, targetBattery, res.meta);
      renderHeroRecommendation(res.bestRecommendation, res.meta);
      renderStationsGrid(res.recommendations);
      renderQuickMetrics(res.recommendations, res.meta);
      renderStationsDirectory();

      if (window.renderNearestStationCards) {
        window.renderNearestStationCards();
      }

      // Keep dashboard title updated with dynamic user name
      const titleEl = document.getElementById('topbarPageTitle');
      if (titleEl && (window.currentView === 'dashboard' || !window.currentView) && window.getDashboardTitle) {
        titleEl.textContent = window.getDashboardTitle();
      }

      // Trigger map update with stations strictly within 50 km
      if (window.updateMapStations) {
        window.updateMapStations(res.recommendations, { lat, lng }, res.bestRecommendation?.id);
      }
    }
  } catch (err) {
    console.error('Failed to load dashboard data:', err);
    renderDashboardErrorState(err);
  }
}

function updateLocationStatusUi() {
  const nearestState = window.getNearestStationState ? window.getNearestStationState() : null;
  const statusEl = document.getElementById('dashboardLocationStatusText');
  const badgeEl = document.getElementById('dashboardLocationModeBadge');

  if (!nearestState) return;

  const sourceText = nearestState.locationSource || 'Detecting Location...';
  if (statusEl) {
    statusEl.textContent = sourceText;
  }

  if (badgeEl) {
    if (nearestState.isLiveGps) {
      badgeEl.className = 'status-pill-live';
      badgeEl.innerHTML = '<span class="pulsing-live-dot"></span> Live Device GPS';
    } else if (nearestState.isManual) {
      badgeEl.className = 'status-pill-manual';
      badgeEl.innerHTML = '📍 Manually Selected Location';
    } else {
      badgeEl.className = 'status-pill-pending';
      badgeEl.innerHTML = '🛰️ Location Active';
    }
  }
}

function renderDashboardErrorState(err) {
  const gridContainer = document.getElementById('stationsGridContainer');
  if (gridContainer) {
    gridContainer.innerHTML = `
      <div style="grid-column: 1 / -1; text-align: center; padding: 36px 16px; background: var(--bg-card); border-radius: var(--radius-lg); border: 1px solid var(--rose);">
        <div style="font-size: 2rem; margin-bottom: 8px;">⚠️</div>
        <h3 style="color: var(--rose); margin-bottom: 6px;">Station Retrieval Error</h3>
        <p style="color: var(--text-dim); font-size: 0.88rem; max-width: 480px; margin: 0 auto 16px;">
          ${err.message || 'Unable to communicate with the station service. Please check your connection.'}
        </p>
        <button class="btn-primary btn-sm" onclick="refreshDashboardData()">Retry Request</button>
      </div>
    `;
  }
}

function getUserScoringParams() {
  const user = window.currentUser;
  const vehicle = user ? user.vehicle : {
    model: "Tesla Model 3 Long Range",
    batteryCapacityKWh: 78.1,
    currentBatteryPercent: 25,
    targetBatteryPercent: 85,
    preferredConnector: "CCS2",
    maxChargingSpeedKW: 250
  };

  const batterySlider = document.getElementById('batterySlider');
  const currentBattery = batterySlider ? parseFloat(batterySlider.value) : (vehicle.currentBatteryPercent || 25);
  const targetBattery = vehicle.targetBatteryPercent || 85;

  const nearestState = window.getNearestStationState ? window.getNearestStationState() : null;
  let lat = 11.0180;
  let lng = 76.9640;
  if (nearestState && nearestState.userCoords) {
    lat = nearestState.userCoords.lat;
    lng = nearestState.userCoords.lng;
  } else if (window.userCurrentLocation) {
    lat = window.userCurrentLocation.lat;
    lng = window.userCurrentLocation.lng;
  }

  return {
    currentBattery,
    targetBattery,
    capacityKWh: vehicle.batteryCapacityKWh || 75,
    vehicleMaxSpeedKW: vehicle.maxChargingSpeedKW || 150,
    preferredConnector: vehicle.preferredConnector || 'CCS2',
    userLat: lat,
    userLng: lng
  };
}

function setupBatterySlider() {
  const slider = document.getElementById('batterySlider');
  const displayVal = document.getElementById('batteryPercentVal');
  const sliderCurrentVal = document.getElementById('sliderCurrentVal');

  if (!slider) return;

  slider.addEventListener('input', (e) => {
    const val = e.target.value;
    if (displayVal) displayVal.textContent = `${val}%`;
    if (sliderCurrentVal) sliderCurrentVal.textContent = `${val}%`;
    updateBatteryVisualCircle(val);
  });

  // Debounced API re-calculation on slider change
  let debounceTimer;
  slider.addEventListener('change', () => {
    clearTimeout(debounceTimer);
    debounceTimer = setTimeout(() => {
      refreshDashboardData();
    }, 200);
  });
}

function updateBatteryVisualCircle(percent) {
  const circle = document.getElementById('batteryProgressCircle');
  const label = document.getElementById('batteryStatusLabel');
  if (!circle) return;

  const circumference = 377; // 2 * PI * 60
  const offset = circumference - (percent / 100) * circumference;
  circle.style.strokeDashoffset = offset;

  if (percent <= 20) {
    circle.style.stroke = 'var(--rose)';
    if (label) { label.textContent = 'Critical Low'; label.style.color = 'var(--rose)'; }
  } else if (percent <= 40) {
    circle.style.stroke = 'var(--amber)';
    if (label) { label.textContent = 'Low Charge'; label.style.color = 'var(--amber)'; }
  } else {
    circle.style.stroke = 'var(--primary)';
    if (label) { label.textContent = 'Healthy Level'; label.style.color = 'var(--primary)'; }
  }
}

function setTargetBattery(targetVal) {
  if (window.currentUser && window.currentUser.vehicle) {
    window.currentUser.vehicle.targetBatteryPercent = targetVal;
  }
  document.querySelectorAll('.btn-target').forEach(btn => {
    btn.classList.toggle('active', parseInt(btn.dataset.target, 10) === targetVal);
  });
  refreshDashboardData();
}

function setupLocationSelector() {
  const locSelect = document.getElementById('topbarLocationSelect');
  if (locSelect) {
    locSelect.addEventListener('change', () => {
      const val = locSelect.value;
      if (val === 'gps') {
        window.findNearestStation(true);
      } else if (val.includes(',')) {
        const parts = val.split(',');
        const lat = parseFloat(parts[0]);
        const lng = parseFloat(parts[1]);
        const label = locSelect.options[locSelect.selectedIndex]?.text || 'Manual Location';
        if (window.setManualLocation) {
          window.setManualLocation(lat, lng, label);
        } else {
          refreshDashboardData();
        }
      }
    });
  }
}

function renderTelemetryCard(vehicle, currentBattery, targetBattery, meta) {
  const modelEl = document.getElementById('telemetryVehicleModel');
  const capEl = document.getElementById('telemetryCapacity');
  const rangeEl = document.getElementById('telemetryRemainingRange');
  const neededEl = document.getElementById('telemetryEnergyNeeded');
  const targetPill = document.getElementById('targetPercentPill');
  const connEl = document.getElementById('telemetryConnectorBadge');

  if (modelEl) {
    const brandPrefix = (vehicle.brand && !vehicle.model.toLowerCase().includes(vehicle.brand.toLowerCase())) ? `${vehicle.brand} ` : '';
    const cat = vehicle.category || '';
    const icon = cat.includes('Scooter') ? '🛵 ' :
      cat.includes('Bike') ? '🏍️ ' :
      cat.includes('Three') ? '🛺 ' :
      cat.includes('Commercial') ? '🚚 ' : '🚗 ';
    modelEl.innerHTML = `${icon}${brandPrefix}${vehicle.model || 'Electric Vehicle'}`;
  }
  if (connEl) {
    connEl.textContent = vehicle.preferredConnector || 'CCS2';
    if (vehicle.preferredConnector === 'Unknown / Needs Verification') {
      connEl.style.color = 'var(--amber)';
    } else {
      connEl.style.color = 'var(--cyan)';
    }
  }
  if (capEl) capEl.textContent = `${vehicle.batteryCapacityKWh || 40} kWh`;
  if (rangeEl) rangeEl.textContent = `${meta ? meta.estimatedRemainingRangeKm : Math.round(currentBattery * 4.5)} km`;
  if (neededEl) neededEl.textContent = `${meta ? meta.energyNeededKWh : 35} kWh`;
  if (targetPill) targetPill.textContent = `${targetBattery}%`;

  const slider = document.getElementById('batterySlider');
  const displayVal = document.getElementById('batteryPercentVal');
  const sliderCurrentVal = document.getElementById('sliderCurrentVal');

  if (slider && document.activeElement !== slider) {
    slider.value = currentBattery;
    if (displayVal) displayVal.textContent = `${currentBattery}%`;
    if (sliderCurrentVal) sliderCurrentVal.textContent = `${currentBattery}%`;
    updateBatteryVisualCircle(currentBattery);
  }
}

function renderHeroRecommendation(bestStation, meta) {
  const heroCard = document.getElementById('recommendationHeroCard');
  if (!heroCard) return;

  // When no compatible station is within 50 km
  if (!bestStation) {
    const isConnVer = meta?.isConnectorVerified && meta?.preferredConnector;
    const title = isConnVer
      ? `No charging stations with compatible ${meta.preferredConnector} connectors found within 50 km`
      : `No EV charging stations found within 50 km of your current location`;
    const notice = isConnVer
      ? `Stations in your area were checked for ${meta.preferredConnector} hardware compatibility. Incompatible stations are filtered out.`
      : `Distances are calculated strictly using the Haversine formula from your device coordinates.`;

    heroCard.innerHTML = `
      <div style="padding: 24px 16px; text-align: center;">
        <span class="radius-50km-pill" style="display: inline-block; margin-bottom: 10px; background: rgba(6,182,212,0.15); color: #06b6d4; border: 1px solid rgba(6,182,212,0.3); padding: 4px 12px; border-radius: 20px; font-size: 0.8rem; font-weight: 700;">
          50 km Radius • Connector Filter
        </span>
        <h3 style="color: var(--text-main); font-size: 1.15rem; margin-bottom: 8px;">${title}</h3>
        <p style="color: var(--text-dim); font-size: 0.88rem; max-width: 540px; margin: 0 auto 16px;">
          ${notice}
        </p>
        <div style="display: flex; gap: 10px; justify-content: center; flex-wrap: wrap;">
          <button class="btn-primary btn-sm" onclick="openProfileModal()">⚙️ Change Vehicle / Connector</button>
          <button class="btn-secondary btn-sm" onclick="window.findNearestStation(true)">🔄 Refresh Location</button>
        </div>
      </div>
    `;
    heroCard.style.display = 'block';
    return;
  }

  heroCard.style.display = 'block';

  const qCount = typeof bestStation.queueCount === 'number' ? bestStation.queueCount : 5;
  const waitMins = typeof bestStation.queueWaitMinutes === 'number' ? bestStation.queueWaitMinutes : 15;
  const travelMins = typeof bestStation.estimatedTravelMinutes === 'number' ? bestStation.estimatedTravelMinutes : Math.max(2, Math.round((bestStation.distanceKm / 35) * 60));
  const timeToStart = typeof bestStation.timeToStartChargingMinutes === 'number' ? bestStation.timeToStartChargingMinutes : (travelMins + waitMins);

  heroCard.innerHTML = `
    <div class="recommendation-badge-row">
      <span class="best-match-pill">
        <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"></polygon></svg>
        Recommended Station: ${bestStation.name}
      </span>
      <span class="radius-50km-pill" style="background: rgba(6,182,212,0.15); color: #06b6d4; border: 1px solid rgba(6,182,212,0.3); padding: 3px 10px; border-radius: 12px; font-size: 0.75rem; font-weight: 700;">
        Within 50 km Radius
      </span>
      <div class="score-meter-pill">
        <span>Suitability Score:</span>
        <strong>${bestStation.scores ? bestStation.scores.totalScore : 88}%</strong>
      </div>
    </div>

    <!-- Recommendation Reason Explanation Banner -->
    <div style="background: rgba(6, 182, 212, 0.08); border: 1px solid rgba(6, 182, 212, 0.25); border-radius: 8px; padding: 10px 14px; margin-bottom: 14px; display: flex; align-items: flex-start; gap: 8px;">
      <span style="font-size: 1.1rem; line-height: 1;">💡</span>
      <div style="font-size: 0.82rem; color: #cbd5e1;">
        <strong style="color: #06b6d4;">Why Recommended:</strong>
        ${bestStation.recommendationReason || `Shorter queue (${qCount} vehicles), compatible charger available, and lower estimated total waiting and travel time (${timeToStart} mins to begin charging).`}
        <div style="font-size: 0.7rem; color: var(--text-dim); margin-top: 3px;">
          * Assumptions: ~20 min turnover per charging port, estimated urban driving speed ~35 km/h. Queue counts are demonstration data.
        </div>
      </div>
    </div>

    <div class="rec-body-grid">
      <div>
        <h3 class="rec-station-title" id="recStationName">${bestStation.name}</h3>
        <div class="rec-station-loc" id="recStationLocation">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"></path><circle cx="12" cy="10" r="3"></circle></svg>
          ${bestStation.location}${bestStation.city ? `, ${bestStation.city}` : ''}
        </div>
        <div class="rec-badges-list" id="recTagsContainer">
          <span class="tag-badge speed">⚡ ${bestStation.chargingSpeed} kW (${bestStation.powerCategory || 'Fast DC'})</span>
          <span class="tag-badge avail">🟢 ${bestStation.availablePorts}/${bestStation.totalPorts} Ports Free</span>
          <span class="tag-badge" style="background: rgba(245, 158, 11, 0.15); color: #f59e0b; border: 1px solid rgba(245, 158, 11, 0.3);">🚗 Queue: ${qCount} cars (Demo)</span>
          <span class="tag-badge">★ ${bestStation.rating || 4.8} (${bestStation.reviewsCount || 100}+)</span>
          ${(bestStation.chargerTypes || ['CCS2']).map(c => `<span class="tag-badge">${c}</span>`).join('')}
        </div>
      </div>

      <div class="rec-metrics-cluster">
        <div class="rec-metric-item">
          <div class="val" style="color: var(--cyan);">${bestStation.distanceKm} km</div>
          <div class="lbl">Distance</div>
        </div>
        <div class="rec-metric-item">
          <div class="val" style="color: #10b981;">⏱️ ~${travelMins}m</div>
          <div class="lbl">Est. Road Drive</div>
        </div>
        <div class="rec-metric-item">
          <div class="val" style="color: #f59e0b;">⏳ ~${waitMins}m</div>
          <div class="lbl">Queue Wait</div>
        </div>
        <div class="rec-metric-item">
          <div class="val" style="color: var(--primary);">⚡ ~${timeToStart}m</div>
          <div class="lbl">Total to Plug In</div>
        </div>
      </div>

      <div class="rec-actions">
        <button class="btn-primary" onclick="window.navigateWithGoogleMaps(${bestStation.coordinates.lat}, ${bestStation.coordinates.lng})" title="Open live Google Maps turn-by-turn directions">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polygon points="3 11 22 2 13 21 11 13 3 11"></polygon></svg>
          <span>Navigate with Google Maps</span>
        </button>
        <button class="btn-secondary" onclick="window.openBookingModal('${bestStation.id}')">
          <span>Reserve Slot Now</span>
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="9 18 15 12 9 6"></polyline></svg>
        </button>
      </div>
    </div>
  `;
}

function renderQuickMetrics(stations, meta) {
  const countEl = document.getElementById('metricNearbyCount');
  const portsEl = document.getElementById('metricAvailPorts');
  const avgCostEl = document.getElementById('metricAvgCost');

  if (countEl) countEl.textContent = stations.length;

  if (portsEl) {
    const totalAvail = stations.reduce((sum, s) => sum + (s.availablePorts || 0), 0);
    portsEl.textContent = totalAvail;
  }

  if (avgCostEl) {
    const available = stations.filter(s => s.operatingStatus === 'Online');
    const avgPrice = available.length > 0
      ? (available.reduce((sum, s) => sum + (s.pricePerKWh || 20), 0) / available.length)
      : (0.25 * getUsdToInrRate());
    avgCostEl.textContent = formatPricePerKWh(avgPrice);
  }

  const filterPillVal = document.getElementById('filterPillValue');
  if (filterPillVal) {
    const valLimit = Math.round(0.22 * getUsdToInrRate() * 100) / 100;
    filterPillVal.innerHTML = `💰 Best Value (&le; ${formatPricePerKWh(valLimit)})`;
  }
}

function setStationFilter(filterType) {
  activeStationFilter = filterType;
  document.querySelectorAll('.filter-pill').forEach(pill => {
    pill.classList.toggle('active', pill.dataset.filter === filterType);
  });

  if (currentRecommendationsData) {
    renderStationsGrid(currentRecommendationsData.recommendations);
  }
}

function renderStationsGrid(stations) {
  const container = document.getElementById('stationsGridContainer');
  if (!container) return;

  // SCENARIO E & C: When no stations exist within 50 km
  if (!stations || stations.length === 0) {
    container.innerHTML = `
      <div style="grid-column: 1 / -1; text-align: center; padding: 48px 20px; background: var(--bg-card); border-radius: var(--radius-lg); border: 1px dashed var(--border-subtle);">
        <div style="font-size: 2.5rem; margin-bottom: 12px;">🔍</div>
        <h3 style="color: var(--text-main); font-size: 1.2rem; margin-bottom: 8px;">No EV charging stations found within 50 km of your current location</h3>
        <p style="color: var(--text-dim); font-size: 0.9rem; max-width: 560px; margin: 0 auto 18px; line-height: 1.5;">
          We verified all active network stations using the Haversine distance formula. No operational charging stations were detected within a 50 km radius of your location coordinates.
        </p>
        <div style="display: flex; gap: 10px; justify-content: center; flex-wrap: wrap;">
          <button class="btn-primary btn-sm" onclick="window.findNearestStation(true)">🔄 Refresh Location</button>
          <button class="btn-secondary btn-sm" onclick="window.toggleManualPicker()">📍 Select Location Manually</button>
        </div>
      </div>
    `;
    return;
  }

  const searchQuery = (document.getElementById('stationSearchInput')?.value || '').toLowerCase();

  let filtered = stations.filter(s => {
    const matchesSearch = s.name.toLowerCase().includes(searchQuery) ||
                          s.location.toLowerCase().includes(searchQuery) ||
                          (s.city && s.city.toLowerCase().includes(searchQuery)) ||
                          s.chargerTypes.some(c => c.toLowerCase().includes(searchQuery));
    if (!matchesSearch) return false;

    if (activeStationFilter === 'ultra-fast') return s.chargingSpeed >= 120;
    if (activeStationFilter === 'available') return s.availablePorts > 0 && s.operatingStatus === 'Online';
    if (activeStationFilter === 'value') {
      const valueThreshold = Math.round(0.22 * getUsdToInrRate() * 100) / 100;
      return s.pricePerKWh <= valueThreshold;
    }
    return true;
  });

  if (filtered.length === 0) {
    container.innerHTML = `
      <div style="grid-column: 1 / -1; text-align: center; padding: 40px; color: var(--text-muted); background: var(--bg-card); border-radius: var(--radius-lg); border: 1px dashed var(--border-subtle);">
        <p style="font-size: 1.1rem; margin-bottom: 8px;">No charging stations match your filter criteria.</p>
        <button class="btn-secondary btn-sm" onclick="document.getElementById('stationSearchInput').value=''; setStationFilter('all');">Clear Filters</button>
      </div>
    `;
    return;
  }

  container.innerHTML = filtered.map(st => {
    const statusClass = st.operatingStatus === 'Online'
      ? (st.availablePorts > 0 ? 'status-online' : 'status-busy')
      : 'status-maintenance';

    const statusText = st.operatingStatus === 'Maintenance'
      ? 'Maintenance'
      : (st.availablePorts > 0 ? `${st.availablePorts}/${st.totalPorts} Ports Available` : 'Fully Occupied');

    const badgeHtml = st.badge
      ? `<span class="best-match-pill" style="font-size: 0.72rem; padding: 2px 8px; margin-bottom: 8px; display: inline-block;">${st.badge}</span>`
      : '';

    const qCount = typeof st.queueCount === 'number' ? st.queueCount : 5;
    const waitMins = typeof st.queueWaitMinutes === 'number' ? st.queueWaitMinutes : 15;
    const travelMins = typeof st.estimatedTravelMinutes === 'number' ? st.estimatedTravelMinutes : Math.max(2, Math.round((st.distanceKm / 35) * 60));

    return `
      <div class="station-card" id="card-${st.id}">
        <div>
          <div style="display: flex; justify-content: space-between; align-items: flex-start;">
            ${badgeHtml}
            <span class="radius-pill-mini" style="font-size: 0.68rem; color: #06b6d4; background: rgba(6,182,212,0.1); border: 1px solid rgba(6,182,212,0.25); border-radius: 4px; padding: 2px 6px;">
              &le; 50 km
            </span>
          </div>

          <div class="station-card-top">
            <div>
              <h3 class="station-name">${st.name}</h3>
              <div class="station-location">
                <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"></path></svg>
                ${st.location}${st.city ? `, ${st.city}` : ''}
              </div>
            </div>
            <div class="station-card-score" title="Multi-factor Recommendation Score">
              Score: ${st.scores ? st.scores.totalScore : 80}%
            </div>
          </div>

          <!-- Queue & Travel Telemetry Bar -->
          <div style="background: rgba(0,0,0,0.25); border: 1px solid var(--border-subtle); border-radius: 8px; padding: 8px 10px; margin: 10px 0; display: flex; justify-content: space-between; font-size: 0.78rem;">
            <div>
              <span style="color: var(--text-dim); display: block; font-size: 0.7rem;">Queue (Demo):</span>
              <strong style="color: #f59e0b;">🚗 ${qCount} cars</strong>
              <span style="color: var(--text-dim); font-size: 0.68rem;">(~${waitMins}m wait)</span>
            </div>
            <div>
              <span style="color: var(--text-dim); display: block; font-size: 0.7rem;">Est. Road Drive:</span>
              <strong style="color: #10b981;">⏱️ ~${travelMins} mins</strong>
            </div>
            <div>
              <span style="color: var(--text-dim); display: block; font-size: 0.7rem;">Direct Distance:</span>
              <strong style="color: var(--cyan);">${st.distanceKm} km</strong>
            </div>
          </div>

          <div class="station-card-specs">
            <div class="spec-item">
              <div class="spec-val">${st.distanceKm !== undefined ? `${st.distanceKm} km` : '--'}</div>
              <div class="spec-lbl">Distance</div>
            </div>
            <div class="spec-item">
              <div class="spec-val">⚡ ${st.chargingSpeed} kW</div>
              <div class="spec-lbl">Speed</div>
            </div>
            <div class="spec-item">
              <div class="spec-val">${st.estimatedChargingMinutes ? `${st.estimatedChargingMinutes}m` : '--'}</div>
              <div class="spec-lbl">Est. Charge</div>
            </div>
          </div>

          <div class="station-card-connectors">
            ${st.chargerTypes.map(c => `
              <span class="connector-chip ${st.supportsUserConnector ? 'active-compat' : ''}">
                ⚡ ${c}
              </span>
            `).join('')}
          </div>

          <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 12px;">
            <div class="status-indicator ${statusClass}">
              <span class="status-dot"></span>
              <span>${statusText}</span>
            </div>
            <span style="font-size: 0.78rem; color: var(--text-dim);">★ ${st.rating || 4.8} (${st.reviewsCount || 50})</span>
          </div>
        </div>

        <div class="station-card-footer">
          <div>
            <span class="price-text">${formatCurrency(st.pricePerKWh)}</span>
            <span class="price-unit">/kWh</span>
          </div>
          <div style="display: flex; gap: 6px; flex-wrap: wrap;">
            <button class="btn-outline-primary btn-sm" onclick="window.navigateWithGoogleMaps(${st.coordinates.lat}, ${st.coordinates.lng})" title="Open live turn-by-turn directions in Google Maps">
              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polygon points="3 11 22 2 13 21 11 13 3 11"></polygon></svg>
              Navigate
            </button>
            <button class="btn-secondary btn-sm" onclick="window.locateStationOnMap('${st.id}')" title="Locate on Map">
              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polygon points="1 6 1 22 8 18 16 22 23 18 23 2 16 6 8 2 1 6"></polygon></svg>
            </button>
            <button class="btn-primary btn-sm" onclick="window.openBookingModal('${st.id}')" ${st.availablePorts === 0 || st.operatingStatus === 'Maintenance' ? 'disabled style="opacity:0.5; cursor:not-allowed;"' : ''}>
              Book
            </button>
          </div>
        </div>
      </div>
    `;
  }).join('');
}

function renderStationsDirectory() {
  const dirContainer = document.getElementById('directoryStationsGridContainer');
  if (!dirContainer) return;
  const stations = window.currentRecommendationsData?.recommendations || window.allStations || [];
  if (stations.length === 0) {
    dirContainer.innerHTML = `
      <div style="grid-column: 1 / -1; text-align: center; padding: 40px; color: var(--text-muted); background: var(--bg-card); border-radius: var(--radius-lg); border: 1px dashed var(--border-subtle);">
        <p style="font-size: 1.1rem; margin-bottom: 8px;">No EV charging stations found within 50 km of your current location.</p>
        <button class="btn-primary btn-sm" onclick="window.findNearestStation(true)">🔄 Refresh Location</button>
      </div>
    `;
    return;
  }

  const searchInput = document.getElementById('directorySearchInput');
  const searchQuery = (searchInput?.value || '').toLowerCase();
  const filtered = stations.filter(s => {
    return s.name.toLowerCase().includes(searchQuery) ||
           s.location.toLowerCase().includes(searchQuery) ||
           (s.city && s.city.toLowerCase().includes(searchQuery)) ||
           s.chargerTypes.some(c => c.toLowerCase().includes(searchQuery));
  });

  if (filtered.length === 0) {
    dirContainer.innerHTML = '<p style="text-align: center; color: var(--text-muted); grid-column: 1 / -1; padding: 30px;">No stations match the search filter.</p>';
    return;
  }

  dirContainer.innerHTML = filtered.map(st => {
    const statusClass = st.operatingStatus === 'Online'
      ? (st.availablePorts > 0 ? 'status-online' : 'status-busy')
      : 'status-maintenance';

    const statusText = st.operatingStatus === 'Maintenance'
      ? 'Maintenance'
      : (st.availablePorts > 0 ? `${st.availablePorts}/${st.totalPorts} Available` : 'Fully Occupied');

    return `
      <div class="station-card" id="dir-card-${st.id}">
        <div>
          <div class="station-card-top">
            <div>
              <h3 class="station-name">${st.name}</h3>
              <div class="station-location">
                <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"></path></svg>
                ${st.location}${st.city ? `, ${st.city}` : ''}
              </div>
            </div>
            <div class="station-card-score" title="Multi-factor Recommendation Score">
              Score: ${st.scores ? st.scores.totalScore : 80}%
            </div>
          </div>

          <div class="station-card-specs">
            <div class="spec-item">
              <div class="spec-val">${st.distanceKm !== undefined ? `${st.distanceKm} km` : '--'}</div>
              <div class="spec-lbl">Distance</div>
            </div>
            <div class="spec-item">
              <div class="spec-val">⚡ ${st.chargingSpeed} kW</div>
              <div class="spec-lbl">Speed</div>
            </div>
            <div class="spec-item">
              <div class="spec-val">${formatCurrency(st.pricePerKWh)}/kWh</div>
              <div class="spec-lbl">Tariff</div>
            </div>
          </div>

          <div class="station-card-connectors">
            ${st.chargerTypes.map(c => `
              <span class="connector-chip">⚡ ${c}</span>
            `).join('')}
          </div>

          <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 12px;">
            <div class="status-indicator ${statusClass}">
              <span class="status-dot"></span>
              <span>${statusText}</span>
            </div>
            <span style="font-size: 0.78rem; color: var(--text-dim);">★ ${st.rating || 4.8}</span>
          </div>
        </div>

        <div class="station-card-footer">
          <div>
            <span class="price-text">${formatCurrency(st.pricePerKWh)}</span>
            <span class="price-unit">/kWh</span>
          </div>
          <div style="display: flex; gap: 8px;">
            <button class="btn-outline-primary btn-sm" onclick="window.navigateWithGoogleMaps(${st.coordinates.lat}, ${st.coordinates.lng})" title="Open live directions in Google Maps">
              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polygon points="3 11 22 2 13 21 11 13 3 11"></polygon></svg>
              Navigate
            </button>
            <button class="btn-primary btn-sm" onclick="window.openBookingModal('${st.id}')">
              Book
            </button>
          </div>
        </div>
      </div>
    `;
  }).join('');
}

// Global exposure
window.initDashboard = initDashboard;
window.refreshDashboardData = refreshDashboardData;
window.setTargetBattery = setTargetBattery;
window.setStationFilter = setStationFilter;
window.renderStationsGrid = renderStationsGrid;
window.renderStationsDirectory = renderStationsDirectory;
window.getUserScoringParams = getUserScoringParams;
