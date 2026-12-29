// Optional PM2 setup. Keep a single worker until concurrency testing is complete.
const service = {
  cwd: __dirname,
  env: { NODE_ENV: 'production' },
  instances: 1,
  exec_mode: 'fork',
  autorestart: true,
  exp_backoff_restart_delay: 1000,
  kill_timeout: 600000,
};

module.exports = {
  apps: [
    { ...service, name: 'admission-api', script: './dist/main.js' },
    { ...service, name: 'admission-worker', script: './dist/worker.js' },
  ],
};
