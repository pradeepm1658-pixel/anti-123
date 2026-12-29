// API Client for EV Charging Management & Smart Recommendation System

const API_BASE = (function() {
  const configured = window.APP_CONFIG && typeof window.APP_CONFIG.API_BASE_URL === 'string'
    ? window.APP_CONFIG.API_BASE_URL.trim()
    : '';
  if (configured) {
    return configured.replace(/\/$/, '');
  }
  const origin = window.location.origin || '';
  if (origin.includes(':5000')) {
    return `${origin}/api`;
  }
  if (origin.includes('localhost') || origin.includes('127.0.0.1')) {
    return 'http://localhost:5000/api';
  }
  return '/api';
})();
window.API_BASE = API_BASE;

class ApiClient {
  constructor() {
    this.token = localStorage.getItem('ev_token') || null;
  }

  setToken(token) {
    this.token = token;
    if (token) {
      localStorage.setItem('ev_token', token);
    } else {
      localStorage.removeItem('ev_token');
    }
  }

  async request(endpoint, options = {}) {
    const url = `${API_BASE}${endpoint}`;
    const headers = {
      'Content-Type': 'application/json',
      ...(options.headers || {})
    };

    if (this.token) {
      headers['Authorization'] = `Bearer ${this.token}`;
    }

    try {
      const response = await fetch(url, {
        ...options,
        headers
      });

      const contentType = response.headers.get('content-type') || '';
      const data = contentType.includes('application/json')
        ? await response.json()
        : { message: `Server returned non-JSON response (${response.status})` };

      if (!response.ok) {
        throw new Error(data.message || `Request failed with status ${response.status}`);
      }

      return data;
    } catch (err) {
      console.error(`API Error on [${options.method || 'GET'}] ${endpoint}:`, err);
      showToast(err.message, 'error');
      throw err;
    }
  }

  // --- Auth Endpoints ---
  async login(email, password, role) {
    const body = { email, password };
    if (role) body.role = role;
    const res = await this.request('/auth/login', {
      method: 'POST',
      body: JSON.stringify(body)
    });
    if (res.token) this.setToken(res.token);
    return res;
  }

  async register(userData) {
    const res = await this.request('/auth/register', {
      method: 'POST',
      body: JSON.stringify(userData)
    });
    if (res.token) this.setToken(res.token);
    return res;
  }

  async forgotPassword(email) {
    return this.request('/auth/forgot-password', {
      method: 'POST',
      body: JSON.stringify({ email })
    });
  }

  async resetPassword(resetData) {
    return this.request('/auth/reset-password', {
      method: 'POST',
      body: JSON.stringify(resetData)
    });
  }

  async getMe() {
    return this.request('/auth/me');
  }

  async updateProfile(profileData) {
    return this.request('/auth/profile', {
      method: 'PUT',
      body: JSON.stringify(profileData)
    });
  }

  // --- Stations ---
  async getStations(params = {}) {
    const qs = new URLSearchParams(params).toString();
    return this.request(`/stations${qs ? '?' + qs : ''}`);
  }

  async getStationById(id) {
    return this.request(`/stations/${id}`);
  }

  async createStation(stationData) {
    return this.request('/stations', {
      method: 'POST',
      body: JSON.stringify(stationData)
    });
  }

  async updateStation(id, stationData) {
    return this.request(`/stations/${id}`, {
      method: 'PUT',
      body: JSON.stringify(stationData)
    });
  }

  async updateStationAvailability(id, updateData) {
    return this.request(`/stations/${id}/availability`, {
      method: 'PUT',
      body: JSON.stringify(updateData)
    });
  }

  async deleteStation(id) {
    return this.request(`/stations/${id}`, {
      method: 'DELETE'
    });
  }

  // --- Recommendations ---
  async getRecommendations(params = {}) {
    const qs = new URLSearchParams(params).toString();
    return this.request(`/recommendations${qs ? '?' + qs : ''}`);
  }

  async getStationScore(id, params = {}) {
    const qs = new URLSearchParams(params).toString();
    return this.request(`/recommendations/station/${id}${qs ? '?' + qs : ''}`);
  }

  // --- Reviews & Ratings ---
  async getStationReviews(stationId) {
    return this.request(`/stations/${stationId}/reviews`);
  }

  async checkReviewEligibility(stationId) {
    return this.request(`/stations/${stationId}/reviews/eligibility`);
  }

  async createStationReview(stationId, reviewData) {
    return this.request(`/stations/${stationId}/reviews`, {
      method: 'POST',
      body: JSON.stringify(reviewData)
    });
  }

  async getAdminReviews() {
    return this.request('/admin/reviews');
  }

  async deleteReview(reviewId) {
    return this.request(`/admin/reviews/${reviewId}`, {
      method: 'DELETE'
    });
  }

