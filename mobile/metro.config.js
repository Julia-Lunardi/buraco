// Sentry's Metro config: adds debug ids to the bundle so uploaded source maps match the
// build they came from. Otherwise the same as Expo's default config.
const { getSentryExpoConfig } = require('@sentry/react-native/metro');

module.exports = getSentryExpoConfig(__dirname);
