'use strict';

const fs = require('fs');
const path = require('path');
const logger = require('../utils/logger');

const localesDir = path.join(__dirname, '..', 'locales');

// Cache for loaded locales
const localeCache = {};

/**
 * Load a locale file
 * @param {string} lang - Language code
 * @returns {Object} Locale messages
 */
function loadLocale(lang) {
  if (localeCache[lang]) {
    return localeCache[lang];
  }

  const filePath = path.join(localesDir, `${lang}.json`);

  try {
    if (fs.existsSync(filePath)) {
      const content = fs.readFileSync(filePath, 'utf-8');
      localeCache[lang] = JSON.parse(content);
      return localeCache[lang];
    }
  } catch (error) {
    logger.error(`Failed to load locale ${lang}:`, error.message);
  }

  // Fallback to English
  if (lang !== 'en') {
    return loadLocale('en');
  }

  return {};
}

/**
 * Get a localized message
 * @param {string} lang - Language code (uz, ru, uz-Cyrl, en)
 * @param {string} key - Message key (e.g. 'otp.message')
 * @param {Object} [params={}] - Parameters to interpolate ({code}, {name}, etc.)
 * @returns {string} Localized string
 */
function getMessage(lang, key, params = {}) {
  const supportedLangs = ['uz', 'ru', 'uz-Cyrl', 'en'];
  const resolvedLang = supportedLangs.includes(lang) ? lang : 'uz';

  const locale = loadLocale(resolvedLang);
  let message = locale[key];

  if (!message) {
    // Try English fallback
    const enLocale = loadLocale('en');
    message = enLocale[key];
  }

  if (!message) {
    logger.warn(`Missing locale key: ${key} for lang: ${lang}`);
    return key;
  }

  // Interpolate parameters: {code} -> actual value
  return message.replace(/\{(\w+)\}/g, (match, paramKey) => {
    return params[paramKey] !== undefined ? params[paramKey] : match;
  });
}

/**
 * Get all messages for a language (for bulk use)
 * @param {string} lang
 * @returns {Object}
 */
function getAllMessages(lang) {
  const supportedLangs = ['uz', 'ru', 'uz-Cyrl', 'en'];
  const resolvedLang = supportedLangs.includes(lang) ? lang : 'uz';
  return loadLocale(resolvedLang);
}

// Preload all locales on startup
function preloadLocales() {
  const langs = ['uz', 'ru', 'uz-Cyrl', 'en'];
  langs.forEach((lang) => {
    loadLocale(lang);
    logger.debug(`Preloaded locale: ${lang}`);
  });
}

module.exports = {
  getMessage,
  getAllMessages,
  preloadLocales,
};
