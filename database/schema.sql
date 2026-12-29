-- ====================================================================
-- EV Charging Station Management & Smart Recommendation System Schema
-- Dialect: MySQL 8.0+ / MariaDB / PostgreSQL compatible
-- ====================================================================

CREATE DATABASE IF NOT EXISTS ev_charging_system CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE ev_charging_system;

-- 1. USERS TABLE
CREATE TABLE IF NOT EXISTS users (
    id VARCHAR(64) PRIMARY KEY,
    name VARCHAR(120) NOT NULL,
    email VARCHAR(160) NOT NULL UNIQUE,
    password_hash VARCHAR(255) NOT NULL,
    role ENUM('user', 'admin') DEFAULT 'user',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    INDEX idx_user_email (email),
    INDEX idx_user_role (role)
) ENGINE=InnoDB;

-- 2. EV VEHICLES TABLE
CREATE TABLE IF NOT EXISTS vehicles (
    id VARCHAR(64) PRIMARY KEY,
    user_id VARCHAR(64) NULL,
    model VARCHAR(120) NOT NULL,
    brand VARCHAR(80) NOT NULL,
    battery_capacity_kwh DECIMAL(5, 2) NOT NULL,
    max_charging_speed_kw DECIMAL(5, 2) NOT NULL,
    preferred_connector ENUM('CCS2', 'Type 2', 'CHAdeMO', 'GB/T', 'Tesla') NOT NULL,
    efficiency_kwh_per_km DECIMAL(4, 3) DEFAULT 0.160,
    current_battery_percent INT DEFAULT 50,
    target_battery_percent INT DEFAULT 85,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    INDEX idx_vehicle_user (user_id)
) ENGINE=InnoDB;

-- 3. CHARGING STATIONS TABLE
CREATE TABLE IF NOT EXISTS stations (
    id VARCHAR(64) PRIMARY KEY,
    name VARCHAR(150) NOT NULL,
    location VARCHAR(255) NOT NULL,
    city VARCHAR(100) NOT NULL,
    latitude DECIMAL(10, 8) NOT NULL,
    longitude DECIMAL(11, 8) NOT NULL,
    total_ports INT NOT NULL DEFAULT 4,
    available_ports INT NOT NULL DEFAULT 4,
    charging_speed_kw DECIMAL(5, 2) NOT NULL DEFAULT 50.0,
    power_category VARCHAR(50) DEFAULT 'Fast DC',
    price_per_kwh DECIMAL(7, 2) NOT NULL DEFAULT 20.75,
    operating_status ENUM('Online', 'Busy', 'Maintenance') DEFAULT 'Online',
    operating_hours VARCHAR(80) DEFAULT '24/7',
    rating DECIMAL(3, 2) DEFAULT 4.5,
    reviews_count INT DEFAULT 0,
    amenities JSON NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    INDEX idx_station_status (operating_status),
    INDEX idx_station_coords (latitude, longitude)
) ENGINE=InnoDB;

-- 4. CHARGERS / CONNECTORS TABLE
CREATE TABLE IF NOT EXISTS station_connectors (
    id VARCHAR(64) PRIMARY KEY,
    station_id VARCHAR(64) NOT NULL,
    slot_label VARCHAR(30) NOT NULL,
    connector_type ENUM('CCS2', 'Type 2', 'CHAdeMO', 'GB/T', 'Tesla') NOT NULL,
    power_kw DECIMAL(5, 2) NOT NULL,
    status ENUM('Available', 'Occupied', 'Maintenance') DEFAULT 'Available',
    FOREIGN KEY (station_id) REFERENCES stations(id) ON DELETE CASCADE,
    INDEX idx_connector_station (station_id),
    INDEX idx_connector_type (connector_type),
    INDEX idx_connector_status (status)
) ENGINE=InnoDB;

-- 5. BOOKINGS / RESERVATIONS TABLE
CREATE TABLE IF NOT EXISTS bookings (
    id VARCHAR(64) PRIMARY KEY,
    user_id VARCHAR(64) NOT NULL,
    station_id VARCHAR(64) NOT NULL,
    connector_slot VARCHAR(50) NOT NULL,
    connector_type VARCHAR(30) NOT NULL,
    power_kw DECIMAL(5, 2) NOT NULL,
    booking_date DATE NOT NULL,
    time_slot VARCHAR(50) NOT NULL,
    battery_at_booking INT NOT NULL,
    target_battery INT NOT NULL,
    estimated_kwh DECIMAL(5, 2) NOT NULL,
    total_estimated_price DECIMAL(7, 2) NOT NULL,
    status ENUM('Confirmed', 'Charging', 'Completed', 'Cancelled') DEFAULT 'Confirmed',
    qr_token VARCHAR(128) NOT NULL UNIQUE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    FOREIGN KEY (station_id) REFERENCES stations(id) ON DELETE CASCADE,
    INDEX idx_booking_user (user_id),
    INDEX idx_booking_station (station_id),
    INDEX idx_booking_date (booking_date),
    INDEX idx_booking_status (status)
) ENGINE=InnoDB;

-- 6. RECOMMENDATIONS LOG TABLE (For analytics and model evaluation)
CREATE TABLE IF NOT EXISTS recommendation_logs (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    user_id VARCHAR(64) NULL,
    user_battery_percent INT NOT NULL,
    target_battery_percent INT NOT NULL,
    user_lat DECIMAL(10, 8) NOT NULL,
    user_lng DECIMAL(11, 8) NOT NULL,
    recommended_station_id VARCHAR(64) NOT NULL,
    distance_score DECIMAL(5, 2) NOT NULL,
    availability_score DECIMAL(5, 2) NOT NULL,
    speed_score DECIMAL(5, 2) NOT NULL,
    preference_score DECIMAL(5, 2) NOT NULL,
    total_score DECIMAL(5, 2) NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (recommended_station_id) REFERENCES stations(id) ON DELETE CASCADE,
    INDEX idx_rec_station (recommended_station_id)
) ENGINE=InnoDB;

-- 7. REVIEWS & RATINGS TABLE
CREATE TABLE IF NOT EXISTS station_reviews (
    id VARCHAR(64) PRIMARY KEY,
    station_id VARCHAR(64) NOT NULL,
    user_id VARCHAR(64) NOT NULL,
    user_name VARCHAR(120) NOT NULL,
    booking_id VARCHAR(64) NOT NULL,
    rating TINYINT NOT NULL CHECK (rating >= 1 AND rating <= 5),
    comment TEXT NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (station_id) REFERENCES stations(id) ON DELETE CASCADE,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    FOREIGN KEY (booking_id) REFERENCES bookings(id) ON DELETE CASCADE,
    UNIQUE KEY uq_review_booking (booking_id),
    INDEX idx_review_station (station_id),
    INDEX idx_review_user (user_id)
) ENGINE=InnoDB;

