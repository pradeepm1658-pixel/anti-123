// VoltNex: Comprehensive Administrator Portal & Infrastructure Management
// ==============================================================================
// Features:
// 1. Live Infrastructure Overview (KPI stats, grid utilization, revenue in ₹)
// 2. Full EV Station CRUD (Add, Edit, View, Delete, live port occupancy adjustments)
// 3. Network Booking Oversight (Search, status filtering, reservation cancellation)
// 4. Station Reports & Fault Alerts (Manage driver reports, set station maintenance, resolve issues)
// 5. Driver User Management & Reservation Activity
// 6. Review Moderation (View ratings & feedback, moderate/delete inappropriate reviews)
// 7. Visual Analytics & Usage Reports (Booking status breakdown, port occupancy, revenue by station)
// 8. Corridor Routes & Navigation Management (Station coordinates, corridor management, Google Maps)
// ==============================================================================

let currentAdminSection = 'admin-overview';

/**
 * Initialize all Admin Dashboard modules
 */
async function initAdminView() {
  await Promise.allSettled([
    loadAdminStats(),
    loadAdminStationsTable(),
    loadAdminBookingsTable(),
    loadAdminReportsTable(),
    loadAdminUsersTable(),
    loadAdminReviewsTable(),
    loadAdminRoutesTable(),
    loadAdminVehiclesTable()
  ]);
  renderAdminAnalytics();
}

/**
 * Switch between Admin Portal sub-views
 */
function switchAdminSection(sectionName) {
  currentAdminSection = sectionName;

  // Ensure parent #view-admin is active
  const adminView = document.getElementById('view-admin');
  if (adminView && !adminView.classList.contains('active')) {
    document.querySelectorAll('.view-section').forEach(sec => sec.classList.remove('active'));
    adminView.classList.add('active');
  }

  // Synchronize window.location.hash for direct navigation & refresh persistence
  if (window.location.hash !== '#' + sectionName) {
    window.location.hash = sectionName;
  }

  // Update Admin Sidebar Navigation links
  document.querySelectorAll('#adminSidebar .nav-link').forEach(link => {
    link.classList.toggle('active', link.dataset.adminView === sectionName);
  });

  // Toggle Admin Sub-sections
  document.querySelectorAll('.admin-sub-section').forEach(sec => {
    sec.classList.remove('active');
  });

  const target = document.getElementById(sectionName);
  if (target) {
    target.classList.add('active');
  }

  // Section specific refreshes
  if (sectionName === 'admin-stations') {
    loadAdminStationsTable();
  } else if (sectionName === 'admin-bookings') {
    loadAdminBookingsTable();
  } else if (sectionName === 'admin-reports') {
    loadAdminReportsTable();
  } else if (sectionName === 'admin-users') {
    loadAdminUsersTable();
  } else if (sectionName === 'admin-reviews') {
    loadAdminReviewsTable();
  } else if (sectionName === 'admin-analytics') {
    loadAdminStats().then(() => renderAdminAnalytics());
  } else if (sectionName === 'admin-routes') {
    loadAdminRoutesTable();
  } else if (sectionName === 'admin-vehicles') {
    loadAdminVehiclesTable();
  } else if (sectionName === 'admin-overview') {
    loadAdminStats();
  }
}

/**
 * 1. Admin Statistics & KPI Overview
 */
async function loadAdminStats() {
  try {
    const res = await api.getAdminStats();
    if (!res || !res.success || !res.stats) return;

    const s = res.stats;
    window.adminLatestStats = s;

    // Overview KPIs
    const totalStationsEl = document.getElementById('adminTotalStations');
    const activeStationsEl = document.getElementById('adminActiveStations');
    const unavailStationsEl = document.getElementById('adminUnavailableStations');
    const totalPortsEl = document.getElementById('adminTotalPorts');
    const utilRateEl = document.getElementById('adminUtilizationRate');
    const totalRevenueEl = document.getElementById('adminTotalRevenue');
    const totalEnergyEl = document.getElementById('adminTotalEnergy');
    const totalBookingsEl = document.getElementById('adminTotalBookings');
    const activeUsersEl = document.getElementById('adminTotalUsers');
    const pendingReportsEl = document.getElementById('adminPendingReports');
    const alertBadge = document.getElementById('adminAlertBadge');

    if (totalStationsEl) totalStationsEl.textContent = s.totalStations;
    if (activeStationsEl) activeStationsEl.textContent = s.activeStations;
    if (unavailStationsEl) unavailStationsEl.textContent = s.unavailableStations;
    if (totalPortsEl) totalPortsEl.textContent = `${s.availablePorts} / ${s.totalPorts}`;
    if (utilRateEl) utilRateEl.textContent = `${s.utilizationRatePercent}%`;
    if (totalRevenueEl) totalRevenueEl.textContent = formatCurrency(s.totalRevenue);
    if (totalEnergyEl) totalEnergyEl.textContent = `${s.totalEnergyKWh} kWh`;
    if (totalBookingsEl) totalBookingsEl.textContent = s.totalBookings;
    if (activeUsersEl) activeUsersEl.textContent = s.activeUsers || s.totalUsers;
    if (pendingReportsEl) pendingReportsEl.textContent = s.pendingReports;

    // Topbar notification badge
    if (alertBadge) {
      if (s.pendingReports > 0) {
        alertBadge.textContent = s.pendingReports;
        alertBadge.style.display = 'inline-flex';
      } else {
        alertBadge.style.display = 'none';
      }
    }

    // Render Quick Alert Banner on Overview
    const alertBanner = document.getElementById('adminOverviewAlertBanner');
    if (alertBanner) {
      if (s.pendingReports > 0) {
        alertBanner.style.display = 'flex';
        alertBanner.innerHTML = `
          <div style="display:flex; align-items:center; gap:12px;">
            <div style="font-size: 1.5rem;">⚠️</div>
            <div>
              <strong style="color: var(--amber); font-size: 0.95rem;">Pending Station Alerts (${s.pendingReports})</strong>
              <div style="font-size: 0.8rem; color: var(--text-muted);">Drivers have submitted reports regarding unavailable chargers or hardware faults requiring review.</div>
            </div>
          </div>
          <button class="btn-primary btn-sm" onclick="switchAdminSection('admin-reports')" style="background: var(--amber); color: #000; font-weight:700;">
            Review Alerts ➔
          </button>
        `;
      } else {
        alertBanner.style.display = 'none';
      }
    }

  } catch (err) {
    console.error('Error fetching admin stats:', err);
  }
}

