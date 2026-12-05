// ตั้งค่า pm2 (ใช้ .cjs เพราะ package.json เป็น "type": "module")
// ใช้ instances: 1 แบบ fork เท่านั้น — socket.io หลาย process ต้องมี sticky session/adapter เพิ่ม
module.exports = {
  apps: [
    {
      name: 'cupcare',
      script: 'server.js',
      cwd: __dirname,
      instances: 1,
      exec_mode: 'fork',
      autorestart: true,
      max_memory_restart: '300M',
      time: true,
      env: { NODE_ENV: 'production' },
    },
  ],
};
