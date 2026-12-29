const fs = require('fs');
const os = require('os');
const path = require('path');
const { seedStations, seedVehicles, seedUsers, seedBookings, seedReviews, seedReports, seedRoutes, seedNotifications, standardConnectors } = require('./seedData');
const { convertUsdToInr } = require('../config/currencyConfig');

const DB_FILE = process.env.VERCEL
  ? path.join(os.tmpdir(), 'ev-chargex-storage.json')
  : path.join(__dirname, 'storage.json');

class DatabaseStore {
  constructor() {
    this.data = {
      users: [],
      stations: [],
      vehicles: [],
      bookings: [],
      reviews: [],
      reports: [],
      routes: [],
      notifications: []
    };
    this.init();
  }

  init() {
    try {
      if (fs.existsSync(DB_FILE)) {
        const fileContent = fs.readFileSync(DB_FILE, 'utf-8');
        this.data = JSON.parse(fileContent);
        // Ensure all collections exist
        if (!this.data.users) this.data.users = [...seedUsers];
        if (!this.data.stations) this.data.stations = [...seedStations];
        if (!this.data.vehicles) this.data.vehicles = [...seedVehicles];
        if (!this.data.bookings) this.data.bookings = [...seedBookings];
        if (!this.data.reviews) this.data.reviews = [...(seedReviews || [])];
        if (!this.data.reports) this.data.reports = [...(seedReports || [])];
        if (!this.data.routes) this.data.routes = [...(seedRoutes || [])];
        if (!this.data.notifications) this.data.notifications = [...(seedNotifications || [])];

        let migrated = false;

        // Synchronize and enrich all vehicle models (2-wheelers & 4-wheelers)
        if (!Array.isArray(this.data.vehicles)) {
          this.data.vehicles = JSON.parse(JSON.stringify(seedVehicles));
          migrated = true;
        } else {
          seedVehicles.forEach(seedV => {
            const existingIndex = this.data.vehicles.findIndex(
              v => v.id === seedV.id || (v.model && seedV.model && v.model.toLowerCase() === seedV.model.toLowerCase())
            );
            if (existingIndex === -1) {
              this.data.vehicles.push(JSON.parse(JSON.stringify(seedV)));
              migrated = true;
            } else {
              const currentV = this.data.vehicles[existingIndex];
              if (!currentV.category || !currentV.image || !currentV.compatibleConnectors) {
                this.data.vehicles[existingIndex] = {
                  ...JSON.parse(JSON.stringify(seedV)),
                  ...currentV,
                  category: seedV.category,
                  image: seedV.image,
                  compatibleConnectors: seedV.compatibleConnectors || [seedV.preferredConnector]
                };
                migrated = true;
              }
            }
          });
        }

        // Synchronize stations and connectors for multi-standard support (16A, Ather Grid, CCS2, Type 2)
        if (Array.isArray(this.data.stations)) {
          seedStations.forEach(seedSt => {
            const existingIndex = this.data.stations.findIndex(s => s.id === seedSt.id);
            if (existingIndex === -1) {
              this.data.stations.push(JSON.parse(JSON.stringify(seedSt)));
              migrated = true;
            } else {
              if (this.data.stations[existingIndex].city === 'Metropolis' && seedSt.city) {
                this.data.stations[existingIndex].city = seedSt.city;
                migrated = true;
              }
              if (seedSt.queueCount !== undefined) {
                if (this.data.stations[existingIndex].queueCount !== seedSt.queueCount) {
                  this.data.stations[existingIndex].queueCount = seedSt.queueCount;
                  if (seedSt.availablePorts !== undefined) {
                    this.data.stations[existingIndex].availablePorts = seedSt.availablePorts;
                  }
                  migrated = true;
                }
              }
              // Synchronize 16A socket and Ather Grid connectors if station lacks them
              if (seedSt.chargerTypes && seedSt.chargerTypes.some(ct => ct.includes('16A') || ct.includes('Ather'))) {
                const currentTypes = this.data.stations[existingIndex].chargerTypes || [];
                const has16A = currentTypes.some(ct => ct.includes('16A') || ct.includes('Ather'));
                if (!has16A) {
                  this.data.stations[existingIndex].chargerTypes = [...seedSt.chargerTypes];
                  this.data.stations[existingIndex].connectors = JSON.parse(JSON.stringify(seedSt.connectors));
                  migrated = true;
                }
              }
            }
          });

          this.data.stations.forEach(s => {
            if (s.pricePerKWh !== undefined && s.pricePerKWh < 5.0) {
              s.pricePerKWh = convertUsdToInr(s.pricePerKWh);
              migrated = true;
            }
            if (s.queueCount === undefined) {
              s.queueCount = 5;
              migrated = true;
            }
          });
        }

        if (Array.isArray(this.data.bookings)) {
          this.data.bookings.forEach(b => {
            if (b.totalEstimatedPrice !== undefined && b.totalEstimatedPrice < 50.0) {
              b.totalEstimatedPrice = convertUsdToInr(b.totalEstimatedPrice);
              migrated = true;
            }
          });
        }

        if (Array.isArray(this.data.users)) {
          const hasAdmin = this.data.users.some(u => u.role === 'admin');
          if (!hasAdmin) {
            const adminSeed = seedUsers.find(u => u.role === 'admin') || {
              id: 'usr_admin',
              name: 'System Administrator',
              email: 'admin@evcharge.com',
              passwordHash: '$2a$10$pquC4WkK1sW9uIlWl/C/4OxjlxW7dgfJ2YSMb6Ubx64NC9NjJYn7K',
              role: 'admin',
              createdAt: new Date().toISOString()
            };
            this.data.users.unshift(JSON.parse(JSON.stringify(adminSeed)));
            migrated = true;
          }

          // Ensure all users have multi-vehicle garage array and category
          this.data.users.forEach(u => {
            if (u.vehicle) {
              if (!u.vehicle.category) {
                u.vehicle.category = (u.vehicle.model && (u.vehicle.model.includes('Ola') || u.vehicle.model.includes('Ather') || u.vehicle.model.includes('iQube') || u.vehicle.model.includes('Chetak'))) ? 'two-wheeler' : 'four-wheeler';
                migrated = true;
              }
            }
            if (!Array.isArray(u.vehicles) || u.vehicles.length === 0) {
              if (u.vehicle) {
                u.vehicles = [{ ...u.vehicle, isPrimary: true }];
                migrated = true;
              }
            }
          });
        }
        if (migrated) {
          this.save();
        }
      } else {
        this.data = {
          users: JSON.parse(JSON.stringify(seedUsers)),
          stations: JSON.parse(JSON.stringify(seedStations)),
          vehicles: JSON.parse(JSON.stringify(seedVehicles)),
          bookings: JSON.parse(JSON.stringify(seedBookings)),
          reviews: JSON.parse(JSON.stringify(seedReviews || [])),
          reports: JSON.parse(JSON.stringify(seedReports || [])),
          routes: JSON.parse(JSON.stringify(seedRoutes || [])),
          notifications: JSON.parse(JSON.stringify(seedNotifications || []))
        };
        this.save();
      }
    } catch (err) {
      console.error('Error initializing database, using seed data:', err);
      this.data = {
        users: JSON.parse(JSON.stringify(seedUsers)),
        stations: JSON.parse(JSON.stringify(seedStations)),
        vehicles: JSON.parse(JSON.stringify(seedVehicles)),
        bookings: JSON.parse(JSON.stringify(seedBookings)),
        reviews: JSON.parse(JSON.stringify(seedReviews || [])),
        reports: JSON.parse(JSON.stringify(seedReports || [])),
        routes: JSON.parse(JSON.stringify(seedRoutes || [])),
        notifications: JSON.parse(JSON.stringify(seedNotifications || []))
      };
    }
  }

