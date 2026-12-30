module.exports = {
  apps: [
    {
      name: "futsal",
      script: "app.js",
      node_args: "--expose-gc --max-old-space-size=384",
      instances: 1,
      exec_mode: "fork",
      watch: false,
      autorestart: true,
      max_restarts: 10,
      restart_delay: 3000,
      max_memory_restart: "450M",
      // Allow app.js SIGTERM handler time to run localStorage.flushAllSync().
      kill_timeout: 5000,
      env: {
        NODE_ENV: "production"
      }
    }
  ]
};
