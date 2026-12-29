# EV ChargeX – Smart EV Charging Station Management System

**EV ChargeX** is a full-stack Electric Vehicle (EV) charging station management and smart recommendation platform built with **Node.js**, **Express.js**, and a responsive **HTML5 / CSS3 / JavaScript** single-page application.

It helps EV drivers discover compatible charging stations based on their **vehicle model & connector standard**, **current battery state of charge (SOC)**, **real-time port availability**, **charging speed (kW)**, **queue count**, and **distance**, while providing station administrators with live infrastructure oversight, fault alert tracking, corridor management, and EV catalogue CRUD controls.

---

## 🎯 Project Objectives

1. **Reduce Range Anxiety**: Calculate estimated remaining range, energy needed (kWh), and nearest reachable stations dynamically from the driver's live battery level.
2. **Prevent Incompatible Station Visits**: Match each driver's EV connector standard (`CCS2`, `Type 2`, `16A 3-Pin Socket`, `Ather Grid / LEVC`, `CHAdeMO`, `GB/T`) against individual station bays before recommending a charger.
3. **Optimize Charging Turnaround**: Rank stations using an explainable multi-factor scoring algorithm factoring in distance, live port availability, queue count, charging speed, and tariffs in **Indian Rupees (₹)**.
4. **Support India's EV Ecosystem**: Provide a searchable catalogue covering electric scooters, bikes, three-wheelers, cars, and commercial vehicles, plus custom ("Other") EV support and multi-vehicle garages.
5. **Centralize Station Operations**: Equip administrators with live port controls, booking oversight, fault report workflows, review moderation, analytics, and EV model management.

---

## 🛠️ Technologies Used

| Layer | Technologies |
|---|---|
| **Frontend** | HTML5, CSS3 (Custom Responsive Dark Theme), Vanilla JavaScript (ES6+), Leaflet.js / OpenStreetMap, optional Google Maps JS API |
| **Backend** | Node.js (v18+), Express.js (`express`), CORS (`cors`), dotenv (`dotenv`) |
| **Authentication & Security** | JSON Web Tokens (`jsonwebtoken`), bcrypt password hashing (`bcryptjs`), Role-Based Access Control (`user` / `admin`) |
| **Database (Active Default)** | File-backed JSON persistence engine (`backend/data/db.js` + auto-seeded `backend/data/storage.json`) |
| **Database Schemas (Optional)** | MySQL / MariaDB / PostgreSQL (`database/schema.sql`, `database/seed.sql`) and MongoDB / Mongoose (`database/mongodb/*.js`) |
| **Currency** | INR (`₹`) formatting and configurable USD-to-INR conversion (`backend/config/currencyConfig.js`, `frontend/js/currency.js`) |

---

## 🚀 Key Features

### 1. Authentication & Role-Based Access Control
- Driver registration, login, logout, and forgot/reset password flow.
- Separate **EV Driver (`user`)** and **Administrator (`admin`)** portals protected by JWT tokens and middleware guards.
- One-click demo switchers on the login screen for quick evaluation.

### 2. Driver Dashboard & Battery Telemetry Simulator
- Interactive battery state-of-charge (SOC) slider (5%–100%) and target charge level selector.
- Live recalculation of estimated remaining range, energy required (kWh), charging cost (₹), and station suitability scores.
- Telemetry card displaying active vehicle category, brand, model, and connector badge.

### 3. Smart Multi-Factor Recommendation Algorithm
Scores each compatible charging station on a 0–100 scale:

```text
Recommendation Score = Distance (30%) + Availability (25%) + Speed (25%) + Preferences (20%)
```

- **Distance Score (30 pts)**: Haversine distance with remaining-range safety checks.
- **Availability Score (25 pts)**: Free bay ratio (`availablePorts / totalPorts`) with penalties for full, busy, or maintenance stations and queue wait times.
- **Charging Speed Score (25 pts)**: Station power (kW) evaluated against the vehicle's maximum intake rate.
- **Preference Score (20 pts)**: Connector compatibility, tariff (₹/kWh), ratings, and amenities.
- **Transparent Score Breakdown Modal**: Visual breakdown explaining how every station earned its score.

### 4. Comprehensive EV Catalogue, Custom EV & Multi-Vehicle Garage
- **146+ verified Indian EV models** (pre-seeded in `backend/data/evModelsData.js`) organized across 5 categories:
  - **Electric Scooters** (Ola Electric, Ather, TVS, Bajaj, Hero Vida, Ampere, Simple Energy, River, etc.)
  - **Electric Bikes** (Ultraviolette, Revolt, Tork, Matter, Oben, Hop, Komaki, Kabira, etc.)
  - **Electric Three-Wheelers** (Mahindra, Piaggio, Bajaj, Euler, Atul, Kinetic Green, etc.)
  - **Electric Cars** (Tata, Mahindra, MG, Hyundai, BYD, Kia, Citroën, BMW, Mercedes-Benz, Volvo, Audi, etc.)
  - **Electric Commercial Vehicles** (Tata Ace EV, Mahindra Zor Grand/Supro EV, Switch Mobility, Eicher, etc.)
