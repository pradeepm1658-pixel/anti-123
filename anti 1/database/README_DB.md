# Database Architecture & Configuration Guide

This project supports multiple database engines:
1. **Out-of-the-Box Zero-Config Persistence (Active by default)**: Uses `backend/data/storage.json` seeded with realistic stations, users, vehicles, and bookings. Perfect for hackathons, immediate local demonstration, and zero-friction execution.
2. **MySQL / MariaDB**: Full SQL schema with foreign keys and sample seed file.
3. **MongoDB / Mongoose**: Object-Document Mapper models in `/database/mongodb`.

---

## 1. Using MySQL

### Step A: Import Schema & Seed
1. Ensure MySQL server is running (e.g. via XAMPP, MySQL Workbench, or Docker).
2. Open terminal or MySQL client:
   ```bash
   mysql -u root -p < database/schema.sql
   mysql -u root -p < database/seed.sql
   ```

### Step B: Database Schema Tables
* `users`: Authentication records, role definitions (`admin`, `user`).
* `vehicles`: EV vehicle specs, battery capacity (kWh), maximum charging intake (kW), preferred plug standard.
* `stations`: EV charging locations, lat/long geo-coordinates, total & available ports, operating speed (kW), price per kWh.
* `station_connectors`: Individual bay/slot ports (e.g. CCS2 180kW, Type 2 22kW) with live availability flags.
* `bookings`: Reservations linked to user and station, QR tokens, time slots, estimated energy delivery and cost.
* `recommendation_logs`: Stores recommendation inputs and scoring breakdown metrics for machine learning and audit evaluation.

---

## 2. Using MongoDB

### Models Located in `database/mongodb/`:
* `UserSchema.js`
* `StationSchema.js`
* `BookingSchema.js`

To connect to MongoDB in `backend/server.js`:
```javascript
const mongoose = require('mongoose');
mongoose.connect(process.env.MONGODB_URI || 'mongodb://localhost:27017/ev_charging');
```

---

## 3. Seeded Default Accounts
* **EV User**:
  - Email: `alex@example.com`
  - Password: `admin123`
  - Vehicle: Tesla Model 3 Long Range (78.1 kWh)
* **System Admin**:
  - Email: `admin@evcharge.com`
  - Password: `admin123`
  - Access to station management, live slot toggle, user audits, and revenue analytics.
