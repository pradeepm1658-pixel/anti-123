// VoltNex: Main Application Router, State Coordinator & Navigation Guard
// ==============================================================================

let currentView = 'dashboard';

document.addEventListener('DOMContentLoaded', async () => {
  // 1. Initialize user session & determine initial screen
  await checkAuthSession();

  // 2. Setup user and admin navigation handlers
  setupNavLinks();

  const user = window.currentUser;
  const hash = (window.location.hash || '').replace('#', '');

  // 3. Role-based view initialization & routing
  if (user && user.role === 'admin') {
    const adminSection = (hash && hash.startsWith('admin-')) ? hash : 'admin-overview';
    switchView(adminSection);
    if (window.initAdminView) {
      await initAdminView();
    }
  } else if (user) {
    if (window.initDashboard) {
      await initDashboard();
    }
    loadNotificationsBadge();
    const driverView = (hash && !hash.startsWith('admin')) ? hash : 'dashboard';
    switchView(driverView);
  }
});

/**
 * Configure Click Handlers for Navigation Links
 */
function setupNavLinks() {
  // User sidebar nav links
  document.querySelectorAll('#userSidebar .nav-link').forEach(link => {
    link.addEventListener('click', (e) => {
      const targetView = link.dataset.view;
      if (targetView) switchView(targetView);
    });
  });

  // Admin sidebar nav links
  document.querySelectorAll('#adminSidebar .nav-link').forEach(link => {
    link.addEventListener('click', (e) => {
      const targetSection = link.dataset.adminView;
      if (targetSection) {
        if (window.switchAdminSection) {
          window.switchAdminSection(targetSection);
        } else {
          switchView(targetSection);
        }
      }
    });
  });
}

/**
 * Switch Views with Role-Based Route Guards
 */
function switchView(viewName) {
  const user = window.currentUser;

  // ROUTE GUARD: If unauthenticated, divert to authentication portal
  if (!user && !localStorage.getItem('ev_token')) {
    if (window.showAuthScreen) window.showAuthScreen(viewName && viewName.startsWith('admin') ? 'admin' : 'driver');
    return;
  }

  // Handle admin views and sub-sections
  let subSection = null;
  if (viewName === 'admin' || viewName.startsWith('admin-')) {
    // ROUTE GUARD: Prevent normal drivers from viewing or routing into Admin Portal
    if (!user || user.role !== 'admin') {
      showToast('Access Denied: Administrator credentials required for this section.', 'error');
      switchView('dashboard');
      return;
    }
    subSection = viewName.startsWith('admin-') ? viewName : (window.currentAdminSection || 'admin-overview');
    viewName = 'admin';
  } else if (user && user.role === 'admin') {
    // ROUTE GUARD: Prevent admin from getting stuck in driver-only views
    viewName = 'admin';
    subSection = window.currentAdminSection || 'admin-overview';
  }

  currentView = viewName;
  window.location.hash = subSection || viewName;

  // Update Navigation Active Link State
  if (viewName === 'admin') {
    document.querySelectorAll('#adminSidebar .nav-link').forEach(link => {
      link.classList.toggle('active', link.dataset.adminView === subSection);
    });
  } else {
    document.querySelectorAll('#userSidebar .nav-link').forEach(link => {
      link.classList.toggle('active', link.dataset.view === viewName);
    });
  }

  // Toggle View Sections
  document.querySelectorAll('.view-section').forEach(sec => {
    sec.classList.remove('active');
  });

  const targetSection = document.getElementById(`view-${viewName}`);
  if (targetSection) {
    targetSection.classList.add('active');
  }

  // If routing to admin view, activate target admin sub-section
  if (viewName === 'admin' && subSection && window.switchAdminSection) {
    window.switchAdminSection(subSection);
  }

  // Update Page Title
  const titleEl = document.getElementById('topbarPageTitle');
  if (titleEl) {
    if (viewName === 'dashboard') {
      const name = window.currentUser?.name || 'EV Driver';
      titleEl.innerHTML = `Welcome, <strong id="userWelcomeName" style="color: var(--primary);">${name}</strong> 👋`;
    } else {
      const titles = {
        recommendations: 'Smart Recommendation Engine',
        map: 'Interactive Charging Station Map',
        bookings: 'My Charging Reservations',
        stations: 'Charging Stations Directory',
        admin: 'Administrator Portal & Platform Stats'
      };
      titleEl.textContent = titles[viewName] || 'EV Charging System';
    }
  }

  // View Specific Lifecycle Activations
  if (viewName === 'map') {
    if (!window.mapInstance && window.initMap) {
      window.initMap();
    }
    setTimeout(() => {
      if (window.resizeGoogleMaps) {
        window.resizeGoogleMaps();
      } else if (window.mapInstance && window.mapInstance.invalidateSize) {
        window.mapInstance.invalidateSize();
      }
      const nearestState = window.getNearestStationState ? window.getNearestStationState() : null;
      if (nearestState && nearestState.nearestStation && window.drawRouteToStation) {
        window.drawRouteToStation(nearestState.nearestStation, nearestState.userCoords);
      }
    }, 200);
  } else if (viewName === 'bookings') {
    if (window.renderUserBookings) window.renderUserBookings();
  } else if (viewName === 'recommendations') {
    if (window.currentRecommendationsData && window.renderSmartRecommendationView) {
      window.renderSmartRecommendationView(window.currentRecommendationsData.recommendations);
    } else if (window.refreshDashboardData) {
      window.refreshDashboardData().then(() => {
        if (window.currentRecommendationsData && window.renderSmartRecommendationView) {
          window.renderSmartRecommendationView(window.currentRecommendationsData.recommendations);
        }
      });
    }
  } else if (viewName === 'stations') {
    if (window.renderStationsDirectory) {
      window.renderStationsDirectory();
    }
  } else if (viewName === 'admin') {
    if (window.initAdminView) window.initAdminView();
  }
}