  // --- Bookings ---
  async createBooking(bookingData) {
    return this.request('/bookings', {
      method: 'POST',
      body: JSON.stringify(bookingData)
    });
  }

  async getUserBookings() {
    return this.request('/bookings');
  }

  async updateBookingStatus(id, status) {
    return this.request(`/bookings/${id}/status`, {
      method: 'PUT',
      body: JSON.stringify({ status })
    });
  }

  // --- Station Reports & Issues ---
  async createReport(reportData) {
    return this.request('/reports', {
      method: 'POST',
      body: JSON.stringify(reportData)
    });
  }

  async getReports() {
    return this.request('/reports');
  }

  async updateReportStatus(id, updateData) {
    return this.request(`/reports/${id}`, {
      method: 'PUT',
      body: JSON.stringify(updateData)
    });
  }

  async deleteReport(id) {
    return this.request(`/reports/${id}`, {
      method: 'DELETE'
    });
  }

  // --- Corridor Routes ---
  async getRoutes() {
    return this.request('/routes');
  }

  async createRoute(routeData) {
    return this.request('/routes', {
      method: 'POST',
      body: JSON.stringify(routeData)
    });
  }

  async updateRoute(id, routeData) {
    return this.request(`/routes/${id}`, {
      method: 'PUT',
      body: JSON.stringify(routeData)
    });
  }

  async deleteRoute(id) {
    return this.request(`/routes/${id}`, {
      method: 'DELETE'
    });
  }

  // --- Notifications ---
  async getNotifications() {
    return this.request('/notifications');
  }

  async markNotificationRead(id) {
    return this.request(`/notifications/${id}/read`, {
      method: 'PUT'
    });
  }

  async clearNotifications() {
    return this.request('/notifications', {
      method: 'DELETE'
    });
  }

  // --- Admin ---
  async getAdminStats() {
    return this.request('/admin/stats');
  }

  async getAdminUsers() {
    return this.request('/admin/users');
  }

  async getAdminBookings() {
    return this.request('/admin/bookings');
  }

  async resetDatabase() {
    return this.request('/admin/reset', { method: 'POST' });
  }

  // --- Vehicles & EV Catalogue ---
  async getVehicles(params = {}) {
    const qs = new URLSearchParams(params).toString();
    return this.request('/vehicles' + (qs ? `?${qs}` : ''));
  }

  async getVehicleCategories() {
    return this.request('/vehicles/categories');
  }

  async getVehicleBrands(category = '') {
    const qs = category ? `?category=${encodeURIComponent(category)}` : '';
    return this.request(`/vehicles/brands${qs}`);
  }

  async getVehicleConnectors() {
    return this.request('/vehicles/connectors');
  }

  async createVehicle(data) {
    return this.request('/vehicles', {
      method: 'POST',
      body: JSON.stringify(data)
    });
  }

  async updateVehicle(id, data) {
    return this.request(`/vehicles/${id}`, {
      method: 'PUT',
      body: JSON.stringify(data)
    });
  }

  async deleteVehicle(id) {
    return this.request(`/vehicles/${id}`, {
      method: 'DELETE'
    });
  }

  async getUserGarage() {
    return this.request('/vehicles/garage/my-vehicles');
  }

  async addUserGarageVehicle(data) {
    return this.request('/vehicles/garage/add', {
      method: 'POST',
      body: JSON.stringify(data)
    });
  }

  async setActiveGarageVehicle(vehicleId) {
    return this.request(`/vehicles/garage/${vehicleId}/activate`, {
      method: 'PUT'
    });
  }

  async removeUserGarageVehicle(vehicleId) {
    return this.request(`/vehicles/garage/${vehicleId}`, {
      method: 'DELETE'
    });
  }

  // --- App Configuration ---
  async getConfig() {
    try {
      const res = await this.request('/config');
      if (res && res.currency && window.syncCurrencyConfig) {
        window.syncCurrencyConfig(res.currency);
      }
      return res;
    } catch (e) {
      return { success: false, googleMapsApiKey: '' };
    }
  }
}

// Global Toast Notification Helper
function showToast(message, type = 'info') {
  let container = document.getElementById('toastContainer');
  if (!container) {
    container = document.createElement('div');
    container.id = 'toastContainer';
    container.className = 'toast-container';
    document.body.appendChild(container);
  }

  const toast = document.createElement('div');
  toast.className = `toast ${type}`;
  
  const icon = type === 'success' ? '⚡' : type === 'error' ? '⚠️' : 'ℹ️';
  toast.innerHTML = `<span>${icon}</span> <span>${message}</span>`;
  container.appendChild(toast);

  setTimeout(() => {
    toast.style.opacity = '0';
    toast.style.transform = 'translateX(100%)';
    toast.style.transition = 'all 0.3s ease';
    setTimeout(() => toast.remove(), 300);
  }, 3500);
}

const api = new ApiClient();
window.api = api;
window.showToast = showToast;
