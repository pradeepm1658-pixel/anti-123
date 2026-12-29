// VoltNex: Booking & Reservation Management Module
// ==============================================================================
// Features:
// 1. Bay/Slot reservation with date, time-slot & duration scheduling
// 2. Server-side & client-side duplicate conflict prevention
// 3. Dynamic energy (kWh) & total cost calculation in Indian Rupees (₹)
// 4. Digital QR Code check-in pass generation
// 5. Charging session simulation (Plug-in ➔ Charging ➔ Complete)
// 6. Verified Review submission for completed charging sessions
// 7. Driver Station Problem Reporting synced directly to Admin Alerts
// ==============================================================================

let selectedStationForBooking = null;
let selectedSlotForBooking = null;
let currentBookingFilter = 'all';

/**
 * Open Slot Reservation Modal
 */
async function openBookingModal(stationId) {
  const modal = document.getElementById('bookingModal');
  if (!modal) return;

  const stationSelect = document.getElementById('bookStationSelect');
  const stations = window.currentRecommendationsData?.recommendations || window.allStations || window.adminStationsCache || [];

  if (stationSelect && stations.length > 0) {
    stationSelect.innerHTML = stations
      .filter(s => s.operatingStatus !== 'Maintenance')
      .map(s => `<option value="${s.id}" ${s.id === stationId ? 'selected' : ''}>${s.name} (${s.chargingSpeed} kW - ${formatPricePerKWh(s.pricePerKWh)})</option>`)
      .join('');
  }

  const targetStationId = stationId || (stationSelect ? stationSelect.value : (stations[0]?.id));
  await loadStationSlots(targetStationId);

  // Set default date to today
  const dateInput = document.getElementById('bookDate');
  if (dateInput) {
    const today = new Date().toISOString().split('T')[0];
    dateInput.value = today;
    dateInput.min = today;
  }

  updateBookingCostSummary();
  modal.classList.add('active');
}

/**
 * Load individual bays / connectors for chosen station
 */
async function loadStationSlots(stationId) {
  if (!stationId) return;
  try {
    const res = await api.getStationById(stationId);
    if (!res.success || !res.station) return;

    selectedStationForBooking = res.station;
    const slotsContainer = document.getElementById('bookSlotsContainer');
    if (!slotsContainer) return;

    const connectors = res.station.connectors || [];
    if (connectors.length === 0) {
      slotsContainer.innerHTML = '<p style="color: var(--text-muted); font-size: 0.85rem;">No bays registered for this station.</p>';
      return;
    }

    selectedSlotForBooking = null;

    slotsContainer.innerHTML = connectors.map((c, idx) => {
      const isAvail = c.status === 'Available';
      const isFirstAvail = isAvail && !selectedSlotForBooking;
      if (isFirstAvail) selectedSlotForBooking = c.slot;

      return `
        <div
          class="slot-pick-card ${isAvail ? 'available' : 'occupied'} ${isFirstAvail ? 'selected' : ''}"
          onclick="selectBookingSlot('${c.slot}', this, ${isAvail})"
        >
          <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 4px;">
            <strong style="font-size: 0.88rem; color: var(--text-main);">${c.slot}</strong>
            <span style="font-size: 0.72rem; color: ${isAvail ? 'var(--primary)' : 'var(--rose)'}; font-weight: 700;">
              ${c.status}
            </span>
          </div>
          <div style="font-size: 0.75rem; color: var(--cyan);">⚡ ${c.type} • ${c.powerKW} kW</div>
        </div>
      `;
    }).join('');

    updateBookingCostSummary();
  } catch (err) {
    console.error('Error loading station slots:', err);
  }
}

function selectBookingSlot(slotName, element, isAvailable) {
  if (!isAvailable) {
    showToast('This charging slot is currently occupied. Please select an available port.', 'error');
    return;
  }

  selectedSlotForBooking = slotName;
  document.querySelectorAll('.slot-pick-card').forEach(el => el.classList.remove('selected'));
  if (element) element.classList.add('selected');
  updateBookingCostSummary();
}

/**
 * Calculate estimated energy & price in Indian Rupees (₹)
 */
