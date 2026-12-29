# VoltNex: EV Charging Station Management & Smart Recommendation System

A modern, full-stack Electric Vehicle (EV) charging platform designed for **College Hackathons, Final Year B.E./B.Tech Capstone Projects, and Enterprise Prototypes**.

VoltNex empowers EV drivers to locate the optimal charging stations tailored specifically to their **current battery state of charge (SOC)**, **vehicle connector compatibility**, **real-time station port availability**, **charging speed (kW)**, and **distance**, backed by an explainable multi-factor scoring algorithm.

---

## 🚀 Key Features

### 1. User Authentication & Vehicle Profiling
* **Secure Auth**: JWT token authentication with bcrypt password hashing.
* **Role-Based Access**: Role guards for EV Drivers (`user`) and Station Operators (`admin`).
* **Vehicle Spec Registry**: Configurable battery capacity (kWh), maximum charge intake rate (kW), and preferred plug type (CCS2, Type 2, CHAdeMO).
* **Instant Demo Login**: One-click demo switchers for `Demo User` and `Demo Admin`.

### 2. EV User Dashboard & Telemetry Simulator
* **Interactive Battery Gauge**: Circular animated state-of-charge visualizer.
* **Live Battery Slider**: Dynamically adjust current battery percentage (5% to 100%) and watch station suitability scores, reachable radii, and energy requirements recalculate in real-time.
* **Estimated Remaining Range**: Dynamically estimated from current battery % and vehicle consumption efficiency.
* **Energy Needed & Charging Time**: Real-time calculation based on selected target charge level (80%, 85%, 100%).

### 3. Smart Multi-Factor Recommendation Algorithm
Calculates an explainable suitability score (0 - 100%) for every station:
$$\text{Recommendation Score} = \text{Distance Score (30\%)} + \text{Availability Score (25\%)} + \text{Speed Score (25\%)} + \text{Preference Score (20\%)}$$

* **Distance Score (30 pts)**: Haversine distance with safety checks against vehicle remaining battery range.
* **Availability Score (25 pts)**: Proportion of free bays (`availablePorts / totalPorts`). Stations with zero free bays or in maintenance are penalized.
* **Charging Speed Score (25 pts)**: Evaluation of station power (50kW to 240kW) capped at the vehicle's maximum charging intake.
* **User Preference Score (20 pts)**: Plug standard match, tariff (₹/kWh), and station amenities/ratings.
* **Transparent AI Score Breakdown Modal**: Visual progress bars showing point allocations for each factor.

### 4. Interactive Map Interface
* Built with **Leaflet.js** and **OpenStreetMap/CartoDB**.
* **Pulsing Radar Marker**: User's real-time or simulated GPS location.
* **Color-Coded Station Pins**:
  * 🟢 **Green**: Available ports ready for immediate charging.
  * 🟡 **Amber**: High occupancy / limited slots remaining.
  * 🔴 **Red**: Maintenance or fully occupied.
* **Fly-to Interaction**: Clicking any station card smoothly flies the camera to the station pin and opens its booking popup.

### 5. Bay / Slot Booking System
* Select specific station and individual charging bay (e.g. `Slot 1 - CCS2 180kW`).
* Time-slot scheduling and date picker.
* Cost & energy preview: $\text{Energy (kWh)} \times \text{Tariff (₹/kWh)}$.
* **QR Code Pass**: Digital check-in pass with animated SVG QR code and reservation token.
* **Charging Session Simulator**: Users can click `⚡ Plug In` to transition booking to `Charging`, and `✓ Complete` when done.

### 6. Administrator Portal & Live Controls
* **Live Analytics KPI Cards**: Total Stations, Available vs Occupied Ports, Grid Utilization %, Revenue, Energy Delivered (kWh), and Registered Users.
* **Interactive Port Stepper (`-` / `+`)**: Admins can click `+` or `-` to simulate cars arriving or leaving a station; changes immediately reflect on the user dashboard!
* **Add / Delete Stations**: Modal form to register new charging points with coordinates, speed, and plug standards.
* **Booking Oversight**: Review and audit all reservations across the network.
* **Reset Database**: One-click reset to seed data for repeatable presentations.

---

## 📂 Project Architecture

