// VoltNex: Google Maps Satellite & Hybrid Interface
// Supports Google Maps JavaScript API with default HYBRID (Satellite + Road Names) view,
// user geolocation, colored charging pins, distinct recommended station pin,
// and rich interactive dark InfoWindows.

let mapInstance = null;
let dashboardMapInstance = null;
let userMarker = null;
let dashboardUserMarker = null;
let stationMarkers = {};
let dashboardStationMarkers = {};
let activeInfoWindow = null;
let currentStations = [];
let currentUserCoords = { lat: 12.9716, lng: 77.5946 };
let currentBestMatchId = null;
let currentNearestStationId = null;
let directionsRenderer = null;
let dashboardDirectionsRenderer = null;
let routePolyline = null;
let dashboardRoutePolyline = null;
let mapPickerListener = null;
let googleMapsLoaded = false;
let isScriptLoading = false;

// 1. Fetch Google Maps API Key and dynamically load Google Maps JavaScript API
async function getGoogleMapsApiKey() {
  // Check client config first
  if (window.APP_CONFIG && window.APP_CONFIG.GOOGLE_MAPS_API_KEY && window.APP_CONFIG.GOOGLE_MAPS_API_KEY.trim()) {
    return window.APP_CONFIG.GOOGLE_MAPS_API_KEY.trim();
  }

  // Check backend /api/config (respects configured API_BASE_URL for split deployments)
  try {
    const baseUrl = window.API_BASE || '/api';
    const res = await fetch(`${baseUrl}/config`);
    if (res.ok) {
      const data = await res.json();
      if (data && data.googleMapsApiKey && data.googleMapsApiKey.trim()) {
        return data.googleMapsApiKey.trim();
      }
    }
  } catch (err) {
    console.warn('Could not query /api/config for Google Maps API Key:', err.message);
  }

  return '';
}

function loadGoogleMapsSdk() {
  return new Promise(async (resolve, reject) => {
    if (window.google && window.google.maps) {
      googleMapsLoaded = true;
      resolve(window.google.maps);
      return;
    }

    if (isScriptLoading) {
      const checkInterval = setInterval(() => {
        if (window.google && window.google.maps) {
          clearInterval(checkInterval);
          googleMapsLoaded = true;
          resolve(window.google.maps);
        }
      }, 100);
      return;
    }

    isScriptLoading = true;
    const apiKey = await getGoogleMapsApiKey();

    window.__initGoogleMapsSdkCallback = () => {
      googleMapsLoaded = true;
      isScriptLoading = false;
      delete window.__initGoogleMapsSdkCallback;
      resolve(window.google.maps);
    };

    window.gm_authFailure = () => {
      console.warn('Google Maps API Notice: Authentication issue. Please check your API key in backend/.env or frontend/js/config.js.');
      showGoogleMapsNotice('Google Maps Authentication: Please add a valid Google Maps API Key in backend/.env (GOOGLE_MAPS_API_KEY) or frontend/js/config.js to remove watermarks.');
    };

    const script = document.createElement('script');
    const keyParam = apiKey ? `key=${encodeURIComponent(apiKey)}&` : '';
    script.src = `https://maps.googleapis.com/maps/api/js?${keyParam}libraries=places,geometry&callback=__initGoogleMapsSdkCallback`;
    script.async = true;
    script.defer = true;
    script.onerror = (err) => {
      isScriptLoading = false;
      console.error('Failed to load Google Maps script:', err);
      showGoogleMapsNotice('Failed to load Google Maps SDK. Please check your internet connection and API key configuration.');
      reject(err);
    };

    document.head.appendChild(script);

    // If no API key was provided, show a polite developer notice
    if (!apiKey) {
      setTimeout(() => {
        showGoogleMapsNotice('Google Maps Satellite View loaded in development mode. To configure your production API key, set GOOGLE_MAPS_API_KEY in backend/.env or frontend/js/config.js.');
      }, 1200);
    }
  });
}

function showGoogleMapsNotice(msg) {
  let noticeEl = document.getElementById('gmapsNoticeBanner');
  if (!noticeEl) {
    noticeEl = document.createElement('div');
    noticeEl.id = 'gmapsNoticeBanner';
    noticeEl.className = 'gmaps-notice-banner';
    noticeEl.innerHTML = `
      <div class="gmaps-notice-content">
        <span class="gmaps-notice-icon">🛰️</span>
        <span class="gmaps-notice-text" id="gmapsNoticeText">${msg}</span>
      </div>
      <button type="button" class="gmaps-notice-close" onclick="this.parentElement.remove()" title="Dismiss">&times;</button>
    `;
    const mapContainer = document.querySelector('.map-container') || document.body;
    mapContainer.appendChild(noticeEl);
  } else {
    const textEl = document.getElementById('gmapsNoticeText');
    if (textEl) textEl.textContent = msg;
  }
}

