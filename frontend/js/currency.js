// Central Currency Utility Module for VoltNex
// ==============================================================================
// Handles INR currency formatting, conversion rates, and tariff display
// ==============================================================================

(function(window) {
  'use strict';

  function getCurrencyConfig() {
    return (window.APP_CONFIG && window.APP_CONFIG.CURRENCY) ? window.APP_CONFIG.CURRENCY : {
      CODE: 'INR',
      SYMBOL: '₹',
      USD_TO_INR_RATE: 83.0
    };
  }

  function getCurrencySymbol() {
    return getCurrencyConfig().SYMBOL || '₹';
  }

  function getUsdToInrRate() {
    return getCurrencyConfig().USD_TO_INR_RATE || 83.0;
  }

  function convertUsdToInr(usdAmount) {
    if (usdAmount === undefined || usdAmount === null || isNaN(usdAmount)) return 0;
    return Math.round(Number(usdAmount) * getUsdToInrRate() * 100) / 100;
  }

  /**
   * Formats an amount with Indian currency standard (e.g. ₹150.00)
   * @param {number|string} amount
   * @param {number} decimals
   * @returns {string}
   */
  function formatCurrency(amount, decimals = 2) {
    if (amount === undefined || amount === null || isNaN(amount)) {
      return `${getCurrencySymbol()}0.00`;
    }
    const num = Number(amount);
    try {
      return `${getCurrencySymbol()}${num.toLocaleString('en-IN', {
        minimumFractionDigits: decimals,
        maximumFractionDigits: decimals
      })}`;
    } catch (e) {
      return `${getCurrencySymbol()}${num.toFixed(decimals)}`;
    }
  }

  /**
   * Formats a tariff per kWh into proper INR format (e.g. ₹20.00/kWh)
   * @param {number|string} price
   * @param {number} decimals
   * @returns {string}
   */
  function formatPricePerKWh(price, decimals = 2) {
    if (price === undefined || price === null || isNaN(price)) {
      return `${getCurrencySymbol()}0.00/kWh`;
    }
    const num = Number(price);
    try {
      return `${getCurrencySymbol()}${num.toLocaleString('en-IN', {
        minimumFractionDigits: decimals,
        maximumFractionDigits: decimals
      })}/kWh`;
    } catch (e) {
      return `${getCurrencySymbol()}${num.toFixed(decimals)}/kWh`;
    }
  }

  /**
   * Formats a tariff per kWh with spacing for specific cards/popups (e.g. ₹20.00 / kWh)
   * @param {number|string} price
   * @param {number} decimals
   * @returns {string}
   */
  function formatPricePerKWhSpaced(price, decimals = 2) {
    if (price === undefined || price === null || isNaN(price)) {
      return `${getCurrencySymbol()}0.00 / kWh`;
    }
    const num = Number(price);
    try {
      return `${getCurrencySymbol()}${num.toLocaleString('en-IN', {
        minimumFractionDigits: decimals,
        maximumFractionDigits: decimals
      })} / kWh`;
    } catch (e) {
      return `${getCurrencySymbol()}${num.toFixed(decimals)} / kWh`;
    }
  }

  /**
   * Syncs configuration received from backend /api/config
   * @param {object} cfg
   */
  function syncCurrencyConfig(cfg) {
    if (!cfg) return;
    if (!window.APP_CONFIG) window.APP_CONFIG = {};
    if (!window.APP_CONFIG.CURRENCY) window.APP_CONFIG.CURRENCY = {};

    if (cfg.symbol) window.APP_CONFIG.CURRENCY.SYMBOL = cfg.symbol;
    if (cfg.code) window.APP_CONFIG.CURRENCY.CODE = cfg.code;
    if (cfg.usdToInrRate) window.APP_CONFIG.CURRENCY.USD_TO_INR_RATE = parseFloat(cfg.usdToInrRate);
  }

  // Export globally
  window.getCurrencySymbol = getCurrencySymbol;
  window.getUsdToInrRate = getUsdToInrRate;
  window.convertUsdToInr = convertUsdToInr;
  window.formatCurrency = formatCurrency;
  window.formatPricePerKWh = formatPricePerKWh;
  window.formatPricePerKWhSpaced = formatPricePerKWhSpaced;
  window.syncCurrencyConfig = syncCurrencyConfig;

})(window);
