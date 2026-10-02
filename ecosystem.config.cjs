// PM2 "cluster mode": several copies of the site share port 3000, so all CPU cores are used
// (a single Node.js process uses one core). Start with:  pm2 start ecosystem.config.cjs
// Copies: one per CPU core, at most 4 (WEB_INSTANCES in the environment overrides it). Each copy has
// its own database pool (DB_POOL_SIZE, default 20): copies × pool must stay under MySQL's
// max_connections (151 by default). The site reads .env itself (next start).
const os = require('node:os');

const cores = os.cpus().length || 1;
const instances = Number(process.env.WEB_INSTANCES) || Math.min(cores, 4);

module.exports = {
  apps: [
    {
      name: 'guessletters',
      cwd: __dirname,
      script: 'node_modules/next/dist/bin/next',
      args: 'start -H 127.0.0.1 -p 3000',
      exec_mode: 'cluster',
      instances,
      env: { NODE_ENV: 'production', PORT: '3000' },
      max_memory_restart: '800M',
      kill_timeout: 8000,
      time: true,
    },
  ],
};