// 2. User Location Detection via navigator.geolocation with fallback
function acquireUserLocation() {
  return new Promise((resolve) => {
    // If coordinates already resolved in nearestStation or window, use them
    const nearestState = window.getNearestStationState ? window.getNearestStationState() : null;
    if (nearestState && nearestState.userCoords && typeof nearestState.userCoords.lat === 'number') {
      currentUserCoords = nearestState.userCoords;
      window.userCurrentLocation = currentUserCoords;
      return resolve(currentUserCoords);
    }
    if (window.userCurrentLocation && typeof window.userCurrentLocation.lat === 'number') {
      currentUserCoords = window.userCurrentLocation;
      return resolve(currentUserCoords);
    }

    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          currentUserCoords = {
            lat: pos.coords.latitude,
            lng: pos.coords.longitude
          };
          window.userCurrentLocation = currentUserCoords;
          resolve(currentUserCoords);
        },
        (err) => {
          console.info('Browser geolocation unavailable (' + err.message + '). Checking active fallback coordinates.');
          const locSelect = document.getElementById('topbarLocationSelect');
          let fallback = { lat: 11.0180, lng: 76.9640 };
          if (locSelect && locSelect.value && locSelect.value.includes(',')) {
            const parts = locSelect.value.split(',');
            fallback = { lat: parseFloat(parts[0]), lng: parseFloat(parts[1]) };
          }
          currentUserCoords = fallback;
          window.userCurrentLocation = fallback;
          resolve(fallback);
        },
        { enableHighAccuracy: true, timeout: 7000, maximumAge: 0 }
      );
    } else {
      let fallback = { lat: 11.0180, lng: 76.9640 };
      currentUserCoords = fallback;
      window.userCurrentLocation = fallback;
      resolve(fallback);
    }
  });
}

// 3. Initialize Google Maps
async function initMap() {
  const mapEl = document.getElementById('googleMap') || document.getElementById('leafletMap');
  if (!mapEl) return;

  try {
    await loadGoogleMapsSdk();
    if (!currentUserCoords) {
      await acquireUserLocation();
    }

    if (!mapInstance && mapEl) {
      mapInstance = new google.maps.Map(mapEl, {
        center: currentUserCoords,
        zoom: 13,
        mapTypeId: google.maps.MapTypeId.HYBRID, // HYBRID shows satellite imagery with road names!
        mapTypeControl: true,
        mapTypeControlOptions: {
          style: google.maps.MapTypeControlStyle.HORIZONTAL_BAR,
          position: google.maps.ControlPosition.TOP_LEFT,
          mapTypeIds: [
            google.maps.MapTypeId.HYBRID,
            google.maps.MapTypeId.SATELLITE,
            google.maps.MapTypeId.ROADMAP,
            google.maps.MapTypeId.TERRAIN
          ]
        },
        zoomControl: true,
        zoomControlOptions: {
          position: google.maps.ControlPosition.RIGHT_CENTER
        },
        streetViewControl: true,
        fullscreenControl: true,
        fullscreenControlOptions: {
          position: google.maps.ControlPosition.RIGHT_TOP
        },
        gestureHandling: 'greedy'
      });

      // Backward compatibility method
      mapInstance.invalidateSize = function() {
        google.maps.event.trigger(mapInstance, 'resize');
      };
      window.mapInstance = mapInstance;
    }

    // Check for dashboard embedded map
    const dashboardMapEl = document.getElementById('googleMapDashboard');
    if (dashboardMapEl && !dashboardMapInstance) {
      dashboardMapInstance = new google.maps.Map(dashboardMapEl, {
        center: currentUserCoords,
        zoom: 13,
        mapTypeId: google.maps.MapTypeId.HYBRID, // HYBRID view on dashboard too!
        mapTypeControl: false,
        zoomControl: true,
        zoomControlOptions: {
          position: google.maps.ControlPosition.RIGHT_CENTER
        },
        streetViewControl: false,
        fullscreenControl: true,
        gestureHandling: 'cooperative'
      });
      window.dashboardMapInstance = dashboardMapInstance;
    }

    // If stations were already loaded before map initialized, render them
    if (currentStations.length > 0) {
      renderMapMarkers(currentStations, currentUserCoords, currentBestMatchId);
    }
  } catch (err) {
    console.error('Error initializing Google Maps:', err);
  }
}

// 4. Update Map with EV Charging Stations & User Location
async function updateMapStations(stations, userCoords, bestMatchStationId) {
  if (userCoords && typeof userCoords.lat === 'number' && typeof userCoords.lng === 'number') {
    currentUserCoords = { lat: userCoords.lat, lng: userCoords.lng };
    window.userCurrentLocation = currentUserCoords;
  }
  if (bestMatchStationId) {
    currentBestMatchId = bestMatchStationId;
  }

  // Strict 50 km radius & valid numeric coordinates filter
  const validNearbyStations = (stations || []).filter(st => {
    if (!st || !st.coordinates || typeof st.coordinates.lat !== 'number' || typeof st.coordinates.lng !== 'number' ||
        isNaN(st.coordinates.lat) || isNaN(st.coordinates.lng)) {
      return false;
    }
    if (typeof st.distanceKm === 'number') {
      return st.distanceKm <= 50.0;
    }
    if (currentUserCoords) {
      const d = window.calculateHaversineKm
        ? window.calculateHaversineKm(currentUserCoords.lat, currentUserCoords.lng, st.coordinates.lat, st.coordinates.lng)
        : 0;
      st.distanceKm = d;
      return d <= 50.0;
    }
    return true;
  });

  currentStations = validNearbyStations;

  // Ensure map is initialized
  if (!mapInstance || !dashboardMapInstance) {
    await initMap();
  }

  // Center maps on user coordinates
  if (currentUserCoords && window.google && window.google.maps) {
    const centerPos = new google.maps.LatLng(currentUserCoords.lat, currentUserCoords.lng);
    if (mapInstance) mapInstance.setCenter(centerPos);
    if (dashboardMapInstance) dashboardMapInstance.setCenter(centerPos);
  }

  renderMapMarkers(currentStations, currentUserCoords, currentBestMatchId);
  renderMapSidebarList(currentStations);
}