/**
 * 2. Station Management Table with CRUD, Port Steppers & Status Dropdown
 */
async function loadAdminStationsTable() {
  const container = document.getElementById('adminStationsTableBody');
  if (!container) return;

  try {
    const res = await api.getStations();
    if (!res || !res.success) return;

    window.adminStationsCache = res.stations;

    if (res.stations.length === 0) {
      container.innerHTML = `
        <tr>
          <td colspan="8" style="text-align: center; padding: 30px; color: var(--text-muted);">
            No charging stations found. Click "+ Add Station" to register one.
          </td>
        </tr>
      `;
      return;
    }

    container.innerHTML = res.stations.map(st => {
      const isOnline = st.operatingStatus === 'Online';
      const statusColor = isOnline ? 'var(--primary)' : st.operatingStatus === 'Busy' ? 'var(--amber)' : 'var(--rose)';

      return `
        <tr>
          <td>
            <div style="font-weight: 700; color: var(--text-main); font-size: 0.92rem;">${st.name}</div>
            <div style="font-size: 0.75rem; color: var(--cyan); font-weight: 600;">📍 ${st.city || 'Metropolis'}</div>
          </td>
          <td>
            <div style="font-size: 0.82rem; color: var(--text-muted); max-width: 220px;">${st.location}</div>
            <div style="font-size: 0.72rem; color: var(--text-dim); font-family: monospace;">
              [${st.coordinates?.lat?.toFixed(4)}, ${st.coordinates?.lng?.toFixed(4)}]
            </div>
          </td>
          <td>
            <div style="font-weight: 700; color: var(--cyan);">⚡ ${st.chargingSpeed} kW</div>
            <div style="font-size: 0.72rem; color: var(--text-dim);">${(st.chargerTypes || []).join(', ')}</div>
          </td>
          <td>
            <!-- Live Port Availability Stepper (- / +) -->
            <div class="port-stepper">
              <button class="btn-stepper" onclick="adjustStationPorts('${st.id}', -1)" title="Simulate occupied port">-</button>
              <strong style="color: var(--primary); min-width: 28px; text-align: center; font-size: 0.95rem;">${st.availablePorts}</strong>
              <span style="color: var(--text-dim); font-size: 0.8rem;">/ ${st.totalPorts}</span>
              <button class="btn-stepper" onclick="adjustStationPorts('${st.id}', 1)" title="Simulate freed port">+</button>
            </div>
          </td>
          <td>
            <span style="font-weight: 700; color: var(--text-main);">${formatPricePerKWh(st.pricePerKWh)}</span>
          </td>
          <td>
            <select
              onchange="changeStationStatus('${st.id}', this.value)"
              style="background: var(--bg-elevated); color: ${statusColor}; font-weight: 600; border: 1px solid var(--border-subtle); border-radius: 6px; padding: 4px 8px; font-size: 0.8rem;"
            >
              <option value="Online" ${st.operatingStatus === 'Online' ? 'selected' : ''}>🟢 Online</option>
              <option value="Busy" ${st.operatingStatus === 'Busy' ? 'selected' : ''}>🟡 Busy</option>
              <option value="Maintenance" ${st.operatingStatus === 'Maintenance' ? 'selected' : ''}>🔴 Maintenance</option>
            </select>
          </td>
          <td>
            <span style="font-size: 0.78rem; color: var(--text-muted);">${st.operatingHours || '24/7'}</span>
          </td>
          <td>
            <div style="display: flex; gap: 6px;">
              <button class="btn-secondary btn-sm" onclick="openEditStationModal('${st.id}')" title="Edit Station Details" style="padding: 4px 8px; font-size: 0.75rem;">
                ✏️ Edit
              </button>
              <button class="btn-secondary btn-sm" onclick="deleteStation('${st.id}', '${st.name.replace(/'/g, "\\'")}')" style="color: var(--rose); border-color: rgba(239, 68, 68, 0.3); padding: 4px 8px; font-size: 0.75rem;">
                🗑️
              </button>
            </div>
          </td>
        </tr>
      `;
    }).join('');
  } catch (err) {
    console.error('Error loading stations for admin:', err);
  }
}

/**
 * Adjust station available ports live (- / +)
 */
async function adjustStationPorts(stationId, delta) {
  try {
    const res = await api.getStationById(stationId);
    if (!res.success || !res.station) return;

    const currentAvail = res.station.availablePorts;
    const totalPorts = res.station.totalPorts;
    const newAvail = Math.max(0, Math.min(totalPorts, currentAvail + delta));

    if (newAvail === currentAvail) {
      showToast('Cannot adjust beyond capacity range (0 to total ports).', 'info');
      return;
    }

    const updateRes = await api.updateStationAvailability(stationId, { availablePorts: newAvail });
    if (updateRes.success) {
      showToast(`Updated "${res.station.name}" ports to ${newAvail}/${totalPorts}`, 'success');
      loadAdminStationsTable();
      loadAdminStats();
      if (window.refreshDashboardData) window.refreshDashboardData();
    }
  } catch (err) {
    // Handled
  }
}

/**
 * Toggle Station Status (Online, Busy, Maintenance)
 */
async function changeStationStatus(stationId, status) {
  try {
    const res = await api.updateStationAvailability(stationId, { operatingStatus: status });
    if (res.success) {
      showToast(`Station operating status updated to ${status}`, 'success');
      loadAdminStationsTable();
      loadAdminStats();
      if (window.refreshDashboardData) window.refreshDashboardData();
    }
  } catch (err) {
    // Handled
  }
}

/**
 * Delete Charging Station
 */
async function deleteStation(stationId, name) {
  const cached = (window.adminStationsCache || []).find(s => s.id === stationId);
  const stationName = name || (cached ? cached.name : 'Station');
  if (!confirm(`Are you sure you want to permanently delete station "${stationName}" from the network?`)) return;

  try {
    const res = await api.deleteStation(stationId);
    if (res && res.success) {
      showToast(`Station "${stationName}" was deleted successfully.`, 'info');
      loadAdminStationsTable();
      loadAdminStats();
      if (window.refreshDashboardData) window.refreshDashboardData();
    } else {
      showToast(res?.message || 'Failed to delete station.', 'error');
    }
  } catch (err) {
    showToast(err.message || 'Error deleting station.', 'error');
  }
}