- **Searchable Brand & Model Selection**: Category filter pills, dynamic brand dropdown, and instant keyword search inside **Driver Profile → Vehicle Settings**.
- **Custom / Other EV Option**: `"Other / My EV Model Not Listed"` allows manual entry of brand, model, category, optional battery capacity, and connector type without blocking saves.
- **Unknown Connector Safeguard**: Never assumes an unverified connector is compatible; flags the driver with a clear verification notice.
- **Multi-Vehicle Garage**: Save multiple vehicles and switch the active EV in one click.

### 5. Interactive Map & Nearest Station Finder
- **Leaflet.js / OpenStreetMap** map (with optional **Google Maps API** support via `backend/.env`).
- Live/simulated driver GPS marker, color-coded station pins (Available / Busy / Maintenance), fly-to navigation, and direct Google Maps route links.

### 6. Slot Booking, QR Check-In, Reviews & Notifications
- Reserve specific charging bays with date, time slot, estimated kWh, and INR cost preview.
- Digital QR check-in pass and charging session lifecycle (`Confirmed` → `Charging` → `Completed` / `Cancelled`).
- Verified driver reviews & star ratings, station fault reporting, and in-app notifications.

### 7. Administrator Portal
- **Overview KPIs & Analytics**: Total stations, active ports, utilization rate, revenue (₹), energy delivered (kWh), bookings, and pending alerts.
- **Station Infrastructure CRUD**: Add, edit, delete stations, change operating status, and adjust live available ports using `[ - ]` / `[ + ]` steppers.
- **Booking Oversight**: Filter and audit reservations across the network.
- **Fault Alerts & Maintenance**: Track driver-submitted station fault reports (`Pending` → `In Progress` → `Resolved`).
- **Registered Drivers & Review Moderation**: View driver directory (password hashes excluded) and moderate station reviews.
- **Corridor Routes & EV Catalogue CRUD**: Manage highway charging corridors and add/edit/delete EV models and connector specifications.

---

## 📂 Project Structure

```text
ev-chargex/
├── backend/
│   ├── config/
│   │   └── currencyConfig.js          # INR symbol, code & USD-to-INR conversion
│   ├── controllers/
│   │   ├── adminController.js         # KPIs, user audit, booking oversight, DB reset
│   │   ├── authController.js          # Auth, password reset & profile updates
│   │   ├── bookingController.js       # Reservations & session lifecycle
│   │   ├── notificationController.js  # User notifications
│   │   ├── recommendationController.js# Multi-factor scoring & connector matching
│   │   ├── reportController.js        # Station fault reports
│   │   ├── reviewController.js        # Station ratings & reviews
│   │   ├── routeController.js         # Highway corridor routes
│   │   ├── stationController.js       # Station CRUD & port availability
│   │   └── vehicleController.js       # EV catalogue, garage & admin vehicle CRUD
│   ├── data/
│   │   ├── db.js                      # JSON database store & auto-migration engine
│   │   ├── evModelsData.js            # Verified Indian EV models catalogue
│   │   └── seedData.js                # Seed stations, users, bookings, reviews, routes
│   ├── middleware/
│   │   └── authMiddleware.js          # JWT verification & admin role guard
│   ├── routes/                        # Express REST route definitions
│   ├── scratch/                       # Automated verification & test scripts
│   ├── .env.example                   # Environment variable template (safe to commit)
│   ├── package.json
│   └── server.js                      # Express API & static frontend server
│
├── frontend/
│   ├── css/
│   │   └── styles.css                 # Responsive dark EV design system
│   ├── js/
│   │   ├── admin.js                   # Admin portal logic & EV catalogue CRUD
│   │   ├── api.js                     # REST API client & toast helper
│   │   ├── app.js                     # SPA router, profile & garage switcher
│   │   ├── auth.js                    # Login, register & password reset UI
│   │   ├── booking.js                 # Booking modal, QR pass & session controls
│   │   ├── config.js                  # Client configuration (INR defaults & Maps key)
│   │   ├── currency.js                # Frontend INR formatting utilities
│   │   ├── dashboard.js               # Telemetry card & battery slider
│   │   ├── map.js                     # Leaflet / Google Maps integration
│   │   ├── nearestStation.js          # Nearest station discovery logic
│   │   └── recommendations.js         # Ranked cards & score breakdown modal
│   └── index.html                     # Single-page application shell
│
├── database/
│   ├── mongodb/                       # Optional Mongoose schemas (User, Station, Booking, Review)
│   ├── schema.sql                     # Optional MySQL/MariaDB/PostgreSQL schema
│   ├── seed.sql                       # Optional SQL seed data
│   └── README_DB.md                   # Database setup & migration guide
│
├── .gitignore                         # Excludes secrets, node_modules & runtime storage
├── package.json                       # Root convenience scripts
└── README.md                          # Project documentation
```