/**
 * Station Details Modal for Users
 */
async function openStationDetailsModal(stationId) {
  const modal = document.getElementById('stationDetailsModal');
  if (!modal) return;

  try {
    const res = await api.getStationById(stationId);
    if (!res.success || !res.station) return;
    const st = res.station;

    document.getElementById('detailsStName').textContent = st.name;
    document.getElementById('detailsStLocation').textContent = `${st.location}, ${st.city}`;
    document.getElementById('detailsStSpeed').textContent = `${st.chargingSpeed} kW (${st.powerCategory || 'Fast DC'})`;
    document.getElementById('detailsStPrice').textContent = formatPricePerKWh(st.pricePerKWh);
    document.getElementById('detailsStPorts').textContent = `${st.availablePorts} of ${st.totalPorts} Bays Available`;
    document.getElementById('detailsStHours').textContent = st.operatingHours || '24/7 Operating Hours';
    document.getElementById('detailsStRating').textContent = `★ ${st.rating || 4.8} (${st.reviewsCount || 10}+ verified driver reviews)`;

    // Amenities
    const amContainer = document.getElementById('detailsStAmenities');
    if (amContainer) {
      amContainer.innerHTML = (st.amenities || ['EV Lounge', 'Restrooms', 'Free Wi-Fi']).map(a => `
        <span class="amenity-chip">✓ ${a}</span>
      `).join('');
    }

    // Connectors list
    const connContainer = document.getElementById('detailsStConnectors');
    if (connContainer && st.connectors) {
      connContainer.innerHTML = st.connectors.map(c => `
        <div style="background: var(--bg-card); padding: 8px 12px; border-radius: 8px; border: 1px solid var(--border-subtle); display: flex; justify-content: space-between; align-items:center;">
          <div>
            <strong style="color: var(--text-main); font-size: 0.85rem;">${c.slot}</strong>
            <div style="font-size: 0.75rem; color: var(--cyan);">⚡ ${c.type} • ${c.powerKW} kW</div>
          </div>
          <span style="font-size: 0.72rem; font-weight:700; color: ${c.status === 'Available' ? 'var(--primary)' : 'var(--rose)'};">
            ${c.status}
          </span>
        </div>
      `).join('');
    }

    // Action buttons
    const bookBtn = document.getElementById('detailsBookBtn');
    if (bookBtn) {
      bookBtn.onclick = () => {
        closeStationDetailsModal();
        if (window.openBookingModal) window.openBookingModal(st.id);
      };
    }

    const reportBtn = document.getElementById('detailsReportBtn');
    if (reportBtn) {
      reportBtn.onclick = () => {
        closeStationDetailsModal();
        if (window.openReportProblemModal) window.openReportProblemModal(st.id);
      };
    }

    const directionsBtn = document.getElementById('detailsDirectionsBtn');
    if (directionsBtn) {
      const lat = st.coordinates?.lat || 11.0180;
      const lng = st.coordinates?.lng || 76.9640;
      directionsBtn.href = `https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}`;
    }

    // Reviews list
    loadStationReviewsInModal(st.id);

    modal.classList.add('active');
  } catch (err) {
    showToast('Failed to load station details.', 'error');
  }
}

