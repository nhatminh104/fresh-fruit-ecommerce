// Kết nối test tới MongoDB replica set thật, luôn trên database có hậu tố "-test".
// Không đọc MONGODB_URI để test không bao giờ xóa nhầm database dev.
const DEFAULT_TEST_URI = 'mongodb://127.0.0.1:27017/fresh-fruit-test?replicaSet=rs0';

export function testDatabaseUri(databaseName = 'fresh-fruit-test') {
  if (!/-test(-[\w-]+)?$/.test(databaseName)) {
    throw new Error(`Test database "${databaseName}" phải có hậu tố -test`);
  }
  const base = process.env.TEST_MONGODB_URI || DEFAULT_TEST_URI;
  const [beforeQuery, query] = base.split('?');
  const match = beforeQuery.match(/^(mongodb(?:\+srv)?:\/\/[^/]+)/);
  if (!match) throw new Error('TEST_MONGODB_URI không hợp lệ');
  return `${match[1]}/${databaseName}${query ? `?${query}` : ''}`;
}