  save() {
    try {
      const dir = path.dirname(DB_FILE);
      if (!fs.existsSync(dir)) {
        fs.mkdirSync(dir, { recursive: true });
      }
      fs.writeFileSync(DB_FILE, JSON.stringify(this.data, null, 2), 'utf-8');
    } catch (err) {
      console.error('Error saving database to file:', err);
    }
  }

  // --- Users ---
  getUsers() {
    return this.data.users;
  }

  findUserById(id) {
    return this.data.users.find(u => u.id === id);
  }

  findUserByEmail(email) {
    return this.data.users.find(u => u.email.toLowerCase() === email.toLowerCase());
  }

  addUser(user) {
    this.data.users.push(user);
    this.save();
    return user;
  }

  updateUser(id, updates) {
    const idx = this.data.users.findIndex(u => u.id === id);
    if (idx !== -1) {
      this.data.users[idx] = { ...this.data.users[idx], ...updates };
      this.save();
      return this.data.users[idx];
    }
    return null;
  }

  // --- Stations ---
  getStations() {
    return this.data.stations;
  }

  findStationById(id) {
    return this.data.stations.find(s => s.id === id);
  }

  addStation(station) {
    this.data.stations.push(station);
    this.save();
    return station;
  }

  updateStation(id, updates) {
    const idx = this.data.stations.findIndex(s => s.id === id);
    if (idx !== -1) {
      this.data.stations[idx] = { ...this.data.stations[idx], ...updates };
      this.save();
      return this.data.stations[idx];
    }
    return null;
  }