function renderMapMarkers(stations, userCoords, bestMatchId) {
  if (!window.google || !window.google.maps) return;

  // Identify recommended station
  let recommendedId = bestMatchId;
  if (!recommendedId) {
    const bestStation = stations.find(s => s.isBestMatch) || stations[0];
    recommendedId = bestStation ? bestStation.id : null;
  }
  currentBestMatchId = recommendedId;

  // Render on main interactive map
  if (mapInstance) {
    renderMarkersOnMap(mapInstance, stationMarkers, stations, userCoords, recommendedId, (marker) => {
      userMarker = marker;
    });
  }

  // Render on dashboard embedded map
  if (dashboardMapInstance) {
    renderMarkersOnMap(dashboardMapInstance, dashboardStationMarkers, stations, userCoords, recommendedId, (marker) => {
      dashboardUserMarker = marker;
    });
  }
}

function renderMarkersOnMap(targetMap, markersStorage, stations, userCoords, recommendedId, setUserMarkerCallback) {
  // Clear existing station markers
  Object.values(markersStorage).forEach(m => m.setMap(null));
  Object.keys(markersStorage).forEach(k => delete markersStorage[k]);

  // Clean up any previous user marker on this map to prevent duplicate pins
  if (targetMap === mapInstance && userMarker) {
    userMarker.setMap(null);
    userMarker = null;
  }
  if (targetMap === dashboardMapInstance && dashboardUserMarker) {
    dashboardUserMarker.setMap(null);
    dashboardUserMarker = null;
  }

  // Update or create User Current Location Marker
  if (userCoords && userCoords.lat && userCoords.lng) {
    const userPos = new google.maps.LatLng(userCoords.lat, userCoords.lng);
    const vehicleName = window.currentUser?.vehicle?.model || 'Tesla Model 3 Long Range';

    const userMarkerIcon = {
      url: `data:image/svg+xml;charset=UTF-8,${encodeURIComponent(`
        <svg xmlns="http://www.w3.org/2000/svg" width="40" height="40" viewBox="0 0 40 40">
          <circle cx="20" cy="20" r="18" fill="#06b6d4" fill-opacity="0.25"/>
          <circle cx="20" cy="20" r="12" fill="#06b6d4" fill-opacity="0.5"/>
          <circle cx="20" cy="20" r="7" fill="#06b6d4" stroke="#ffffff" stroke-width="2"/>
          <circle cx="20" cy="20" r="2.5" fill="#ffffff"/>
        </svg>
      `)}`,
      scaledSize: new google.maps.Size(40, 40),
      anchor: new google.maps.Point(20, 20)
    };

    const userMarkerInstance = new google.maps.Marker({
      position: userPos,
      map: targetMap,
      icon: userMarkerIcon,
      title: 'Your Current Location',
      zIndex: 1000
    });

    const userPopupContent = `
      <div style="font-family: 'Outfit', 'Plus Jakarta Sans', system-ui, sans-serif; padding: 6px; min-width: 200px;">
        <div style="font-weight: 700; color: #06b6d4; font-size: 0.95rem; margin-bottom: 4px;">📍 Your Current Location</div>
        <div style="font-size: 0.8rem; color: #cbd5e1;">Vehicle: <strong>${vehicleName}</strong></div>
        <div style="font-size: 0.75rem; color: #94a3b8; margin-top: 4px;">Lat: ${userCoords.lat.toFixed(4)}, Lng: ${userCoords.lng.toFixed(4)}</div>
      </div>
    `;

    userMarkerInstance.addListener('click', () => {
      if (activeInfoWindow) activeInfoWindow.close();
      activeInfoWindow = new google.maps.InfoWindow({
        content: userPopupContent,
        maxWidth: 280
      });
      activeInfoWindow.open(targetMap, userMarkerInstance);
    });

    setUserMarkerCallback(userMarkerInstance);
  }

  // Add station markers
  stations.forEach(st => {
    if (!st.coordinates || !st.coordinates.lat || !st.coordinates.lng) return;

    const isNearest = (st.id === currentNearestStationId) || Boolean(st.isNearest);
    const isRecommended = (st.id === recommendedId) || Boolean(st.isBestMatch);
    const stationPos = new google.maps.LatLng(st.coordinates.lat, st.coordinates.lng);

    // Color logic
    let pinColor = '#10b981'; // Green: Available
    if (st.operatingStatus === 'Maintenance') {
      pinColor = '#ef4444'; // Red: Maintenance
    } else if (st.availablePorts === 0) {
      pinColor = '#f59e0b'; // Amber: Occupied
    }

    let markerIcon;
    let markerZIndex = 500;

    if (isNearest) {
      // Distinct pulsating Cyan & Emerald Nearest Station Pin
      markerZIndex = 15000;
      markerIcon = {
        url: `data:image/svg+xml;charset=UTF-8,${encodeURIComponent(`
          <svg xmlns="http://www.w3.org/2000/svg" width="52" height="62" viewBox="0 0 52 62">
            <defs>
              <filter id="nearestGlow" x="-25%" y="-25%" width="150%" height="150%">
                <feDropShadow dx="0" dy="3" stdDeviation="4" flood-color="#06b6d4" flood-opacity="0.95"/>
              </filter>
            </defs>
            <g filter="url(#nearestGlow)">
              <path d="M26 2C14 2 4 12 4 24C4 38 26 59 26 59C26 59 48 38 48 24C48 12 38 2 26 2Z" fill="#06b6d4" stroke="#ffffff" stroke-width="2.5"/>
              <circle cx="26" cy="23" r="15" fill="#0b0f19"/>
              <circle cx="26" cy="23" r="12" fill="#10b981" fill-opacity="0.35"/>
              <!-- Navigation arrow / target emblem -->
              <polygon points="26 12 34 30 26 25 18 30" fill="#10b981"/>
            </g>
          </svg>
        `)}`,
        scaledSize: new google.maps.Size(52, 62),
        anchor: new google.maps.Point(26, 59)
      };
    } else if (isRecommended) {
      // Distinct glowing gold & cyan Recommended Station Pin with Star
      markerZIndex = 9999;
      markerIcon = {
        url: `data:image/svg+xml;charset=UTF-8,${encodeURIComponent(`
          <svg xmlns="http://www.w3.org/2000/svg" width="46" height="54" viewBox="0 0 46 54">
            <defs>
              <filter id="recGlow" x="-20%" y="-20%" width="140%" height="140%">
                <feDropShadow dx="0" dy="2" stdDeviation="3" flood-color="#f59e0b" flood-opacity="0.9"/>
              </filter>
            </defs>
            <g filter="url(#recGlow)">
              <path d="M23 2C12.5 2 4 10.5 4 21C4 33 23 52 23 52C23 52 42 33 42 21C42 10.5 33.5 2 23 2Z" fill="#f59e0b" stroke="#ffffff" stroke-width="2.5"/>
              <circle cx="23" cy="20" r="13" fill="#0f172a"/>
              <!-- Star icon -->
              <polygon points="23 10 25.8 16.8 32.5 17.5 27.5 22.1 28.9 28.8 23 25.3 17.1 28.8 18.5 22.1 13.5 17.5 20.2 16.8" fill="#f59e0b"/>
            </g>
          </svg>
        `)}`,
        scaledSize: new google.maps.Size(46, 54),
        anchor: new google.maps.Point(23, 52)
      };
    } else {
      // Standard station pin with lightning bolt
      markerIcon = {
        url: `data:image/svg+xml;charset=UTF-8,${encodeURIComponent(`
          <svg xmlns="http://www.w3.org/2000/svg" width="34" height="42" viewBox="0 0 34 42">
            <defs>
              <filter id="pinShadow" x="-20%" y="-20%" width="140%" height="140%">
                <feDropShadow dx="0" dy="2" stdDeviation="2" flood-color="#000000" flood-opacity="0.6"/>
              </filter>
            </defs>
            <g filter="url(#pinShadow)">
              <path d="M17 2C9.8 2 4 7.8 4 15C4 24 17 40 17 40C17 40 30 24 30 15C30 7.8 24.2 2 17 2Z" fill="${pinColor}" stroke="#ffffff" stroke-width="2"/>
              <circle cx="17" cy="15" r="9" fill="#0b0f19"/>
              <!-- Lightning bolt -->
              <polygon points="18 8 13 16 17 16 16 22 21 14 17 14" fill="${pinColor}"/>
            </g>
          </svg>
        `)}`,
        scaledSize: new google.maps.Size(34, 42),
        anchor: new google.maps.Point(17, 40)
      };
    }

    const marker = new google.maps.Marker({
      position: stationPos,
      map: targetMap,
      icon: markerIcon,
      title: st.name,
      zIndex: markerZIndex,
      animation: isNearest ? google.maps.Animation.DROP : (isRecommended ? google.maps.Animation.DROP : null)
    });

    const infoContent = createStationInfoWindowContent(st, isRecommended, isNearest);

    marker.addListener('click', () => {
      if (activeInfoWindow) activeInfoWindow.close();
      activeInfoWindow = new google.maps.InfoWindow({
        content: infoContent,
        maxWidth: 320
      });
      activeInfoWindow.open(targetMap, marker);
    });

    markersStorage[st.id] = marker;
  });
}