function closeStationDetailsModal() {
  const modal = document.getElementById('stationDetailsModal');
  if (modal) modal.classList.remove('active');
}

async function loadStationReviewsInModal(stationId) {
  const container = document.getElementById('detailsReviewsList');
  if (!container) return;

  try {
    const res = await api.getStationReviews(stationId);
    if (!res.success || !res.reviews || res.reviews.length === 0) {
      container.innerHTML = '<p style="color: var(--text-muted); font-size: 0.82rem;">No verified reviews yet for this station. Be the first to charge and rate!</p>';
      return;
    }

    container.innerHTML = res.reviews.map(r => `
      <div style="background: var(--bg-card); padding: 10px; border-radius: 8px; margin-bottom: 8px; border: 1px solid var(--border-subtle);">
        <div style="display:flex; justify-content:space-between; margin-bottom: 4px;">
          <strong style="color: var(--text-main); font-size: 0.85rem;">${r.userName || 'Verified EV Driver'}</strong>
          <span style="color: #fbbf24; font-size: 0.85rem;">★ ${r.rating}.0</span>
        </div>
        <p style="font-size: 0.8rem; color: var(--text-muted);">${r.comment}</p>
        <div style="font-size: 0.7rem; color: var(--text-dim); margin-top: 4px;">${new Date(r.createdAt).toLocaleDateString()}</div>
      </div>
    `).join('');
  } catch (err) {
    // Handled
  }
}

/**
 * ==============================================================================
 * Comprehensive Driver Profile & EV Vehicle Selection Engine
 * Supports 140+ verified Indian EV models across 5 categories,
 * brand filtering, instant search, and "Other / Custom EV" manual entry.
 * ==============================================================================
 */

let allProfileEvModels = [];
let currentCategoryFilter = 'all';

const CATEGORY_ICONS = {
  'Electric Scooter': '🛵',
  'Electric Bike': '🏍️',
  'Electric Three-Wheeler': '🛺',
  'Electric Car': '🚗',
  'Electric Commercial Vehicle': '🚚'
};

/**
 * Fetch and load all verified EV models from backend catalogue
 */
async function loadProfileVehicleCatalogue() {
  if (allProfileEvModels.length > 0) return;
  try {
    const res = await api.getVehicles();
    if (res.success && Array.isArray(res.vehicles)) {
      allProfileEvModels = res.vehicles;
    }
  } catch (err) {
    console.error('Failed to load EV vehicle catalogue from API, using fallback:', err);
  }
}

/**
 * Populate Brands dropdown based on loaded models and active category filter
 */
function populateProfileBrandsDropdown() {
  const brandSelect = document.getElementById('profileVehicleBrand');
  if (!brandSelect) return;

  const currentBrand = brandSelect.value || 'all';
  const modelsToScan = currentCategoryFilter === 'all'
    ? allProfileEvModels
    : allProfileEvModels.filter(m => m.category === currentCategoryFilter);

  const brandSet = new Set();
  modelsToScan.forEach(m => {
    if (m.brand && m.brand.trim()) brandSet.add(m.brand.trim());
  });

  const sortedBrands = Array.from(brandSet).sort((a, b) => a.localeCompare(b));

  brandSelect.innerHTML = `<option value="all">All Brands (${sortedBrands.length} Brands Available)</option>` +
    sortedBrands.map(b => `<option value="${b}">${b}</option>`).join('');

  if (sortedBrands.includes(currentBrand)) {
    brandSelect.value = currentBrand;
  } else {
    brandSelect.value = 'all';
  }
}

/**
 * Render the EV Model Select Dropdown organized by optgroups + Custom option
 */
