// Seed Data for EV Charging Station Management & Smart Recommendation System
const { convertUsdToInr } = require('../config/currencyConfig');

const seedStations = [
  {
    id: "st_1",
    name: "VoltNex Supercharge Hub",
    location: "Tech Boulevard & 4th Avenue, Silicon Center",
    city: "Bengaluru",
    coordinates: { lat: 12.9716, lng: 77.5946 }, // Downtown central
    chargerTypes: ["CCS2", "Type 2", "16A 3-Pin Socket", "Ather Grid / LEVC", "CHAdeMO"],
    totalPorts: 8,
    availablePorts: 6,
    chargingSpeed: 180, // kW (Ultra Fast DC)
    powerCategory: "Multi-Standard Super Hub",
    pricePerKWh: convertUsdToInr(0.28), // ₹23.24/kWh
    operatingStatus: "Online",
    operatingHours: "24/7",
    amenities: ["EV Lounge", "Cafe Coffee Day", "Restrooms", "Free High-Speed Wi-Fi", "24/7 CCTV"],
    rating: 4.9,
    reviewsCount: 238,
    queueCount: 10, // Simulated queue demonstration count
    connectors: [
      { id: "conn_1_1", type: "CCS2", powerKW: 180, status: "Available", slot: "Slot 1 (CCS2 180kW)" },
      { id: "conn_1_2", type: "CCS2", powerKW: 180, status: "Available", slot: "Slot 2 (CCS2 180kW)" },
      { id: "conn_1_3", type: "CCS2", powerKW: 120, status: "Occupied", slot: "Slot 3 (CCS2 120kW)" },
      { id: "conn_1_4", type: "CCS2", powerKW: 120, status: "Available", slot: "Slot 4 (CCS2 120kW)" },
      { id: "conn_1_5", type: "Type 2", powerKW: 22, status: "Available", slot: "Slot 5 (Type 2 22kW)" },
      { id: "conn_1_6", type: "16A 3-Pin Socket", powerKW: 3.3, status: "Available", slot: "Slot 6 (16A Socket 3.3kW)" },
      { id: "conn_1_7", type: "Ather Grid / LEVC", powerKW: 3.3, status: "Available", slot: "Slot 7 (Ather Grid 3.3kW)" },
      { id: "conn_1_8", type: "CHAdeMO", powerKW: 50, status: "Occupied", slot: "Slot 8 (CHAdeMO 50kW)" }
    ]
  },
  {
    id: "st_2",
    name: "EcoCharge Rapid Station",
    location: "Greenway Retail Park, Near Metro Terminal 2",
    city: "Bengaluru",
    coordinates: { lat: 12.9850, lng: 77.6050 },
    chargerTypes: ["CCS2", "Type 2", "16A 3-Pin Socket"],
    totalPorts: 6,
    availablePorts: 4,
    chargingSpeed: 120, // kW (Fast DC)
    powerCategory: "Fast DC & AC Normal",
    pricePerKWh: convertUsdToInr(0.24), // ₹19.92/kWh
    operatingStatus: "Online",
    operatingHours: "06:00 AM - 11:00 PM",
    amenities: ["Starbucks Cafe", "Supermarket", "Wheelchair Accessible", "Restrooms"],
    rating: 4.7,
    reviewsCount: 184,
    queueCount: 5, // Shorter queue demo
    connectors: [
      { id: "conn_2_1", type: "CCS2", powerKW: 120, status: "Available", slot: "Slot 1 (CCS2 120kW)" },
      { id: "conn_2_2", type: "CCS2", powerKW: 120, status: "Occupied", slot: "Slot 2 (CCS2 120kW)" },
      { id: "conn_2_3", type: "CCS2", powerKW: 60, status: "Available", slot: "Slot 3 (CCS2 60kW)" },
      { id: "conn_2_4", type: "CCS2", powerKW: 60, status: "Occupied", slot: "Slot 4 (CCS2 60kW)" },
      { id: "conn_2_5", type: "Type 2", powerKW: 22, status: "Available", slot: "Slot 5 (Type 2 22kW)" },
      { id: "conn_2_6", type: "16A 3-Pin Socket", powerKW: 3.3, status: "Available", slot: "Slot 6 (16A Socket 3.3kW)" }
    ]
  },
  {
    id: "st_3",
    name: "AeroVolt High-Power Plaza",
    location: "Airport Expressway, Mile Marker 14",
    city: "Bengaluru",
    coordinates: { lat: 13.0350, lng: 77.6200 },
    chargerTypes: ["CCS2", "CHAdeMO"],
    totalPorts: 10,
    availablePorts: 7,
    chargingSpeed: 240, // kW (Hyper Fast DC)
    powerCategory: "Hyper-Fast DC",
    pricePerKWh: convertUsdToInr(0.32), // ₹26.56/kWh
    operatingStatus: "Online",
    operatingHours: "24/7",
    amenities: ["Diner & Food Court", "EV Diagnostic Bay", "Driver Lounge", "Restrooms", "ATM"],
    rating: 4.95,
    reviewsCount: 310,
    queueCount: 16, // Longer queue demo
    connectors: [
      { id: "conn_3_1", type: "CCS2", powerKW: 240, status: "Available", slot: "Slot 1" },
      { id: "conn_3_2", type: "CCS2", powerKW: 240, status: "Available", slot: "Slot 2" },
      { id: "conn_3_3", type: "CCS2", powerKW: 180, status: "Available", slot: "Slot 3" },
      { id: "conn_3_4", type: "CCS2", powerKW: 180, status: "Occupied", slot: "Slot 4" },
      { id: "conn_3_5", type: "CCS2", powerKW: 120, status: "Available", slot: "Slot 5" },
      { id: "conn_3_6", type: "CCS2", powerKW: 120, status: "Available", slot: "Slot 6" },
      { id: "conn_3_7", type: "CHAdeMO", powerKW: 60, status: "Occupied", slot: "Slot 7" },
      { id: "conn_3_8", type: "CHAdeMO", powerKW: 60, status: "Occupied", slot: "Slot 8" },
      { id: "conn_3_9", type: "CCS2", powerKW: 60, status: "Available", slot: "Slot 9" },
      { id: "conn_3_10", type: "CCS2", powerKW: 60, status: "Available", slot: "Slot 10" }
    ]
  },
  {
    id: "st_4",
    name: "Zenith City Center EV Port",
    location: "Grand Central Mall, Basement B2",
    city: "Bengaluru",
    coordinates: { lat: 12.9550, lng: 77.5800 },
    chargerTypes: ["Type 2", "16A 3-Pin Socket", "Ather Grid / LEVC", "CCS2"],
    totalPorts: 6,
    availablePorts: 2,
    chargingSpeed: 50, // kW
    powerCategory: "Fast DC & 2W Charging Hub",
    pricePerKWh: convertUsdToInr(0.22), // ₹18.26/kWh
    operatingStatus: "Busy",
    operatingHours: "08:00 AM - 11:30 PM",
    amenities: ["Shopping Mall", "Cinema", "Food Court", "Valet Parking"],
    rating: 4.5,
    reviewsCount: 142,
    queueCount: 8,
    connectors: [
      { id: "conn_4_1", type: "CCS2", powerKW: 50, status: "Occupied", slot: "Slot 1 (CCS2 50kW)" },
      { id: "conn_4_2", type: "CCS2", powerKW: 50, status: "Occupied", slot: "Slot 2 (CCS2 50kW)" },
      { id: "conn_4_3", type: "Type 2", powerKW: 22, status: "Occupied", slot: "Slot 3 (Type 2 22kW)" },
      { id: "conn_4_4", type: "Type 2", powerKW: 22, status: "Occupied", slot: "Slot 4 (Type 2 22kW)" },
      { id: "conn_4_5", type: "16A 3-Pin Socket", powerKW: 3.3, status: "Available", slot: "Slot 5 (16A Socket 3.3kW)" },
      { id: "conn_4_6", type: "Ather Grid / LEVC", powerKW: 3.3, status: "Available", slot: "Slot 6 (Ather Grid 3.3kW)" }
    ]
  },
  {
    id: "st_5",
    name: "SunPower Solar EV Grid",
    location: "Renewable Energy Park, South Bypass Rd",
    city: "Bengaluru",
    coordinates: { lat: 12.9200, lng: 77.6100 },
    chargerTypes: ["CCS2", "Type 2", "16A 3-Pin Socket"],
    totalPorts: 4,
    availablePorts: 4,
    chargingSpeed: 60,
    powerCategory: "Fast DC (Solar Powered)",
    pricePerKWh: convertUsdToInr(0.19), // ₹15.77/kWh (Cheapest green energy)
    operatingStatus: "Online",
    operatingHours: "07:00 AM - 09:00 PM",
    amenities: ["Solar Canopy", "Organic Juice Bar", "Park Bench", "Air Pump"],
    rating: 4.8,
    reviewsCount: 95,
    queueCount: 3,
    connectors: [
      { id: "conn_5_1", type: "CCS2", powerKW: 60, status: "Available", slot: "Slot 1 (CCS2 60kW)" },
      { id: "conn_5_2", type: "CCS2", powerKW: 60, status: "Available", slot: "Slot 2 (CCS2 60kW)" },
      { id: "conn_5_3", type: "Type 2", powerKW: 22, status: "Available", slot: "Slot 3 (Type 2 22kW)" },
      { id: "conn_5_4", type: "16A 3-Pin Socket", powerKW: 3.3, status: "Available", slot: "Slot 4 (16A Socket 3.3kW)" }
    ]
  },
  {
    id: "st_6",
    name: "PulsePoint West Station",
    location: "Westside Industrial Avenue, Gate 3",
    city: "Bengaluru",
    coordinates: { lat: 12.9800, lng: 77.5300 },
    chargerTypes: ["CCS2", "CHAdeMO", "Type 2"],
    totalPorts: 6,
    availablePorts: 0, // Fully occupied
    chargingSpeed: 90,
    powerCategory: "Fast DC",
    pricePerKWh: convertUsdToInr(0.25), // ₹20.75/kWh
    operatingStatus: "Busy",
    operatingHours: "24/7",
    amenities: ["Restrooms", "Snack Vending", "Security Guard"],
    rating: 4.2,
    reviewsCount: 68,
    queueCount: 12,
    connectors: [
      { id: "conn_6_1", type: "CCS2", powerKW: 90, status: "Occupied", slot: "Slot 1" },
      { id: "conn_6_2", type: "CCS2", powerKW: 90, status: "Occupied", slot: "Slot 2" },
      { id: "conn_6_3", type: "CCS2", powerKW: 50, status: "Occupied", slot: "Slot 3" },
      { id: "conn_6_4", type: "CHAdeMO", powerKW: 50, status: "Occupied", slot: "Slot 4" },
      { id: "conn_6_5", type: "Type 2", powerKW: 22, status: "Occupied", slot: "Slot 5" },
      { id: "conn_6_6", type: "Type 2", powerKW: 11, status: "Occupied", slot: "Slot 6" }
    ]
  },
  {
    id: "st_7",
    name: "ElectraWay North Interchange",
    location: "North Orbital Ring Rd, Exit 9B",
    city: "Bengaluru",
    coordinates: { lat: 13.0600, lng: 77.5700 },
    chargerTypes: ["CCS2", "Type 2"],
    totalPorts: 4,
    availablePorts: 0,
    chargingSpeed: 150,
    powerCategory: "Ultra-Fast DC",
    pricePerKWh: convertUsdToInr(0.27), // ₹22.41/kWh
    operatingStatus: "Maintenance", // In maintenance
    operatingHours: "Temporarily Closed",
    amenities: ["Highway Rest Area"],
    rating: 4.0,
    reviewsCount: 45,
    queueCount: 0,
    connectors: [
      { id: "conn_7_1", type: "CCS2", powerKW: 150, status: "Maintenance", slot: "Slot 1" },
      { id: "conn_7_2", type: "CCS2", powerKW: 150, status: "Maintenance", slot: "Slot 2" },
      { id: "conn_7_3", type: "Type 2", powerKW: 22, status: "Maintenance", slot: "Slot 3" },
      { id: "conn_7_4", type: "Type 2", powerKW: 22, status: "Maintenance", slot: "Slot 4" }
    ]
  },
  // --- Coimbatore Stations (Verified physical coordinates in Coimbatore) ---
  {
    id: "cbe_st_1",
    name: "VoltNex Hub (Station A)",
    location: "Cross Cut Road, Gandhipuram",
    city: "Coimbatore",
    coordinates: { lat: 11.0180, lng: 76.9640 },
    chargerTypes: ["CCS2", "Type 2", "16A 3-Pin Socket", "Ather Grid / LEVC"],
    totalPorts: 6,
    availablePorts: 2,
    chargingSpeed: 120,
    powerCategory: "Fast DC & 2W Super Station",
    pricePerKWh: 21.50,
    operatingStatus: "Online",
    operatingHours: "24/7",
    amenities: ["EV Waiting Lounge", "Restrooms", "Free Wi-Fi", "Snack Bar"],
    rating: 4.8,
    reviewsCount: 92,
    queueCount: 10, // Station A: 10 vehicles waiting (demonstration queue)
    connectors: [
      { id: "cbe_conn_1_1", type: "CCS2", powerKW: 120, status: "Available", slot: "Slot 1 (CCS2 120kW)" },
      { id: "cbe_conn_1_2", type: "CCS2", powerKW: 120, status: "Occupied", slot: "Slot 2 (CCS2 120kW)" },
      { id: "cbe_conn_1_3", type: "Type 2", powerKW: 22, status: "Occupied", slot: "Slot 3 (Type 2 22kW)" },
      { id: "cbe_conn_1_4", type: "16A 3-Pin Socket", powerKW: 3.3, status: "Available", slot: "Slot 4 (16A Socket 3.3kW)" },
      { id: "cbe_conn_1_5", type: "Ather Grid / LEVC", powerKW: 3.3, status: "Occupied", slot: "Slot 5 (Ather Grid 3.3kW)" },
      { id: "cbe_conn_1_6", type: "CHAdeMO", powerKW: 50, status: "Occupied", slot: "Slot 6 (CHAdeMO 50kW)" }
    ]
  },
  {
    id: "cbe_st_2",
    name: "EcoCharge Rapid (Station B)",
    location: "Avinashi Road, Peelamedu",
    city: "Coimbatore",
    coordinates: { lat: 11.0260, lng: 77.0050 },
    chargerTypes: ["CCS2", "Type 2", "16A 3-Pin Socket"],
    totalPorts: 8,
    availablePorts: 4,
    chargingSpeed: 180,
    powerCategory: "Ultra-Fast DC",
    pricePerKWh: 22.00,
    operatingStatus: "Online",
    operatingHours: "24/7",
    amenities: ["Coffee Day", "Driver Lounge", "Restrooms", "CCTV Security"],
    rating: 4.9,
    reviewsCount: 145,
    queueCount: 5, // Station B: 5 vehicles waiting (demonstration queue, compatible charger available!)
    connectors: [
      { id: "cbe_conn_2_1", type: "CCS2", powerKW: 180, status: "Available", slot: "Slot 1 (CCS2 180kW)" },
      { id: "cbe_conn_2_2", type: "CCS2", powerKW: 180, status: "Available", slot: "Slot 2 (CCS2 180kW)" },
      { id: "cbe_conn_2_3", type: "CCS2", powerKW: 120, status: "Available", slot: "Slot 3 (CCS2 120kW)" },
      { id: "cbe_conn_2_4", type: "CCS2", powerKW: 120, status: "Occupied", slot: "Slot 4 (CCS2 120kW)" },
      { id: "cbe_conn_2_5", type: "Type 2", powerKW: 22, status: "Available", slot: "Slot 5 (Type 2 22kW)" },
      { id: "cbe_conn_2_6", type: "Type 2", powerKW: 22, status: "Occupied", slot: "Slot 6 (Type 2 22kW)" },
      { id: "cbe_conn_2_7", type: "16A 3-Pin Socket", powerKW: 3.3, status: "Occupied", slot: "Slot 7 (16A Socket 3.3kW)" },
      { id: "cbe_conn_2_8", type: "16A 3-Pin Socket", powerKW: 3.3, status: "Occupied", slot: "Slot 8 (16A Socket 3.3kW)" }
    ]
  },
  {
    id: "cbe_st_3",
    name: "GreenGrid Power (Station C)",
    location: "DB Road, RS Puram",
    city: "Coimbatore",
    coordinates: { lat: 11.0100, lng: 76.9480 },
    chargerTypes: ["Type 2", "16A 3-Pin Socket", "CCS2"],
    totalPorts: 6,
    availablePorts: 2,
    chargingSpeed: 90,
    powerCategory: "Fast DC & AC Normal",
    pricePerKWh: 19.50,
    operatingStatus: "Online",
    operatingHours: "06:00 AM - 11:00 PM",
    amenities: ["Shopping Complex", "Restrooms", "Restaurant"],
    rating: 4.6,
    reviewsCount: 78,
    queueCount: 16, // Station C: 16 vehicles waiting (demonstration queue)
    connectors: [
      { id: "cbe_conn_3_1", type: "CCS2", powerKW: 90, status: "Occupied", slot: "Slot 1 (CCS2 90kW)" },
      { id: "cbe_conn_3_2", type: "CCS2", powerKW: 90, status: "Occupied", slot: "Slot 2 (CCS2 90kW)" },
      { id: "cbe_conn_3_3", type: "Type 2", powerKW: 22, status: "Occupied", slot: "Slot 3 (Type 2 22kW)" },
      { id: "cbe_conn_3_4", type: "Type 2", powerKW: 22, status: "Available", slot: "Slot 4 (Type 2 22kW)" },
      { id: "cbe_conn_3_5", type: "16A 3-Pin Socket", powerKW: 3.3, status: "Available", slot: "Slot 5 (16A Socket 3.3kW)" },
      { id: "cbe_conn_3_6", type: "16A 3-Pin Socket", powerKW: 3.3, status: "Occupied", slot: "Slot 6 (16A Socket 3.3kW)" }
    ]
  },
  {
    id: "cbe_st_4",
    name: "TechPark Solar Grid",
    location: "Keeranatham Road, Saravanampatti",
    city: "Coimbatore",
    coordinates: { lat: 11.0800, lng: 76.9950 },
    chargerTypes: ["CCS2", "Type 2"],
    totalPorts: 4,
    availablePorts: 1,
    chargingSpeed: 60,
    powerCategory: "Fast DC (Solar Powered)",
    pricePerKWh: 16.50,
    operatingStatus: "Online",
    operatingHours: "07:00 AM - 10:00 PM",
    amenities: ["Solar Canopy", "Cafe", "Restrooms"],
    rating: 4.7,
    reviewsCount: 54,
    queueCount: 12,
    connectors: [
      { id: "cbe_conn_4_1", type: "CCS2", powerKW: 60, status: "Available", slot: "Slot 1" },
      { id: "cbe_conn_4_2", type: "CCS2", powerKW: 60, status: "Available", slot: "Slot 2" },
      { id: "cbe_conn_4_3", type: "Type 2", powerKW: 22, status: "Available", slot: "Slot 3" },
      { id: "cbe_conn_4_4", type: "Type 2", powerKW: 22, status: "Occupied", slot: "Slot 4" }
    ]
  }
];