  deleteStation(id) {
    const initialLen = this.data.stations.length;
    this.data.stations = this.data.stations.filter(s => s.id !== id);
    if (this.data.stations.length !== initialLen) {
      this.save();
      return true;
    }
    return false;
  }

  // --- Standard Connectors ---
  getStandardConnectors() {
    return standardConnectors || [];
  }

  // --- Vehicles (Expanded Multi-Category Catalogue: 2W & 4W) ---
  getVehicles(filters = {}) {
    let list = this.data.vehicles || [];
    if (filters.category && filters.category !== 'all') {
      list = list.filter(v => v.category === filters.category);
    }
    if (filters.brand && filters.brand !== 'all') {
      list = list.filter(v => v.brand && v.brand.toLowerCase() === filters.brand.toLowerCase());
    }
    if (filters.search) {
      const q = filters.search.toLowerCase().trim();
      list = list.filter(v =>
        (v.model && v.model.toLowerCase().includes(q)) ||
        (v.brand && v.brand.toLowerCase().includes(q)) ||
        (v.preferredConnector && v.preferredConnector.toLowerCase().includes(q))
      );
    }
    return list;
  }

  findVehicleById(id) {
    return (this.data.vehicles || []).find(v => v.id === id);
  }

  addVehicle(vehicle) {
    if (!this.data.vehicles) this.data.vehicles = [];
    const newVehicle = {
      id: vehicle.id || ('v_' + Date.now()),
      brand: vehicle.brand ? vehicle.brand.trim() : 'Generic EV',
      model: vehicle.model ? vehicle.model.trim() : 'Unnamed EV Model',
      category: vehicle.category === 'two-wheeler' ? 'two-wheeler' : 'four-wheeler',
      batteryCapacityKWh: parseFloat(vehicle.batteryCapacityKWh) || 40.0,
      maxChargingSpeedKW: parseFloat(vehicle.maxChargingSpeedKW) || 50.0,
      preferredConnector: vehicle.preferredConnector || 'CCS2',
      compatibleConnectors: Array.isArray(vehicle.compatibleConnectors) ? vehicle.compatibleConnectors : [vehicle.preferredConnector || 'CCS2'],
      efficiencyKWhPerKm: parseFloat(vehicle.efficiencyKWhPerKm) || (vehicle.category === 'two-wheeler' ? 0.022 : 0.14),
      rangeKm: parseInt(vehicle.rangeKm, 10) || (vehicle.category === 'two-wheeler' ? 140 : 400),
      image: vehicle.image || (vehicle.category === 'two-wheeler' ? 'assets/vehicles/ola_s1.svg' : 'assets/vehicles/tata_nexon.svg'),
      createdAt: new Date().toISOString()
    };
    this.data.vehicles.push(newVehicle);
    this.save();
    return newVehicle;
  }

  updateVehicle(id, updates) {
    if (!this.data.vehicles) return null;
    const idx = this.data.vehicles.findIndex(v => v.id === id);
    if (idx !== -1) {
      const existing = this.data.vehicles[idx];
      this.data.vehicles[idx] = {
        ...existing,
        ...updates,
        batteryCapacityKWh: updates.batteryCapacityKWh !== undefined ? parseFloat(updates.batteryCapacityKWh) : existing.batteryCapacityKWh,
        maxChargingSpeedKW: updates.maxChargingSpeedKW !== undefined ? parseFloat(updates.maxChargingSpeedKW) : existing.maxChargingSpeedKW,
        rangeKm: updates.rangeKm !== undefined ? parseInt(updates.rangeKm, 10) : existing.rangeKm,
        updatedAt: new Date().toISOString()
      };
      this.save();
      return this.data.vehicles[idx];
    }
    return null;
  }

  deleteVehicle(id) {
    if (!this.data.vehicles) return false;
    const initialLen = this.data.vehicles.length;
    this.data.vehicles = this.data.vehicles.filter(v => v.id !== id);
    if (this.data.vehicles.length !== initialLen) {
      this.save();
      return true;
    }
    return false;
  }