// 5. Build Rich Station InfoWindow HTML
function createStationInfoWindowContent(station, isRecommended, isNearest) {
  const chargerTypesStr = Array.isArray(station.chargerTypes)
    ? station.chargerTypes.join(', ')
    : (station.chargerType || 'CCS2, Type 2');

  const distanceStr = station.distanceKm !== undefined
    ? `${station.distanceKm} km away`
    : 'Nearby';

  const availabilityStatusStr = station.operatingStatus === 'Maintenance'
    ? '<span style="color: #ef4444; font-weight: 700;">Under Maintenance</span>'
    : station.availablePorts === 0
      ? '<span style="color: #f59e0b; font-weight: 700;">Fully Occupied</span>'
      : '<span style="color: #10b981; font-weight: 700;">Available Now</span>';

  const recScore = station.scores ? station.scores.totalScore : 89;

  let badgeHtml = '';
  if (isNearest) {
    badgeHtml = `
      <div style="
        background: linear-gradient(135deg, rgba(6, 182, 212, 0.25), rgba(16, 185, 129, 0.25));
        border: 1px solid #06b6d4;
        border-radius: 8px;
        padding: 6px 10px;
        margin-bottom: 10px;
        display: flex;
        justify-content: space-between;
        align-items: center;
      ">
        <div style="display: flex; align-items: center; gap: 5px;">
          <span style="font-size: 1.1rem; color: #06b6d4;">📍</span>
          <strong style="color: #06b6d4; font-size: 0.85rem; letter-spacing: 0.5px;">Nearest EV Station</strong>
        </div>
        <div style="
          background: #06b6d4;
          color: #0b0f19;
          font-weight: 800;
          font-size: 0.78rem;
          padding: 2px 7px;
          border-radius: 4px;
        ">
          ${station.distanceKm !== undefined ? station.distanceKm + ' km' : 'Closest'}
        </div>
      </div>
    `;
  } else if (isRecommended) {
    badgeHtml = `
      <div style="
        background: linear-gradient(135deg, rgba(245, 158, 11, 0.25), rgba(16, 185, 129, 0.25));
        border: 1px solid #f59e0b;
        border-radius: 8px;
        padding: 6px 10px;
        margin-bottom: 10px;
        display: flex;
        justify-content: space-between;
        align-items: center;
      ">
        <div style="display: flex; align-items: center; gap: 5px;">
          <span style="font-size: 1.1rem; color: #f59e0b;">★</span>
          <strong style="color: #f59e0b; font-size: 0.85rem; letter-spacing: 0.5px;">Recommended Station</strong>
        </div>
        <div style="
          background: #f59e0b;
          color: #0b0f19;
          font-weight: 800;
          font-size: 0.78rem;
          padding: 2px 7px;
          border-radius: 4px;
        ">
          Score: ${recScore}%
        </div>
      </div>
    `;
  }

  return `
    <div class="ev-map-infowindow" style="
      font-family: 'Outfit', 'Plus Jakarta Sans', system-ui, sans-serif;
      min-width: 270px;
      max-width: 320px;
      color: #f8fafc;
      padding: 2px;
    ">
      ${badgeHtml}
      
      <div style="font-weight: 700; font-size: 1.05rem; color: #ffffff; margin-bottom: 4px; line-height: 1.25;">
        ${station.name}
      </div>

      <div style="font-size: 0.78rem; color: #94a3b8; margin-bottom: 10px; display: flex; align-items: center; gap: 4px;">
        <span>📍 ${station.location}</span>
      </div>

      <!-- Quick Metrics Grid -->
      <div style="
        display: grid;
        grid-template-columns: 1fr 1fr;
        gap: 6px;
        background: rgba(255, 255, 255, 0.05);
        border: 1px solid rgba(255, 255, 255, 0.08);
        border-radius: 8px;
        padding: 8px;
        margin-bottom: 8px;
        font-size: 0.8rem;
      ">
        <div>
          <span style="color: #94a3b8; font-size: 0.72rem; display: block;">Distance (Direct)</span>
          <strong style="color: #06b6d4;">${distanceStr}</strong>
        </div>
        <div>
          <span style="color: #94a3b8; font-size: 0.72rem; display: block;">Speed</span>
          <strong style="color: #10b981;">⚡ ${station.chargingSpeed} kW</strong>
        </div>
        <div>
          <span style="color: #94a3b8; font-size: 0.72rem; display: block;">Ports</span>
          <strong>${station.availablePorts} / ${station.totalPorts} Free</strong>
        </div>
        <div>
          <span style="color: #94a3b8; font-size: 0.72rem; display: block;">Tariff</span>
          <strong style="color: #10b981;">${formatPricePerKWh(station.pricePerKWh)}</strong>
        </div>
      </div>

      <!-- Queue & Travel Time Telemetry (Demo Queue Data) -->
      <div style="
        background: rgba(245, 158, 11, 0.08);
        border: 1px solid rgba(245, 158, 11, 0.25);
        border-radius: 6px;
        padding: 6px 8px;
        margin-bottom: 8px;
        font-size: 0.74rem;
        display: flex;
        justify-content: space-between;
      ">
        <div>
          <span style="color: #f59e0b; font-weight: 700;">🚗 Queue: ${typeof station.queueCount === 'number' ? station.queueCount : 0} cars (Demo)</span>
          <div style="color: #94a3b8; font-size: 0.68rem;">~${typeof station.queueWaitTimeMin === 'number' ? station.queueWaitTimeMin : (station.queueWaitMinutes || 15)}m wait</div>
        </div>
        <div style="text-align: right;">
          <span style="color: #10b981; font-weight: 700;">⏱️ Total: ~${typeof station.timeToStartChargingMinutes === 'number' ? station.timeToStartChargingMinutes : (typeof station.totalTurnaroundMinutes === 'number' ? station.totalTurnaroundMinutes : 25)}m</span>
          <div style="color: #94a3b8; font-size: 0.68rem;">Drive + Wait</div>
        </div>
      </div>

      <!-- Detail rows -->
      <div style="font-size: 0.78rem; margin-bottom: 5px; display: flex; justify-content: space-between;">
        <span style="color: #94a3b8;">Charger Type:</span>
        <strong style="color: #cbd5e1;">${chargerTypesStr}</strong>
      </div>

      <div style="font-size: 0.78rem; margin-bottom: 5px; display: flex; justify-content: space-between;">
        <span style="color: #94a3b8;">Station Rating:</span>
        <span style="color: #f59e0b; font-weight: 700;">★ ${station.rating || 4.8} <span style="color: #64748b; font-size: 0.72rem;">(${station.reviewsCount || 100}+)</span></span>
      </div>

      <div style="font-size: 0.78rem; margin-bottom: 12px; display: flex; justify-content: space-between;">
        <span style="color: #94a3b8;">Availability Status:</span>
        <span>${availabilityStatusStr}</span>
      </div>

      <div style="display: flex; gap: 6px; margin-top: 6px;">
        <button
          type="button"
          onclick="window.navigateWithGoogleMaps(${station.coordinates.lat}, ${station.coordinates.lng})"
          style="
            flex: 1;
            background: rgba(6, 182, 212, 0.15);
            color: #06b6d4;
            border: 1px solid rgba(6, 182, 212, 0.4);
            padding: 8px 10px;
            border-radius: 8px;
            cursor: pointer;
            font-size: 0.8rem;
            font-weight: 700;
            display: flex;
            align-items: center;
            justify-content: center;
            gap: 4px;
          "
          title="Open Google Maps Driving Directions in New Tab"
        >
          <span>🧭 Directions</span>
        </button>
        <button
          type="button"
          onclick="window.openScoreExplanation('${station.id}')"
          style="
            flex: 1;
            background: rgba(16, 185, 129, 0.12);
            color: #10b981;
            border: 1px solid rgba(16, 185, 129, 0.35);
            padding: 8px 10px;
            border-radius: 8px;
            cursor: pointer;
            font-size: 0.8rem;
            font-weight: 700;
            display: flex;
            align-items: center;
            justify-content: center;
            gap: 4px;
          "
        >
          <span>📊 Score</span>
        </button>
        <button
          type="button"
          onclick="window.openBookingModal('${station.id}')"
          style="
            flex: 1.4;
            background: linear-gradient(135deg, #10b981, #059669);
            color: #0b0f19;
            font-weight: 700;
            border: none;
            padding: 8px 10px;
            border-radius: 8px;
            cursor: pointer;
            font-size: 0.8rem;
            display: flex;
            align-items: center;
            justify-content: center;
            gap: 4px;
          "
          ${station.availablePorts === 0 || station.operatingStatus === 'Maintenance' ? 'disabled style="opacity:0.5; cursor:not-allowed;"' : ''}
        >
          <span>⚡ Book Slot</span>
        </button>
      </div>
    </div>
  `;
}