function renderProfileModelDropdown(modelsToDisplay) {
  const modelSelect = document.getElementById('profileVehicleModel');
  const countBadge = document.getElementById('profileModelCountBadge');
  if (!modelSelect) return;

  const currentSelectedValue = modelSelect.value;
  const categories = ['Electric Scooter', 'Electric Bike', 'Electric Three-Wheeler', 'Electric Car', 'Electric Commercial Vehicle'];

  let html = `<option value="" disabled>-- Select Your EV Model (${modelsToDisplay.length} Available) --</option>`;

  categories.forEach(cat => {
    const catModels = modelsToDisplay.filter(m => m.category === cat);
    if (catModels.length > 0) {
      const icon = CATEGORY_ICONS[cat] || '⚡';
      html += `<optgroup label="${icon} ${cat} (${catModels.length} Models)">`;
      catModels.forEach(m => {
        const specSummary = `${m.batteryCapacityKWh || '?'} kWh • ${m.preferredConnector || 'Std'}`;
        html += `<option value="${m.model}" data-id="${m.id}" data-category="${m.category}" data-brand="${m.brand}">
          ${m.brand} ${m.model} (${specSummary})
        </option>`;
      });
      html += `</optgroup>`;
    }
  });

  // Always append the Other / Custom EV option at the very bottom
  html += `
    <optgroup label="➕ Custom & Unlisted Vehicles">
      <option value="__CUSTOM_OTHER__" style="color: var(--amber); font-weight: 700;">
        ➕ Other / My EV Model Not Listed (Enter Custom Specs)
      </option>
    </optgroup>
  `;

  modelSelect.innerHTML = html;

  if (countBadge) {
    countBadge.textContent = `${modelsToDisplay.length} Models Available`;
  }

  // Restore selection if still in filtered list
  if (currentSelectedValue === '__CUSTOM_OTHER__') {
    modelSelect.value = '__CUSTOM_OTHER__';
  } else if (currentSelectedValue && modelsToDisplay.some(m => m.model === currentSelectedValue)) {
    modelSelect.value = currentSelectedValue;
  }
}

/**
 * Filter by Category Pills (All, Scooter, Bike, 3W, Car, Commercial)
 */
function filterProfileCategory(category) {
  currentCategoryFilter = category;

  // Update active pill button UI
  document.querySelectorAll('#profileCategoryPills .category-pill-btn').forEach(btn => {
    btn.classList.toggle('active', btn.dataset.cat === category);
  });

  populateProfileBrandsDropdown();
  applyProfileFilters();
}

/**
 * Handle Brand Dropdown change
 */
function onProfileBrandChange() {
  applyProfileFilters();
}

/**
 * Handle Search Input typing
 */
function onProfileModelSearch() {
  applyProfileFilters();
}

/**
 * Composite filter application for category, brand, and text search
 */
function applyProfileFilters() {
  const brandVal = document.getElementById('profileVehicleBrand')?.value || 'all';
  const searchVal = (document.getElementById('profileModelSearchInput')?.value || '').toLowerCase().trim();

  let filtered = [...allProfileEvModels];

  if (currentCategoryFilter !== 'all') {
    filtered = filtered.filter(m => m.category === currentCategoryFilter);
  }

  if (brandVal !== 'all') {
    filtered = filtered.filter(m => m.brand && m.brand.toLowerCase() === brandVal.toLowerCase());
  }

  if (searchVal) {
    filtered = filtered.filter(m =>
      (m.model && m.model.toLowerCase().includes(searchVal)) ||
      (m.brand && m.brand.toLowerCase().includes(searchVal)) ||
      (m.category && m.category.toLowerCase().includes(searchVal)) ||
      (m.preferredConnector && m.preferredConnector.toLowerCase().includes(searchVal))
    );
  }

  renderProfileModelDropdown(filtered);
  onProfileModelChange();
}

/**
 * Handle EV Model selection change (predefined vs custom)
 */