---

## ⚙️ Prerequisites

- **Node.js** `v18.0.0` or higher (`node -v`)
- **npm** (`npm -v`)
- *(Optional)* **Git** for version control and GitHub upload
- *(Optional)* **MySQL / MariaDB** or **MongoDB** if migrating away from the default zero-config JSON database

---

## 📥 Installation & Execution Steps

### 1. Clone the Repository
```bash
git clone https://github.com/<your-username>/ev-chargex.git
cd ev-chargex
```

### 2. Backend Setup
Install backend dependencies and configure environment variables:

```bash
cd backend
npm install
```

Copy the environment template and update values:
```bash
# Windows PowerShell
Copy-Item .env.example .env

# macOS / Linux / Git Bash
cp .env.example .env
```

Edit `backend/.env` with your local settings:
```env
PORT=5000
NODE_ENV=development
JWT_SECRET=replace_with_a_strong_random_secret_key
GOOGLE_MAPS_API_KEY=
USD_TO_INR_RATE=83.0
```

> **Security Note:** Never commit `backend/.env`, real API keys, passwords, or Firebase/service-account JSON credentials to GitHub. All sensitive files are ignored in `.gitignore`.

### 3. Frontend Setup
The frontend is built with **Vanilla HTML5, CSS3, and JavaScript** — **no separate build step or bundler is required**.

- When the backend starts, Express automatically serves `frontend/` at `http://localhost:5000`.
- Client-side defaults (INR currency symbol, exchange rate, and optional Google Maps key) live in `frontend/js/config.js`. If `GOOGLE_MAPS_API_KEY` is left empty, the app automatically uses **Leaflet.js + OpenStreetMap**.

### 4. Start the Application
From the **project root**:
```bash
npm start
```
Or from inside `backend/`:
```bash
npm start
```
For auto-reload during development:
```bash
npm run dev
```

### 5. Open in Browser
Navigate to:
```text
http://localhost:5000
```
API health check:
```text
http://localhost:5000/api/health
```

---

## 🗄️ Database Configuration

EV ChargeX supports **zero-config local persistence by default** and includes reference schemas for relational and NoSQL databases:

### Option A: Default JSON File Database (Active Out of the Box)
- Implemented in `backend/data/db.js`.
- On first startup, `backend/data/storage.json` is **automatically created and seeded** from `backend/data/seedData.js` and `backend/data/evModelsData.js` with users, stations, EV models, bookings, reviews, reports, corridor routes, and notifications.
- `backend/data/storage.json` is listed in `.gitignore` so personal accounts and local test mutations are never pushed to GitHub.

### Option B: MySQL / MariaDB (Optional Schema)
```bash
mysql -u root -p < database/schema.sql
mysql -u root -p < database/seed.sql
```
See [`database/README_DB.md`](database/README_DB.md) for table details.

### Option C: MongoDB / Mongoose (Optional Schemas)
Reference Mongoose models are provided in `database/mongodb/` (`UserSchema.js`, `StationSchema.js`, `BookingSchema.js`, `ReviewSchema.js`). See [`database/README_DB.md`](database/README_DB.md) for connection notes.

---

## 🔑 Default Demo Credentials

| Role | Email | Password | Access Level |
|---|---|---|---|
| **EV Driver** | `alex@example.com` | `admin123` | Dashboard, Map, EV Settings, Bookings, Reviews |
| **Administrator** | `admin@evcharge.com` | `admin123` | Full Platform + Admin Infrastructure Portal |

*(Demo passwords are only for local college/prototype evaluation — change them and set a strong `JWT_SECRET` before any public deployment.)*

---

## 🔌 REST API Reference