  // --- User Multi-Vehicle Garage Management ---
  getUserGarage(userId) {
    const user = this.findUserById(userId);
    if (!user) return null;
    if (!Array.isArray(user.vehicles)) {
      user.vehicles = user.vehicle ? [{ ...user.vehicle, isPrimary: true }] : [];
      this.save();
    }
    return {
      activeVehicle: user.vehicle,
      vehicles: user.vehicles
    };
  }

  addUserVehicle(userId, vehicleData, makeActive = false) {
    const user = this.findUserById(userId);
    if (!user) return null;
    if (!Array.isArray(user.vehicles)) {
      user.vehicles = user.vehicle ? [{ ...user.vehicle, isPrimary: true }] : [];
    }

    const vehicleEntry = {
      id: vehicleData.id || ('usr_veh_' + Date.now()),
      brand: vehicleData.brand || 'EV',
      model: vehicleData.model || 'Electric Vehicle',
      category: vehicleData.category || 'four-wheeler',
      batteryCapacityKWh: parseFloat(vehicleData.batteryCapacityKWh) || 40.0,
      currentBatteryPercent: parseInt(vehicleData.currentBatteryPercent, 10) || 40,
      targetBatteryPercent: parseInt(vehicleData.targetBatteryPercent, 10) || 85,
      preferredConnector: vehicleData.preferredConnector || 'CCS2',
      compatibleConnectors: vehicleData.compatibleConnectors || [vehicleData.preferredConnector || 'CCS2'],
      maxChargingSpeedKW: parseFloat(vehicleData.maxChargingSpeedKW) || 50.0,
      rangeKm: parseInt(vehicleData.rangeKm, 10) || 300,
      image: vehicleData.image || '',
      nickname: vehicleData.nickname || '',
      addedAt: new Date().toISOString()
    };

    // Check if already in garage by model
    const existsIdx = user.vehicles.findIndex(v => v.id === vehicleEntry.id || (v.model && v.model.toLowerCase() === vehicleEntry.model.toLowerCase()));
    if (existsIdx !== -1) {
      user.vehicles[existsIdx] = { ...user.vehicles[existsIdx], ...vehicleEntry };
    } else {
      user.vehicles.push(vehicleEntry);
    }

    if (makeActive || user.vehicles.length === 1 || !user.vehicle) {
      user.vehicle = { ...vehicleEntry };
      user.vehicles.forEach(v => {
        v.isPrimary = (v.id === vehicleEntry.id || v.model === vehicleEntry.model);
      });
    }

    this.save();
    return user;
  }

  setActiveUserVehicle(userId, vehicleIdOrModel) {
    const user = this.findUserById(userId);
    if (!user || !Array.isArray(user.vehicles)) return null;

    const matched = user.vehicles.find(v => v.id === vehicleIdOrModel || v.model === vehicleIdOrModel);
    if (matched) {
      user.vehicle = { ...matched };
      user.vehicles.forEach(v => {
        v.isPrimary = (v.id === matched.id || v.model === matched.model);
      });
      this.save();
      return user;
    }
    return null;
  }

  removeUserVehicle(userId, vehicleId) {
    const user = this.findUserById(userId);
    if (!user || !Array.isArray(user.vehicles)) return null;

    user.vehicles = user.vehicles.filter(v => v.id !== vehicleId);
    if (user.vehicle && user.vehicle.id === vehicleId) {
      user.vehicle = user.vehicles.length > 0 ? { ...user.vehicles[0] } : null;
      if (user.vehicle) {
        user.vehicles[0].isPrimary = true;
      }
    }
    this.save();
    return user;
  }

  // --- Bookings ---
  getBookings() {
    return this.data.bookings;
  }

  findBookingById(id) {
    return this.data.bookings.find(b => b.id === id);
  }

  findBookingsByUserId(userId) {
    return this.data.bookings.filter(b => b.userId === userId);
  }

  addBooking(booking) {
    this.data.bookings.unshift(booking);
    this.save();
    return booking;
  }

  updateBooking(id, updates) {
    const idx = this.data.bookings.findIndex(b => b.id === id);
    if (idx !== -1) {
      this.data.bookings[idx] = { ...this.data.bookings[idx], ...updates };
      this.save();
      return this.data.bookings[idx];
    }
    return null;
  }

  // --- Reviews ---
  getReviews() {
    return this.data.reviews || [];
  }

