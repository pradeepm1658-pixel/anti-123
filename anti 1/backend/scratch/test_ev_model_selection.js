// Test Script: Verification of EV Model Selection, Custom EV Support, Database Persistence, and Charging Compatibility
const db = require('../backend/data/db');
const { getSmartRecommendations } = require('../backend/controllers/recommendationController');

console.log('================================================================');
console.log('⚡ TESTING EV MODEL SELECTION, CUSTOM EV SUPPORT & COMPATIBILITY');
console.log('================================================================\n');

let testsPassed = 0;
let testsFailed = 0;

function assert(condition, message) {
  if (condition) {
    console.log(`  ✅ PASS: ${message}`);
    testsPassed++;
  } else {
    console.error(`  ❌ FAIL: ${message}`);
    testsFailed++;
  }
}

// -----------------------------------------------------------------------------
// TEST 1: Verify EV Model Catalogue (~139+ models across 5 categories)
// -----------------------------------------------------------------------------
console.log('--- TEST 1: EV Model Catalogue Verification ---');
const allVehicles = db.getVehicles();
console.log(`Total EV models in database: ${allVehicles.length}`);
assert(allVehicles.length >= 139, `Catalogue contains at least 139 EV models (Actual: ${allVehicles.length})`);

const categories = ['Electric Scooter', 'Electric Bike', 'Electric Three-Wheeler', 'Electric Car', 'Electric Commercial Vehicle'];
const countsByCategory = {};
categories.forEach(cat => {
  const catVehicles = db.getVehicles({ category: cat });
  countsByCategory[cat] = catVehicles.length;
  console.log(`  • ${cat}: ${catVehicles.length} models`);
  assert(catVehicles.length > 0, `Category "${cat}" has models populated`);
});

// Check key brands
const brands = [...new Set(allVehicles.map(v => v.brand))];
console.log(`Total unique EV brands: ${brands.length}`);
['Tata', 'Mahindra', 'MG', 'Hyundai', 'BYD', 'Kia', 'Ola Electric', 'Ather', 'TVS', 'Bajaj', 'Hero', 'Ampere', 'Revolt'].forEach(brand => {
  const brandModels = db.getVehicles({ brand });
  assert(brandModels.length > 0, `Popular brand "${brand}" is present with ${brandModels.length} models`);
});

// -----------------------------------------------------------------------------
// TEST 2: Searchable EV Model Filtering
// -----------------------------------------------------------------------------
console.log('\n--- TEST 2: Brand and Keyword Search Filtering ---');
const olaModels = db.getVehicles({ brand: 'Ola Electric' });
assert(olaModels.length >= 3, `Brand filter for "Ola Electric" returned ${olaModels.length} models`);

const nexonSearch = db.getVehicles({ search: 'Nexon' });
assert(nexonSearch.length >= 2, `Search keyword "Nexon" returned ${nexonSearch.length} models`);

const atherSearch = db.getVehicles({ search: 'Ather 450' });
assert(atherSearch.length >= 2, `Search keyword "Ather 450" returned ${atherSearch.length} models`);

const threeWheelerSearch = db.getVehicles({ category: 'Electric Three-Wheeler' });
assert(threeWheelerSearch.some(v => v.model.includes('Treo')), 'Found Mahindra Treo in Electric Three-Wheeler category');

// -----------------------------------------------------------------------------
// TEST 3: Predefined EV Selection & Profile Database Persistence
// -----------------------------------------------------------------------------
console.log('\n--- TEST 3: Selecting and Saving Predefined Model in User Profile ---');
const demoUser = db.findUserByEmail('alex@example.com');
assert(demoUser !== undefined, 'Found test driver Alex Mercer');

// Select an Electric Scooter: Ather 450X
const atherModel = db.getVehicles({ search: 'Ather 450X (3.7 kWh)' })[0] || db.getVehicles({ search: 'Ather 450X' })[0];
assert(atherModel !== undefined, `Found predefined model: ${atherModel ? atherModel.model : 'None'}`);

const updatedUserWithScooter = db.updateUser(demoUser.id, {
  vehicle: {
    ...atherModel,
    currentBatteryPercent: 30,
    targetBatteryPercent: 85,
    isCustom: false
  }
});

assert(updatedUserWithScooter.vehicle.model.includes('Ather 450X'), `Driver profile successfully updated to ${updatedUserWithScooter.vehicle.model}`);
assert(updatedUserWithScooter.vehicle.batteryCapacityKWh === 3.7, 'Battery capacity correctly stored as 3.7 kWh');
assert(updatedUserWithScooter.vehicle.preferredConnector.includes('Ather'), 'Preferred connector correctly set to Ather Grid standard');

// -----------------------------------------------------------------------------
// TEST 4: Other / Custom EV Model Option & Manual Input
// -----------------------------------------------------------------------------
console.log('\n--- TEST 4: Creating and Saving Custom / Other EV Model ---');
const customVehicle = {
  id: 'custom_' + Date.now(),
  brand: 'VoltNext Innovations',
  model: 'NeoGlide Electric Scooter',
  category: 'Electric Scooter',
  batteryCapacityKWh: 3.8,
  preferredConnector: '16A 3-Pin Socket',
  compatibleConnectors: ['16A 3-Pin Socket'],
  maxChargingSpeedKW: 2.5,
  currentBatteryPercent: 25,
  targetBatteryPercent: 90,
  isCustom: true
};

const updatedUserWithCustom = db.updateUser(demoUser.id, {
  vehicle: customVehicle
});