| Module | Method & Endpoint | Auth | Description |
|---|---|---|---|
| **Health** | `GET /api/health` | Public | Server status and version |
| **Config** | `GET /api/config` | Public | Currency config & optional Maps key |
| **Auth** | `POST /api/auth/register` | Public | Register a new driver account |
| | `POST /api/auth/login` | Public | Sign in and receive JWT token |
| | `POST /api/auth/forgot-password` | Public | Generate password reset code |
| | `POST /api/auth/reset-password` | Public | Reset password with verification code |
| | `GET /api/auth/me` | User | Get current authenticated profile |
| | `PUT /api/auth/profile` | User | Update driver profile & active EV |
| **Stations** | `GET /api/stations` | Public | List/filter charging stations |
| | `GET /api/stations/:id` | Public | Get station details & connectors |
| | `POST /api/stations` | Admin | Create charging station |
| | `PUT /api/stations/:id` | Admin | Update charging station |
| | `PUT /api/stations/:id/availability` | Admin | Adjust live available ports |
| | `DELETE /api/stations/:id` | Admin | Delete charging station |
| **Reviews** | `GET /api/stations/:id/reviews` | Public | List station reviews |
| | `GET /api/stations/:id/reviews/eligibility` | User | Check review eligibility |
| | `POST /api/stations/:id/reviews` | User | Submit station rating & review |
| **Recommendations** | `GET /api/recommendations` | Optional | Multi-factor station recommendations |
| | `GET /api/recommendations/station/:id` | Optional | Score breakdown for one station |
| **Vehicles** | `GET /api/vehicles` | Public | List/search EV model catalogue |
| | `GET /api/vehicles/categories` | Public | List EV categories & counts |
| | `GET /api/vehicles/brands` | Public | List EV brands (optional category filter) |
| | `GET /api/vehicles/connectors` | Public | List supported connector standards |
| | `GET /api/vehicles/:id` | Public | Get single EV model details |
| | `GET /api/vehicles/garage/my-vehicles` | User | Get driver's saved garage |
| | `POST /api/vehicles/garage/add` | User | Add EV to driver's garage |
| | `PUT /api/vehicles/garage/:vehicleId/activate` | User | Set active EV from garage |
| | `DELETE /api/vehicles/garage/:vehicleId` | User | Remove EV from garage |
| | `POST /api/vehicles` | Admin | Add EV model to catalogue |
| | `PUT /api/vehicles/:id` | Admin | Update EV model |
| | `DELETE /api/vehicles/:id` | Admin | Delete EV model |
| **Bookings** | `POST /api/bookings` | User | Create charging slot reservation |
| | `GET /api/bookings` | User | List driver booking history |
| | `GET /api/bookings/:id` | User | Get booking details |
| | `PUT /api/bookings/:id/status` | User | Update status (`Charging`, `Completed`, `Cancelled`) |
| **Reports** | `POST /api/reports` | User | Submit station fault report |
| | `GET /api/reports` | Admin | List all fault reports |
| | `PUT /api/reports/:id` | Admin | Update fault report status |
| | `DELETE /api/reports/:id` | Admin | Delete fault report |
| **Routes** | `GET /api/routes` | Public | List highway corridor routes |
| | `GET /api/routes/:id` | Public | Get corridor route details |
| | `POST /api/routes` | Admin | Create corridor route |
| | `PUT /api/routes/:id` | Admin | Update corridor route |
| | `DELETE /api/routes/:id` | Admin | Delete corridor route |
| **Notifications** | `GET /api/notifications` | User | List user notifications |
| | `PUT /api/notifications/:id/read` | User | Mark notification as read |
| | `DELETE /api/notifications` | User | Clear all notifications |
| **Admin** | `GET /api/admin/stats` | Admin | Platform KPIs & analytics |
| | `GET /api/admin/users` | Admin | Registered drivers directory |
| | `GET /api/admin/bookings` | Admin | Network-wide bookings oversight |
| | `GET /api/admin/reviews` | Admin | All reviews for moderation |
| | `DELETE /api/admin/reviews/:id` | Admin | Remove a review |
| | `GET/POST/PUT/DELETE /api/admin/vehicles` | Admin | Manage EV models catalogue |
| | `POST /api/admin/reset` | Admin | Reset local database to seed data |

---

## 🧪 Running Verification Tests

From the project root:
```bash
# Core EV system validation (distance, scoring, queue logic)
npm test

# EV model catalogue, custom EV entry & connector compatibility
node backend/scratch/test_ev_model_selection.js

# Nearest charging station & INR formatting
node backend/scratch/test_nearest_station.js
```

With the server running on `http://localhost:5000`:
```bash
node backend/scratch/test_admin_portal.js
node backend/scratch/test_enhancements.js
```

---

## 📤 Uploading to GitHub

Before pushing, make sure `backend/.env` and `backend/data/storage.json` are excluded by `.gitignore`:

```bash
git init
git add .
git status
git commit -m "Initial commit: EV ChargeX - Smart EV Charging Station Management System"
git branch -M main
git remote add origin https://github.com/<your-username>/<your-repo-name>.git
git push -u origin main
```

---

## 📄 License

ISC License — developed as **EV ChargeX – Smart EV Charging Station Management System**.