  findReviewsByStationId(stationId) {
    return (this.data.reviews || []).filter(r => r.stationId === stationId);
  }

  findReviewsByUserId(userId) {
    return (this.data.reviews || []).filter(r => r.userId === userId);
  }

  findReviewByBookingId(bookingId) {
    return (this.data.reviews || []).find(r => r.bookingId === bookingId);
  }

  addReview(review) {
    if (!this.data.reviews) this.data.reviews = [];
    this.data.reviews.unshift(review);
    this.save();
    return review;
  }

  findReviewById(id) {
    return (this.data.reviews || []).find(r => r.id === id);
  }

  deleteReview(id) {
    const initialLen = (this.data.reviews || []).length;
    this.data.reviews = (this.data.reviews || []).filter(r => r.id !== id);
    if (this.data.reviews.length !== initialLen) {
      this.save();
      return true;
    }
    return false;
  }

  // --- Reports (Station Issues & Maintenance) ---
  getReports() {
    return this.data.reports || [];
  }

  findReportById(id) {
    return (this.data.reports || []).find(r => r.id === id);
  }

  addReport(report) {
    if (!this.data.reports) this.data.reports = [];
    this.data.reports.unshift(report);
    this.save();
    return report;
  }

  updateReport(id, updates) {
    if (!this.data.reports) this.data.reports = [];
    const idx = this.data.reports.findIndex(r => r.id === id);
    if (idx !== -1) {
      this.data.reports[idx] = { ...this.data.reports[idx], ...updates };
      this.save();
      return this.data.reports[idx];
    }
    return null;
  }

  deleteReport(id) {
    if (!this.data.reports) return false;
    const initialLen = this.data.reports.length;
    this.data.reports = this.data.reports.filter(r => r.id !== id);
    if (this.data.reports.length !== initialLen) {
      this.save();
      return true;
    }
    return false;
  }

  // --- Charging Routes ---
  getRoutes() {
    return this.data.routes || [];
  }

  findRouteById(id) {
    return (this.data.routes || []).find(r => r.id === id);
  }

  addRoute(route) {
    if (!this.data.routes) this.data.routes = [];
    this.data.routes.push(route);
    this.save();
    return route;
  }

  updateRoute(id, updates) {
    if (!this.data.routes) this.data.routes = [];
    const idx = this.data.routes.findIndex(r => r.id === id);
    if (idx !== -1) {
      this.data.routes[idx] = { ...this.data.routes[idx], ...updates };
      this.save();
      return this.data.routes[idx];
    }
    return null;
  }

  deleteRoute(id) {
    if (!this.data.routes) return false;
    const initialLen = this.data.routes.length;
    this.data.routes = this.data.routes.filter(r => r.id !== id);
    if (this.data.routes.length !== initialLen) {
      this.save();
      return true;
    }
    return false;
  }

  // --- Notifications ---
  getNotifications(userId) {
    if (!this.data.notifications) this.data.notifications = [];
    if (!userId) return this.data.notifications;
    return this.data.notifications.filter(n => n.userId === userId || n.userId === 'all');
  }

  addNotification(notif) {
    if (!this.data.notifications) this.data.notifications = [];
    this.data.notifications.unshift(notif);
    this.save();
    return notif;
  }

  markNotificationRead(id) {
    if (!this.data.notifications) return null;
    const n = this.data.notifications.find(item => item.id === id);
    if (n) {
      n.read = true;
      this.save();
      return n;
    }
    return null;
  }

  clearNotifications(userId) {
    if (!this.data.notifications) return true;
    if (userId) {
      this.data.notifications = this.data.notifications.filter(n => n.userId !== userId);
    } else {
      this.data.notifications = [];
    }
    this.save();
    return true;
  }

  // Reset to seed data helper
  resetData() {
    this.data = {
      users: JSON.parse(JSON.stringify(seedUsers)),
      stations: JSON.parse(JSON.stringify(seedStations)),
      vehicles: JSON.parse(JSON.stringify(seedVehicles)),
      bookings: JSON.parse(JSON.stringify(seedBookings)),
      reviews: JSON.parse(JSON.stringify(seedReviews || [])),
      reports: JSON.parse(JSON.stringify(seedReports || [])),
      routes: JSON.parse(JSON.stringify(seedRoutes || [])),
      notifications: JSON.parse(JSON.stringify(seedNotifications || []))
    };
    this.save();
    return this.data;
  }
}

const db = new DatabaseStore();
module.exports = db;