/**
 * Open Modal to Add New Station
 */
function openAddStationModal() {
  const modal = document.getElementById('addStationModal');
  if (modal) modal.classList.add('active');
}

function closeAddStationModal() {
  const modal = document.getElementById('addStationModal');
  if (modal) modal.classList.remove('active');
}

/**
 * Handle Add Station Form Submission
 */
async function handleAddStationSubmit(event) {
  event.preventDefault();

  const name = document.getElementById('stName').value.trim();
  const location = document.getElementById('stLocation').value.trim();
  const city = document.getElementById('stCity').value.trim() || 'Coimbatore';
  const lat = parseFloat(document.getElementById('stLat').value) || 11.0180;
  const lng = parseFloat(document.getElementById('stLng').value) || 76.9640;
  const chargingSpeed = parseFloat(document.getElementById('stSpeed').value) || 120;
  const totalPorts = parseInt(document.getElementById('stPorts').value, 10) || 4;
  const pricePerKWh = parseFloat(document.getElementById('stPrice').value) || 20.00;
  const operatingStatus = document.getElementById('stStatus').value || 'Online';
  const operatingHours = document.getElementById('stHours').value.trim() || '24/7';

  const types = [];
  if (document.getElementById('stTypeCCS2').checked) types.push('CCS2');
  if (document.getElementById('stTypeType2').checked) types.push('Type 2');
  if (document.getElementById('stTypeCHAdeMO').checked) types.push('CHAdeMO');
  if (types.length === 0) types.push('CCS2');

  const newStationData = {
    name,
    location,
    city,
    coordinates: { lat, lng },
    chargingSpeed,
    totalPorts,
    availablePorts: totalPorts,
    pricePerKWh,
    operatingStatus,
    operatingHours,
    chargerTypes: types,
    amenities: ["EV Lounge", "Restrooms", "Free Wi-Fi", "24/7 CCTV"]
  };

  try {
    const res = await api.createStation(newStationData);
    if (res && res.success) {
      closeAddStationModal();
      document.getElementById('addStationForm')?.reset();
      showToast(`Station "${name}" registered into network!`, 'success');
      loadAdminStationsTable();
      loadAdminStats();
      if (window.refreshDashboardData) window.refreshDashboardData();
    } else {
      showToast(res?.message || 'Failed to register station.', 'error');
    }
  } catch (err) {
    showToast(err.message || 'Error registering station.', 'error');
  }
}

/**
 * Open Modal to Edit Existing Station
 */
async function openEditStationModal(stationId) {
  try {
    const res = await api.getStationById(stationId);
    if (!res.success || !res.station) return;
    const st = res.station;

    document.getElementById('editStId').value = st.id;
    document.getElementById('editStName').value = st.name;
    document.getElementById('editStLocation').value = st.location;
    document.getElementById('editStCity').value = st.city || 'Coimbatore';
    document.getElementById('editStLat').value = st.coordinates?.lat || 11.0180;
    document.getElementById('editStLng').value = st.coordinates?.lng || 76.9640;
    document.getElementById('editStSpeed').value = st.chargingSpeed;
    document.getElementById('editStPorts').value = st.totalPorts;
    document.getElementById('editStAvail').value = st.availablePorts;
    document.getElementById('editStPrice').value = st.pricePerKWh;
    document.getElementById('editStStatus').value = st.operatingStatus || 'Online';
    document.getElementById('editStHours').value = st.operatingHours || '24/7';

    // Types
    const types = st.chargerTypes || [];
    document.getElementById('editStTypeCCS2').checked = types.includes('CCS2');
    document.getElementById('editStTypeType2').checked = types.includes('Type 2');
    document.getElementById('editStTypeCHAdeMO').checked = types.includes('CHAdeMO');

    const modal = document.getElementById('editStationModal');
    if (modal) modal.classList.add('active');
  } catch (err) {
    showToast('Failed to load station details for editing.', 'error');
  }
}

function closeEditStationModal() {
  const modal = document.getElementById('editStationModal');
  if (modal) modal.classList.remove('active');
}

/**
 * Handle Edit Station Form Submission
 */
async function handleEditStationSubmit(event) {
  event.preventDefault();

  const stationId = document.getElementById('editStId').value;
  const name = document.getElementById('editStName').value.trim();
  const location = document.getElementById('editStLocation').value.trim();
  const city = document.getElementById('editStCity').value.trim();
  const lat = parseFloat(document.getElementById('editStLat').value);
  const lng = parseFloat(document.getElementById('editStLng').value);
  const chargingSpeed = parseFloat(document.getElementById('editStSpeed').value);
  const totalPorts = parseInt(document.getElementById('editStPorts').value, 10);
  const availablePorts = parseInt(document.getElementById('editStAvail').value, 10);
  const pricePerKWh = parseFloat(document.getElementById('editStPrice').value);
  const operatingStatus = document.getElementById('editStStatus').value;
  const operatingHours = document.getElementById('editStHours').value.trim();

  const types = [];
  if (document.getElementById('editStTypeCCS2').checked) types.push('CCS2');
  if (document.getElementById('editStTypeType2').checked) types.push('Type 2');
  if (document.getElementById('editStTypeCHAdeMO').checked) types.push('CHAdeMO');
  if (types.length === 0) types.push('CCS2');

  if (availablePorts > totalPorts) {
    showToast('Available bays cannot exceed total bays capacity.', 'error');
    return;
  }

  const updateData = {
    name,
    location,
    city,
    coordinates: { lat, lng },
    chargingSpeed,
    totalPorts,
    availablePorts,
    pricePerKWh,
    operatingStatus,
    operatingHours,
    chargerTypes: types
  };

  try {
    const res = await api.updateStation(stationId, updateData);
    if (res && res.success) {
      closeEditStationModal();
      showToast(`Station "${name}" updated successfully!`, 'success');
      loadAdminStationsTable();
      loadAdminStats();
      if (window.refreshDashboardData) window.refreshDashboardData();
    } else {
      showToast(res?.message || 'Failed to update station.', 'error');
    }
  } catch (err) {
    showToast(err.message || 'Error updating station.', 'error');
  }
}

/**
 * 3. Network Booking Oversight Table
 */