assert(updatedUserWithCustom.vehicle.isCustom === true, 'Custom EV flag preserved in database');
assert(updatedUserWithCustom.vehicle.brand === 'VoltNext Innovations', 'Custom brand stored correctly');
assert(updatedUserWithCustom.vehicle.model === 'NeoGlide Electric Scooter', 'Custom model name stored correctly');
assert(updatedUserWithCustom.vehicle.batteryCapacityKWh === 3.8, 'Custom battery capacity stored correctly');
assert(updatedUserWithCustom.vehicle.preferredConnector === '16A 3-Pin Socket', 'Custom connector stored correctly');

// -----------------------------------------------------------------------------
// TEST 5: Editing Saved Custom Vehicle Details
// -----------------------------------------------------------------------------
console.log('\n--- TEST 5: Editing Saved Vehicle Details ---');
const editedCustom = db.updateUser(demoUser.id, {
  vehicle: {
    ...updatedUserWithCustom.vehicle,
    batteryCapacityKWh: 4.2,
    currentBatteryPercent: 50
  }
});
assert(editedCustom.vehicle.batteryCapacityKWh === 4.2, 'Edited battery capacity from 3.8 to 4.2 kWh saved successfully');
assert(editedCustom.vehicle.currentBatteryPercent === 50, 'Edited current battery percent to 50% saved successfully');

// -----------------------------------------------------------------------------
// TEST 6: Charging Station Compatibility Verification
// -----------------------------------------------------------------------------
console.log('\n--- TEST 6: Charging Station Compatibility Verification ---');

// Mock request / response for recommendation controller
function mockGetRecommendations(params, user) {
  let result = null;
  const req = {
    query: params,
    user
  };
  const res = {
    json: (data) => { result = data; return res; },
    status: () => res
  };
  getSmartRecommendations(req, res);
  return result;
}

// Case A: 2-Wheeler with 16A 3-Pin Socket (e.g. Ola S1 / Custom Scooter)
console.log('\n  Scenario A: 2-Wheeler with 16A 3-Pin Socket at Bengaluru');
const recsFor16A = mockGetRecommendations({
  lat: '12.9716',
  lng: '77.5946',
  connector: '16A 3-Pin Socket',
  battery: '25',
  capacity: '4.0',
  maxSpeed: '3.0'
}, { vehicle: { preferredConnector: '16A 3-Pin Socket' } });

assert(recsFor16A.success === true, 'Recommendations API executed successfully');
assert(recsFor16A.recommendations.length > 0, `Compatible stations returned for 16A Socket: ${recsFor16A.recommendations.length}`);

// AeroVolt High-Power Plaza (st_3) ONLY has CCS2 and CHAdeMO, so it MUST NOT be recommended for 16A Socket!
const aeroVoltIn16ARecs = recsFor16A.recommendations.some(s => s.id === 'st_3');
assert(aeroVoltIn16ARecs === false, 'Incompatible station "AeroVolt" (CCS2 only) is correctly EXCLUDED for 16A Socket');

// VoltNex Supercharge Hub (st_1) has 16A Socket, so it MUST be recommended!
const voltNexIn16ARecs = recsFor16A.recommendations.some(s => s.id === 'st_1');
assert(voltNexIn16ARecs === true, 'Compatible station "VoltNex Supercharge Hub" (has 16A bay) is INCLUDED');

// Case B: 4-Wheeler with CCS2 (e.g. Tata Nexon EV)
console.log('\n  Scenario B: 4-Wheeler with CCS2 at Bengaluru');
const recsForCCS2 = mockGetRecommendations({
  lat: '12.9716',
  lng: '77.5946',
  connector: 'CCS2',
  battery: '28',
  capacity: '40.5',
  maxSpeed: '50.0'
}, { vehicle: { preferredConnector: 'CCS2' } });

assert(recsForCCS2.recommendations.length > 0, `Compatible stations returned for CCS2: ${recsForCCS2.recommendations.length}`);
const aeroVoltInCCS2Recs = recsForCCS2.recommendations.some(s => s.id === 'st_3');
assert(aeroVoltInCCS2Recs === true, 'Compatible station "AeroVolt" (CCS2 bay) is INCLUDED for CCS2 vehicle');

// Case C: Vehicle with Unknown / Needs Verification connector (does not block, flags unverified)
console.log('\n  Scenario C: Custom Vehicle with Unknown / Needs Verification connector');
const recsForUnknown = mockGetRecommendations({
  lat: '12.9716',
  lng: '77.5946',
  connector: 'Unknown / Needs Verification',
  battery: '40',
  capacity: '30.0',
  maxSpeed: '25.0'
}, { vehicle: { preferredConnector: 'Unknown / Needs Verification' } });

assert(recsForUnknown.success === true, 'API succeeds without blocking custom vehicle with unknown connector');
assert(recsForUnknown.meta.isConnectorVerified === false, 'Connector correctly marked as unverified');
assert(recsForUnknown.meta.compatibilityNotice !== undefined, 'Helpful compatibility notice generated for driver');

// -----------------------------------------------------------------------------
// TEST 7: Multi-Vehicle Garage Database Operations
// -----------------------------------------------------------------------------
console.log('\n--- TEST 7: Multi-Vehicle Garage Support ---');
const garageUser = db.addUserVehicle(demoUser.id, {
  brand: 'Tata',
  model: 'Tata Nexon EV Long Range',
  category: 'Electric Car',
  batteryCapacityKWh: 40.5,
  preferredConnector: 'CCS2'
}, false);

assert(garageUser.vehicles.length >= 2, `Driver garage now stores multiple vehicles (${garageUser.vehicles.length} vehicles)`);

// Summary
console.log('\n================================================================');
console.log(`TEST RESULTS: ${testsPassed} PASSED | ${testsFailed} FAILED`);
console.log('================================================================\n');

if (testsFailed > 0) {
  process.exit(1);
} else {
  console.log('🎉 ALL EV SELECTION & COMPATIBILITY TESTS PASSED SUCCESSFULLY!');
  process.exit(0);
}