const standardConnectors = [
  {
    type: "CCS2",
    name: "CCS2 (Combined Charging System Type 2)",
    standard: "IEC 62196-3",
    powerType: "DC Fast Charging",
    maxPowerKW: 350,
    vehicleCategories: ["four-wheeler"],
    description: "The primary high-voltage DC fast-charging standard for electric cars & SUVs in India."
  },
  {
    type: "Type 2",
    name: "Type 2 (Mennekes)",
    standard: "IEC 62196-2",
    powerType: "AC Fast / Normal",
    maxPowerKW: 22,
    vehicleCategories: ["four-wheeler", "two-wheeler"],
    description: "Universal AC charging standard used by electric cars and premium electric motorcycles."
  },
  {
    type: "16A 3-Pin Socket",
    name: "16A 3-Pin Standard Indian AC Socket",
    standard: "IS 1293 / Bharat AC-001",
    powerType: "AC Normal",
    maxPowerKW: 3.3,
    vehicleCategories: ["two-wheeler"],
    description: "Universal 230V 16A AC socket for electric scooters, motorbikes, and portable charging docks."
  },
  {
    type: "Ather Grid / LEVC",
    name: "Light EV Combined Connector (LEVC)",
    standard: "IS 17017-2-6 / Open Grid Protocol",
    powerType: "DC Fast / AC",
    maxPowerKW: 3.3,
    vehicleCategories: ["two-wheeler"],
    description: "Standardized fast charging connector protocol interoperable across Ather Energy and Hero Vida."
  },
  {
    type: "CHAdeMO",
    name: "CHAdeMO Fast DC",
    standard: "JEVS G105",
    powerType: "DC Fast",
    maxPowerKW: 62.5,
    vehicleCategories: ["four-wheeler"],
    description: "Japanese DC fast charging protocol."
  }
];