function updateBookingCostSummary() {
  if (!selectedStationForBooking) return;

  const user = window.currentUser;
  const currentBattery = user?.vehicle?.currentBatteryPercent || 30;
  const targetBattery = user?.vehicle?.targetBatteryPercent || 85;
  const capacity = user?.vehicle?.batteryCapacityKWh || 75;

  const durationSelect = document.getElementById('bookDuration');
  const durationMinutes = durationSelect ? parseInt(durationSelect.value, 10) : 45;

  const neededKWh = Math.max(5, Math.round(((targetBattery - currentBattery) / 100 * capacity) * 10) / 10);
  const cost = Math.round((neededKWh * selectedStationForBooking.pricePerKWh) * 100) / 100;
  const chargingMinutes = Math.round((neededKWh / (selectedStationForBooking.chargingSpeed * 0.85)) * 60);

  const summaryEl = document.getElementById('bookingSummaryBox');
  if (summaryEl) {
    summaryEl.innerHTML = `
      <div style="display: flex; justify-content: space-between; margin-bottom: 6px; font-size: 0.85rem;">
        <span style="color: var(--text-muted);">Charging Bay:</span>
        <strong style="color: var(--text-main);">${selectedSlotForBooking || 'Slot 1'}</strong>
      </div>
      <div style="display: flex; justify-content: space-between; margin-bottom: 6px; font-size: 0.85rem;">
        <span style="color: var(--text-muted);">Energy Needed (${currentBattery}% ➔ ${targetBattery}%):</span>
        <strong style="color: var(--cyan);">${neededKWh} kWh</strong>
      </div>
      <div style="display: flex; justify-content: space-between; margin-bottom: 6px; font-size: 0.85rem;">
        <span style="color: var(--text-muted);">Estimated Charge Time:</span>
        <strong style="color: var(--text-main);">${Math.max(10, chargingMinutes)} minutes (Reserved: ${durationMinutes} mins)</strong>
      </div>
      <div style="display: flex; justify-content: space-between; padding-top: 8px; border-top: 1px solid var(--border-subtle); font-size: 1rem;">
        <span style="font-weight: 600;">Total Estimated Cost:</span>
        <strong style="color: var(--primary); font-size: 1.2rem;">${formatCurrency(cost)}</strong>
      </div>
    `;
  }
}

/**
 * Handle Booking Form Submission
 */
async function handleBookingSubmit(event) {
  event.preventDefault();

  if (!selectedStationForBooking) {
    showToast('Please select a valid charging station.', 'error');
    return;
  }

  const stationId = selectedStationForBooking.id;
  const date = document.getElementById('bookDate').value;
  const timeSlot = document.getElementById('bookTimeSlot').value;
  const slot = selectedSlotForBooking || 'Slot 1';
  const durationSelect = document.getElementById('bookDuration');
  const durationMinutes = durationSelect ? parseInt(durationSelect.value, 10) : 45;

  const user = window.currentUser;
  const currentBattery = user?.vehicle?.currentBatteryPercent || 30;
  const targetBattery = user?.vehicle?.targetBatteryPercent || 85;
  const capacity = user?.vehicle?.batteryCapacityKWh || 75;

  const estimatedKWh = Math.max(5, Math.round(((targetBattery - currentBattery) / 100 * capacity) * 10) / 10);
  const totalEstimatedPrice = Math.round((estimatedKWh * selectedStationForBooking.pricePerKWh) * 100) / 100;

  try {
    const res = await api.createBooking({
      stationId,
      slot,
      connectorType: selectedStationForBooking.chargerTypes?.[0] || 'CCS2',
      date,
      timeSlot,
      durationMinutes,
      batteryAtBooking: currentBattery,
      targetBattery,
      estimatedKWh,
      totalEstimatedPrice
    });

    if (res.success) {
      closeBookingModal();
      showBookingConfirmationModal(res.booking);
      showToast('Charging slot reserved successfully!', 'success');
      if (window.refreshDashboardData) window.refreshDashboardData();
    }
  } catch (err) {
    // API client handles error toast with server conflict message
  }
}

function closeBookingModal() {
  const modal = document.getElementById('bookingModal');
  if (modal) modal.classList.remove('active');
}

/**
 * Display Digital Check-In Pass & QR Code
 */