// 6. Render Map Sidebar Stations List
function renderMapSidebarList(stations) {
  const container = document.getElementById('mapSidebarContent');
  const countBadge = document.getElementById('mapStationCountBadge');
  if (countBadge) countBadge.textContent = stations.length;
  if (!container) return;

  container.innerHTML = stations.map(st => {
    const isRecommended = (st.id === currentBestMatchId) || Boolean(st.isBestMatch);
    return `
      <div class="map-station-snippet ${isRecommended ? 'recommended-snippet' : ''}" onclick="window.locateStationOnMap('${st.id}')">
        <div style="display: flex; justify-content: space-between; align-items: flex-start; margin-bottom: 4px;">
          <div>
            ${isRecommended ? '<span class="badge-mini-gold">★ BEST MATCH</span>' : ''}
            <strong style="font-size: 0.9rem; color: var(--text-main); display: block;">${st.name}</strong>
          </div>
          <span style="font-size: 0.75rem; color: var(--primary); font-weight: 700; white-space: nowrap;">
            ${st.distanceKm !== undefined ? `${st.distanceKm} km` : ''}
          </span>
        </div>
        <div style="font-size: 0.78rem; color: var(--text-muted); margin-bottom: 8px;">${st.location}</div>
        <div style="display: flex; justify-content: space-between; align-items: center; font-size: 0.75rem;">
          <span style="color: var(--cyan);">⚡ ${st.chargingSpeed} kW (${st.powerCategory || 'Fast DC'})</span>
          <span class="status-indicator ${st.availablePorts > 0 ? 'status-online' : 'status-busy'}">
            <span class="status-dot"></span>
            ${st.availablePorts}/${st.totalPorts} Free
          </span>
        </div>
      </div>
    `;
  }).join('');
}