const { evModelsCatalogue } = require('./evModelsData');

const seedVehicles = [...evModelsCatalogue];

const seedUsers = [
  {
    id: "usr_admin",
    name: "System Administrator",
    email: "admin@evcharge.com",
    passwordHash: "$2a$10$pquC4WkK1sW9uIlWl/C/4OxjlxW7dgfJ2YSMb6Ubx64NC9NjJYn7K", // "admin123"
    role: "admin",
    createdAt: "2026-01-10T10:00:00Z"
  },
  {
    id: "usr_demo",
    name: "Alex Mercer",
    email: "alex@example.com",
    passwordHash: "$2a$10$pquC4WkK1sW9uIlWl/C/4OxjlxW7dgfJ2YSMb6Ubx64NC9NjJYn7K", // "admin123"
    role: "user",
    vehicle: {
      id: "v_tata_nexon",
      model: "Tata Nexon EV Long Range",
      brand: "Tata",
      category: "four-wheeler",
      batteryCapacityKWh: 40.5,
      currentBatteryPercent: 28, // low battery demo
      targetBatteryPercent: 85,
      preferredConnector: "CCS2",
      compatibleConnectors: ["CCS2", "Type 2"],
      maxChargingSpeedKW: 50
    },
    vehicles: [
      {
        id: "v_tata_nexon",
        model: "Tata Nexon EV Long Range",
        brand: "Tata",
        category: "four-wheeler",
        batteryCapacityKWh: 40.5,
        currentBatteryPercent: 28,
        targetBatteryPercent: 85,
        preferredConnector: "CCS2",
        compatibleConnectors: ["CCS2", "Type 2"],
        maxChargingSpeedKW: 50,
        rangeKm: 465,
        isPrimary: true
      },
      {
        id: "v_ather_450x",
        model: "Ather 450X (Gen 3)",
        brand: "Ather",
        category: "two-wheeler",
        batteryCapacityKWh: 3.7,
        currentBatteryPercent: 35,
        targetBatteryPercent: 90,
        preferredConnector: "Ather Grid / LEVC",
        compatibleConnectors: ["Ather Grid / LEVC", "16A 3-Pin Socket"],
        maxChargingSpeedKW: 3.3,
        rangeKm: 150,
        isPrimary: false
      }
    ],
    location: {
      name: "Downtown Silicon Center / Coimbatore Central",
      lat: 12.9716,
      lng: 77.5946
    },
    createdAt: "2026-02-15T14:30:00Z"
  }
];

