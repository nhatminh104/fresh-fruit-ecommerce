import dotenv from 'dotenv';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

// Đọc .env giống src/server.js: ưu tiên .env ở root, sau đó be/.env.
export function loadEnv() {
  const beDirectory = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
  dotenv.config({ path: path.resolve(beDirectory, '..', '.env') });
  dotenv.config({ path: path.join(beDirectory, '.env') });
}
