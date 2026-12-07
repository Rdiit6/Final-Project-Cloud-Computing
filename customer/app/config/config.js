// Database settings come from environment variables (set in the ECS task definition).
// No credentials are stored in this repository.
let config = {
  APP_DB_HOST: process.env.APP_DB_HOST,
  APP_DB_USER: process.env.APP_DB_USER,
  APP_DB_PASSWORD: process.env.APP_DB_PASSWORD,
  APP_DB_NAME: process.env.APP_DB_NAME || "COFFEE"
}

Object.keys(config).forEach(key => {
  if (config[key] === undefined) {
    console.log(`[WARNING] Environment variable '${key}' is not set. See README "Configuration".`)
  }
});

module.exports = config;