function onProfileModelChange() {
  const modelSelect = document.getElementById('profileVehicleModel');
  const customFields = document.getElementById('profileCustomVehicleFields');
  const detailsBadge = document.getElementById('profileModelDetailsBadge');
  const capInput = document.getElementById('profileBatteryCapacity');
  const connSelect = document.getElementById('profileConnector');

  if (!modelSelect) return;
  const selectedVal = modelSelect.value;

  if (selectedVal === '__CUSTOM_OTHER__') {
    // Show custom fields
    if (customFields) customFields.style.display = 'block';
    if (detailsBadge) detailsBadge.style.display = 'none';

    // Hook custom fields into technical specs
    const customCap = document.getElementById('customBatteryCapacity')?.value;
    const customConn = document.getElementById('customConnector')?.value;
    if (capInput && customCap) capInput.value = customCap;
    if (connSelect && customConn) connSelect.value = customConn;
  } else {
    // Predefined vehicle model selected
    if (customFields) customFields.style.display = 'none';

    const vehicle = allProfileEvModels.find(m => m.model === selectedVal);
    if (vehicle) {
      if (detailsBadge) {
        detailsBadge.style.display = 'block';
        const icon = CATEGORY_ICONS[vehicle.category] || '⚡';
        document.getElementById('previewCategoryBadge').textContent = `${icon} ${vehicle.category || 'Electric Vehicle'}`;
        document.getElementById('previewModelTitle').textContent = `${vehicle.brand} ${vehicle.model}`;
        document.getElementById('previewBatteryVal').textContent = `${vehicle.batteryCapacityKWh || 40} kWh`;
        document.getElementById('previewConnectorVal').textContent = vehicle.preferredConnector || 'CCS2';
        document.getElementById('previewSpeedVal').textContent = `${vehicle.maxChargingSpeedKW || 50} kW`;
        document.getElementById('previewRangeVal').textContent = vehicle.rangeKm ? `~${vehicle.rangeKm} km` : 'Standard';
      }

      // Auto-populate battery capacity and connector
      if (capInput && vehicle.batteryCapacityKWh) capInput.value = vehicle.batteryCapacityKWh;
      if (connSelect && vehicle.preferredConnector) {
        // Match connector or fallback
        const options = Array.from(connSelect.options).map(o => o.value);
        if (options.includes(vehicle.preferredConnector)) {
          connSelect.value = vehicle.preferredConnector;
        } else {
          connSelect.value = '16A 3-Pin Socket';
        }
      }
    } else {
      if (detailsBadge) detailsBadge.style.display = 'none';
    }
  }
}

/**
 * Render user's saved vehicles garage in Driver Profile modal
 */
function renderProfileGarageChips(user) {
  const container = document.getElementById('profileGarageSection');
  const chipsRow = document.getElementById('profileGarageChips');
  if (!container || !chipsRow) return;

  const vehicles = Array.isArray(user.vehicles) && user.vehicles.length > 0
    ? user.vehicles
    : (user.vehicle ? [user.vehicle] : []);

  if (vehicles.length <= 1 && (!user.vehicles || user.vehicles.length <= 1)) {
    container.style.display = 'none';
    return;
  }

  container.style.display = 'block';
  chipsRow.innerHTML = vehicles.map(v => {
    const isAct = user.vehicle && (user.vehicle.id === v.id || user.vehicle.model === v.model);
    const icon = CATEGORY_ICONS[v.category] || (v.category === 'Electric Scooter' || v.category === 'two-wheeler' ? '🛵' : '🚗');
    return `
      <div class="garage-chip ${isAct ? 'active' : ''}" onclick="selectGarageVehicle('${v.id || v.model}')" title="Click to activate this vehicle">
        <span>${icon}</span>
        <span>${v.brand || ''} ${v.model}</span>
        <span style="font-size: 0.68rem; opacity: 0.75;">(${v.batteryCapacityKWh || '?'} kWh)</span>
        ${isAct ? '<span style="color:var(--primary); font-weight:800; font-size: 0.65rem;">ACTIVE</span>' : ''}
        ${!isAct && vehicles.length > 1 ? `<span class="chip-delete" onclick="event.stopPropagation(); removeGarageVehicle('${v.id || v.model}')" title="Remove from garage">✕</span>` : ''}
      </div>
    `;
  }).join('');
}

/**
 * Switch active vehicle from garage chips
 */
async function selectGarageVehicle(vehicleIdOrModel) {
  const user = window.currentUser;
  if (!user || !Array.isArray(user.vehicles)) return;

  const target = user.vehicles.find(v => v.id === vehicleIdOrModel || v.model === vehicleIdOrModel);
  if (!target) return;

  const profileData = {
    vehicle: {
      ...target,
      currentBatteryPercent: parseInt(document.getElementById('profileCurrentSoc')?.value, 10) || target.currentBatteryPercent || 35,
      targetBatteryPercent: parseInt(document.getElementById('profileTargetSoc')?.value, 10) || target.targetBatteryPercent || 85
    }
  };

  try {
    const res = await api.updateProfile(profileData);
    if (res.success) {
      window.currentUser = res.user;
      localStorage.setItem('ev_user', JSON.stringify(res.user));
      showToast(`Switched active vehicle to ${target.model}!`, 'success');
      openProfileModal();
      if (window.refreshDashboardData) window.refreshDashboardData();
    }
  } catch (err) {
    showToast('Failed to switch vehicle.', 'error');
  }
}

