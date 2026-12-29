// End-to-End Automated Verification Script for Smart EV Charging Station Enhancements
const http = require('http');

const BASE_URL = 'http://localhost:5000';

function request(method, path, body = null, token = null) {
  return new Promise((resolve, reject) => {
    const url = new URL(path, BASE_URL);
    const options = {
      method,
      hostname: url.hostname,
      port: url.port,
      path: url.pathname + url.search,
      headers: {
        'Content-Type': 'application/json'
      }
    };

    if (token) {
      options.headers['Authorization'] = `Bearer ${token}`;
    }

    const req = http.request(options, (res) => {
      let data = '';
      res.on('data', chunk => data += chunk);
      res.on('end', () => {
        let parsed;
        try {
          parsed = JSON.parse(data);
        } catch (e) {
          parsed = data;
        }
        resolve({ status: res.statusCode, data: parsed });
      });
    });

    req.on('error', reject);
    if (body) {
      req.write(JSON.stringify(body));
    }
    req.end();
  });
}

async function runTests() {
  console.log('====================================================');
  console.log('⚡ STARTING SMART EV CHARGING STATION ENHANCEMENT TESTS');
  console.log('====================================================\n');

  let passed = 0;
  let failed = 0;

  function assert(name, condition, details = '') {
    if (condition) {
      console.log(`  ✓ PASS: ${name}`);
      passed++;
    } else {
      console.error(`  ✗ FAIL: ${name} - ${details}`);
      failed++;
    }
  }

  try {
    // TEST 1: Health check / Server running
    console.log('[Phase 1: Server Connectivity]');
    const health = await request('GET', '/api/stations');
    assert('Server is up and responds to /api/stations', health.status === 200 && Array.isArray(health.data.stations));

    // TEST 2: Role-based Public Registration Security
    console.log('\n[Phase 2: Authentication & Role Security]');
    const testDriverEmail = `driver_${Date.now()}@test.com`;
    const regRes = await request('POST', '/api/auth/register', {
      name: 'Test EV Driver',
      email: testDriverEmail,
      password: 'password123',
      role: 'admin', // Attempting privilege escalation
      vehicleModel: 'Tesla Model 3',
      preferredConnector: 'CCS2'
    });

    assert('Public registration ignores "admin" role and enforces "user"', 
      regRes.status === 201 && regRes.data.user.role === 'user',
      `Assigned role: ${regRes.data?.user?.role}`
    );
    const driverToken = regRes.data.token;

    // TEST 3: Admin Login
    const adminLogin = await request('POST', '/api/auth/login', {
      email: 'admin@evcharge.com',
      password: 'admin123'
    });
    assert('Admin login succeeds with authorized credentials', 
      adminLogin.status === 200 && adminLogin.data.user.role === 'admin'
    );
    const adminToken = adminLogin.data.token;

    // TEST 4: Forgot Password & Reset Token
    console.log('\n[Phase 3: Forgot Password Flow]');
    const forgotRes = await request('POST', '/api/auth/forgot-password', {
      email: testDriverEmail
    });
    assert('Forgot password generates secure reset token', 
      forgotRes.status === 200 && forgotRes.data.resetToken != null
    );

    const resetRes = await request('POST', '/api/auth/reset-password', {
      email: testDriverEmail,
      resetToken: forgotRes.data.resetToken,
      newPassword: 'newpassword123'
    });
    assert('Password reset succeeds with valid token', resetRes.status === 200 && resetRes.data.success);

    // Verify login with new password
    const newLoginRes = await request('POST', '/api/auth/login', {
      email: testDriverEmail,
      password: 'newpassword123'
    });
    assert('Driver can sign in with reset password', newLoginRes.status === 200);

    // TEST 5: Route Protection (Admin API endpoints)
    console.log('\n[Phase 4: Server-Side Route Protection (RBAC)]');
    const driverAdminAttempt = await request('GET', '/api/admin/stats', null, driverToken);
    assert('Normal driver receives 403 Forbidden when requesting admin stats', 
      driverAdminAttempt.status === 403
    );

    const adminStatsRes = await request('GET', '/api/admin/stats', null, adminToken);
    assert('Admin receives 200 OK and valid stats summary', 
      adminStatsRes.status === 200 && 
      adminStatsRes.data.stats.totalStations >= 1 &&
      typeof adminStatsRes.data.stats.activeStations === 'number' &&
      typeof adminStatsRes.data.stats.unavailableStations === 'number' &&
      typeof adminStatsRes.data.stats.pendingReports === 'number'
    );

    // TEST 6: Booking Creation and Server-Side Conflict Validation
    console.log('\n[Phase 5: Booking Creation & Conflict Validation]');
    const stationId = health.data.stations[0].id;
    const testDate = `2026-12-${String(10 + Math.floor(Math.random() * 18)).padStart(2, '0')}`;
    const testTimeSlot = `${Math.floor(Math.random() * 8) + 1}:00 PM - ${Math.floor(Math.random() * 8) + 2}:00 PM`;
    const testSlot = 'Slot 1';

    const bookingRes1 = await request('POST', '/api/bookings', {
      stationId,
      slot: testSlot,
      connectorType: 'CCS2',
      date: testDate,
      timeSlot: testTimeSlot,
      durationMinutes: 60,
      batteryAtBooking: 25,
      targetBattery: 85,
      estimatedKWh: 45,
      totalEstimatedPrice: 900
    }, driverToken);

    assert('Driver can create a charging reservation', 
      bookingRes1.status === 201 && bookingRes1.data.booking != null
    );
    const bookingId1 = bookingRes1.data?.booking?.id;

    // Attempt DUPLICATE booking for the exact same slot and time window
    const duplicateBookingRes = await request('POST', '/api/bookings', {
      stationId,
      slot: testSlot,
      connectorType: 'CCS2',
      date: testDate,
      timeSlot: testTimeSlot,
      durationMinutes: 60,
      batteryAtBooking: 30,
      targetBattery: 80,
      estimatedKWh: 40,
      totalEstimatedPrice: 800
    }, driverToken);

    assert('Server rejects duplicate booking for the same slot with 409 Conflict', 
      duplicateBookingRes.status === 409,
      `Received status: ${duplicateBookingRes.status}`
    );

    // TEST 7: Station Issue Reporting & Admin Alerting
    console.log('\n[Phase 6: Station Fault Reporting & Admin Alert]');
    const reportRes = await request('POST', '/api/reports', {
      stationId,
      slot: testSlot,
      issueType: 'Hardware Fault',
      severity: 'High',
      description: 'The CCS2 connector latch is damaged and won’t lock.'
    }, driverToken);

    assert('Driver can report a station fault', 
      reportRes.status === 201 && reportRes.data.report != null
    );
    const reportId = reportRes.data?.report?.id;

    // Admin views reports
    const adminReportsRes = await request('GET', '/api/reports', null, adminToken);
    assert('Admin can view pending issue reports', 
      adminReportsRes.status === 200 && 
      adminReportsRes.data.reports.some(r => r.id === reportId)
    );

    // Admin updates report status
    const updateReportRes = await request('PUT', `/api/reports/${reportId}`, {
      status: 'In Progress',
      adminNotes: 'Maintenance dispatch en route'
    }, adminToken);
    assert('Admin can update report status to "In Progress"', 
      updateReportRes.status === 200 && updateReportRes.data.report.status === 'In Progress'
    );

    // TEST 8: Reviews and Moderation
    console.log('\n[Phase 7: Station Reviews & Admin Moderation]');
    // Complete the booking so driver is eligible to review
    await request('PUT', `/api/bookings/${bookingId1}/status`, { status: 'Completed' }, driverToken);

    const reviewRes = await request('POST', `/api/stations/${stationId}/reviews`, {
      rating: 5,
      comment: 'Super fast charging and clean bay amenities!',
      bookingId: bookingId1
    }, driverToken);
    assert('Driver can submit a verified review', 
      reviewRes.status === 201 && reviewRes.data.review != null,
      `Status: ${reviewRes.status}, Msg: ${reviewRes.data?.message}`
    );
    const reviewId = reviewRes.data?.review?.id;

    // Admin reviews list
    const adminReviewsRes = await request('GET', '/api/admin/reviews', null, adminToken);
    assert('Admin can view all reviews for moderation', 
      adminReviewsRes.status === 200 && Array.isArray(adminReviewsRes.data.reviews)
    );

    // Admin moderates/deletes review
    const deleteReviewRes = await request('DELETE', `/api/admin/reviews/${reviewId}`, null, adminToken);
    assert('Admin can moderate/delete review', deleteReviewRes.status === 200 && deleteReviewRes.data.success);

    // TEST 9: Admin Station CRUD (Add, Edit, Update in ₹)
    console.log('\n[Phase 8: Station CRUD & Price in Indian Rupees (₹)]');
    const newStationRes = await request('POST', '/api/stations', {
      name: 'Automated Test Supercharger',
      location: 'Avinashi Highway, KM 14',
      city: 'Coimbatore',
      coordinates: { lat: 11.0500, lng: 77.0200 },
      chargingSpeed: 180,
      totalPorts: 4,
      availablePorts: 4,
      pricePerKWh: 22.50,
      operatingStatus: 'Online',
      operatingHours: '24/7',
      chargerTypes: ['CCS2', 'Type 2']
    }, adminToken);

    assert('Admin can create a new charging station', 
      newStationRes.status === 201 && newStationRes.data.station != null
    );
    const createdStId = newStationRes.data?.station?.id;

    // Admin updates station details
    const updateStRes = await request('PUT', `/api/stations/${createdStId}`, {
      name: 'Automated Test Supercharger (Updated)',
      pricePerKWh: 24.00,
      chargingSpeed: 240,
      operatingStatus: 'Online',
      operatingHours: '24 Hours Open'
    }, adminToken);

    assert('Admin can update station specs and price in ₹', 
      updateStRes.status === 200 && 
      updateStRes.data.station.pricePerKWh === 24.00 &&
      updateStRes.data.station.chargingSpeed === 240
    );

    // Clean up created station
    await request('DELETE', `/api/stations/${createdStId}`, null, adminToken);

    // TEST 10: Corridor Routes & Notifications
    console.log('\n[Phase 9: Highway Corridor Routes & Notifications]');
    const routesRes = await request('GET', '/api/routes');
    assert('Highway corridor routes are accessible', 
      routesRes.status === 200 && Array.isArray(routesRes.data.routes)
    );

    const notifsRes = await request('GET', '/api/notifications', null, driverToken);
    assert('Driver notifications center returns active alerts', 
      notifsRes.status === 200 && Array.isArray(notifsRes.data.notifications)
    );

    console.log('\n====================================================');
    console.log(`TEST SUMMARY: ${passed} PASSED, ${failed} FAILED`);
    console.log('====================================================\n');

    process.exit(failed === 0 ? 0 : 1);

  } catch (err) {
    console.error('Test execution error:', err);
    process.exit(1);
  }
}

runTests();
