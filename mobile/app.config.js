// Adds Firebase (push notifications) when mobile/google-services.json is present.
// That file only holds the public Firebase app settings that ship inside every APK anyway; the secret
// service account key stays on the website (Admin → Push Notifications) and never goes in this repo.
const fs = require('fs');
const path = require('path');

module.exports = ({ config }) => {
  const file = path.join(__dirname, 'google-services.json');
  if (fs.existsSync(file)) {
    config.android = { ...config.android, googleServicesFile: './google-services.json' };
  }
  return config;
};
