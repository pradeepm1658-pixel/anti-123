// VoltNex EV Charging Station Management - Client Configuration
// ==============================================================================
// 1. You can add your Google Maps API key directly below:
//    GOOGLE_MAPS_API_KEY: "AIzaSy..."
//
// 2. OR you can set it in the backend environment file:
//    backend/.env -> GOOGLE_MAPS_API_KEY=AIzaSy...
//
// The application will automatically check both locations.
// ==============================================================================

window.APP_CONFIG = {
  // Optional: Set only if deploying frontend and backend as SEPARATE Vercel projects.
  // Example: "https://your-ev-chargex-api.vercel.app/api"
  // Leave blank ("") for the default unified Vercel deployment (uses same-origin /api).
  API_BASE_URL: "",
  GOOGLE_MAPS_API_KEY: "",
  CURRENCY: {
    CODE: "INR",
    SYMBOL: "₹",
    USD_TO_INR_RATE: 83.0 // Central configurable USD to INR exchange rate
  }
};