const seedBookings = [
  {
    id: "BK-829104",
    userId: "usr_demo",
    userName: "Alex Mercer",
    stationId: "st_1",
    stationName: "VoltNex Supercharge Hub",
    stationLocation: "Tech Boulevard & 4th Avenue",
    slot: "Slot 1 (CCS2 - 180kW)",
    connectorType: "CCS2",
    powerKW: 180,
    date: "2026-10-05",
    timeSlot: "11:00 AM - 11:45 AM",
    batteryAtBooking: 24,
    targetBattery: 85,
    estimatedKWh: 47.6,
    totalEstimatedPrice: convertUsdToInr(13.33), // ₹1106.39
    status: "Confirmed", // Confirmed, Charging, Completed, Cancelled
    createdAt: "2026-10-05T08:30:00Z",
    qrToken: "EV-ST1-BK829104-VALID"
  },
  {
    id: "BK-716492",
    userId: "usr_demo",
    userName: "Alex Mercer",
    stationId: "st_2",
    stationName: "EcoCharge Rapid Station",
    stationLocation: "Greenway Retail Park",
    slot: "Slot 3 (CCS2 - 60kW)",
    connectorType: "CCS2",
    powerKW: 60,
    date: "2026-10-02",
    timeSlot: "04:30 PM - 05:30 PM",
    batteryAtBooking: 35,
    targetBattery: 80,
    estimatedKWh: 35.1,
    totalEstimatedPrice: convertUsdToInr(8.42), // ₹698.86
    status: "Completed",
    createdAt: "2026-10-02T16:00:00Z",
    qrToken: "EV-ST2-BK716492-VALID"
  }
];

