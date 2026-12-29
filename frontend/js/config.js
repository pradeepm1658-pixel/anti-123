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
  GOOGLE_MAPS_API_KEY: "",
  CURRENCY: {
    CODE: "INR",
    SYMBOL: "₹",
    USD_TO_INR_RATE: 83.0 // Central configurable USD to INR exchange rate
  }
};
