// The Parse SDK calls require('crypto').randomUUID(), which React Native doesn't have.
// metro.config.js points 'crypto' here; expo-crypto supplies a native random UUID.
const { randomUUID } = require('expo-crypto');

module.exports = { randomUUID };