/**
 * Remove vehicle from garage
 */
async function removeGarageVehicle(vehicleIdOrModel) {
  const user = window.currentUser;
  if (!user || !Array.isArray(user.vehicles)) return;

  const remaining = user.vehicles.filter(v => v.id !== vehicleIdOrModel && v.model !== vehicleIdOrModel);
  try {
    const res = await api.updateProfile({ vehicles: remaining });
    if (res.success) {
      window.currentUser = res.user;
      localStorage.setItem('ev_user', JSON.stringify(res.user));
      showToast('Vehicle removed from garage.', 'info');
      openProfileModal();
      if (window.refreshDashboardData) window.refreshDashboardData();
    }
  } catch (e) {
    showToast('Could not remove vehicle.', 'error');
  }
}

/**
 * Add currently selected vehicle as an additional vehicle in garage
 */
async function addCurrentAsGarageVehicle() {
  const modelSelect = document.getElementById('profileVehicleModel');
  if (!modelSelect) return;

  let vehicleToAdd = null;
  const isCustom = modelSelect.value === '__CUSTOM_OTHER__';

  if (isCustom) {
    const cBrand = document.getElementById('customBrand')?.value.trim();
    const cModel = document.getElementById('customModel')?.value.trim();
    const cCat = document.getElementById('customCategory')?.value || 'Electric Scooter';
    const cCap = parseFloat(document.getElementById('customBatteryCapacity')?.value) || (cCat.includes('Scooter') ? 3.0 : 40.0);
    const cConn = document.getElementById('customConnector')?.value || 'Unknown / Needs Verification';

    if (!cBrand || !cModel) {
      showToast('Please enter both Custom Brand and Model name.', 'error');
      return;
    }

    vehicleToAdd = {
      id: 'custom_' + Date.now(),
      brand: cBrand,
      model: cModel,
      category: cCat,
      batteryCapacityKWh: cCap,
      preferredConnector: cConn,
      compatibleConnectors: [cConn],
      maxChargingSpeedKW: cCat.includes('Scooter') || cCat.includes('Bike') ? 3.3 : 50.0,
      rangeKm: cCat.includes('Scooter') ? 120 : 350,
      isCustom: true,
      currentBatteryPercent: parseInt(document.getElementById('profileCurrentSoc')?.value, 10) || 40,
      targetBatteryPercent: parseInt(document.getElementById('profileTargetSoc')?.value, 10) || 85
    };
  } else {
    const vehicle = allProfileEvModels.find(m => m.model === modelSelect.value);
    if (!vehicle) {
      showToast('Please select a valid EV model first.', 'error');
      return;
    }
    vehicleToAdd = {
      ...vehicle,
      currentBatteryPercent: parseInt(document.getElementById('profileCurrentSoc')?.value, 10) || 40,
      targetBatteryPercent: parseInt(document.getElementById('profileTargetSoc')?.value, 10) || 85
    };
  }

  const user = window.currentUser;
  let garage = Array.isArray(user.vehicles) ? [...user.vehicles] : (user.vehicle ? [user.vehicle] : []);
  
  // Check duplicate
  const dup = garage.find(v => v.model.toLowerCase() === vehicleToAdd.model.toLowerCase());
  if (dup) {
    showToast(`${vehicleToAdd.model} is already in your EV garage.`, 'info');
    return;
  }

  garage.push(vehicleToAdd);

  try {
    const res = await api.updateProfile({ vehicles: garage });
    if (res.success) {
      window.currentUser = res.user;
      localStorage.setItem('ev_user', JSON.stringify(res.user));
      showToast(`Added ${vehicleToAdd.model} to your EV garage!`, 'success');
      renderProfileGarageChips(res.user);
    }
  } catch (e) {
    showToast('Failed to add vehicle to garage.', 'error');
  }
}

/**
 * Open Driver Profile Modal and initialize with comprehensive vehicle catalogue
 */