const seedReviews = [
  {
    id: "rev_1001",
    stationId: "st_1",
    userId: "usr_admin",
    userName: "System Administrator",
    bookingId: "BK-REF-101",
    rating: 5,
    comment: "Outstanding 180kW charging speed! The EV driver lounge and high-speed Wi-Fi made the 30-minute charging break enjoyable.",
    createdAt: "2026-09-28T14:20:00Z"
  },
  {
    id: "rev_1002",
    stationId: "st_1",
    userId: "usr_community_1",
    userName: "Kavita Rao",
    bookingId: "BK-REF-102",
    rating: 5,
    comment: "Reliable CCS2 connectors with zero queuing. CCTV and well-lit parking bay provide high safety at night.",
    createdAt: "2026-10-01T19:45:00Z"
  },
  {
    id: "rev_1003",
    stationId: "st_2",
    userId: "usr_community_2",
    userName: "Rohan Verma",
    bookingId: "BK-REF-103",
    rating: 4,
    comment: "Convenient location near the Metro terminal. Fast DC charger worked smoothly, though cafe was crowded.",
    createdAt: "2026-09-30T11:15:00Z"
  },
  {
    id: "rev_1004",
    stationId: "st_3",
    userId: "usr_community_3",
    userName: "Priya Sharma",
    bookingId: "BK-REF-104",
    rating: 5,
    comment: "Hyper-fast 240kW output! Charged from 20% to 80% in barely 18 minutes on the Airport Expressway.",
    createdAt: "2026-10-03T08:30:00Z"
  },
  {
    id: "rev_1005",
    stationId: "st_5",
    userId: "usr_community_4",
    userName: "Anand Nair",
    bookingId: "BK-REF-105",
    rating: 5,
    comment: "100% solar powered green charging at a very reasonable tariff. Great shaded canopy area.",
    createdAt: "2026-10-04T16:10:00Z"
  }
];