function showBookingConfirmationModal(booking) {
  const modal = document.getElementById('confirmModal');
  if (!modal) return;

  document.getElementById('confirmBookingId').textContent = booking.id;
  document.getElementById('confirmStation').textContent = booking.stationName;
  document.getElementById('confirmSlot').textContent = `${booking.slot} (${booking.connectorType || 'CCS2'})`;
  document.getElementById('confirmDateTime').textContent = `${booking.date} • ${booking.timeSlot} (${booking.durationMinutes || 45}m)`;
  document.getElementById('confirmEnergy').textContent = `${booking.estimatedKWh} kWh`;
  document.getElementById('confirmPrice').textContent = formatCurrency(booking.totalEstimatedPrice);

  // Inline SVG Digital QR Code Pass
  const qrBox = document.getElementById('qrCodeContainer');
  if (qrBox) {
    qrBox.innerHTML = `
      <svg width="150" height="150" viewBox="0 0 100 100" style="display:block; margin: 0 auto;">
        <rect width="100" height="100" fill="#ffffff" rx="8" />
        <rect x="10" y="10" width="24" height="24" fill="#0b0f19" rx="3" />
        <rect x="14" y="14" width="16" height="16" fill="#ffffff" />
        <rect x="18" y="18" width="8" height="8" fill="#10b981" />
        <rect x="66" y="10" width="24" height="24" fill="#0b0f19" rx="3" />
        <rect x="70" y="14" width="16" height="16" fill="#ffffff" />
        <rect x="74" y="18" width="8" height="8" fill="#10b981" />
        <rect x="10" y="66" width="24" height="24" fill="#0b0f19" rx="3" />
        <rect x="14" y="70" width="16" height="16" fill="#ffffff" />
        <rect x="18" y="74" width="8" height="8" fill="#10b981" />
        <!-- QR Matrix Dots Simulation -->
        <rect x="40" y="14" width="6" height="6" fill="#0b0f19" />
        <rect x="52" y="22" width="6" height="6" fill="#0b0f19" />
        <rect x="42" y="32" width="6" height="6" fill="#0b0f19" />
        <rect x="22" y="44" width="6" height="6" fill="#0b0f19" />
        <rect x="34" y="46" width="6" height="6" fill="#0b0f19" />
        <rect x="48" y="48" width="6" height="6" fill="#0b0f19" />
        <rect x="60" y="44" width="6" height="6" fill="#0b0f19" />
        <rect x="74" y="48" width="6" height="6" fill="#0b0f19" />
        <rect x="42" y="62" width="6" height="6" fill="#0b0f19" />
        <rect x="56" y="66" width="6" height="6" fill="#0b0f19" />
        <rect x="68" y="72" width="6" height="6" fill="#0b0f19" />
        <rect x="80" y="66" width="6" height="6" fill="#0b0f19" />
      </svg>
      <div style="font-size: 0.72rem; color: #475569; margin-top: 8px; font-family: monospace; font-weight:700;">${booking.qrToken}</div>
    `;
  }

  modal.classList.add('active');
}

function closeConfirmModal() {
  const modal = document.getElementById('confirmModal');
  if (modal) modal.classList.remove('active');
}

/**
 * Filter bookings tabs: 'all' | 'confirmed' | 'charging' | 'completed' | 'cancelled'
 */
function filterBookings(status) {
  currentBookingFilter = status;
  document.querySelectorAll('.booking-filter-btn').forEach(btn => {
    btn.classList.toggle('active', btn.dataset.status === status);
  });
  renderUserBookings();
}

/**
 * Render Driver's Bookings Table
 */