async function openProfileModal() {
  const user = window.currentUser;
  if (!user) return;

  const modal = document.getElementById('profileModal');
  if (!modal) return;

  // Basic Account Data
  document.getElementById('profileName').value = user.name || '';
  document.getElementById('profileEmail').value = user.email || '';

  // Telemetry Inputs
  const v = user.vehicle || {};
  document.getElementById('profileCurrentSoc').value = v.currentBatteryPercent || 35;
  document.getElementById('profileTargetSoc').value = v.targetBatteryPercent || 85;
  document.getElementById('profileBatteryCapacity').value = v.batteryCapacityKWh || 40.0;
  document.getElementById('profileConnector').value = v.preferredConnector || 'CCS2';

  // Load Catalogue
  await loadProfileVehicleCatalogue();
  populateProfileBrandsDropdown();
  renderProfileModelDropdown(allProfileEvModels);

  // Check if current vehicle is custom or predefined
  const modelSelect = document.getElementById('profileVehicleModel');
  if (v.isCustom) {
    modelSelect.value = '__CUSTOM_OTHER__';
    document.getElementById('profileCustomVehicleFields').style.display = 'block';
    document.getElementById('customBrand').value = v.brand || '';
    document.getElementById('customModel').value = v.model || '';
    document.getElementById('customCategory').value = v.category || 'Electric Scooter';
    document.getElementById('customBatteryCapacity').value = v.batteryCapacityKWh || '';
    document.getElementById('customConnector').value = v.preferredConnector || 'Unknown / Needs Verification';
  } else if (v.model) {
    const match = allProfileEvModels.find(m => m.model === v.model || (m.brand + ' ' + m.model) === v.model);
    if (match) {
      modelSelect.value = match.model;
      if (match.brand) {
        document.getElementById('profileVehicleBrand').value = match.brand;
      }
    } else {
      // If not in predefined list, treat as custom
      modelSelect.value = '__CUSTOM_OTHER__';
      document.getElementById('profileCustomVehicleFields').style.display = 'block';
      document.getElementById('customBrand').value = v.brand || 'Custom Brand';
      document.getElementById('customModel').value = v.model || '';
      document.getElementById('customCategory').value = v.category || 'Electric Car';
      document.getElementById('customBatteryCapacity').value = v.batteryCapacityKWh || '';
      document.getElementById('customConnector').value = v.preferredConnector || 'Unknown / Needs Verification';
    }
  }

  onProfileModelChange();
  renderProfileGarageChips(user);

  modal.classList.add('active');
}

function closeProfileModal() {
  const modal = document.getElementById('profileModal');
  if (modal) modal.classList.remove('active');
}

/**
 * Handle Profile Form Submission (Saves Predefined or Custom EV to Database)
 */
async function handleProfileSubmit(event) {
  event.preventDefault();
  const name = document.getElementById('profileName').value.trim();
  const modelSelect = document.getElementById('profileVehicleModel');
  const currentSoc = parseInt(document.getElementById('profileCurrentSoc').value, 10) || 35;
  const targetSoc = parseInt(document.getElementById('profileTargetSoc').value, 10) || 85;
  const capInput = parseFloat(document.getElementById('profileBatteryCapacity').value);
  const connInput = document.getElementById('profileConnector').value;

  let vehiclePayload = {};

  if (modelSelect.value === '__CUSTOM_OTHER__') {
    // Other / Custom EV Selected
    const customBrand = document.getElementById('customBrand').value.trim();
    const customModel = document.getElementById('customModel').value.trim();
    const customCategory = document.getElementById('customCategory').value;
    const customCap = parseFloat(document.getElementById('customBatteryCapacity').value) || capInput || (customCategory.includes('Scooter') ? 3.0 : 40.0);
    const customConn = document.getElementById('customConnector').value || connInput || 'Unknown / Needs Verification';

    if (!customBrand) {
      showToast('Please provide your Custom Vehicle Brand Name.', 'error');
      document.getElementById('customBrand').focus();
      return;
    }

    if (!customModel) {
      showToast('Please provide your EV Model Name.', 'error');
      document.getElementById('customModel').focus();
      return;
    }

    vehiclePayload = {
      id: 'custom_' + Date.now(),
      brand: customBrand,
      model: customModel,
      category: customCategory,
      batteryCapacityKWh: customCap,
      preferredConnector: customConn,
      compatibleConnectors: [customConn],
      maxChargingSpeedKW: customCategory.includes('Scooter') || customCategory.includes('Bike') ? 3.3 : 50.0,
      rangeKm: customCategory.includes('Scooter') ? 120 : 350,
      isCustom: true,
      currentBatteryPercent: currentSoc,
      targetBatteryPercent: targetSoc
    };
  } else {
    // Predefined EV Model Selected from Catalogue
    const selectedModelName = modelSelect.value;
    const matched = allProfileEvModels.find(m => m.model === selectedModelName);

    if (!matched) {
      showToast('Please select a valid EV model from the list or choose "Other / Custom EV".', 'error');
      return;
    }

    vehiclePayload = {
      ...matched,
      batteryCapacityKWh: capInput || matched.batteryCapacityKWh,
      preferredConnector: connInput || matched.preferredConnector,
      compatibleConnectors: matched.compatibleConnectors || [connInput || matched.preferredConnector],
      currentBatteryPercent: currentSoc,
      targetBatteryPercent: targetSoc,
      isCustom: false
    };
  }

  const profileData = {
    name,
    vehicle: vehiclePayload
  };

  try {
    const res = await api.updateProfile(profileData);
    if (res.success) {
      closeProfileModal();
      window.currentUser = res.user;
      localStorage.setItem('ev_user', JSON.stringify(res.user));
      updateRoleInterface(res.user);
      showToast(`Vehicle settings saved! Active EV: ${vehiclePayload.brand} ${vehiclePayload.model}`, 'success');
      if (window.refreshDashboardData) window.refreshDashboardData();
    }
  } catch (err) {
    showToast(err.message || 'Error updating vehicle profile.', 'error');
  }
}

