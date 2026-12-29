-- ====================================================================
-- EV Charging Station Management Seed Data
-- ====================================================================

USE ev_charging_system;

-- 1. Insert Users (Password: admin123)
INSERT INTO users (id, name, email, password_hash, role) VALUES
('usr_admin', 'System Administrator', 'admin@evcharge.com', '$2a$10$wNce8oH5G0hM8iK3GqJtve45R9sR4.eLomR/1LgH6Cj4c5tKjP0qy', 'admin'),
('usr_demo', 'Alex Mercer', 'alex@example.com', '$2a$10$wNce8oH5G0hM8iK3GqJtve45R9sR4.eLomR/1LgH6Cj4c5tKjP0qy', 'user');

-- 2. Insert Vehicles
INSERT INTO vehicles (id, user_id, model, brand, battery_capacity_kwh, max_charging_speed_kw, preferred_connector, efficiency_kwh_per_km, current_battery_percent, target_battery_percent) VALUES
('v_1', 'usr_demo', 'Tesla Model 3 Long Range', 'Tesla', 78.1, 250.0, 'CCS2', 0.150, 24, 85),
('v_ref_1', NULL, 'Tata Nexon EV Max', 'Tata', 40.5, 50.0, 'CCS2', 0.130, 50, 80),
('v_ref_2', NULL, 'MG ZS EV', 'MG', 50.3, 60.0, 'CCS2', 0.160, 45, 80),
('v_ref_3', NULL, 'Hyundai Ioniq 5', 'Hyundai', 72.6, 220.0, 'CCS2', 0.170, 30, 85),
('v_ref_4', NULL, 'Nissan Leaf e+', 'Nissan', 62.0, 70.0, 'CHAdeMO', 0.160, 40, 80);

-- 3. Insert Stations
INSERT INTO stations (id, name, location, city, latitude, longitude, total_ports, available_ports, charging_speed_kw, power_category, price_per_kwh, operating_status, operating_hours, rating, reviews_count, amenities) VALUES
('st_1', 'VoltNex Supercharge Hub', 'Tech Boulevard & 4th Avenue, Silicon Center', 'Metropolis', 12.9716, 77.5946, 8, 6, 180.0, 'Ultra-Fast DC', 23.24, 'Online', '24/7', 4.90, 238, '["EV Lounge", "Cafe Coffee Day", "Restrooms", "Free High-Speed Wi-Fi", "24/7 CCTV"]'),
('st_2', 'EcoCharge Rapid Station', 'Greenway Retail Park, Near Metro Terminal 2', 'Metropolis', 12.9850, 77.6050, 6, 4, 120.0, 'Fast DC', 19.92, 'Online', '06:00 AM - 11:00 PM', 4.70, 184, '["Starbucks Cafe", "Supermarket", "Wheelchair Accessible", "Restrooms"]'),
('st_3', 'AeroVolt High-Power Plaza', 'Airport Expressway, Mile Marker 14', 'Metropolis', 13.0350, 77.6200, 10, 7, 240.0, 'Hyper-Fast DC', 26.56, 'Online', '24/7', 4.95, 310, '["Diner & Food Court", "EV Diagnostic Bay", "Driver Lounge", "Restrooms", "ATM"]'),
('st_4', 'Zenith City Center EV Port', 'Grand Central Mall, Basement B2', 'Metropolis', 12.9550, 77.5800, 6, 1, 50.0, 'Fast DC', 18.26, 'Busy', '08:00 AM - 11:30 PM', 4.50, 142, '["Shopping Mall", "Cinema", "Food Court", "Valet Parking"]'),
('st_5', 'SunPower Solar EV Grid', 'Renewable Energy Park, South Bypass Rd', 'Metropolis', 12.9200, 77.6100, 4, 4, 60.0, 'Fast DC (Solar)', 15.77, 'Online', '07:00 AM - 09:00 PM', 4.80, 95, '["Solar Canopy", "Organic Juice Bar", "Park Bench", "Air Pump"]');

-- 4. Insert Connectors
INSERT INTO station_connectors (id, station_id, slot_label, connector_type, power_kw, status) VALUES
('conn_1_1', 'st_1', 'Slot 1', 'CCS2', 180.0, 'Available'),
('conn_1_2', 'st_1', 'Slot 2', 'CCS2', 180.0, 'Available'),
('conn_1_3', 'st_1', 'Slot 3', 'CCS2', 120.0, 'Occupied'),
('conn_1_4', 'st_1', 'Slot 4', 'CCS2', 120.0, 'Available'),
('conn_1_5', 'st_1', 'Slot 5', 'Type 2', 22.0, 'Available'),
('conn_1_6', 'st_1', 'Slot 6', 'Type 2', 22.0, 'Available'),
('conn_2_1', 'st_2', 'Slot 1', 'CCS2', 120.0, 'Available'),
('conn_2_2', 'st_2', 'Slot 2', 'CCS2', 120.0, 'Occupied'),
('conn_2_3', 'st_2', 'Slot 3', 'CCS2', 60.0, 'Available');

-- 5. Insert Sample Bookings
INSERT INTO bookings (id, user_id, station_id, connector_slot, connector_type, power_kw, booking_date, time_slot, battery_at_booking, target_battery, estimated_kwh, total_estimated_price, status, qr_token) VALUES
('BK-829104', 'usr_demo', 'st_1', 'Slot 1 (CCS2 - 180kW)', 'CCS2', 180.0, '2026-10-05', '11:00 AM - 11:45 AM', 24, 85, 47.60, 1106.39, 'Confirmed', 'EV-ST1-BK829104-VALID'),
('BK-716492', 'usr_demo', 'st_2', 'Slot 3 (CCS2 - 60kW)', 'CCS2', 60.0, '2026-10-02', '04:30 PM - 05:30 PM', 35, 80, 35.10, 698.86, 'Completed', 'EV-ST2-BK716492-VALID');