async function renderUserBookings() {
  const container = document.getElementById('bookingsTableBody');
  if (!container) return;

  try {
    const res = await api.getUserBookings();
    if (!res.success || res.bookings.length === 0) {
      container.innerHTML = `
        <tr>
          <td colspan="7" style="text-align: center; padding: 40px; color: var(--text-muted);">
            No charging reservations found. Use the EV Dashboard or Map to reserve an available bay.
          </td>
        </tr>
      `;
      return;
    }

    let bookings = res.bookings;
    if (currentBookingFilter !== 'all') {
      bookings = bookings.filter(b => b.status.toLowerCase() === currentBookingFilter.toLowerCase());
    }

    if (bookings.length === 0) {
      container.innerHTML = `
        <tr>
          <td colspan="7" style="text-align: center; padding: 40px; color: var(--text-muted);">
            No reservations in "${currentBookingFilter}" status.
          </td>
        </tr>
      `;
      return;
    }

    container.innerHTML = bookings.map(b => {
      const badgeClass = b.status.toLowerCase();
      const mapsUrl = `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(b.stationName + ', ' + b.stationLocation)}`;

      return `
        <tr>
          <td><strong style="color: var(--cyan);">${b.id}</strong></td>
          <td>
            <div style="font-weight: 700; color: var(--text-main); font-size: 0.92rem;">${b.stationName}</div>
            <div style="font-size: 0.75rem; color: var(--text-dim);">${b.stationLocation}</div>
            <a href="${mapsUrl}" target="_blank" style="font-size: 0.72rem; color: var(--primary); text-decoration: none; display: inline-flex; align-items:center; gap: 2px; margin-top: 2px;">
              📍 Directions
            </a>
          </td>
          <td>
            <div style="font-weight: 600; color: var(--text-main);">${b.slot}</div>
            <div style="font-size: 0.75rem; color: var(--cyan);">⚡ ${b.connectorType || 'CCS2'} • ${b.powerKW || 120} kW</div>
          </td>
          <td>
            <div>${b.date}</div>
            <div style="font-size: 0.75rem; color: var(--text-muted);">${b.timeSlot} • ${b.durationMinutes || 45} mins</div>
          </td>
          <td>
            <div>${b.estimatedKWh} kWh</div>
            <div style="font-weight: 700; color: var(--primary); font-size: 0.95rem;">${formatCurrency(b.totalEstimatedPrice)}</div>
          </td>
          <td>
            <span class="table-badge ${badgeClass}">${b.status}</span>
          </td>
          <td>
            <div style="display: flex; gap: 6px; flex-wrap: wrap;">
              ${b.status === 'Confirmed' ? `
                <button class="btn-primary btn-sm" onclick="simulateStartCharging('${b.id}')" title="Simulate vehicle plug-in" style="font-size: 0.75rem; padding: 4px 8px;">
                  ⚡ Plug In
                </button>
                <button class="btn-secondary btn-sm" onclick="cancelBooking('${b.id}')" title="Cancel booking" style="font-size: 0.75rem; padding: 4px 8px; color: var(--rose);">
                  ✕ Cancel
                </button>
              ` : ''}
              ${b.status === 'Charging' ? `
                <button class="btn-primary btn-sm" onclick="simulateCompleteCharging('${b.id}')" style="background: var(--indigo); font-size: 0.75rem; padding: 4px 8px;">
                  ✓ Complete
                </button>
              ` : ''}
              ${b.status === 'Completed' ? `
                <button class="btn-primary btn-sm" onclick="openReviewModal('${b.stationId}', '${b.id}', '${b.stationName.replace(/'/g, "\\'")}')" style="background: #f59e0b; color: #000; font-size: 0.75rem; padding: 4px 8px; font-weight:700;">
                  ★ Rate
                </button>
              ` : ''}
              <button class="btn-secondary btn-sm" onclick="viewBookingQR('${b.id}')" title="Show QR Ticket Pass" style="font-size: 0.75rem; padding: 4px 8px;">
                QR Ticket
              </button>
            </div>
          </td>
        </tr>
      `;
    }).join('');
  } catch (err) {
    console.error('Error rendering bookings:', err);
  }
}

async function simulateStartCharging(bookingId) {
  try {
    const res = await api.updateBookingStatus(bookingId, 'Charging');
    if (res.success) {
      showToast('Vehicle connected! Electric current is actively flowing.', 'success');
      renderUserBookings();
    }
  } catch (err) {
    // Handled
  }
}

async function simulateCompleteCharging(bookingId) {
  try {
    const res = await api.updateBookingStatus(bookingId, 'Completed');
    if (res.success) {
      showToast('Charging session completed! Battery topped up to target.', 'success');
      renderUserBookings();
      if (window.refreshDashboardData) window.refreshDashboardData();
    }
  } catch (err) {
    // Handled
  }
}

async function cancelBooking(bookingId) {
  if (!confirm('Are you sure you want to cancel this booking? The slot will be released.')) return;
  try {
    const res = await api.updateBookingStatus(bookingId, 'Cancelled');
    if (res.success) {
      showToast('Reservation cancelled. Slot has been freed.', 'info');
      renderUserBookings();
      if (window.refreshDashboardData) window.refreshDashboardData();
    }
  } catch (err) {
    // Handled
  }
}

async function viewBookingQR(bookingId) {
  try {
    const res = await api.getUserBookings();
    const booking = res.bookings.find(b => b.id === bookingId);
    if (booking) showBookingConfirmationModal(booking);
  } catch (err) {
    // Handled
  }
}

/**
 * Review Modal: Driver rates station after completed charging session
 */