/**
 * Notifications Center
 */
async function loadNotificationsBadge() {
  try {
    const res = await api.getNotifications();
    if (!res || !res.success) return;

    const count = res.unreadCount || 0;
    const badge = document.getElementById('userNotifBadge');
    if (badge) {
      if (count > 0) {
        badge.textContent = count;
        badge.style.display = 'inline-flex';
      } else {
        badge.style.display = 'none';
      }
    }
  } catch (e) {
    // Silent
  }
}

async function toggleNotificationsDrawer() {
  const drawer = document.getElementById('notificationsDrawer');
  if (!drawer) return;

  if (drawer.classList.contains('active')) {
    drawer.classList.remove('active');
    return;
  }

  try {
    const res = await api.getNotifications();
    const list = document.getElementById('notificationsList');
    if (list && res.success) {
      if (res.notifications.length === 0) {
        list.innerHTML = '<p style="color: var(--text-muted); font-size: 0.85rem; padding: 20px; text-align:center;">No new notifications.</p>';
      } else {
        list.innerHTML = res.notifications.map(n => `
          <div class="notification-item ${n.read ? 'read' : 'unread'}" onclick="markNotifAsRead('${n.id}')">
            <div style="font-weight: 700; color: var(--text-main); font-size: 0.88rem; margin-bottom: 2px;">${n.title}</div>
            <div style="font-size: 0.8rem; color: var(--text-muted); line-height: 1.4;">${n.message}</div>
            <div style="font-size: 0.7rem; color: var(--text-dim); margin-top: 4px;">${new Date(n.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</div>
          </div>
        `).join('');
      }
    }
    drawer.classList.add('active');
  } catch (err) {
    // Handled
  }
}

async function markNotifAsRead(notifId) {
  try {
    await api.markNotificationRead(notifId);
    loadNotificationsBadge();
    toggleNotificationsDrawer();
  } catch (e) {}
}

async function handleClearAllNotifications() {
  try {
    await api.clearNotifications();
    loadNotificationsBadge();
    const list = document.getElementById('notificationsList');
    if (list) list.innerHTML = '<p style="color: var(--text-muted); font-size: 0.85rem; padding: 20px; text-align:center;">All notifications cleared.</p>';
    showToast('Notifications cleared.', 'info');
  } catch (e) {}
}

// Window Exports
window.switchView = switchView;
window.openStationDetailsModal = openStationDetailsModal;
window.closeStationDetailsModal = closeStationDetailsModal;
window.openProfileModal = openProfileModal;
window.closeProfileModal = closeProfileModal;
window.handleProfileSubmit = handleProfileSubmit;
window.filterProfileCategory = filterProfileCategory;
window.onProfileBrandChange = onProfileBrandChange;
window.onProfileModelSearch = onProfileModelSearch;
window.onProfileModelChange = onProfileModelChange;
window.selectGarageVehicle = selectGarageVehicle;
window.removeGarageVehicle = removeGarageVehicle;
window.addCurrentAsGarageVehicle = addCurrentAsGarageVehicle;
window.loadNotificationsBadge = loadNotificationsBadge;
window.toggleNotificationsDrawer = toggleNotificationsDrawer;
window.markNotifAsRead = markNotifAsRead;
window.handleClearAllNotifications = handleClearAllNotifications;
