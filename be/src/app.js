import express from 'express';
import cors from 'cors';
import swaggerUi from 'swagger-ui-express';
import { openapiSpec } from './docs/openapi.js';
import routes from './routes/index.js';
import { notFound } from './middlewares/notFound.js';
import { errorHandler } from './middlewares/errorHandler.js';
import { UPLOAD_URL_PREFIX, uploadDir } from './config/uploads.js';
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
// Swagger UI để thử API trên trình duyệt: bật mặc định, tắt khi NODE_ENV=production trừ khi API_DOCS=true.
if (process.env.NODE_ENV !== 'production' || process.env.API_DOCS === 'true') {
  app.get('/api/docs.json', (req, res) => res.json(openapiSpec));
  app.use('/api/docs', swaggerUi.serve, swaggerUi.setup(openapiSpec, { customSiteTitle: 'Fresh Fruit API', swaggerOptions: { persistAuthorization: true } }));
  app.get('/', (req, res) => res.redirect('/api/docs'));
}
// Ảnh admin tải lên. nosniff: trình duyệt không đoán lại kiểu file; tên file là UUID do server đặt.
app.use(UPLOAD_URL_PREFIX, (req, res, next) => { res.set('X-Content-Type-Options', 'nosniff'); next(); }, express.static(uploadDir(), { maxAge: '7d', index: false, dotfiles: 'deny' }));
app.use('/api', routes);
app.use(notFound); app.use(errorHandler);
export default app;
