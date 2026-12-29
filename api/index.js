// Vercel Serverless Function entrypoint for EV ChargeX Backend API
// Exports the Express app without executing any browser/DOM code.
const app = require('../backend/server');

module.exports = app;
