const crypto = require('crypto');
const Link = require('../models/Link');

// URL-safe base62 alphabet (no lookalike-sensitive stripping needed here).
const ALPHABET = 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';

// Only letters, numbers, hyphen and underscore are allowed in a custom alias.
const ALIAS_PATTERN = /^[a-zA-Z0-9_-]+$/;

// Aliases that would collide with an application/API path are not allowed.
const RESERVED_ALIASES = new Set([
  'api',
  'admin',
  'health',
  'login',
  'register',
  'logout',
  'dashboard',
  'links',
  'campaigns',
  'analytics',
  'settings',
  'convert',
  'auth',
]);

/** Generate a random base62 string of the given length. */
function randomCode(length = 6) {
  const bytes = crypto.randomBytes(length);
  let code = '';
  for (let i = 0; i < length; i += 1) {
    code += ALPHABET[bytes[i] % ALPHABET.length];
  }
  return code;
}

/**
 * Generate a short code that is guaranteed not to collide with an existing one.
 * Length grows if we somehow keep colliding, so it never loops forever.
 */
async function generateUniqueShortCode() {
  let length = 6;
  for (let attempt = 0; attempt < 10; attempt += 1) {
    const code = randomCode(length);
    // eslint-disable-next-line no-await-in-loop
    const exists = await Link.exists({ shortCode: code });
    if (!exists) return code;
    if (attempt % 3 === 2) length += 1; // widen the space if collisions persist
  }
  // Extremely unlikely fallback.
  return randomCode(12);
}

/** Validate an alias string: allowed characters and sensible length. */
function isValidAlias(alias) {
  return (
    typeof alias === 'string' &&
    alias.length >= 3 &&
    alias.length <= 40 &&
    ALIAS_PATTERN.test(alias)
  );
}

/** True if the alias would collide with a reserved application/API path. */
function isReservedAlias(alias) {
  return RESERVED_ALIASES.has(String(alias).toLowerCase());
}

module.exports = {
  randomCode,
  generateUniqueShortCode,
  isValidAlias,
  isReservedAlias,
  ALIAS_PATTERN,
};
