/**
 * Signs Android release builds with your own upload key instead of the debug key.
 *
 * Gradle reads the key from environment variables at build time, so nothing secret is stored in the project:
 *   CS_UPLOAD_STORE_FILE      path to the .jks keystore
 *   CS_UPLOAD_STORE_PASSWORD  keystore password
 *   CS_UPLOAD_KEY_ALIAS       key alias
 *   CS_UPLOAD_KEY_PASSWORD    key password
 * Without them, release builds fall back to the debug key (fine for local testing, not for Play Store).
 */
const { withAppBuildGradle } = require('expo/config-plugins');

const SIGNING = `
        release {
            if (System.getenv('CS_UPLOAD_STORE_FILE')) {
                storeFile file(System.getenv('CS_UPLOAD_STORE_FILE'))
                storePassword System.getenv('CS_UPLOAD_STORE_PASSWORD')
                keyAlias System.getenv('CS_UPLOAD_KEY_ALIAS')
                keyPassword System.getenv('CS_UPLOAD_KEY_PASSWORD')
            } else {
                storeFile file('debug.keystore')
                storePassword 'android'
                keyAlias 'androiddebugkey'
                keyPassword 'android'
            }
        }`;

module.exports = function withReleaseSigning(config) {
  return withAppBuildGradle(config, (cfg) => {
    let src = cfg.modResults.contents;
    if (!src.includes("System.getenv('CS_UPLOAD_STORE_FILE')")) {
      // Add a "release" signing config next to the generated "debug" one.
      src = src.replace(/signingConfigs\s*\{/, (m) => `${m}${SIGNING}`);
      // Point the release build type at it (the template uses the debug key).
      src = src.replace(/(buildTypes\s*\{[\s\S]*?release\s*\{[\s\S]*?)signingConfig\s+signingConfigs\.debug/, '$1signingConfig signingConfigs.release');
    }
    cfg.modResults.contents = src;
    return cfg;
  });
};
