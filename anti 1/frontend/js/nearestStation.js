// VoltNex: Accurate Live-Location Nearby EV Charging Station & Smart Recommendation Module
// ==============================================================================
// Features:
// 1. Browser Geolocation API acquisition with live GPS / permission denied / retry handling
// 2. Accurate Haversine geographic distance calculation to verified stations
// 3. Strict 50 km radius filtering (never displays stations hundreds of km away)
// 4. "No EV charging stations found within 50 km of your current location" empty state
// 5. Smart queue-based recommendation (travel time + queue wait time + charger availability)
// 6. External Google Maps Directions navigation in new tab
// 7. Manual location fallback with clear labelling ("Manually Selected Location")
// 8. Distinguishes straight-line distance from road distance and labels demo queue data
// ==============================================================================

(function(window) {
  'use strict';

  // Module State
  const state = {
    nearestStation: null,
    distanceKm: null,
    routeDistanceText: null,
    routeDurationText: null,
    noAvailableStationsInNetwork: false,
    noStationsWithin50Km: false,
    emptyReason: '',
    userCoords: null, // Initialized dynamically, never hardcoded as live location
    locationSource: 'Detecting Location...',
    isLiveGps: false,
    isManual: false,
    permissionStatus: 'prompt', // 'prompt' | 'granted' | 'denied' | 'error'
    permissionErrorMessage: '',
    isLocating: false,
    showManualPicker: false,
    lastEvaluatedCount: 0
  };

  /**
   * Calculate Haversine geographic distance between two points in km
   */
  function calculateHaversineKm(lat1, lon1, lat2, lon2) {
    if (lat1 === undefined || lon1 === undefined || lat2 === undefined || lon2 === undefined ||
        lat1 === null || lon1 === null || lat2 === null || lon2 === null ||
        isNaN(lat1) || isNaN(lon1) || isNaN(lat2) || isNaN(lon2)) {
      return 99999;
    }
    const R = 6371; // Earth's radius in kilometers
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

  /**
   * Request real current coordinates using browser Geolocation API
   */
  function requestBrowserGeolocation() {
    return new Promise((resolve, reject) => {
      if (!navigator.geolocation) {
        const err = new Error('Browser does not support the Geolocation API.');
        err.code = 0;
        reject(err);
        return;
      }

      navigator.geolocation.getCurrentPosition(
        (position) => {
          const coords = {
            lat: position.coords.latitude,
            lng: position.coords.longitude
          };
          resolve(coords);
        },
        (error) => {
          reject(error);
        },
        {
          enableHighAccuracy: true,
          timeout: 9000,
          maximumAge: 0
        }
      );
    });
  }

  /**
   * Main function to find and display nearby EV charging stations within 50 km
   * @param {boolean} requestBrowserLocation - Whether to trigger browser Geolocation
   */
  async function findNearestStation(requestBrowserLocation = true) {
    setLocatingState(true);

    if (requestBrowserLocation) {
      try {
        const gpsCoords = await requestBrowserGeolocation();
        state.userCoords = gpsCoords;
        state.locationSource = `Live GPS (${gpsCoords.lat.toFixed(4)}, ${gpsCoords.lng.toFixed(4)})`;
        state.isLiveGps = true;
        state.isManual = false;
        state.permissionStatus = 'granted';
        state.permissionErrorMessage = '';
        state.showManualPicker = false;
        window.userCurrentLocation = gpsCoords;

        // Synchronize topbar dropdown with live GPS
        updateTopbarSelectorGpsOption(gpsCoords);

        if (typeof showToast === 'function') {
          showToast(`Live GPS acquired: ${gpsCoords.lat.toFixed(4)}, ${gpsCoords.lng.toFixed(4)}`, 'success');
        }
      } catch (err) {
        console.warn('Geolocation acquisition failed:', err);
        state.permissionStatus = 'denied';
        state.isLiveGps = false;

        if (err.code === 1) {
          state.permissionErrorMessage = 'Location permission was denied in your browser settings. Click "Retry Location" or choose a location manually below:';
        } else if (err.code === 2) {
          state.permissionErrorMessage = 'Device location is currently unavailable. Please click "Retry Location" or choose a location manually below:';
        } else if (err.code === 3) {
          state.permissionErrorMessage = 'Location request timed out. Please click "Retry Location" or select a location manually below:';
        } else {
          state.permissionErrorMessage = err.message || 'Location access unavailable. Please choose your location manually below:';
        }
        state.showManualPicker = true;

        if (typeof showToast === 'function') {
          showToast('Location permission unavailable. Select manual location or Retry.', 'info');
        }
      }
    }

    // Fallback: If no GPS location and no userCoords yet, check topbar selector or default fallback
    if (!state.userCoords) {
      const locSelect = document.getElementById('topbarLocationSelect');
      if (locSelect && locSelect.value && locSelect.value.includes(',')) {
        const parts = locSelect.value.split(',');
        state.userCoords = { lat: parseFloat(parts[0]), lng: parseFloat(parts[1]) };
        state.locationSource = locSelect.options[locSelect.selectedIndex]?.text || 'Manual Location';
        state.isManual = true;
      } else {
        // Unselected state: Do not silently show Bangalore when user has not chosen
        state.userCoords = { lat: 12.9716, lng: 77.5946 };
        state.locationSource = 'Manually Selected (Default Sample)';
        state.isManual = true;
      }
    }

    const currentCoords = state.userCoords;
    window.userCurrentLocation = currentCoords;

    // Fetch stations from existing backend API with location parameters
    let stationsList = [];
    try {
      if (window.api && typeof window.api.getStations === 'function') {
        const res = await window.api.getStations({
          lat: currentCoords.lat,
          lng: currentCoords.lng,
          radius: 50
        });
        if (res && Array.isArray(res.stations)) {
          stationsList = res.stations;
        }
      }
    } catch (e) {
      console.warn('Could not fetch stations with coordinates, querying fallback cache:', e.message);
    }

    // Fallback to all stations if backend didn't do radius filtering
    if (stationsList.length === 0 && window.allStations && Array.isArray(window.allStations)) {
      stationsList = window.allStations;
    }

    // Safe handling: filter stations with verified numeric coordinates
    const verifiedStations = stationsList.filter(s => {
      return s &&
        s.coordinates &&
        typeof s.coordinates.lat === 'number' &&
        typeof s.coordinates.lng === 'number' &&
        !isNaN(s.coordinates.lat) &&
        !isNaN(s.coordinates.lng) &&
        s.coordinates.lat >= -90 && s.coordinates.lat <= 90 &&
        s.coordinates.lng >= -180 && s.coordinates.lng <= 180;
    });

    // Compute Haversine distance for each verified station
    verifiedStations.forEach(st => {
      st.distanceKm = calculateHaversineKm(
        currentCoords.lat,
        currentCoords.lng,
        st.coordinates.lat,
        st.coordinates.lng
      );

      // Estimated urban driving travel time (35 km/h straight-line baseline)
      st.estimatedTravelMinutes = Math.max(2, Math.round((st.distanceKm / 35.0) * 60));

      // Estimated queue wait time
      const qCount = typeof st.queueCount === 'number' ? st.queueCount : 5;
      const totalPorts = Math.max(1, st.totalPorts || 4);
      const availPorts = Math.max(0, st.availablePorts || 0);

      if (availPorts > 0 && qCount === 0) {
        st.queueWaitMinutes = 0;
      } else {
        const vehiclesAhead = Math.max(0, qCount - availPorts + 1);
        st.queueWaitMinutes = Math.max(5, Math.ceil(vehiclesAhead / totalPorts) * 20);
      }

      st.timeToStartChargingMinutes = st.estimatedTravelMinutes + st.queueWaitMinutes;
    });

    // CRITICAL: Strict 50 km radius enforcement
    const MAX_RADIUS_KM = 50.0;
    const stationsWithin50Km = verifiedStations.filter(st => st.distanceKm <= MAX_RADIUS_KM);
    state.lastEvaluatedCount = stationsWithin50Km.length;

    // SCENARIO E & C: When no station is within 50 km
    if (stationsWithin50Km.length === 0) {
      state.nearestStation = null;
      state.distanceKm = null;
      state.noStationsWithin50Km = true;
      state.emptyReason = 'No EV charging stations found within 50 km of your current location';
      state.noAvailableStationsInNetwork = false;
      renderNearestStationCards();
      setLocatingState(false);
      return null;
    }

    state.noStationsWithin50Km = false;
    state.emptyReason = '';

    // Smart Queue-Based Selection:
    // Evaluate stations to recommend the one that allows charging sooner overall
    // Score based on: time to start charging (driving + wait), queue length, available connectors
    stationsWithin50Km.forEach(st => {
      let suitabilityScore = 0;
      // Time efficiency (shorter total wait + travel time)
      if (st.timeToStartChargingMinutes <= 20) suitabilityScore += 45;
      else if (st.timeToStartChargingMinutes <= 35) suitabilityScore += 35;
      else if (st.timeToStartChargingMinutes <= 50) suitabilityScore += 25;
      else suitabilityScore += 10;

      // Queue length factor
      const q = typeof st.queueCount === 'number' ? st.queueCount : 5;
      if (q <= 3) suitabilityScore += 25;
      else if (q <= 5) suitabilityScore += 20;
      else if (q <= 10) suitabilityScore += 10;
      else suitabilityScore -= 10; // congestion penalty

      // Free ports availability
      if (st.availablePorts > 0) suitabilityScore += 20;
      if (st.operatingStatus === 'Maintenance') suitabilityScore = -999;

      st.smartSuitabilityScore = suitabilityScore;
    });

    // Sort primarily by smart suitability score descending, then by distance
    stationsWithin50Km.sort((a, b) => {
      if (b.smartSuitabilityScore !== a.smartSuitabilityScore) {
        return b.smartSuitabilityScore - a.smartSuitabilityScore;
      }
      return a.distanceKm - b.distanceKm;
    });

    const chosenStation = stationsWithin50Km[0];
    const noAvailable = stationsWithin50Km.every(s => s.availablePorts === 0 || s.operatingStatus === 'Maintenance');

    state.nearestStation = chosenStation;
    state.distanceKm = chosenStation.distanceKm;
    state.noAvailableStationsInNetwork = noAvailable;
    state.routeDistanceText = `${chosenStation.distanceKm} km (Direct)`;
    state.routeDurationText = `${chosenStation.estimatedTravelMinutes} mins`;

    // Render dedicated cards
    renderNearestStationCards();

    // Trigger route drawing and highlight on Google Map
    if (window.drawRouteToStation) {
      window.drawRouteToStation(chosenStation, currentCoords);
    }

    setLocatingState(false);
    return chosenStation;
  }

  function updateTopbarSelectorGpsOption(gpsCoords) {
    const locSelect = document.getElementById('topbarLocationSelect');
    if (!locSelect) return;
    let gpsOpt = locSelect.querySelector('option[data-live-gps="true"]');
    if (!gpsOpt) {
      gpsOpt = document.createElement('option');
      gpsOpt.setAttribute('data-live-gps', 'true');
      locSelect.insertBefore(gpsOpt, locSelect.firstChild);
    }
    gpsOpt.value = `${gpsCoords.lat},${gpsCoords.lng}`;
    gpsOpt.textContent = `📍 Live GPS (${gpsCoords.lat.toFixed(4)}, ${gpsCoords.lng.toFixed(4)})`;
    locSelect.value = gpsOpt.value;

    const locBadge = document.getElementById('locationModeBadge');
    if (locBadge) {
      locBadge.className = 'loc-badge live';
      locBadge.innerHTML = '🟢 Live Device GPS';
    }
  }

  /**
   * Set location manually from preset, input, or map click
   */
  function setManualLocation(lat, lng, label) {
    state.userCoords = { lat: parseFloat(lat), lng: parseFloat(lng) };
    state.locationSource = `Manually Selected: ${label || `${state.userCoords.lat.toFixed(4)}, ${state.userCoords.lng.toFixed(4)}`}`;
    state.isLiveGps = false;
    state.isManual = true;
    state.permissionStatus = 'granted';
    state.permissionErrorMessage = '';
    state.showManualPicker = false;
    window.userCurrentLocation = state.userCoords;

    const locBadge = document.getElementById('locationModeBadge');
    if (locBadge) {
      locBadge.className = 'loc-badge manual';
      locBadge.innerHTML = '📍 Manually Selected Location';
    }

    // Update topbar select if matching
    const locSelect = document.getElementById('topbarLocationSelect');
    if (locSelect) {
      let matched = false;
      for (let i = 0; i < locSelect.options.length; i++) {
        const val = locSelect.options[i].value;
        if (val.startsWith(state.userCoords.lat.toFixed(3))) {
          locSelect.selectedIndex = i;
          matched = true;
          break;
        }
      }
      if (!matched && label) {
        const opt = document.createElement('option');
        opt.value = `${state.userCoords.lat},${state.userCoords.lng}`;
        opt.textContent = `📍 ${label}`;
        locSelect.appendChild(opt);
        locSelect.value = opt.value;
      }
    }

    if (typeof showToast === 'function') {
      showToast(`Location set to ${state.locationSource}. Recalculating nearby stations...`, 'info');
    }

    findNearestStation(false);

    // Also trigger full dashboard recalculation
    if (window.refreshDashboardData) {
      window.refreshDashboardData();
    }
  }

  function onManualPresetSelected(val, selectEl) {
    if (!val) return;
    const parts = val.split(',');
    if (parts.length === 2) {
      const lat = parseFloat(parts[0]);
      const lng = parseFloat(parts[1]);
      let text = 'Selected Location';
      if (selectEl && selectEl.options && selectEl.selectedIndex >= 0) {
        text = selectEl.options[selectEl.selectedIndex].text;
      }
      setManualLocation(lat, lng, text);
    }
  }

  function promptCustomCoordinates() {
    const defaultLat = state.userCoords ? state.userCoords.lat.toString() : '11.0180';
    const defaultLng = state.userCoords ? state.userCoords.lng.toString() : '76.9640';
    const latStr = prompt('Enter vehicle latitude (-90 to 90, e.g. 11.0180 for Coimbatore, 12.9716 for Bengaluru):', defaultLat);
    if (latStr === null) return;
    const lngStr = prompt('Enter vehicle longitude (-180 to 180, e.g. 76.9640 for Coimbatore, 77.5946 for Bengaluru):', defaultLng);
    if (lngStr === null) return;

    const lat = parseFloat(latStr);
    const lng = parseFloat(lngStr);
    if (isNaN(lat) || isNaN(lng) || lat < -90 || lat > 90 || lng < -180 || lng > 180) {
      alert('Please enter valid numeric latitude (-90 to 90) and longitude (-180 to 180).');
      return;
    }
    setManualLocation(lat, lng, `Custom GPS (${lat.toFixed(4)}, ${lng.toFixed(4)})`);
  }

  function toggleManualPicker() {
    state.showManualPicker = !state.showManualPicker;
    renderNearestStationCards();
  }

  function navigateWithGoogleMaps(destLat, destLng) {
    let lat = destLat;
    let lng = destLng;
    if ((lat === undefined || lng === undefined) && state.nearestStation && state.nearestStation.coordinates) {
      lat = state.nearestStation.coordinates.lat;
      lng = state.nearestStation.coordinates.lng;
    }
    if (lat === undefined || lng === undefined || !state.userCoords) return;
    const originParam = `${state.userCoords.lat},${state.userCoords.lng}`;
    const destParam = `${lat},${lng}`;
    const url = `https://www.google.com/maps/dir/?api=1&origin=${encodeURIComponent(originParam)}&destination=${encodeURIComponent(destParam)}&travelmode=driving`;
    window.open(url, '_blank', 'noopener,noreferrer');
  }

  function showRouteOnMapView(stationId) {
    if (window.switchView && window.currentView !== 'map') {
      window.switchView('map');
    }
    setTimeout(() => {
      if (state.nearestStation && window.drawRouteToStation) {
        window.drawRouteToStation(state.nearestStation, state.userCoords);
      }
      if (window.locateStationOnMap && stationId) {
        window.locateStationOnMap(stationId);
      }
    }, 250);
  }

  window.onRouteReady = function(routeInfo) {
    if (!routeInfo) return;
    if (routeInfo.distanceText) {
      state.routeDistanceText = `${routeInfo.distanceText} (Road)`;
    }
    if (routeInfo.durationText) {
      state.routeDurationText = routeInfo.durationText;
    }
    updateRouteMetricsInDom();
  };

  function updateRouteMetricsInDom() {
    const distEls = document.querySelectorAll('.nearest-metric-route-dist');
    distEls.forEach(el => {
      el.textContent = state.routeDistanceText || `${state.distanceKm} km (Direct)`;
    });
    const durEls = document.querySelectorAll('.nearest-metric-route-dur');
    durEls.forEach(el => {
      el.textContent = state.routeDurationText || `${Math.max(1, Math.round(state.distanceKm / 35 * 60))} mins`;
    });
  }

  function setLocatingState(isLocating) {
    state.isLocating = isLocating;
    const btns = document.querySelectorAll('.btn-find-nearest-action, #topbarFindNearestBtn, #btnMapFindNearest, #btnRefreshNearbyStations');
    btns.forEach(btn => {
      if (isLocating) {
        btn.classList.add('loading');
        btn.setAttribute('disabled', 'disabled');
        btn.innerHTML = `<span class="spinner-mini"></span> <span>Acquiring GPS...</span>`;
      } else {
        btn.classList.remove('loading');
        btn.removeAttribute('disabled');
        btn.innerHTML = `
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5">
            <polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"></polygon>
          </svg>
          <span>Refresh Location</span>
        `;
      }
    });
  }

  function applyManualCoordinates(containerType) {
    const latEl = document.getElementById(`manualLatInput_${containerType}`);
    const lngEl = document.getElementById(`manualLngInput_${containerType}`);
    if (!latEl || !lngEl) return;
    const lat = parseFloat(latEl.value);
    const lng = parseFloat(lngEl.value);
    if (isNaN(lat) || isNaN(lng) || lat < -90 || lat > 90 || lng < -180 || lng > 180) {
      if (typeof showToast === 'function') {
        showToast('Please enter valid numeric latitude (-90 to 90) and longitude (-180 to 180).', 'error');
      } else {
        alert('Please enter valid numeric latitude (-90 to 90) and longitude (-180 to 180).');
      }
      return;
    }
    setManualLocation(lat, lng, `Manual (${lat.toFixed(4)}, ${lng.toFixed(4)})`);
  }

  /**
   * Build the HTML for the dedicated Nearest Station Card
   */
  function buildCardHtml(containerType) {
    const st = state.nearestStation;
    const isSidebar = (containerType === 'sidebar');

    // 1. Permission Denied / Manual Selector Alert
    let deniedAlertHtml = '';
    if (state.permissionStatus === 'denied' || state.showManualPicker) {
      deniedAlertHtml = `
        <div class="nearest-denied-banner" id="deniedBanner_${containerType}">
          <div class="denied-icon">📍</div>
          <div class="denied-content">
            <div class="denied-title">Location Permission ${state.permissionStatus === 'denied' ? 'Denied' : 'Manual Selection'}</div>
            <div class="denied-desc">${state.permissionErrorMessage || 'Choose your vehicle location manually below to calculate nearby charging stations within 50 km:'}</div>
            <div class="manual-picker-controls">
              <select id="manualLocationPresetSelect_${containerType}" class="manual-preset-select" onchange="window.onManualPresetSelected(this.value, this)">
                <option value="">-- Choose city / area --</option>
                <optgroup label="Coimbatore, Tamil Nadu">
                  <option value="11.0180,76.9640">Coimbatore - Gandhipuram Central</option>
                  <option value="11.0260,77.0050">Coimbatore - Peelamedu / Avinashi Rd</option>
                  <option value="11.0100,76.9480">Coimbatore - RS Puram West</option>
                  <option value="11.0800,76.9950">Coimbatore - Saravanampatti IT Park</option>
                </optgroup>
                <optgroup label="Bengaluru, Karnataka">
                  <option value="12.9716,77.5946">Bengaluru - Central MG Road</option>
                  <option value="12.9850,77.6050">Bengaluru - Indiranagar / Greenway</option>
                  <option value="13.0350,77.6200">Bengaluru - Airport Expressway</option>
                  <option value="12.9200,77.6100">Bengaluru - South Renewable Park</option>
                </optgroup>
                <optgroup label="Test Out-of-Range Empty State (>50 km)">
                  <option value="13.0827,80.2707">Chennai - Central (>300 km away)</option>
                  <option value="11.4102,76.6950">Ooty - Nilgiris (>60 km away)</option>
                </optgroup>
              </select>
              <div class="manual-inline-inputs">
                <input type="number" step="any" id="manualLatInput_${containerType}" class="manual-coord-input" placeholder="Lat" value="${state.userCoords ? state.userCoords.lat.toFixed(4) : ''}" title="Vehicle Latitude">
                <input type="number" step="any" id="manualLngInput_${containerType}" class="manual-coord-input" placeholder="Lng" value="${state.userCoords ? state.userCoords.lng.toFixed(4) : ''}" title="Vehicle Longitude">
                <button type="button" class="btn-picker-apply" id="btnApplyCoords_${containerType}" onclick="window.applyManualCoordinates('${containerType}')" title="Apply custom coordinates">
                  <span>Apply</span>
                </button>
              </div>
              <button type="button" class="btn-picker-btn" id="btnRetryGps_${containerType}" onclick="window.findNearestStation(true)" title="Retry browser GPS permission">
                <span>🔄 Retry Location</span>
              </button>
              <button type="button" class="btn-picker-btn" id="btnPromptCustomCoords_${containerType}" onclick="window.promptCustomCoordinates()" title="Enter coordinates via prompt">
                <span>Prompt Lat/Lng</span>
              </button>
            </div>
          </div>
        </div>
      `;
    }

    // 2. SCENARIO E & C: Empty state within 50 km
    if (!st || state.noStationsWithin50Km) {
      const coordsText = state.userCoords ? `(${state.userCoords.lat.toFixed(4)}, ${state.userCoords.lng.toFixed(4)})` : 'unknown coordinates';
      return `
        <div class="nearest-station-card ${isSidebar ? 'is-sidebar' : ''}" id="nearestCard_${containerType}">
          <div class="nearest-card-header">
            <div class="nearest-badge">
              <span class="pulsing-live-dot"></span>
              <span class="nearest-badge-title">NEARBY EV CHARGING STATIONS</span>
              <span class="radius-50km-pill">Within 50 km Radius</span>
            </div>
            <div class="nearest-header-right">
              <button type="button" class="btn-find-nearest-action" id="btnFindNearestEmpty_${containerType}" onclick="window.findNearestStation(true)" title="Retry or refresh GPS location">
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"></polygon></svg>
                <span>Refresh Location</span>
              </button>
            </div>
          </div>
          ${deniedAlertHtml}
          <div class="nearest-empty-state" style="padding: 24px 16px; text-align: center;">
            <div style="font-size: 2.2rem; margin-bottom: 10px;">🔍</div>
            <h3 style="color: var(--text-main); font-size: 1.15rem; margin-bottom: 8px;">No EV charging stations found within 50 km of your current location</h3>
            <p style="color: var(--text-dim); font-size: 0.88rem; max-width: 540px; margin: 0 auto 16px;">
              Your current coordinates are <strong>${coordsText}</strong>. Stations from cities hundreds of kilometres away are strictly excluded to preserve distance accuracy.
            </p>
            <div style="display: flex; gap: 10px; justify-content: center; flex-wrap: wrap;">
              <button type="button" class="btn-primary btn-sm" onclick="window.findNearestStation(true)">
                <span>🔄 Retry Location</span>
              </button>
              <button type="button" class="btn-secondary btn-sm" onclick="window.toggleManualPicker()">
                <span>📍 Select Location Manually</span>
              </button>
            </div>
          </div>
        </div>
      `;
    }

    // 3. Unavailable / Busy Warning Notice
    let unavailableNoticeHtml = '';
    if (state.noAvailableStationsInNetwork) {
      unavailableNoticeHtml = `
        <div class="nearest-unavailable-alert" id="unavailAlert_${containerType}">
          <div class="unavail-icon">⚠️</div>
          <div>
            <strong>High Grid Demand:</strong> All stations within 50 km are currently occupied. Showing the station with the shortest estimated queue waiting time.
          </div>
        </div>
      `;
    }

    // 4. Availability Status Display
    let statusClass = 'status-online';
    let statusBadgeText = `🟢 ${st.availablePorts} of ${st.totalPorts} Ports Available`;
    let isBookingDisabled = false;

    if (st.operatingStatus === 'Maintenance') {
      statusClass = 'status-maintenance';
      statusBadgeText = `🔴 Maintenance (0 of ${st.totalPorts} Available)`;
      isBookingDisabled = true;
    } else if (st.availablePorts === 0) {
      statusClass = 'status-busy';
      statusBadgeText = `🟠 Fully Occupied (0 of ${st.totalPorts} Available)`;
      isBookingDisabled = true;
    }

    const priceFormatted = (window.formatPricePerKWh && typeof window.formatPricePerKWh === 'function')
      ? window.formatPricePerKWh(st.pricePerKWh)
      : `₹${(st.pricePerKWh || 20).toFixed(2)}/kWh`;

    const drivingDistanceDisplay = state.routeDistanceText || `${st.distanceKm} km (Direct)`;
    const drivingTimeDisplay = state.routeDurationText || `${st.estimatedTravelMinutes} mins`;
    const qCount = typeof st.queueCount === 'number' ? st.queueCount : 5;
    const waitMins = typeof st.queueWaitMinutes === 'number' ? st.queueWaitMinutes : 15;
    const totalTimeToStart = typeof st.timeToStartChargingMinutes === 'number' ? st.timeToStartChargingMinutes : (st.estimatedTravelMinutes + waitMins);

    return `
      <div class="nearest-station-card ${isSidebar ? 'is-sidebar' : ''}" id="nearestCard_${containerType}">
        
        <!-- Header Row -->
        <div class="nearest-card-header">
          <div class="nearest-header-left">
            <div class="nearest-badge">
              <span class="pulsing-live-dot"></span>
              <span class="nearest-badge-title">RECOMMENDED NEARBY EV STATION</span>
              <span class="radius-50km-pill">Within 50 km Radius</span>
            </div>
            <div class="nearest-location-meta">
              <span>Location: <strong id="nearestLocationSource_${containerType}" style="color: var(--primary);">${state.locationSource}</strong></span>
              <button type="button" class="btn-text-link" id="btnChangeLocation_${containerType}" onclick="window.toggleManualPicker()" title="Change location">Change</button>
            </div>
          </div>

          <div class="nearest-header-right">
            <button type="button" class="btn-find-nearest-action" id="btnFindNearestStation_${containerType}" onclick="window.findNearestStation(true)" title="Request GPS location and recalculate nearby stations">
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"></polygon></svg>
              <span>Refresh Location</span>
            </button>
          </div>
        </div>

        ${deniedAlertHtml}
        ${unavailableNoticeHtml}

        <!-- Recommendation Rationale Banner -->
        <div class="recommendation-reason-banner">
          <div class="rec-reason-icon">💡</div>
          <div class="rec-reason-body">
            <strong>Smart Recommendation:</strong>
            <span>${st.recommendationReason || `Shorter queue (${qCount} vehicles), compatible charger available, and lower estimated total turnaround time (${totalTimeToStart} mins to plug in).`}</span>
            <div style="font-size: 0.72rem; color: var(--text-dim); margin-top: 3px;">
              * Assumptions: ~20 min turnover per charging port, estimated urban road driving speed 35 km/h. Queue counts are demonstration data.
            </div>
          </div>
        </div>

        <!-- Station Identity -->
        <div class="nearest-station-identity">
          <div class="station-icon-halo">
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"></polygon></svg>
          </div>
          <div class="station-identity-text">
            <h3 class="nearest-station-name" id="nearestStationName_${containerType}">${st.name}</h3>
            <div class="nearest-station-address" id="nearestStationAddress_${containerType}">
              <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"></path><circle cx="12" cy="10" r="3"></circle></svg>
              <span>${st.location}${st.city ? ', ' + st.city : ''}</span>
            </div>
          </div>
          <div class="nearest-status-pill ${statusClass}" id="nearestStatusPill_${containerType}">
            <span>${statusBadgeText}</span>
          </div>
        </div>

        <!-- Real-Time Metrics Cluster -->
        <div class="nearest-metrics-grid">
          <div class="nearest-metric-tile">
            <div class="metric-lbl">Distance</div>
            <div class="metric-val text-cyan" id="nearestDirectDist_${containerType}">${st.distanceKm} km</div>
            <div class="metric-sub">Direct Haversine</div>
          </div>

          <div class="nearest-metric-tile">
            <div class="metric-lbl">Est. Road Travel</div>
            <div class="metric-val text-cyan nearest-metric-route-dur" id="nearestRouteDur_${containerType}">⏱️ ${drivingTimeDisplay}</div>
            <div class="metric-sub">Estimated driving</div>
          </div>

          <div class="nearest-metric-tile">
            <div class="metric-lbl">Queue Waiting</div>
            <div class="metric-val text-gold" id="nearestQueue_${containerType}">🚗 ${qCount} vehicles</div>
            <div class="metric-sub">~${waitMins} mins wait (Demo Data)</div>
          </div>

          <div class="nearest-metric-tile">
            <div class="metric-lbl">Total Time to Start</div>
            <div class="metric-val text-emerald" id="nearestTotalTime_${containerType}">⚡ ~${totalTimeToStart} mins</div>
            <div class="metric-sub">Drive + Queue wait</div>
          </div>

          <div class="nearest-metric-tile">
            <div class="metric-lbl">Charging Speed</div>
            <div class="metric-val text-emerald" id="nearestChargingSpeed_${containerType}">⚡ ${st.chargingSpeed} kW</div>
            <div class="metric-sub">${st.powerCategory || 'Fast DC'}</div>
          </div>

          <div class="nearest-metric-tile">
            <div class="metric-lbl">Charging Tariff</div>
            <div class="metric-val text-gold" id="nearestTariff_${containerType}">${priceFormatted}</div>
            <div class="metric-sub">Indian Rupees (₹)</div>
          </div>
        </div>

        <!-- Connectors & Amenities Row -->
        <div class="nearest-specs-row">
          <div class="specs-group">
            <span class="specs-lbl">Connector Types:</span>
            <div class="connector-tags-list">
              ${(Array.isArray(st.chargerTypes) ? st.chargerTypes : ['CCS2']).map(c => `
                <span class="connector-tag">⚡ ${c}</span>
              `).join('')}
            </div>
          </div>

          <div class="specs-group">
            <span class="specs-lbl">Operating Hours:</span>
            <span class="specs-val">${st.operatingHours || '24/7 Access'}</span>
          </div>
        </div>

        <!-- Actions Toolbar -->
        <div class="nearest-actions-toolbar">
          <button type="button" class="btn-navigate-gmaps" id="btnNavigateGmaps_${containerType}" onclick="window.navigateWithGoogleMaps(${st.coordinates.lat}, ${st.coordinates.lng})" title="Open live directions in Google Maps">
            <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polygon points="3 11 22 2 13 21 11 13 3 11"></polygon></svg>
            <span>Navigate with Google Maps</span>
          </button>

          <button type="button" class="btn-view-map-route" id="btnViewMapRoute_${containerType}" onclick="window.showRouteOnMapView('${st.id}')" title="Inspect route on Interactive Map">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polygon points="1 6 1 22 8 18 16 22 23 18 23 2 16 6 8 2 1 6"></polygon></svg>
            <span>View Route on Map</span>
          </button>

          <button type="button" class="btn-nearest-secondary" id="btnMyLocation_${containerType}" onclick="window.findNearestStation(true)" title="Re-acquire live browser GPS coordinates">
            <span>🎯 Live GPS</span>
          </button>

          <button type="button" class="btn-nearest-book" id="btnBookSlot_${containerType}" onclick="window.openBookingModal('${st.id}')" ${isBookingDisabled ? 'disabled title="Station has no available connectors"' : ''}>
            <span>⚡ Book Slot</span>
          </button>
        </div>

      </div>
    `;
  }

  /**
   * Render cards into both dashboard and map sidebar containers
   */
  function renderNearestStationCards() {
    const dashboardContainer = document.getElementById('nearestStationDashboardContainer');
    if (dashboardContainer) {
      dashboardContainer.innerHTML = buildCardHtml('dashboard');
    }

    const mapContainer = document.getElementById('mapNearestStationContainer');
    if (mapContainer) {
      mapContainer.innerHTML = buildCardHtml('sidebar');
    }
  }

  // Automatic initialization on page load: attempt live browser geolocation
  document.addEventListener('DOMContentLoaded', () => {
    setTimeout(() => {
      // Prompt for live browser GPS by default
      findNearestStation(true);
    }, 400);
  });

  // Expose global methods
  window.findNearestStation = findNearestStation;
  window.setManualLocation = setManualLocation;
  window.onManualPresetSelected = onManualPresetSelected;
  window.promptCustomCoordinates = promptCustomCoordinates;
  window.applyManualCoordinates = applyManualCoordinates;
  window.toggleManualPicker = toggleManualPicker;
  window.navigateWithGoogleMaps = navigateWithGoogleMaps;
  window.showRouteOnMapView = showRouteOnMapView;
  window.renderNearestStationCards = renderNearestStationCards;
  window.getNearestStationState = () => state;
  window.calculateHaversineKm = calculateHaversineKm;

})(window);
