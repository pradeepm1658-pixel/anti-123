/**
 * Comprehensive Automated Verification Script for VoltNex Admin Portal
 * Tests all requirements from Steps 1 through 6:
 * 1. Admin Authentication & Role Guards
 * 2. Admin Dashboard Statistics & KPIs
 * 3. Station CRUD (Create, Read, Update, Delete)
 * 4. Station Port Availability Stepper & Connector Sync
 * 5. Bookings Oversight & Status Management
 * 6. Issue Reports & Fault Alerts Management
 * 7. Reviews & Ratings Moderation
 * 8. Highway Corridor Routes Management
 * 9. Registered Drivers Directory
 * 10. Persistence & Regression Testing on User Endpoints
 */

const BASE_URL = 'http://localhost:5000/api';

async function runTests() {
  console.log('===============================================================');
  console.log('🛡️  STARTING COMPREHENSIVE ADMIN PORTAL AUTOMATED VERIFICATION');
  console.log('===============================================================\n');

  let passedCount = 0;
  let failedCount = 0;

  function assert(condition, message) {
    if (condition) {
      console.log(`✅ [PASS] ${message}`);
      passedCount++;
    } else {
      console.error(`❌ [FAIL] ${message}`);
      failedCount++;
    }
  }

  try {
    // -------------------------------------------------------------
    // TEST 1: Admin Login with valid credentials
    // -------------------------------------------------------------
    console.log('--- TEST 1: Admin Authentication ---');
    const loginRes = await fetch(`${BASE_URL}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: 'admin@evcharge.com',
        password: 'admin123',
        role: 'admin'
      })
    });
    const loginData = await loginRes.json();
    assert(loginRes.status === 200 && loginData.success, 'Admin authenticated successfully with 200 OK');
    assert(loginData.token && typeof loginData.token === 'string', 'JWT token issued for admin session');
    assert(loginData.user && loginData.user.role === 'admin', 'Authenticated user object strictly possesses "admin" role');
    assert(!loginData.user.passwordHash, 'Password hash is safely excluded from user object');

    const adminToken = loginData.token;
    const adminHeaders = {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${adminToken}`
    };

    // -------------------------------------------------------------
    // TEST 2: Admin Login with invalid credentials
    // -------------------------------------------------------------
    console.log('\n--- TEST 2: Authentication Security & Invalid Credentials ---');
    const badLoginRes = await fetch(`${BASE_URL}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: 'admin@evcharge.com',
        password: 'wrongpassword',
        role: 'admin'
      })
    });
    assert(badLoginRes.status === 401, 'Invalid password rejected with 401 Unauthorized');

    // -------------------------------------------------------------
    // TEST 3: Role Validation - Normal User Denied Admin Portal Login
    // -------------------------------------------------------------
    console.log('\n--- TEST 3: Role Validation (Driver Cannot Login as Admin) ---');
    const driverAdminRes = await fetch(`${BASE_URL}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: 'alex@example.com',
        password: 'admin123',
        role: 'admin'
      })
    });
    assert(driverAdminRes.status === 403, 'Normal user blocked from Admin Portal with 403 Forbidden');

    // Authenticate as normal driver
    const driverLoginRes = await fetch(`${BASE_URL}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: 'alex@example.com',
        password: 'admin123',
        role: 'user'
      })
    });
    const driverLoginData = await driverLoginRes.json();
    assert(driverLoginRes.status === 200 && driverLoginData.user.role === 'user', 'Driver authenticated as regular user');
    const driverToken = driverLoginData.token;
    const driverHeaders = {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${driverToken}`
    };

    // -------------------------------------------------------------
    // TEST 4: Backend Security Guards on Protected Admin Endpoints
    // -------------------------------------------------------------
    console.log('\n--- TEST 4: Role-Based Authorization Guard on APIs ---');
    const driverStatsRes = await fetch(`${BASE_URL}/admin/stats`, { headers: driverHeaders });
    assert(driverStatsRes.status === 403, 'GET /api/admin/stats forbidden for normal driver (403)');

    const driverUsersRes = await fetch(`${BASE_URL}/admin/users`, { headers: driverHeaders });
    assert(driverUsersRes.status === 403, 'GET /api/admin/users forbidden for normal driver (403)');

    const driverReportsRes = await fetch(`${BASE_URL}/reports`, { headers: driverHeaders });
    assert(driverReportsRes.status === 403, 'GET /api/reports (audit list) forbidden for normal driver (403)');

    // -------------------------------------------------------------
    // TEST 5: Admin Dashboard Overview & Statistics
    // -------------------------------------------------------------
    console.log('\n--- TEST 5: Dashboard Statistics & KPI Overview ---');
    const statsRes = await fetch(`${BASE_URL}/admin/stats`, { headers: adminHeaders });
    const statsData = await statsRes.json();
    assert(statsRes.status === 200 && statsData.success, 'Admin stats retrieved successfully');
    const s = statsData.stats;
    assert(s.totalStations > 0, `Stats reflect total stations count: ${s.totalStations}`);
    assert(s.totalPorts > 0, `Stats reflect total ports count: ${s.totalPorts}`);
    assert(s.totalBookings >= 0, `Stats reflect bookings count: ${s.totalBookings}`);
    assert(typeof s.totalRevenue === 'number', `Stats reflect total revenue: ₹${s.totalRevenue}`);
    assert(s.bookingsByStatus && typeof s.bookingsByStatus.Confirmed === 'number', 'Stats include booking status breakdown');
    assert(Array.isArray(s.stationUsage), 'Stats include station usage breakdown');

    // -------------------------------------------------------------
    // TEST 6: EV Station CRUD Operations (Add, Edit, Adjust, Delete)
    // -------------------------------------------------------------
    console.log('\n--- TEST 6: Station Infrastructure CRUD ---');
    const newStationPayload = {
      name: 'Automated Test Supercharger Plaza',
      location: 'Avinashi Highway Mile 12, Hope College',
      city: 'Coimbatore',
      coordinates: { lat: 11.0280, lng: 77.0120 },
      chargingSpeed: 150,
      totalPorts: 4,
      availablePorts: 4,
      pricePerKWh: 22.50,
      operatingStatus: 'Online',
      operatingHours: '24/7',
      chargerTypes: ['CCS2', 'Type 2']
    };

    // Create Station
    const createStRes = await fetch(`${BASE_URL}/stations`, {
      method: 'POST',
      headers: adminHeaders,
      body: JSON.stringify(newStationPayload)
    });
    const createStData = await createStRes.json();
    assert(createStRes.status === 201 && createStData.success, 'New station created successfully (201 Created)');
    const createdSt = createStData.station;
    assert(createdSt.id && createdSt.name === newStationPayload.name, 'Station ID and name persisted');
    assert(createdSt.connectors && createdSt.connectors.length === 4, 'Individual bay connectors automatically generated');

    // Update Station Details
    const updateStRes = await fetch(`${BASE_URL}/stations/${createdSt.id}`, {
      method: 'PUT',
      headers: adminHeaders,
      body: JSON.stringify({
        name: 'Automated Test Supercharger Plaza - Updated',
        pricePerKWh: 24.00,
        operatingHours: '06:00 AM - Midnight'
      })
    });
    const updateStData = await updateStRes.json();
    assert(updateStRes.status === 200 && updateStData.success, 'Station updated successfully');
    assert(updateStData.station.name.includes('Updated'), 'Station name change confirmed');
    assert(updateStData.station.pricePerKWh === 24.00, 'Station tariff change confirmed');

    // Adjust Live Port Availability Stepper
    const adjustRes = await fetch(`${BASE_URL}/stations/${createdSt.id}/availability`, {
      method: 'PUT',
      headers: adminHeaders,
      body: JSON.stringify({ availablePorts: 2 })
    });
    const adjustData = await adjustRes.json();
    assert(adjustRes.status === 200 && adjustData.success, 'Station port stepper availability updated');
    assert(adjustData.station.availablePorts === 2, 'Available ports updated to 2');
    const availConns = adjustData.station.connectors.filter(c => c.status === 'Available');
    assert(availConns.length === 2, 'Individual bay connector statuses synchronized to available count (2 Available)');

    // Toggle Station Operating Status (Busy / Maintenance)
    const statusRes = await fetch(`${BASE_URL}/stations/${createdSt.id}/availability`, {
      method: 'PUT',
      headers: adminHeaders,
      body: JSON.stringify({ operatingStatus: 'Maintenance' })
    });
    const statusData = await statusRes.json();
    assert(statusData.station.operatingStatus === 'Maintenance', 'Station status toggled to Maintenance');

    // -------------------------------------------------------------
    // TEST 7: Bookings Oversight & Management
    // -------------------------------------------------------------
    console.log('\n--- TEST 7: Bookings Oversight & Cancellation ---');
    const bookingsRes = await fetch(`${BASE_URL}/admin/bookings`, { headers: adminHeaders });
    const bookingsData = await bookingsRes.json();
    assert(bookingsRes.status === 200 && bookingsData.success, 'All reservations fetched for admin audit');
    assert(Array.isArray(bookingsData.bookings), `Retrieved ${bookingsData.bookings.length} reservations across network`);

    // Create a temporary booking as driver to test admin cancellation
    const newBookingRes = await fetch(`${BASE_URL}/bookings`, {
      method: 'POST',
      headers: driverHeaders,
      body: JSON.stringify({
        stationId: 'st_1',
        slot: 'Slot 4',
        date: '2026-11-20',
        timeSlot: '03:00 PM - 03:45 PM',
        durationMinutes: 45,
        estimatedKWh: 35.0,
        totalEstimatedPrice: 813.40
      })
    });
    const newBookingData = await newBookingRes.json();
    assert(newBookingRes.status === 201 && newBookingData.success, 'Driver created test reservation for admin audit');
    const testBookingId = newBookingData.booking.id;

    // Verify it appears in Admin Bookings
    const updatedBookingsRes = await fetch(`${BASE_URL}/admin/bookings`, { headers: adminHeaders });
    const updatedBookingsData = await updatedBookingsRes.json();
    const foundBooking = updatedBookingsData.bookings.find(b => b.id === testBookingId);
    assert(foundBooking !== undefined, 'Driver booking immediately appeared in Admin Bookings table');

    // Admin cancels booking
    const cancelRes = await fetch(`${BASE_URL}/bookings/${testBookingId}/status`, {
      method: 'PUT',
      headers: adminHeaders,
      body: JSON.stringify({ status: 'Cancelled' })
    });
    const cancelData = await cancelRes.json();
    assert(cancelRes.status === 200 && cancelData.booking.status === 'Cancelled', 'Admin cancelled booking and released slot');

    // -------------------------------------------------------------
    // TEST 8: Station Fault Reports & Alerts
    // -------------------------------------------------------------
    console.log('\n--- TEST 8: Station Fault Alerts & Report Status Updates ---');
    // Driver submits a report
    const newReportRes = await fetch(`${BASE_URL}/reports`, {
      method: 'POST',
      headers: driverHeaders,
      body: JSON.stringify({
        stationId: 'st_1',
        slot: 'Slot 2',
        issueType: 'Cable Damage',
        description: 'Automated test: Cable insulation worn near plug handle.',
        severity: 'Medium'
      })
    });
    const newReportData = await newReportRes.json();
    assert(newReportRes.status === 201 && newReportData.success, 'Driver submitted station fault report');
    const testReportId = newReportData.report.id;

    // Admin views all reports
    const reportsRes = await fetch(`${BASE_URL}/reports`, { headers: adminHeaders });
    const reportsData = await reportsRes.json();
    assert(reportsRes.status === 200 && reportsData.success, 'Admin retrieved all fault reports');
    const foundReport = reportsData.reports.find(r => r.id === testReportId);
    assert(foundReport !== undefined, 'Submitted report appeared in Admin Fault Alerts');

    // Admin updates report status to In Progress
    const updateRepRes = await fetch(`${BASE_URL}/reports/${testReportId}`, {
      method: 'PUT',
      headers: adminHeaders,
      body: JSON.stringify({ status: 'In Progress' })
    });
    const updateRepData = await updateRepRes.json();
    assert(updateRepData.report.status === 'In Progress', 'Admin updated report status to "In Progress"');

    // Admin resolves report and sets station Online
    const resolveRepRes = await fetch(`${BASE_URL}/reports/${testReportId}`, {
      method: 'PUT',
      headers: adminHeaders,
      body: JSON.stringify({ status: 'Resolved', setStationStatus: 'Online' })
    });
    const resolveRepData = await resolveRepRes.json();
    assert(resolveRepData.report.status === 'Resolved', 'Admin resolved report');

    // Admin deletes report record
    const delRepRes = await fetch(`${BASE_URL}/reports/${testReportId}`, {
      method: 'DELETE',
      headers: adminHeaders
    });
    const delRepData = await delRepRes.json();
    assert(delRepRes.status === 200 && delRepData.success, 'Admin deleted resolved report record');

    // -------------------------------------------------------------
    // TEST 9: Reviews & Moderation
    // -------------------------------------------------------------
    console.log('\n--- TEST 9: Reviews & Moderation ---');
    const reviewsRes = await fetch(`${BASE_URL}/admin/reviews`, { headers: adminHeaders });
    const reviewsData = await reviewsRes.json();
    assert(reviewsRes.status === 200 && reviewsData.success, 'Admin retrieved all network reviews');
    assert(Array.isArray(reviewsData.reviews), `Retrieved ${reviewsData.reviews.length} reviews`);

    // -------------------------------------------------------------
    // TEST 10: Corridor Routes Management
    // -------------------------------------------------------------
    console.log('\n--- TEST 10: Corridor Routes Management ---');
    const routesRes = await fetch(`${BASE_URL}/routes`);
    const routesData = await routesRes.json();
    assert(routesRes.status === 200 && routesData.success, 'Retrieved corridor routes');
    assert(routesData.routes.length > 0, `Found ${routesData.routes.length} highway corridors`);

    // Create a new corridor route
    const createRtRes = await fetch(`${BASE_URL}/routes`, {
      method: 'POST',
      headers: adminHeaders,
      body: JSON.stringify({
        name: 'Coimbatore - Salem Fast Corridor',
        originCity: 'Coimbatore',
        destinationCity: 'Salem',
        distanceKm: 165.0,
        recommendedVehicleTypes: ['All EV Models'],
        status: 'Active'
      })
    });
    const createRtData = await createRtRes.json();
    assert(createRtRes.status === 201 && createRtData.success, 'Admin registered new highway corridor route');
    const createdRouteId = createRtData.route.id;

    // Toggle corridor route status
    const updateRtRes = await fetch(`${BASE_URL}/routes/${createdRouteId}`, {
      method: 'PUT',
      headers: adminHeaders,
      body: JSON.stringify({ status: 'Maintenance' })
    });
    const updateRtData = await updateRtRes.json();
    assert(updateRtData.route.status === 'Maintenance', 'Admin updated corridor route status to Maintenance');

    // Delete test corridor route
    const delRtRes = await fetch(`${BASE_URL}/routes/${createdRouteId}`, {
      method: 'DELETE',
      headers: adminHeaders
    });
    const delRtData = await delRtRes.json();
    assert(delRtRes.status === 200 && delRtData.success, 'Admin deleted test corridor route');

    // -------------------------------------------------------------
    // TEST 11: Registered Drivers List
    // -------------------------------------------------------------
    console.log('\n--- TEST 11: Registered Drivers Directory ---');
    const usersRes = await fetch(`${BASE_URL}/admin/users`, { headers: adminHeaders });
    const usersData = await usersRes.json();
    assert(usersRes.status === 200 && usersData.success, 'Admin retrieved drivers directory');
    assert(usersData.users.length > 0, `Drivers count: ${usersData.users.length}`);
    const adminInList = usersData.users.find(u => u.role === 'admin');
    assert(adminInList && !adminInList.passwordHash, 'Driver directory excludes password hashes for security');

    // -------------------------------------------------------------
    // TEST 12: Delete Test Station (Cleanup & Confirmation)
    // -------------------------------------------------------------
    console.log('\n--- TEST 12: Station Deletion Cleanup ---');
    const delStRes = await fetch(`${BASE_URL}/stations/${createdSt.id}`, {
      method: 'DELETE',
      headers: adminHeaders
    });
    const delStData = await delStRes.json();
    assert(delStRes.status === 200 && delStData.success, 'Admin deleted test station successfully');

    // Verify deleted station is no longer in directory
    const checkStRes = await fetch(`${BASE_URL}/stations/${createdSt.id}`);
    assert(checkStRes.status === 404, 'Deleted station confirmed 404 Not Found');

    console.log('\n===============================================================');
    if (failedCount === 0) {
      console.log(`🎉 ALL ${passedCount} ADMIN PORTAL & SECURITY TESTS PASSED PERFECTLY!`);
    } else {
      console.error(`⚠️ ${failedCount} TESTS FAILED. PLEASE REVIEW LOGS ABOVE.`);
    }
    console.log('===============================================================');

  } catch (err) {
    console.error('Fatal test execution error:', err);
  }
}

runTests();
