module.exports = {
  apps: [
    {
      name: "cobb-backend",
      script: "server.js",
      watch: false,
      max_memory_restart: "500M",
      ignore_watch: [
        "node_modules",
        "*.log",
        "*.txt",
        "*.json",
        ".wwebjs_auth",
        "sent_bills.txt",
        "sent_eod_date.txt",
        "automation_dispatches.json",
        "automation_engine.log",
        "customer_numbers.txt"
      ],
      env: {
        NODE_ENV: "production"
      }
    },
    // Disabled to prevent ERR_NGROK_108 crash-loop on shared ngrok account.
    // Re-enable with a dedicated authtoken/domain if remote ngrok access is needed.
    // {
    //   name: "cobb-ngrok",
    //   script: "auto_ngrok.js",
    //   watch: false,
    //   env: {
    //     NODE_ENV: "production"
    //   }
    // },
    {
      name: "cobb-sync",
      script: "cloud_sync.js",
      watch: false,
      env: {
        NODE_ENV: "production"
      }
    },
    {
      name: "cobb-updater",
      script: "auto_updater.js",
      watch: false,
      max_memory_restart: "150M",
      env: {
        NODE_ENV: "production"
      }
    }
  ]
};