function openReviewModal(stationId, bookingId, stationName) {
  const modal = document.getElementById('reviewModal');
  if (!modal) return;

  document.getElementById('reviewStationId').value = stationId;
  document.getElementById('reviewBookingId').value = bookingId;
  document.getElementById('reviewStationTitle').textContent = `Rate: ${stationName || 'Charging Station'}`;
  document.getElementById('reviewComment').value = '';
  setReviewStar(5);

  modal.classList.add('active');
}

function closeReviewModal() {
  const modal = document.getElementById('reviewModal');
  if (modal) modal.classList.remove('active');
}

let selectedReviewRating = 5;
function setReviewStar(rating) {
  selectedReviewRating = rating;
  for (let i = 1; i <= 5; i++) {
    const starEl = document.getElementById(`star_${i}`);
    if (starEl) {
      starEl.style.color = i <= rating ? '#fbbf24' : '#475569';
    }
  }
}

async function handleReviewSubmit(event) {
  event.preventDefault();
  const stationId = document.getElementById('reviewStationId').value;
  const bookingId = document.getElementById('reviewBookingId').value;
  const comment = document.getElementById('reviewComment').value.trim();

  if (!comment || comment.length < 5) {
    showToast('Please provide a comment of at least 5 characters.', 'error');
    return;
  }

  try {
    const res = await api.createStationReview(stationId, {
      rating: selectedReviewRating,
      comment,
      bookingId
    });

    if (res.success) {
      closeReviewModal();
      showToast('Verified review submitted! Thank you for helping fellow EV drivers.', 'success');
      renderUserBookings();
      if (window.refreshDashboardData) window.refreshDashboardData();
    }
  } catch (err) {
    // Handled
  }
}

/**
 * Report a Problem Modal
 */
function openReportProblemModal(stationId, slot) {
  const modal = document.getElementById('reportProblemModal');
  if (!modal) return;

  const select = document.getElementById('reportStationSelect');
  const stations = window.currentRecommendationsData?.recommendations || window.allStations || window.adminStationsCache || [];

  if (select && stations.length > 0) {
    select.innerHTML = stations.map(s => `
      <option value="${s.id}" ${s.id === stationId ? 'selected' : ''}>${s.name} (${s.city})</option>
    `).join('');
  }

  if (slot) {
    const slotInput = document.getElementById('reportSlotInput');
    if (slotInput) slotInput.value = slot;
  }

  modal.classList.add('active');
}

function closeReportProblemModal() {
  const modal = document.getElementById('reportProblemModal');
  if (modal) modal.classList.remove('active');
}

async function handleReportProblemSubmit(event) {
  event.preventDefault();
  const stationId = document.getElementById('reportStationSelect').value;
  const slot = document.getElementById('reportSlotInput').value.trim() || 'Bay 1';
  const issueType = document.getElementById('reportIssueType').value;
  const severity = document.getElementById('reportSeverity').value;
  const description = document.getElementById('reportDescription').value.trim();

  if (!description || description.length < 10) {
    showToast('Please enter a description of at least 10 characters detailing the issue.', 'error');
    return;
  }

  try {
    const res = await api.createReport({
      stationId,
      slot,
      issueType,
      severity,
      description
    });

    if (res.success) {
      closeReportProblemModal();
      showToast('Fault report dispatched to Station Maintenance & Administrator Console!', 'success');
    }
  } catch (err) {
    // Handled
  }
}

// Window Exports
window.openBookingModal = openBookingModal;
window.closeBookingModal = closeBookingModal;
window.handleBookingSubmit = handleBookingSubmit;
window.showBookingConfirmationModal = showBookingConfirmationModal;
window.closeConfirmModal = closeConfirmModal;
window.filterBookings = filterBookings;
window.renderUserBookings = renderUserBookings;
window.selectBookingSlot = selectBookingSlot;
window.simulateStartCharging = simulateStartCharging;
window.simulateCompleteCharging = simulateCompleteCharging;
window.cancelBooking = cancelBooking;
window.viewBookingQR = viewBookingQR;
window.openReviewModal = openReviewModal;
window.closeReviewModal = closeReviewModal;
window.setReviewStar = setReviewStar;
window.handleReviewSubmit = handleReviewSubmit;
window.openReportProblemModal = openReportProblemModal;
window.closeReportProblemModal = closeReportProblemModal;
window.handleReportProblemSubmit = handleReportProblemSubmit;