// 7. Locate Station On Map (camera fly/pan & popup open)
function locateStationOnMap(stationId) {
  // If not on map view, switch to map view
  if (window.switchView && window.currentView !== 'map') {
    window.switchView('map');
  }

  setTimeout(() => {
    if (mapInstance && stationMarkers[stationId]) {
      const marker = stationMarkers[stationId];
      mapInstance.panTo(marker.getPosition());
      mapInstance.setZoom(15);
      google.maps.event.trigger(marker, 'click');
    }
  }, 250);
}

// 8. Custom Google Map Controls
function setGoogleMapType(typeString) {
  if (!mapInstance) return;
  const types = {
    hybrid: google.maps.MapTypeId.HYBRID,
    satellite: google.maps.MapTypeId.SATELLITE,
    roadmap: google.maps.MapTypeId.ROADMAP
  };
  const selectedType = types[typeString] || google.maps.MapTypeId.HYBRID;
  mapInstance.setMapTypeId(selectedType);

  // Update pills active state
  document.querySelectorAll('.map-type-pills .map-pill').forEach(btn => {
    btn.classList.remove('active');
  });
  const activeBtn = document.getElementById(`btnMap${typeString.charAt(0).toUpperCase() + typeString.slice(1)}`);
  if (activeBtn) activeBtn.classList.add('active');
}