async function loadAdminBookingsTable() {
  const container = document.getElementById('adminBookingsTableBody');
  if (!container) return;

  const statusFilter = document.getElementById('adminBookingFilterStatus')?.value || 'all';
  const searchQuery = document.getElementById('adminBookingSearch')?.value.toLowerCase().trim() || '';

  try {
    const res = await api.getAdminBookings();
    if (!res || !res.success) return;

    let bookings = res.bookings;

    if (statusFilter !== 'all') {
      bookings = bookings.filter(b => b.status.toLowerCase() === statusFilter.toLowerCase());
    }

    if (searchQuery) {
      bookings = bookings.filter(b =>
        b.id.toLowerCase().includes(searchQuery) ||
        (b.userName && b.userName.toLowerCase().includes(searchQuery)) ||
        (b.stationName && b.stationName.toLowerCase().includes(searchQuery))
      );
    }

    if (bookings.length === 0) {
      container.innerHTML = `
        <tr>
          <td colspan="7" style="text-align: center; padding: 30px; color: var(--text-muted);">
            No reservations matched your criteria.
          </td>
        </tr>
      `;
      return;
    }

    container.innerHTML = bookings.map(b => `
      <tr>
        <td><strong style="color: var(--cyan);">${b.id}</strong></td>
        <td>
          <div style="font-weight: 600; color: var(--text-main); font-size: 0.9rem;">${b.userName || 'EV Driver'}</div>
          <div style="font-size: 0.72rem; color: var(--text-dim);">${b.userEmail || ''}</div>
        </td>
        <td>
          <div style="font-weight: 600; color: var(--text-main);">${b.stationName}</div>
          <div style="font-size: 0.75rem; color: var(--primary);">⚡ ${b.slot} (${b.powerKW || 120} kW)</div>
        </td>
        <td>
          <div>${b.date}</div>
          <div style="font-size: 0.75rem; color: var(--text-muted);">${b.timeSlot} • ${b.durationMinutes || 45} mins</div>
        </td>
        <td>
          <strong style="color: var(--primary);">${formatCurrency(b.totalEstimatedPrice)}</strong>
          <div style="font-size: 0.72rem; color: var(--text-dim);">${b.estimatedKWh} kWh</div>
        </td>
        <td>
          <span class="table-badge ${b.status.toLowerCase()}">${b.status}</span>
        </td>
        <td>
          ${b.status === 'Confirmed' || b.status === 'Charging' ? `
            <button class="btn-secondary btn-sm" onclick="adminCancelBooking('${b.id}')" style="color: var(--rose); border-color: rgba(239, 68, 68, 0.3); font-size: 0.72rem; padding: 3px 6px;">
              Cancel
            </button>
          ` : `
            <span style="color: var(--text-dim); font-size: 0.75rem;">Completed</span>
          `}
        </td>
      </tr>
    `).join('');
  } catch (err) {
    console.error('Error loading admin bookings:', err);
  }
}

async function adminCancelBooking(bookingId) {
  if (!confirm(`Cancel reservation ${bookingId}? The slot will be released back to the station.`)) return;
  try {
    const res = await api.updateBookingStatus(bookingId, 'Cancelled');
    if (res.success) {
      showToast(`Reservation ${bookingId} has been cancelled.`, 'info');
      loadAdminBookingsTable();
      loadAdminStats();
      if (window.refreshDashboardData) window.refreshDashboardData();
    }
  } catch (err) {
    // Handled
  }
}

/**
 * 4. Station Reports & Fault Alerts Management
 */
async function loadAdminReportsTable() {
  const container = document.getElementById('adminReportsTableBody');
  if (!container) return;

  try {
    const res = await api.getReports();
    if (!res || !res.success) return;

    const reports = res.reports;
    if (reports.length === 0) {
      container.innerHTML = `
        <tr>
          <td colspan="7" style="text-align: center; padding: 30px; color: var(--text-muted);">
            No station issue reports. All charging hardware is operating normally!
          </td>
        </tr>
      `;
      return;
    }

    container.innerHTML = reports.map(r => {
      const sevColor = r.severity === 'Critical' ? 'var(--rose)' : r.severity === 'High' ? '#f97316' : r.severity === 'Medium' ? 'var(--amber)' : 'var(--cyan)';
      const statusClass = r.status.toLowerCase().replace(/\s+/g, '-');

      return `
        <tr>
          <td><strong style="color: var(--cyan);">${r.id}</strong></td>
          <td>
            <div style="font-weight: 700; color: var(--text-main); font-size: 0.9rem;">${r.stationName}</div>
            <div style="font-size: 0.75rem; color: var(--text-dim);">${r.slot}</div>
          </td>
          <td>
            <div style="font-weight: 600; color: var(--text-main);">${r.userName}</div>
            <div style="font-size: 0.72rem; color: var(--text-dim);">${r.userEmail || ''}</div>
          </td>
          <td>
            <div style="font-weight: 600;">${r.issueType}</div>
            <div style="font-size: 0.78rem; color: var(--text-muted); max-width: 280px;">${r.description}</div>
          </td>
          <td>
            <span style="font-size: 0.75rem; font-weight: 700; padding: 2px 8px; border-radius: 4px; background: rgba(0,0,0,0.3); color: ${sevColor}; border: 1px solid ${sevColor};">
              ${r.severity}
            </span>
          </td>
          <td>
            <span class="table-badge ${statusClass}">${r.status}</span>
          </td>
          <td>
            <div style="display: flex; gap: 4px; flex-wrap: wrap;">
              ${r.status === 'Pending' ? `
                <button class="btn-primary btn-sm" onclick="handleUpdateReportStatus('${r.id}', 'In Progress')" style="padding: 3px 6px; font-size: 0.72rem; background: var(--amber); color: #000;">
                  Start Review
                </button>
              ` : ''}
              ${r.status !== 'Resolved' ? `
                <button class="btn-primary btn-sm" onclick="handleUpdateReportStatus('${r.id}', 'Resolved', 'Online')" style="padding: 3px 6px; font-size: 0.72rem; background: var(--primary);">
                  Resolve & Set Online
                </button>
                <button class="btn-secondary btn-sm" onclick="handleUpdateReportStatus('${r.id}', 'In Progress', 'Maintenance')" style="padding: 3px 6px; font-size: 0.72rem; color: var(--rose); border-color: var(--rose);">
                  Set Maintenance
                </button>
              ` : `
                <span style="color: var(--primary); font-size: 0.75rem; font-weight: 600;">✓ Resolved</span>
              `}
              <button class="btn-secondary btn-sm" onclick="handleDeleteReport('${r.id}')" style="padding: 3px 6px; font-size: 0.72rem;">
                ✕
              </button>
            </div>
          </td>
        </tr>
      `;
    }).join('');
  } catch (err) {
    console.error('Error loading reports for admin:', err);
  }
}

