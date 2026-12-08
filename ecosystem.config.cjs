module.exports = {
  apps: [
    {
      name: "corporateworldnews-web",
      script: "node_modules/next/dist/bin/next",
      args: "start -p 3000",
      cwd: __dirname,
      instances: 1,
      exec_mode: "fork",
      max_memory_restart: "900M",
      env: {
        NODE_ENV: "production",
      },
      out_file: "./logs/web-out.log",
      error_file: "./logs/web-err.log",
      merge_logs: true,
      time: true,
    },
    {
      name: "corporateworldnews-worker",
      script: "node_modules/tsx/dist/cli.mjs",
      args: "src/worker.ts",
      cwd: __dirname,
      instances: 1,
      exec_mode: "fork",
      max_memory_restart: "450M",
      kill_timeout: 15000,
      env: {
        NODE_ENV: "production",
      },
      out_file: "./logs/worker-out.log",
      error_file: "./logs/worker-err.log",
      merge_logs: true,
      time: true,
    },
  ],
};