const seedReports = [
  {
    id: "rep_101",
    stationId: "st_1",
    stationName: "VoltNex Supercharge Hub",
    userId: "usr_demo",
    userName: "Alex Mercer",
    userEmail: "alex@example.com",
    issueType: "Faulty Connector",
    slot: "Slot 3",
    description: "CCS2 Cable on Slot 3 latch is loose and fails to lock onto vehicle port securely.",
    severity: "Medium",
    status: "Pending", // Pending, In Progress, Resolved
    createdAt: "2026-10-18T10:15:00Z"
  },
  {
    id: "rep_102",
    stationId: "st_4",
    stationName: "Zenith City Center EV Port",
    userId: "usr_community_2",
    userName: "Rohan Verma",
    userEmail: "rohan@example.com",
    issueType: "Hardware Damage",
    slot: "Slot 2",
    description: "Display screen on charger unit 2 is flickering and unreadable in direct light.",
    severity: "Low",
    status: "In Progress",
    createdAt: "2026-10-19T14:30:00Z"
  },
  {
    id: "rep_103",
    stationId: "st_3",
    stationName: "AeroVolt High-Power Plaza",
    userId: "usr_community_3",
    userName: "Priya Sharma",
    userEmail: "priya@example.com",
    issueType: "Power Outage",
    slot: "Slot 7",
    description: "CHAdeMO bay 7 tripped during charging session, reported sudden voltage drop.",
    severity: "High",
    status: "Pending",
    createdAt: "2026-10-21T09:05:00Z"
  }
];