async function focusUserLocationOnMap() {
  if (window.userCurrentLocation && window.userCurrentLocation.lat && window.userCurrentLocation.lng) {
    currentUserCoords = { lat: window.userCurrentLocation.lat, lng: window.userCurrentLocation.lng };
  } else if (!currentUserCoords) {
    await acquireUserLocation();
  }

  // If currently on another non-map view, switch to interactive map so user sees their location
  if (window.switchView && window.currentView !== 'map' && window.currentView !== 'dashboard') {
    window.switchView('map');
  }

  if (currentUserCoords) {
    const latLng = new google.maps.LatLng(currentUserCoords.lat, currentUserCoords.lng);
    if (mapInstance) {
      mapInstance.panTo(latLng);
      mapInstance.setZoom(15);
      if (userMarker) {
        userMarker.setPosition(latLng);
        google.maps.event.trigger(userMarker, 'click');
      }
    }
    if (dashboardMapInstance) {
      dashboardMapInstance.panTo(latLng);
      dashboardMapInstance.setZoom(14);
      if (dashboardUserMarker) {
        dashboardUserMarker.setPosition(latLng);
      }
    }
  }
}

function focusRecommendedStationOnMap() {
  if (currentBestMatchId && stationMarkers[currentBestMatchId]) {
    locateStationOnMap(currentBestMatchId);
  } else if (currentStations.length > 0) {
    locateStationOnMap(currentStations[0].id);
  }
}

function resetGoogleMapView() {
  if (!mapInstance || currentStations.length === 0) return;
  const bounds = new google.maps.LatLngBounds();
  currentStations.forEach(st => {
    if (st.coordinates) {
      bounds.extend(new google.maps.LatLng(st.coordinates.lat, st.coordinates.lng));
    }
  });
  if (currentUserCoords) {
    bounds.extend(new google.maps.LatLng(currentUserCoords.lat, currentUserCoords.lng));
  }
  mapInstance.fitBounds(bounds);
}

function resizeGoogleMaps() {
  if (mapInstance && window.google && window.google.maps) {
    google.maps.event.trigger(mapInstance, 'resize');
    if (currentUserCoords) {
      mapInstance.setCenter(currentUserCoords);
    }
  }
  if (dashboardMapInstance && window.google && window.google.maps) {
    google.maps.event.trigger(dashboardMapInstance, 'resize');
  }
}

// Geolocation listener for topbar simulated location changes
document.addEventListener('DOMContentLoaded', () => {
  const locSelect = document.getElementById('topbarLocationSelect');
  if (locSelect) {
    locSelect.addEventListener('change', () => {
      const parts = locSelect.value.split(',');
      if (parts.length === 2) {
        currentUserCoords = { lat: parseFloat(parts[0]), lng: parseFloat(parts[1]) };
        if (currentStations.length > 0) {
          updateMapStations(currentStations, currentUserCoords, currentBestMatchId);
        }
      }
    });
  }

  // Pre-fetch location permission silently
  acquireUserLocation();
});

// 9. Route Drawing (Google Maps DirectionsService + Fallback Polyline)
function clearRoutes() {
  if (directionsRenderer) {
    directionsRenderer.setMap(null);
    directionsRenderer = null;
  }
  if (dashboardDirectionsRenderer) {
    dashboardDirectionsRenderer.setMap(null);
    dashboardDirectionsRenderer = null;
  }
  if (routePolyline) {
    routePolyline.setMap(null);
    routePolyline = null;
  }
  if (dashboardRoutePolyline) {
    dashboardRoutePolyline.setMap(null);
    dashboardRoutePolyline = null;
  }
}

