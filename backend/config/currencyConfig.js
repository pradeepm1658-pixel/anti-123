// Central Currency Configuration & Conversion Utility (Backend)
// ==============================================================================
// Configurable exchange rate and INR currency formatting for EV Charging System
// ==============================================================================

const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '..', '.env') });

const USD_TO_INR_RATE = parseFloat(process.env.USD_TO_INR_RATE) || 83.0;
const CURRENCY_SYMBOL = '₹';
const CURRENCY_CODE = 'INR';

/**
 * Converts a USD price or amount into Indian Rupees (INR)
 * @param {number} usdAmount
 * @returns {number} Converted INR amount rounded to 2 decimal places
 */
function convertUsdToInr(usdAmount) {
  if (usdAmount === undefined || usdAmount === null || isNaN(usdAmount)) return 0;
  return Math.round(Number(usdAmount) * USD_TO_INR_RATE * 100) / 100;
}

/**
 * Formats a numerical amount into Indian currency format (e.g. ₹150.00)
 * @param {number} amount
 * @param {number} decimals
 * @returns {string} Formatted INR currency string
 */
function formatInr(amount, decimals = 2) {
  if (amount === undefined || amount === null || isNaN(amount)) return `${CURRENCY_SYMBOL}0.00`;
  const num = Number(amount);
  try {
    return `${CURRENCY_SYMBOL}${num.toLocaleString('en-IN', {
      minimumFractionDigits: decimals,
      maximumFractionDigits: decimals
    })}`;
  } catch (e) {
    return `${CURRENCY_SYMBOL}${num.toFixed(decimals)}`;
  }
}

/**
 * Formats a charging price per kWh into INR standard format (e.g. ₹20.00/kWh)
 * @param {number} price
 * @param {number} decimals
 * @returns {string} Formatted tariff string
 */
function formatPricePerKWh(price, decimals = 2) {
  if (price === undefined || price === null || isNaN(price)) return `${CURRENCY_SYMBOL}0.00/kWh`;
  const num = Number(price);
  try {
    return `${CURRENCY_SYMBOL}${num.toLocaleString('en-IN', {
      minimumFractionDigits: decimals,
      maximumFractionDigits: decimals
    })}/kWh`;
  } catch (e) {
    return `${CURRENCY_SYMBOL}${num.toFixed(decimals)}/kWh`;
  }
}

module.exports = {
  USD_TO_INR_RATE,
  CURRENCY_SYMBOL,
  CURRENCY_CODE,
  convertUsdToInr,
  formatInr,
  formatPricePerKWh
};
