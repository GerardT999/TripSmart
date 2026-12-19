// Extends app.json. Adds the Firebase file for Android push only once it exists,
// so builds keep working before Firebase is set up.
const fs = require('fs');
const path = require('path');

module.exports = ({ config }) => {
  const hasGoogleServices = fs.existsSync(path.join(__dirname, 'google-services.json'));
  return {
    ...config,
    android: {
      ...config.android,
      ...(hasGoogleServices ? { googleServicesFile: './google-services.json' } : {}),
    },
  };
};
