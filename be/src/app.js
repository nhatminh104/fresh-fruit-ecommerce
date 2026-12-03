import express from 'express';
import cors from 'cors';
import routes from './routes/index.js';
import { notFound } from './middlewares/notFound.js';
import { errorHandler } from './middlewares/errorHandler.js';
const app = express();

// Query string chỉ gồm chuỗi (không có object lồng nhau kiểu ?search[$ne]=x).
app.set('query parser', 'simple');

// Sau reverse proxy: TRUST_PROXY=1 (số proxy phía trước) hoặc giá trị Express hỗ trợ như "loopback".
const trustProxy = process.env.TRUST_PROXY?.trim();
if (trustProxy && trustProxy !== 'false') {
  app.set('trust proxy', /^\d+$/.test(trustProxy) ? Number(trustProxy) : trustProxy === 'true' ? true : trustProxy);
}
const allowedOrigins = String(process.env.CLIENT_URL || 'http://localhost:5173')
  .split(',')
  .map((origin) => origin.trim())
  .filter(Boolean);
app.use(cors({ origin: allowedOrigins.length === 1 ? allowedOrigins[0] : (origin, callback) => callback(null, !origin || allowedOrigins.includes(origin)) }));
app.use(express.json({ limit: '1mb' }));
app.use('/api', routes);
app.use(notFound); app.use(errorHandler);
export default app;