async function handleUpdateReportStatus(reportId, status, setStationStatus) {
  try {
    const res = await api.updateReportStatus(reportId, { status, setStationStatus });
    if (res.success) {
      showToast(`Report updated to "${status}"`, 'success');
      loadAdminReportsTable();
      loadAdminStats();
      loadAdminStationsTable();
      if (window.refreshDashboardData) window.refreshDashboardData();
    }
  } catch (err) {
    // Handled
  }
}

async function handleDeleteReport(reportId) {
  if (!confirm('Remove this issue report record?')) return;
  try {
    const res = await api.deleteReport(reportId);
    if (res.success) {
      showToast('Report deleted.', 'info');
      loadAdminReportsTable();
      loadAdminStats();
    }
  } catch (err) {
    // Handled
  }
}

/**
 * 5. Registered EV Drivers Management
 */
async function loadAdminUsersTable() {
  const container = document.getElementById('adminUsersTableBody');
  if (!container) return;

  try {
    const res = await api.getAdminUsers();
    if (!res || !res.success) return;

    container.innerHTML = res.users.map(u => `
      <tr>
        <td>
          <div style="font-weight: 700; color: var(--text-main); font-size: 0.92rem;">${u.name}</div>
          <div style="font-size: 0.75rem; color: var(--text-dim);">${u.email}</div>
        </td>
        <td>
          <span class="user-role-badge ${u.role}">${u.role}</span>
        </td>
        <td>
          <div style="font-size: 0.85rem; color: var(--text-main); font-weight: 600;">${u.vehicle?.model || 'Generic EV Model'}</div>
          <div style="font-size: 0.75rem; color: var(--cyan);">Cap: ${u.vehicle?.batteryCapacityKWh || '--'} kWh • Plug: ${u.vehicle?.preferredConnector || 'CCS2'}</div>
        </td>
        <td>
          <div style="font-size: 0.85rem;">${u.location?.name || 'Coimbatore / Bengaluru'}</div>
        </td>
        <td>
          <strong style="color: var(--primary); font-size: 1rem;">${u.bookingsCount || 0}</strong>
          <span style="font-size: 0.75rem; color: var(--text-dim);">reservations</span>
        </td>
      </tr>
    `).join('');
  } catch (err) {
    console.error('Error loading admin users:', err);
  }
}

/**
 * 6. Review Moderation
 */
async function loadAdminReviewsTable() {
  const container = document.getElementById('adminReviewsTableBody');
  if (!container) return;

  try {
    const res = await api.getAdminReviews();
    if (!res || !res.success) return;

    if (res.reviews.length === 0) {
      container.innerHTML = `
        <tr>
          <td colspan="6" style="text-align: center; padding: 30px; color: var(--text-muted);">
            No reviews submitted across the station network yet.
          </td>
        </tr>
      `;
      return;
    }

    container.innerHTML = res.reviews.map(r => `
      <tr>
        <td>
          <strong style="color: var(--text-main);">${r.stationName || 'Charging Hub'}</strong>
        </td>
        <td>
          <div style="font-weight: 600; color: var(--text-main);">${r.userName || 'Driver'}</div>
        </td>
        <td>
          <span style="color: #fbbf24; font-weight: 700;">★ ${r.rating}.0</span>
        </td>
        <td>
          <div style="font-size: 0.82rem; color: var(--text-muted); max-width: 320px;">${r.comment}</div>
        </td>
        <td>
          <div style="font-size: 0.75rem; color: var(--text-dim);">${new Date(r.createdAt).toLocaleDateString()}</div>
        </td>
        <td>
          <button class="btn-secondary btn-sm" onclick="handleAdminDeleteReview('${r.id}')" style="color: var(--rose); border-color: rgba(239, 68, 68, 0.3); font-size: 0.75rem; padding: 3px 8px;">
            Moderate / Remove
          </button>
        </td>
      </tr>
    `).join('');
  } catch (err) {
    console.error('Error loading admin reviews:', err);
  }
}

async function handleAdminDeleteReview(reviewId) {
  if (!confirm('Remove this review from public display?')) return;
  try {
    const res = await api.deleteReview(reviewId);
    if (res.success) {
      showToast('Review removed and station ratings recalculated.', 'info');
      loadAdminReviewsTable();
      loadAdminStationsTable();
    }
  } catch (err) {
    // Handled
  }
}

/**
 * 7. Visual Analytics & Usage Reports
 */
function renderAdminAnalytics() {
  const stats = window.adminLatestStats;
  if (!stats) return;

  // Booking status bars
  const b = stats.bookingsByStatus || { Confirmed: 0, Charging: 0, Completed: 0, Cancelled: 0 };
  const totalB = Math.max(1, stats.totalBookings || 1);

  const confPct = Math.round((b.Confirmed / totalB) * 100);
  const chgPct = Math.round((b.Charging / totalB) * 100);
  const compPct = Math.round((b.Completed / totalB) * 100);
  const cancPct = Math.round((b.Cancelled / totalB) * 100);

  const statusBarsContainer = document.getElementById('analyticsBookingStatusBreakdown');
  if (statusBarsContainer) {
    statusBarsContainer.innerHTML = `
      <div style="display:flex; justify-content:space-between; margin-bottom: 8px; font-size: 0.85rem;">
        <span><strong style="color:var(--primary);">Confirmed:</strong> ${b.Confirmed} (${confPct}%)</span>
        <span><strong style="color:var(--indigo);">Charging:</strong> ${b.Charging} (${chgPct}%)</span>
        <span><strong style="color:var(--cyan);">Completed:</strong> ${b.Completed} (${compPct}%)</span>
        <span><strong style="color:var(--rose);">Cancelled:</strong> ${b.Cancelled} (${cancPct}%)</span>
      </div>
      <div style="display:flex; height: 16px; border-radius: 8px; overflow: hidden; background: var(--bg-elevated); margin-bottom: 20px;">
        <div style="width:${confPct}%; background: var(--primary);" title="Confirmed ${confPct}%"></div>
        <div style="width:${chgPct}%; background: var(--indigo);" title="Charging ${chgPct}%"></div>
        <div style="width:${compPct}%; background: var(--cyan);" title="Completed ${compPct}%"></div>
        <div style="width:${cancPct}%; background: var(--rose);" title="Cancelled ${cancPct}%"></div>
      </div>
    `;
  }

  // Station Usage Table in Analytics
  const stationUsageContainer = document.getElementById('analyticsStationUsageBody');
  if (stationUsageContainer && stats.stationUsage) {
    stationUsageContainer.innerHTML = stats.stationUsage.map(st => `
      <tr>
        <td><strong style="color: var(--text-main);">${st.name}</strong></td>
        <td><span style="color: var(--cyan);">${st.city}</span></td>
        <td><strong style="color: var(--primary);">${st.bookingsCount}</strong></td>
        <td><strong style="color: var(--text-main);">${formatCurrency(st.revenue)}</strong></td>
        <td><span style="color: var(--indigo); font-weight: 600;">${Math.round(st.energyKWh * 10) / 10} kWh</span></td>
      </tr>
    `).join('');
  }
}

