import http from 'node:http';
import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import { loadEnv } from './load-env.mjs';

const port = Number(process.env.PORT || 5001);
const host = '127.0.0.1';

function checkExistingApi() {
  return new Promise((resolve) => {
    const request = http.get({ host, port, path: '/api/health', timeout: 1200 }, (response) => {
      let body = '';
      response.setEncoding('utf8');
      response.on('data', (chunk) => { body += chunk; });
      response.on('end', () => {
        try {
          const payload = JSON.parse(body);
          resolve(response.statusCode === 200 && payload.success === true);
        } catch {
          resolve(false);
        }
      });
    });
    request.on('error', () => resolve(false));
    request.on('timeout', () => { request.destroy(); resolve(false); });
  });
}

const existingApi = await checkExistingApi();
if (existingApi) {
  console.log(`Fresh Fruit API is already running on ${host}:${port}; reusing it.`);
  process.exit(0);
}

// Máy mới: database còn trống và có db-snapshot/fresh-fruit.backup.gz thì tự nạp trước khi chạy server.
// Database đã có dữ liệu thì không bao giờ ghi đè.
async function restoreSnapshotIfEmpty() {
  loadEnv();
  const { readSnapshotFile, restoreSnapshot, isDatabaseEmpty, DEFAULT_SNAPSHOT_FILE } = await import('../src/modules/snapshot/snapshot.service.js');
  if (!existsSync(DEFAULT_SNAPSHOT_FILE)) {
    console.log('Không có db-snapshot/fresh-fruit.backup.gz, bỏ qua bước nạp dữ liệu (xem mục "Chuyển dữ liệu sang máy khác" trong README).');
    return;
  }
  const { default: mongoose } = await import('mongoose');
  const { connectDatabase } = await import('../src/config/database.js');
  try {
    const db = await connectDatabase();
    if (!(await isDatabaseEmpty(mongoose.connection.db))) {
      console.log(`Database ${db.name} đã có dữ liệu, không nạp snapshot.`);
      return;
    }
    const result = await restoreSnapshot(mongoose.connection.db, await readSnapshotFile(DEFAULT_SNAPSHOT_FILE));
    // Không đếm các document GridFS của ảnh (đã báo riêng số ảnh).
    const documents = Object.entries(result.collections).filter(([name]) => !name.startsWith('images.')).reduce((sum, [, count]) => sum + count, 0);
    console.log(`Database ${db.name} còn trống: đã nạp snapshot (${documents} document, ${result.images} ảnh).`);
  } catch (error) {
    console.error(`Không nạp được snapshot: ${error.message}`);
  } finally {
    await mongoose.disconnect();
  }
}

await restoreSnapshotIfEmpty();

const child = spawn(process.execPath, ['--watch', 'src/server.js'], {
  stdio: 'inherit',
  env: { ...process.env, NODE_ENV: process.env.NODE_ENV || 'development' }
});
child.on('exit', (code, signal) => {
  if (signal) process.kill(process.pid, signal);
  else process.exit(code ?? 1);
});

for (const signal of ['SIGINT', 'SIGTERM']) {
  process.once(signal, () => child.kill(signal));
}