```
anti 1/
│
├── frontend/
│   ├── css/
│   │   └── styles.css          # EV design system stylesheet
│   ├── js/
│   │   ├── api.js              # REST client & toast notifications
│   │   ├── auth.js             # User session & demo switchers
│   │   ├── dashboard.js        # Telemetry card & battery slider
│   │   ├── map.js              # Leaflet map & custom markers
│   │   ├── recommendations.js  # Scoring formula & breakdown modal
│   │   ├── booking.js          # Slot reservations & QR pass
│   │   ├── admin.js            # Admin CRUD & live port stepper
│   │   └── app.js              # Router & view transitions
│   └── index.html              # Master Single Page Application
│
├── backend/
│   ├── controllers/
│   │   ├── authController.js
│   │   ├── stationController.js
│   │   ├── recommendationController.js
│   │   ├── bookingController.js
│   │   └── adminController.js
│   ├── middleware/
│   │   └── authMiddleware.js   # JWT verification & admin guard
│   ├── routes/
│   │   ├── authRoutes.js
│   │   ├── stationRoutes.js
│   │   ├── recommendationRoutes.js
│   │   ├── bookingRoutes.js
│   │   ├── adminRoutes.js
│   │   └── vehicleRoutes.js
│   ├── data/
│   │   ├── seedData.js         # Realistic EV stations, vehicles & users
│   │   └── db.js               # Persistent JSON storage engine
│   ├── server.js               # Express application entrypoint
│   ├── package.json
│   └── .env
│
├── database/
│   ├── schema.sql              # Relational SQL schema (MySQL/PostgreSQL)
│   ├── seed.sql                # SQL sample seed data
│   ├── mongodb/
│   │   ├── UserSchema.js       # Mongoose models
│   │   ├── StationSchema.js
│   │   └── BookingSchema.js
│   └── README_DB.md            # Database configuration instructions
│
└── README.md                   # Project documentation
```

---

## ⚡ How to Run Locally

### Prerequisites
* **Node.js** (v18.0.0 or higher) & **npm**

### Step 1: Install Dependencies
Open your terminal in the project root:
```bash
cd backend
npm install
```

### Step 2: Start the Backend Server
```bash
npm start
```

### Step 3: Access the Application
Open your web browser and navigate to:
```
http://localhost:5000
```
> **Note**: The backend automatically serves the frontend static application on port `5000`, so no separate frontend server is required!

---

## 🔑 Default Credentials

| Role | Email | Password | Access Level |
|---|---|---|---|
| **EV Driver** | `alex@example.com` | `admin123` | Dashboard, Map, Bookings, Recommendations |
| **Administrator** | `admin@evcharge.com` | `admin123` | Full access + Admin Infrastructure Portal |

*(You can also use the one-click "Demo User" and "Demo Admin" buttons inside the UI).*

---

## 🔌 REST API Endpoints

### Authentication
* `POST /api/auth/register` — Create new EV user account
* `POST /api/auth/login` — User/Admin authentication
* `GET /api/auth/me` — Current session profile
* `PUT /api/auth/profile` — Update vehicle or location

### Stations
* `GET /api/stations` — List all stations (supports filters: `search`, `connector`, `status`, `minSpeed`, `maxPrice`)
* `GET /api/stations/:id` — Single station details & connectors
* `POST /api/stations` *(Admin)* — Create new station
* `PUT /api/stations/:id` *(Admin)* — Update station details
* `PUT /api/stations/:id/availability` *(Admin)* — Toggle available ports
* `DELETE /api/stations/:id` *(Admin)* — Remove station

### Smart Recommendations
* `GET /api/recommendations` — Compute multi-factor scored rankings:
  * Query parameters: `battery`, `targetBattery`, `capacity`, `maxSpeed`, `connector`, `lat`, `lng`

### Bookings
* `POST /api/bookings` — Create slot reservation
* `GET /api/bookings` — User booking history
* `PUT /api/bookings/:id/status` — Update booking status (`Charging`, `Completed`, `Cancelled`)

### Admin
* `GET /api/admin/stats` — Platform utilization & revenue analytics
* `GET /api/admin/users` — Registered drivers list
* `GET /api/admin/bookings` — Network-wide bookings
* `POST /api/admin/reset` — Reset database to seed data