/**
 * 8. Corridor Routes & Navigation Management
 */
async function loadAdminRoutesTable() {
  const container = document.getElementById('adminRoutesTableBody');
  if (!container) return;

  try {
    const res = await api.getRoutes();
    if (!res || !res.success) return;

    if (res.routes.length === 0) {
      container.innerHTML = `
        <tr>
          <td colspan="7" style="text-align: center; padding: 30px; color: var(--text-muted);">
            No EV charging corridors registered yet. Click "+ Add Corridor Route" to create one.
          </td>
        </tr>
      `;
      return;
    }

    container.innerHTML = res.routes.map(rt => `
      <tr>
        <td>
          <div style="font-weight: 700; color: var(--text-main);">${rt.name}</div>
          <div style="font-size: 0.75rem; color: var(--text-dim);">${rt.recommendedVehicleTypes?.join(', ') || 'All EVs'}</div>
        </td>
        <td>
          <div style="font-size: 0.85rem; color: var(--cyan); font-weight: 600;">${rt.originCity} ➔ ${rt.destinationCity}</div>
        </td>
        <td>
          <strong style="color: var(--primary);">${rt.distanceKm} km</strong>
        </td>
        <td>
          <div style="font-size: 0.78rem; color: var(--text-muted);">${rt.stationsList?.map(s => s.name).join(' • ') || 'Stations En Route'}</div>
        </td>
        <td>
          <span class="table-badge ${rt.status === 'Active' ? 'online' : 'busy'}">${rt.status}</span>
        </td>
        <td>
          <a
            href="https://www.google.com/maps/dir/?api=1&origin=${encodeURIComponent(rt.originCity)}&destination=${encodeURIComponent(rt.destinationCity)}"
            target="_blank"
            class="btn-outline-primary btn-sm"
            style="text-decoration: none; display: inline-flex; align-items: center; gap: 4px; font-size: 0.75rem; padding: 4px 8px;"
          >
            <span>🗺️ Google Maps</span>
          </a>
        </td>
        <td>
          <div style="display: flex; gap: 6px;">
            <button class="btn-secondary btn-sm" onclick="toggleRouteStatus('${rt.id}', '${rt.status}')" style="font-size: 0.75rem; padding: 3px 6px;" title="Toggle Route Status">
              ${rt.status === 'Active' ? '⏸️ Pause' : '▶️ Resume'}
            </button>
            <button class="btn-secondary btn-sm" onclick="handleDeleteRoute('${rt.id}', '${rt.name.replace(/'/g, "\\'")}')" style="color: var(--rose); border-color: rgba(239, 68, 68, 0.3); font-size: 0.75rem; padding: 3px 6px;" title="Delete Corridor Route">
              🗑️
            </button>
          </div>
        </td>
      </tr>
    `).join('');
  } catch (err) {
    console.error('Error loading routes for admin:', err);
  }
}

async function toggleRouteStatus(routeId, currentStatus) {
  const newStatus = currentStatus === 'Active' ? 'Maintenance' : 'Active';
  try {
    const res = await api.updateRoute(routeId, { status: newStatus });
    if (res && res.success) {
      showToast(`Corridor route status updated to ${newStatus}`, 'success');
      loadAdminRoutesTable();
    } else {
      showToast(res?.message || 'Failed to update route status.', 'error');
    }
  } catch (err) {
    showToast(err.message || 'Failed to update route status.', 'error');
  }
}

async function handleDeleteRoute(routeId, routeName) {
  if (!confirm(`Are you sure you want to delete corridor route "${routeName || routeId}"?`)) return;
  try {
    const res = await api.deleteRoute(routeId);
    if (res && res.success) {
      showToast(`Corridor route "${routeName || ''}" deleted.`, 'info');
      loadAdminRoutesTable();
    } else {
      showToast(res?.message || 'Failed to delete corridor route.', 'error');
    }
  } catch (err) {
    showToast(err.message || 'Failed to delete route.', 'error');
  }
}

function openAddRouteModal() {
  const modal = document.getElementById('addRouteModal');
  if (modal) modal.classList.add('active');
}

function closeAddRouteModal() {
  const modal = document.getElementById('addRouteModal');
  if (modal) modal.classList.remove('active');
}

async function handleAddRouteSubmit(event) {
  event.preventDefault();
  const name = document.getElementById('rtName').value.trim();
  const originCity = document.getElementById('rtOrigin').value.trim();
  const destinationCity = document.getElementById('rtDestination').value.trim();
  const distanceKm = parseFloat(document.getElementById('rtDistance').value) || 50;
  const vehicleType = document.getElementById('rtVehicleType').value.trim() || 'All EV Models';

  if (!name || !originCity || !destinationCity) {
    showToast('Please provide route name, origin city, and destination city.', 'error');
    return;
  }

  try {
    const res = await api.createRoute({
      name,
      originCity,
      destinationCity,
      distanceKm,
      recommendedVehicleTypes: [vehicleType],
      status: 'Active'
    });
    if (res && res.success) {
      closeAddRouteModal();
      document.getElementById('addRouteForm')?.reset();
      showToast(`Corridor route "${name}" created successfully!`, 'success');
      loadAdminRoutesTable();
    } else {
      showToast(res?.message || 'Failed to create route.', 'error');
    }
  } catch (err) {
    showToast(err.message || 'Failed to create route.', 'error');
  }
}