function drawRouteToStation(station, userCoords) {
  if (!station || !station.coordinates) return;
  currentNearestStationId = station.id;

  const originCoords = userCoords || currentUserCoords;
  if (!originCoords || !originCoords.lat || !originCoords.lng) return;
  currentUserCoords = { lat: originCoords.lat, lng: originCoords.lng };

  // Make sure map is loaded
  if (!mapInstance && !dashboardMapInstance) {
    initMap().then(() => {
      drawRouteToStation(station, userCoords);
    });
    return;
  }

  // Guard against missing Google Maps SDK
  if (!window.google || !window.google.maps) {
    const distKm = station.distanceKm !== undefined ? station.distanceKm : 1.2;
    const estMins = Math.max(1, Math.round((distKm / 35) * 60));
    if (window.onRouteReady) {
      window.onRouteReady({
        distanceText: `${distKm} km`,
        durationText: `${estMins} mins`
      });
    }
    return;
  }

  // Populate stations if not yet loaded in this module
  if ((!currentStations || currentStations.length === 0) && window.allStations && window.allStations.length > 0) {
    currentStations = window.allStations;
  }

  // Highlight nearest station marker immediately
  if (currentStations && currentStations.length > 0) {
    renderMapMarkers(currentStations, currentUserCoords, currentBestMatchId);
  }

  clearRoutes();

  const origin = new google.maps.LatLng(currentUserCoords.lat, currentUserCoords.lng);
  const destination = new google.maps.LatLng(station.coordinates.lat, station.coordinates.lng);

  if (google.maps.DirectionsService) {
    const directionsService = new google.maps.DirectionsService();
    const rendererOptions = {
      suppressMarkers: true,
      preserveViewport: false,
      polylineOptions: {
        strokeColor: '#06b6d4',
        strokeOpacity: 0.9,
        strokeWeight: 6
      }
    };

    if (mapInstance) {
      directionsRenderer = new google.maps.DirectionsRenderer(rendererOptions);
      directionsRenderer.setMap(mapInstance);
    }
    if (dashboardMapInstance) {
      dashboardDirectionsRenderer = new google.maps.DirectionsRenderer(rendererOptions);
      dashboardDirectionsRenderer.setMap(dashboardMapInstance);
    }

    directionsService.route(
      {
        origin: origin,
        destination: destination,
        travelMode: google.maps.TravelMode.DRIVING
      },
      (result, status) => {
        if (status === google.maps.DirectionsStatus.OK && result && result.routes && result.routes[0]) {
          if (directionsRenderer) directionsRenderer.setDirections(result);
          if (dashboardDirectionsRenderer) dashboardDirectionsRenderer.setDirections(result);

          const leg = result.routes[0].legs[0];
          const routeInfo = {
            distanceText: leg.distance.text,
            durationText: leg.duration.text
          };

          if (window.onRouteReady) {
            window.onRouteReady(routeInfo);
          }

          if (mapInstance && leg.bounds) {
            mapInstance.fitBounds(leg.bounds, { top: 60, bottom: 60, left: 60, right: 60 });
          }
          if (dashboardMapInstance && leg.bounds) {
            dashboardMapInstance.fitBounds(leg.bounds, { top: 40, bottom: 40, left: 40, right: 40 });
          }
        } else {
          console.warn('Google Maps DirectionsService unavailable (' + status + '). Using geodesic route fallback.');
          drawFallbackPolyline(origin, destination, station);
        }
      }
    );
  } else {
    drawFallbackPolyline(origin, destination, station);
  }
}

function drawFallbackPolyline(origin, destination, station) {
  clearRoutes();

  const polylineOptions = {
    path: [origin, destination],
    geodesic: true,
    strokeColor: '#06b6d4',
    strokeOpacity: 0.85,
    strokeWeight: 5,
    icons: [{
      icon: {
        path: google.maps.SymbolPath.FORWARD_CLOSED_ARROW,
        scale: 3,
        strokeColor: '#10b981',
        fillColor: '#10b981',
        fillOpacity: 1
      },
      offset: '50%'
    }]
  };

  if (mapInstance) {
    routePolyline = new google.maps.Polyline({ ...polylineOptions, map: mapInstance });
    const bounds = new google.maps.LatLngBounds();
    bounds.extend(origin);
    bounds.extend(destination);
    mapInstance.fitBounds(bounds, { top: 60, bottom: 60, left: 60, right: 60 });
  }

  if (dashboardMapInstance) {
    dashboardRoutePolyline = new google.maps.Polyline({ ...polylineOptions, map: dashboardMapInstance });
    const dBounds = new google.maps.LatLngBounds();
    dBounds.extend(origin);
    dBounds.extend(destination);
    dashboardMapInstance.fitBounds(dBounds, { top: 40, bottom: 40, left: 40, right: 40 });
  }

  const distKm = station.distanceKm !== undefined ? station.distanceKm : 1.2;
  const estMins = Math.max(1, Math.round((distKm / 35) * 60));
  if (window.onRouteReady) {
    window.onRouteReady({
      distanceText: `${distKm} km`,
      durationText: `${estMins} mins`
    });
  }
}

// 10. Manual Map Location Picker Mode
function enableMapLocationPicker(enable) {
  if (!mapInstance) {
    if (enable) {
      initMap().then(() => {
        enableMapLocationPicker(enable);
      });
    }
    return;
  }

  if (mapPickerListener) {
    google.maps.event.removeListener(mapPickerListener);
    mapPickerListener = null;
  }

  if (!enable) {
    mapInstance.setOptions({ draggableCursor: null });
    return;
  }

  mapInstance.setOptions({ draggableCursor: 'crosshair' });
  if (typeof showToast === 'function') {
    showToast('Click anywhere on the map to set your vehicle location.', 'info');
  }

  mapPickerListener = mapInstance.addListener('click', (e) => {
    const clickedLat = e.latLng.lat();
    const clickedLng = e.latLng.lng();
    mapInstance.setOptions({ draggableCursor: null });
    google.maps.event.removeListener(mapPickerListener);
    mapPickerListener = null;

    if (window.setManualLocation) {
      window.setManualLocation(clickedLat, clickedLng, `Map Click (${clickedLat.toFixed(4)}, ${clickedLng.toFixed(4)})`);
    }
  });
}

// Window Exports
window.initMap = initMap;
window.updateMapStations = updateMapStations;
window.locateStationOnMap = locateStationOnMap;
window.setGoogleMapType = setGoogleMapType;
window.focusUserLocationOnMap = focusUserLocationOnMap;
window.focusRecommendedStationOnMap = focusRecommendedStationOnMap;
window.resetGoogleMapView = resetGoogleMapView;
window.resizeGoogleMaps = resizeGoogleMaps;
window.renderMapSidebarList = renderMapSidebarList;
window.drawRouteToStation = drawRouteToStation;
window.clearRoutes = clearRoutes;
window.enableMapLocationPicker = enableMapLocationPicker;

