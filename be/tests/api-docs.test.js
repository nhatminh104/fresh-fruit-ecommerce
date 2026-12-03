import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import mongoose from 'mongoose';

process.env.JWT_SECRET = 'fresh-fruit-test-secret';
process.env.SEED_PASSWORD_SALT = 'fresh-fruit-test-salt';

const { default: app } = await import('../src/app.js');
import { openapiSpec } from '../src/docs/openapi.js';
import { testDatabaseUri } from './helpers/db.js';
import { startTestServer } from './helpers/http.js';

let api;
let origin;

before(async () => {
  await mongoose.connect(testDatabaseUri('fresh-fruit-test-api-docs'));
  api = await startTestServer(app);
  origin = api.base.replace(/\/api$/, '');
});

after(async () => {
  await api.close();
  await mongoose.connection.dropDatabase();
  await mongoose.disconnect();
});

test('Swagger UI và spec JSON được phục vụ; trang gốc chuyển tới /api/docs', async () => {
  const page = await fetch(`${origin}/api/docs/`);
  assert.equal(page.status, 200);
  assert.match(await page.text(), /swagger-ui/i);

  const spec = await api.request('GET', '/docs.json');
  assert.equal(spec.status, 200);
  assert.equal(spec.body.openapi, '3.0.3');

  const root = await fetch(`${origin}/`, { redirect: 'manual' });
  assert.equal(root.status, 302);
  assert.equal(root.headers.get('location'), '/api/docs');
});

test('mọi endpoint trong spec đều là route có thật của API', async () => {
  const fakeId = new mongoose.Types.ObjectId().toString();
  const missing = [];
  for (const [path, methods] of Object.entries(openapiSpec.paths)) {
    for (const method of Object.keys(methods)) {
      const url = path.replace(/\{[^}]+\}/g, fakeId);
      // Không gửi token: route có thật trả 401/400/404 nghiệp vụ, route không tồn tại trả "Không tìm thấy đường dẫn".
      const response = await api.request(method.toUpperCase(), url, { body: ['post', 'patch'].includes(method) ? {} : undefined });
      if (String(response.body?.message || '').startsWith('Không tìm thấy đường dẫn')) missing.push(`${method.toUpperCase()} ${path}`);
    }
  }
  assert.deepEqual(missing, [], 'spec mô tả route không tồn tại');
});