/**
 * Reset database to initial seed state
 */
async function handleResetDatabase() {
  if (!confirm('Reset entire system database to initial demo state? All additions, bookings, and reports will be restored to seed values.')) return;

  try {
    const res = await api.resetDatabase();
    if (res.success) {
      showToast('Database reset to initial demo state successfully.', 'success');
      initAdminView();
      if (window.refreshDashboardData) window.refreshDashboardData();
    }
  } catch (err) {
    // Handled
  }
}

/**
 * 9. EV Models Catalogue & Connector Compatibility Management
 */
async function loadAdminVehiclesTable() {
  const container = document.getElementById('adminVehiclesTableBody');
  if (!container) return;

  try {
    const res = await api.getVehicles();
    if (!res || !res.success || !res.vehicles) {
      container.innerHTML = `
        <tr>
          <td colspan="8" style="text-align: center; padding: 24px; color: var(--text-muted);">
            Unable to load vehicle models catalogue.
          </td>
        </tr>
      `;
      return;
    }

    window.adminVehiclesCache = res.vehicles;
    filterAdminVehiclesTable();
  } catch (err) {
    console.error('Error loading admin vehicles:', err);
    container.innerHTML = `
      <tr>
        <td colspan="8" style="text-align: center; padding: 24px; color: var(--rose);">
          Error loading EV models catalogue.
        </td>
      </tr>
    `;
  }
}

