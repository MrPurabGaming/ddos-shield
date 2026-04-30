module.exports = {
  apps: [{
    name: 'ddos-shield-backend',
    script: './src/realtime/server.js',
    instances: 'max',
    exec_mode: 'cluster',
    env: {
      NODE_ENV: 'production',
    },
    env_production: {
      NODE_ENV: 'production',
    },
    env_development: {
      NODE_ENV: 'development',
    },
    log_date_format: 'YYYY-MM-DD HH:mm:ss Z',
    error_file: './logs/err.log',
    out_file: './logs/out.log',
    log_file: './logs/combined.log',
    merge_logs: true,
    max_memory_restart: '512M',
    restart_delay: 3000,
    max_restarts: 5,
    min_uptime: '10s',
    watch: false,
    ignore_watch: ['node_modules', 'logs', 'data'],
    kill_timeout: 5000,
    listen_timeout: 10000,
    node_args: '--max-old-space-size=512',
    shutdown_with_message: true,
    wait_ready: true,
  }],
};