const seedRoutes = [
  {
    id: "rt_1",
    name: "Bengaluru Tech Corridor Express",
    originCity: "Bengaluru (Downtown)",
    destinationCity: "Bengaluru (Airport Expressway)",
    distanceKm: 34.5,
    supportedStations: ["st_1", "st_2", "st_3"],
    routeCoordinates: [
      { lat: 12.9716, lng: 77.5946, label: "Downtown Hub" },
      { lat: 12.9850, lng: 77.6050, label: "Greenway Retail Park" },
      { lat: 13.0350, lng: 77.6200, label: "AeroVolt Plaza" }
    ],
    recommendedVehicleTypes: ["All EV Models (CCS2, Type 2, CHAdeMO)"],
    status: "Active"
  },
  {
    id: "rt_2",
    name: "Bengaluru - Coimbatore EV Highway Corridor",
    originCity: "Bengaluru",
    destinationCity: "Coimbatore",
    distanceKm: 235.0,
    supportedStations: ["st_1", "st_5", "cbe_st_1", "cbe_st_2"],
    routeCoordinates: [
      { lat: 12.9716, lng: 77.5946, label: "Bengaluru Start" },
      { lat: 12.9200, lng: 77.6100, label: "South Renewable Hub" },
      { lat: 11.0180, lng: 76.9640, label: "Coimbatore Gandhipuram" },
      { lat: 11.0260, lng: 77.0050, label: "Coimbatore Peelamedu" }
    ],
    recommendedVehicleTypes: ["Long Range EVs (>200 km range)"],
    status: "Active"
  },
  {
    id: "rt_3",
    name: "Coimbatore Smart City Ring Route",
    originCity: "Coimbatore Central",
    destinationCity: "Saravanampatti IT Park",
    distanceKm: 18.2,
    supportedStations: ["cbe_st_1", "cbe_st_2", "cbe_st_3", "cbe_st_4"],
    routeCoordinates: [
      { lat: 11.0180, lng: 76.9640, label: "Gandhipuram Central" },
      { lat: 11.0260, lng: 77.0050, label: "Peelamedu Avinashi" },
      { lat: 11.0800, lng: 76.9950, label: "Saravanampatti IT Hub" }
    ],
    recommendedVehicleTypes: ["City Commuters & Commercial Fleets"],
    status: "Active"
  }
];

const seedNotifications = [
  {
    id: "notif_1",
    userId: "usr_demo",
    type: "booking_confirmed",
    title: "Booking Confirmed #BK-829104",
    message: "Your charging slot at VoltNex Supercharge Hub (Slot 1) is reserved for Oct 5.",
    timestamp: "2026-10-05T08:30:00Z",
    read: false
  },
  {
    id: "notif_2",
    userId: "usr_demo",
    type: "station_alert",
    title: "Station Status Update",
    message: "EcoCharge Rapid Station has 4 ports available now. Optimal time to charge!",
    timestamp: "2026-10-06T12:00:00Z",
    read: true
  },
  {
    id: "notif_admin_1",
    userId: "usr_admin",
    type: "issue_alert",
    title: "New Station Fault Reported",
    message: "Alex Mercer reported a faulty connector on Slot 3 at VoltNex Supercharge Hub.",
    timestamp: "2026-10-18T10:15:00Z",
    read: false
  }
];

module.exports = {
  seedStations,
  seedVehicles,
  seedUsers,
  seedBookings,
  seedReviews,
  seedReports,
  seedRoutes,
  seedNotifications,
  standardConnectors,
  evModelsCatalogue
};