function filterAdminVehiclesTable() {
  const container = document.getElementById('adminVehiclesTableBody');
  if (!container || !window.adminVehiclesCache) return;

  const searchQuery = (document.getElementById('adminVehicleSearchInput')?.value || '').toLowerCase().trim();
  const categoryFilter = document.getElementById('adminVehicleCategoryFilter')?.value || '';

  const filtered = window.adminVehiclesCache.filter(veh => {
    if (categoryFilter && veh.category !== categoryFilter) return false;
    if (searchQuery) {
      const matchBrand = (veh.brand || '').toLowerCase().includes(searchQuery);
      const matchModel = (veh.model || '').toLowerCase().includes(searchQuery);
      const matchConn = (veh.standardConnector || '').toLowerCase().includes(searchQuery);
      return matchBrand || matchModel || matchConn;
    }
    return true;
  });

  if (filtered.length === 0) {
    container.innerHTML = `
      <tr>
        <td colspan="8" style="text-align: center; padding: 30px; color: var(--text-muted);">
          No EV models matched your filter criteria. Click "+ Add EV Model" to register a new vehicle.
        </td>
      </tr>
    `;
    return;
  }

  const categoryIcons = {
    'Electric Scooter': '🛵',
    'Electric Bike': '🏍️',
    'Electric Three-Wheeler': '🛺',
    'Electric Car': '🚗',
    'Electric Commercial Vehicle': '🚚'
  };

  container.innerHTML = filtered.map(v => {
    const icon = categoryIcons[v.category] || '⚡';
    const isCustom = v.isCustom ? true : false;
    const safeName = (v.brand + ' ' + v.model).replace(/'/g, "\\'");

    return `
      <tr>
        <td>
          <div style="font-weight: 700; color: var(--text-main); font-size: 0.92rem;">${v.brand} ${v.model}</div>
          <div style="font-size: 0.72rem; color: var(--text-dim); font-family: monospace;">ID: ${v.id}</div>
        </td>
        <td>
          <span style="display: inline-flex; align-items: center; gap: 4px; font-size: 0.8rem; background: var(--bg-card); padding: 3px 8px; border-radius: 4px; border: 1px solid var(--border-subtle);">
            ${icon} ${v.category}
          </span>
        </td>
        <td>
          <div style="font-weight: 700; color: var(--primary); font-size: 0.88rem;">⚡ ${v.batteryCapacity || '--'} kWh</div>
        </td>
        <td>
          <span class="connector-badge" style="background: rgba(6, 182, 212, 0.15); color: var(--cyan); border: 1px solid rgba(6, 182, 212, 0.3); padding: 3px 8px; border-radius: 4px; font-size: 0.78rem; font-weight: 600;">
            🔌 ${v.standardConnector || 'Unspecified'}
          </span>
        </td>
        <td>
          <div style="font-size: 0.84rem; color: var(--text-muted);">${v.rangeKm ? `${v.rangeKm} km` : 'N/A'}</div>
        </td>
        <td>
          <div style="font-size: 0.84rem; color: var(--text-dim);">${v.maxChargingRateKw ? `${v.maxChargingRateKw} kW` : 'Standard'}</div>
        </td>
        <td>
          <span style="font-size: 0.75rem; font-weight: 600; padding: 2px 7px; border-radius: 12px; ${isCustom ? 'background: rgba(245, 158, 11, 0.15); color: var(--amber);' : 'background: rgba(16, 185, 129, 0.15); color: var(--primary);'}">
            ${isCustom ? 'Custom Driver' : 'Verified Catalogue'}
          </span>
        </td>
        <td>
          <div style="display: flex; gap: 6px;">
            <button class="btn-icon btn-secondary btn-sm" onclick="openEditVehicleModal('${v.id}')" title="Edit EV Model">
              ✏️
            </button>
            <button class="btn-icon btn-secondary btn-sm" onclick="deleteAdminVehicle('${v.id}', '${safeName}')" title="Delete EV Model" style="color: var(--rose);">
              🗑️
            </button>
          </div>
        </td>
      </tr>
    `;
  }).join('');
}

function openAddVehicleModal() {
  const form = document.getElementById('adminVehicleForm');
  if (form) form.reset();

  const idInput = document.getElementById('adminVehicleId');
  if (idInput) idInput.value = '';

  const title = document.getElementById('adminVehicleModalTitle');
  if (title) title.textContent = 'Add New EV Model';

  const submitBtn = document.getElementById('adminVehicleSubmitBtn');
  if (submitBtn) submitBtn.textContent = 'Add Model to Catalogue';

  const modal = document.getElementById('adminVehicleModal');
  if (modal) modal.style.display = 'flex';
}

function openEditVehicleModal(vehicleId) {
  if (!window.adminVehiclesCache) return;
  const v = window.adminVehiclesCache.find(x => x.id === vehicleId);
  if (!v) {
    showToast('Vehicle model not found', 'error');
    return;
  }

  const idInput = document.getElementById('adminVehicleId');
  const brandInput = document.getElementById('adminVehBrand');
  const modelInput = document.getElementById('adminVehModel');
  const catInput = document.getElementById('adminVehCategory');
  const battInput = document.getElementById('adminVehBattery');
  const connInput = document.getElementById('adminVehConnector');
  const rangeInput = document.getElementById('adminVehRange');
  const rateInput = document.getElementById('adminVehMaxRate');
  const imgInput = document.getElementById('adminVehImage');

  if (idInput) idInput.value = v.id;
  if (brandInput) brandInput.value = v.brand || '';
  if (modelInput) modelInput.value = v.model || '';
  if (catInput) catInput.value = v.category || 'Electric Car';
  if (battInput) battInput.value = v.batteryCapacity || '';
  if (connInput) connInput.value = v.standardConnector || 'CCS2';
  if (rangeInput) rangeInput.value = v.rangeKm || '';
  if (rateInput) rateInput.value = v.maxChargingRateKw || '';
  if (imgInput) imgInput.value = v.imageUrl || '';

  const title = document.getElementById('adminVehicleModalTitle');
  if (title) title.textContent = `Edit: ${v.brand} ${v.model}`;

  const submitBtn = document.getElementById('adminVehicleSubmitBtn');
  if (submitBtn) submitBtn.textContent = 'Save Changes';

  const modal = document.getElementById('adminVehicleModal');
  if (modal) modal.style.display = 'flex';
}

function closeAdminVehicleModal() {
  const modal = document.getElementById('adminVehicleModal');
  if (modal) modal.style.display = 'none';
}

async function handleAdminVehicleSubmit(event) {
  event.preventDefault();
  const submitBtn = document.getElementById('adminVehicleSubmitBtn');
  if (submitBtn) submitBtn.disabled = true;

  try {
    const id = document.getElementById('adminVehicleId')?.value;
    const brand = document.getElementById('adminVehBrand')?.value?.trim();
    const model = document.getElementById('adminVehModel')?.value?.trim();
    const category = document.getElementById('adminVehCategory')?.value;
    const batteryCapacity = parseFloat(document.getElementById('adminVehBattery')?.value);
    const standardConnector = document.getElementById('adminVehConnector')?.value;
    const rangeKm = parseInt(document.getElementById('adminVehRange')?.value, 10) || null;
    const maxChargingRateKw = parseFloat(document.getElementById('adminVehMaxRate')?.value) || null;
    const imageUrl = document.getElementById('adminVehImage')?.value?.trim() || null;

    if (!brand || !model || !category || isNaN(batteryCapacity) || !standardConnector) {
      showToast('Please fill in all required fields.', 'error');
      if (submitBtn) submitBtn.disabled = false;
      return;
    }

    const payload = {
      brand,
      model,
      category,
      batteryCapacity,
      standardConnector,
      rangeKm,
      maxChargingRateKw,
      imageUrl
    };

    let res;
    if (id) {
      res = await api.updateVehicle(id, payload);
    } else {
      res = await api.createVehicle(payload);
    }

    if (res && res.success) {
      showToast(res.message || 'EV Model saved successfully!', 'success');
      closeAdminVehicleModal();
      await loadAdminVehiclesTable();
      // Also reload catalogue for profile if cached
      if (window.loadProfileVehicleCatalogue) {
        window.loadProfileVehicleCatalogue();
      }
    } else {
      showToast(res?.message || 'Failed to save EV model', 'error');
    }
  } catch (err) {
    console.error('Error saving EV model:', err);
    showToast(err.message || 'Error occurred while saving EV model', 'error');
  } finally {
    if (submitBtn) submitBtn.disabled = false;
  }
}

async function deleteAdminVehicle(id, name) {
  if (!confirm(`Are you sure you want to remove "${name}" from the EV catalogue?`)) {
    return;
  }

  try {
    const res = await api.deleteVehicle(id);
    if (res && res.success) {
      showToast(res.message || 'EV Model deleted.', 'success');
      await loadAdminVehiclesTable();
      if (window.loadProfileVehicleCatalogue) {
        window.loadProfileVehicleCatalogue();
      }
    } else {
      showToast(res?.message || 'Failed to delete vehicle', 'error');
    }
  } catch (err) {
    console.error('Error deleting vehicle:', err);
    showToast(err.message || 'Error deleting vehicle', 'error');
  }
}

// Window Exports
window.initAdminView = initAdminView;
window.switchAdminSection = switchAdminSection;
window.loadAdminStats = loadAdminStats;
window.loadAdminStationsTable = loadAdminStationsTable;
window.adjustStationPorts = adjustStationPorts;
window.changeStationStatus = changeStationStatus;
window.deleteStation = deleteStation;
window.openAddStationModal = openAddStationModal;
window.closeAddStationModal = closeAddStationModal;
window.handleAddStationSubmit = handleAddStationSubmit;
window.openEditStationModal = openEditStationModal;
window.closeEditStationModal = closeEditStationModal;
window.handleEditStationSubmit = handleEditStationSubmit;
window.loadAdminBookingsTable = loadAdminBookingsTable;
window.adminCancelBooking = adminCancelBooking;
window.loadAdminReportsTable = loadAdminReportsTable;
window.handleUpdateReportStatus = handleUpdateReportStatus;
window.handleDeleteReport = handleDeleteReport;
window.loadAdminUsersTable = loadAdminUsersTable;
window.loadAdminReviewsTable = loadAdminReviewsTable;
window.handleAdminDeleteReview = handleAdminDeleteReview;
window.renderAdminAnalytics = renderAdminAnalytics;
window.loadAdminRoutesTable = loadAdminRoutesTable;
window.toggleRouteStatus = toggleRouteStatus;
window.handleDeleteRoute = handleDeleteRoute;
window.openAddRouteModal = openAddRouteModal;
window.closeAddRouteModal = closeAddRouteModal;
window.handleAddRouteSubmit = handleAddRouteSubmit;
window.handleResetDatabase = handleResetDatabase;
window.loadAdminVehiclesTable = loadAdminVehiclesTable;
window.filterAdminVehiclesTable = filterAdminVehiclesTable;
window.openAddVehicleModal = openAddVehicleModal;
window.openEditVehicleModal = openEditVehicleModal;
window.closeAdminVehicleModal = closeAdminVehicleModal;
window.handleAdminVehicleSubmit = handleAdminVehicleSubmit;
window.deleteAdminVehicle = deleteAdminVehicle;
