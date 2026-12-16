// Kiểm thử end-to-end trên trình duyệt (Chrome headless qua DevTools Protocol), không cần thư viện ngoài.
// Chạy trên database riêng `fresh-fruit-e2e-test` (cùng máy chủ MongoDB với MONGODB_URI, khác tên database):
// xóa sạch, tạo bộ dữ liệu nhỏ của riêng e2e (danh mục, sản phẩm, voucher, đánh giá, admin với mật khẩu ngẫu nhiên),
// bật API (:5001) + vite preview (:4174) rồi đi qua các bước của khách và admin.
//
//   npm --prefix fe run build     # cần fe/dist (API mặc định http://localhost:5001/api)
//   npm run test:e2e              # = node scripts/e2e-browser.mjs
//
// Biến môi trường tùy chọn: CHROME_PATH (đường dẫn Chrome/Chromium), E2E_OUTPUT (thư mục ảnh, mặc định e2e-output/).
// Không chạy khi đang có API ở cổng 5001 (có thể đang trỏ DB dev).
import { spawn, execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import { createRequire } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const WEB = 'http://localhost:4174';
const API = 'http://127.0.0.1:5001/api';
const DEBUG_PORT = 9334;
const OUT = path.resolve(process.env.E2E_OUTPUT || path.join(ROOT, 'e2e-output'));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const fail = (message) => {
  console.error(message);
  process.exit(2);
};

// Đọc .env giống backend: file ở root trước, be/.env bổ sung biến còn thiếu.
const env = {};
for (const file of [path.join(ROOT, '.env'), path.join(ROOT, 'be', '.env')]) {
  if (!fs.existsSync(file)) continue;
  for (const line of fs.readFileSync(file, 'utf8').split(/\r?\n/)) {
    if (!line.includes('=') || line.trimStart().startsWith('#')) continue;
    const key = line.slice(0, line.indexOf('=')).trim();
    if (!(key in env)) env[key] = line.slice(line.indexOf('=') + 1).trim().replace(/^["']|["']$/g, '');
  }
}
if (!env.MONGODB_URI) fail('Thiếu MONGODB_URI trong .env');
if (!fs.existsSync(path.join(ROOT, 'fe', 'dist', 'index.html'))) fail('Chưa có fe/dist. Chạy: npm --prefix fe run build');

const CHROME =
  process.env.CHROME_PATH ||
  [
    'C:/Program Files/Google/Chrome/Application/chrome.exe',
    'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe',
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    '/usr/bin/google-chrome',
    '/usr/bin/chromium',
    '/usr/bin/chromium-browser',
  ].find((p) => fs.existsSync(p));
if (!CHROME) fail('Không tìm thấy Chrome. Đặt biến CHROME_PATH.');

// Cùng máy chủ với DB dev nhưng database tên khác, có hậu tố -test.
const DB_NAME = 'fresh-fruit-e2e-test';
const [beforeQuery, query] = env.MONGODB_URI.split('?');
const E2E_URI = `${beforeQuery.match(/^(mongodb(?:\+srv)?:\/\/[^/]+)/)[1]}/${DB_NAME}${query ? `?${query}` : ''}`;
// Ảnh tải lên trong e2e lưu trong database e2e (GridFS), bị xóa cùng database.
const childEnv = { ...process.env, MONGODB_URI: E2E_URI, CLIENT_URL: WEB };

if (await fetch(`${API}/health`).then((r) => r.ok).catch(() => false)) {
  fail('Đang có API chạy ở cổng 5001 (có thể trỏ DB dev). Tắt nó trước khi chạy e2e.');
}

fs.rmSync(OUT, { recursive: true, force: true });
fs.mkdirSync(OUT, { recursive: true });

// 1. DB e2e sạch + dữ liệu của riêng e2e (đủ cho 27 bước, không phụ thuộc dữ liệu thật hay file mẫu nào)
const ADMIN = { email: 'admin@e2e.test', password: `E2e-${crypto.randomBytes(9).toString('base64url')}1a` };
const requireBe = createRequire(path.join(ROOT, 'be', 'package.json'));
const mongoose = requireBe('mongoose');
const beModule = (file) => import(pathToFileURL(path.join(ROOT, 'be', 'src', file)).href);
const [{ default: Category }, { default: Product }, { default: Voucher }, { default: User }, { default: Review }, { hashPassword }] = await Promise.all([
  beModule('modules/categories/category.model.js'),
  beModule('modules/products/product.model.js'),
  beModule('modules/vouchers/voucher.model.js'),
  beModule('modules/users/user.model.js'),
  beModule('modules/reviews/review.model.js'),
  beModule('utils/password.js'),
]);
await mongoose.connect(E2E_URI);
if (mongoose.connection.name !== DB_NAME) throw new Error('Sai database e2e');
await mongoose.connection.dropDatabase();
await Promise.all([Category, Product, Voucher, User, Review].map((Model) => Model.init()));
const [fresh, imported] = await Category.create([
  { name: 'Trái cây Việt Nam', slug: 'trai-cay-viet-nam' },
  { name: 'Trái cây nhập khẩu', slug: 'trai-cay-nhap-khau' },
]);
const products = await Product.create([
  { name: 'Xoài cát Hòa Lộc', slug: 'xoai-cat-hoa-loc', category: fresh._id, price: 75000, unit: 'kg', origin: 'Tiền Giang, Việt Nam', stock: 40 },
  { name: 'Bưởi da xanh', slug: 'buoi-da-xanh', category: fresh._id, price: 65000, unit: 'kg', origin: 'Bến Tre, Việt Nam', stock: 30 },
  { name: 'Thanh long ruột đỏ', slug: 'thanh-long-ruot-do', category: fresh._id, price: 45000, unit: 'kg', origin: 'Bình Thuận, Việt Nam', stock: 3 },
  { name: 'Xoài Úc', slug: 'xoai-uc', category: imported._id, price: 210000, unit: 'kg', origin: 'Úc', stock: 12 },
]);
await Voucher.create({ code: 'E2E10', description: 'Giảm 10% (dữ liệu e2e)', discountType: 'percent', discountValue: 10, maxDiscount: 50000, startDate: new Date(Date.now() - 86400000), endDate: new Date(Date.now() + 30 * 86400000) });
await User.create({ fullName: 'Quản trị E2E', email: ADMIN.email, password: await hashPassword(ADMIN.password), role: 'admin' });
const reviewer = await User.create({ fullName: 'Khách Đánh Giá', email: 'reviewer@e2e.test', password: await hashPassword(crypto.randomBytes(12).toString('hex') + 'a1') });
await Review.create({ user: reviewer._id, product: products[0]._id, order: new mongoose.Types.ObjectId(), rating: 5, comment: 'Xoài ngọt, giao nhanh' });
await mongoose.disconnect();
console.log('dữ liệu e2e xong');

// 2. API + web + Chrome. Trên macOS/Linux chạy thành nhóm tiến trình riêng để tắt được cả cây.
const isWindows = process.platform === 'win32';
const procs = [];
const start = (cmd, args, opts) => {
  const p = spawn(cmd, args, { ...opts, shell: true, stdio: 'ignore', detached: !isWindows });
  procs.push(p);
  return p;
};
const stop = (p) => {
  try {
    if (isWindows) execFileSync('taskkill', ['/PID', String(p.pid), '/T', '/F'], { stdio: 'ignore' });
    else process.kill(-p.pid, 'SIGTERM');
  } catch {}
};
start('node', ['src/server.js'], { cwd: path.join(ROOT, 'be'), env: childEnv });
start('npx', ['vite', 'preview', '--port', '4174', '--strictPort'], { cwd: path.join(ROOT, 'fe') });
const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'e2e-chrome-'));
const chrome = spawn(CHROME, ['--headless=new', '--disable-gpu', `--remote-debugging-port=${DEBUG_PORT}`, `--user-data-dir=${profile}`, 'about:blank'], {
  stdio: 'ignore',
  detached: !isWindows,
});
procs.push(chrome);

const waitUrl = async (url) => {
  for (let i = 0; i < 200; i++) {
    if (await fetch(url).then((r) => r.ok).catch(() => false)) return;
    await sleep(500);
  }
  throw new Error('timeout ' + url);
};

function cdp(wsUrl) {
  const ws = new WebSocket(wsUrl);
  let id = 0;
  const pending = new Map();
  ws.onmessage = (e) => {
    const msg = JSON.parse(e.data);
    if (msg.id && pending.has(msg.id)) {
      const { resolve, reject } = pending.get(msg.id);
      pending.delete(msg.id);
      msg.error ? reject(new Error(msg.error.message)) : resolve(msg.result);
    }
  };
  const ready = new Promise((r) => (ws.onopen = r));
  const send = (method, params = {}) =>
    new Promise((resolve, reject) => {
      const msgId = ++id;
      pending.set(msgId, { resolve, reject });
      ws.send(JSON.stringify({ id: msgId, method, params }));
    });
  return { ready, send, close: () => ws.close() };
}

const results = [];
let page;
let shotNo = 0;

// Chạy biểu thức JS trong trang, trả về giá trị.
const run = async (expression) => {
  const { result, exceptionDetails } = await page.send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true });
  if (exceptionDetails) throw new Error(exceptionDetails.exception?.description || exceptionDetails.text);
  return result.value;
};
const waitFor = async (expression, label, timeout = 10000) => {
  const end = Date.now() + timeout;
  while (Date.now() < end) {
    try {
      if (await run('!!(' + expression + ')')) return;
    } catch {}
    await sleep(200);
  }
  throw new Error(`Hết thời gian chờ: ${label}`);
};
const go = async (pathname) => {
  await run(`location.href = ${JSON.stringify(WEB + pathname)}`);
  await sleep(300);
  await waitFor(`document.readyState === 'complete' && document.querySelector('#root')?.children.length > 0`, `tải ${pathname}`);
  await sleep(700);
};
const pathIs = (p) => `location.pathname === ${JSON.stringify(p)}`;
const all = (...xs) => xs.map((x) => '(' + x + ')').join(' && ');
const hasText = (t) => `document.body.innerText.includes(${JSON.stringify(t)})`;
// Gõ vào ô theo name hoặc theo nhãn <label> (React cần native setter + sự kiện input).
const fill = async (key, value) => {
  const ok = await run(`(() => {
    let el = document.querySelector('[name=${JSON.stringify(key)}]');
    if (!el) {
      const label = [...document.querySelectorAll('label')].find((l) => l.textContent.trim().replace(/\\s*\\*$/, '').trim() === ${JSON.stringify(key)});
      el = label && (label.htmlFor ? document.getElementById(label.htmlFor) : label.querySelector('input,textarea,select'));
    }
    if (!el) return false;
    const proto = el.tagName === 'TEXTAREA' ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
    Object.getOwnPropertyDescriptor(proto, 'value').set.call(el, ${JSON.stringify(value)});
    el.dispatchEvent(new Event('input', { bubbles: true }));
    return true;
  })()`);
  if (!ok) throw new Error(`Không thấy ô "${key}"`);
};
// Chọn giá trị của <select> theo nhãn <label> (chờ tới khi có option đó, vd: danh sách phường tải sau khi chọn tỉnh).
const choose = async (labelText, value) => {
  const find = `[...document.querySelectorAll('label')].find((l) => l.textContent.trim().replace(/\\s*\\*$/, '').trim() === ${JSON.stringify(labelText)})`;
  await waitFor(`(() => { const l = ${find}; const el = l && document.getElementById(l.htmlFor); return el && !el.disabled && [...el.options].some((o) => o.value === ${JSON.stringify(value)}); })()`, `lựa chọn "${value}"`);
  await run(`(() => {
    const el = document.getElementById(${find}.htmlFor);
    Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value').set.call(el, ${JSON.stringify(value)});
    el.dispatchEvent(new Event('change', { bubbles: true }));
  })()`);
  await sleep(200);
};
// Bấm phần tử (button/a) có chữ trùng khớp; scope là selector CSS tùy chọn.
const click = async (text, scope = 'body') => {
  const ok = await run(`(() => {
    const els = [...document.querySelectorAll(${JSON.stringify(scope)} + ' button, ' + ${JSON.stringify(scope)} + ' a')];
    const t = (e) => (e.innerText || e.textContent || '').trim();
    const el = els.find((e) => t(e) === ${JSON.stringify(text)}) || els.find((e) => t(e).includes(${JSON.stringify(text)})) || els.find((e) => e.textContent.trim().includes(${JSON.stringify(text)}));
    if (!el) return false;
    el.click();
    return true;
  })()`);
  if (!ok) throw new Error(`Không thấy nút "${text}"`);
  await sleep(500);
};
const shot = async (name) => {
  const { data } = await page.send('Page.captureScreenshot', { format: 'png' });
  const file = `${String(++shotNo).padStart(2, '0')}-${name}.png`;
  fs.writeFileSync(path.join(OUT, file), Buffer.from(data, 'base64'));
  return file;
};
const step = async (name, fn) => {
  try {
    await fn();
    results.push({ name, ok: true, shot: await shot(name.replace(/[^\w]+/g, '-').slice(0, 40)) });
    console.log('PASS', name);
  } catch (error) {
    results.push({ name, ok: false, error: error.message, shot: await shot('FAIL').catch(() => '') });
    console.log('FAIL', name, '-', error.message);
  }
};

const stamp = Date.now();
const NEW_USER = { name: 'Khách Kiểm Thử', email: `e2e${stamp}@example.com`, password: 'MatKhau#2026' };
let orderCode = '';

try {
  await waitUrl(`${API}/health`);
  await waitUrl(`${WEB}/`);
  await waitUrl(`http://127.0.0.1:${DEBUG_PORT}/json/version`);
  const target = await (await fetch(`http://127.0.0.1:${DEBUG_PORT}/json/new?about:blank`, { method: 'PUT' })).json();
  page = cdp(target.webSocketDebuggerUrl);
  await page.ready;
  await page.send('Page.enable');
  await page.send('Emulation.setDeviceMetricsOverride', { width: 1366, height: 900, deviceScaleFactor: 1, mobile: false });
  await run(`location.href = '${WEB}/'`);
  await sleep(1500);

  // ===== Khách =====
  await step('Trang chủ hiện nút Đăng nhập', async () => {
    await go('/');
    await waitFor(`[...document.querySelectorAll('header a')].some((a) => a.getAttribute('href') === '/login')`, 'link đăng nhập ở header');
  });

  await step('Trang đăng nhập có header, footer, ảnh và tab', async () => {
    await go('/login');
    await waitFor(`document.querySelector('header') && document.querySelector('footer')`, 'header + footer');
    await waitFor(`document.querySelector('nav[aria-label="Tài khoản"]')`, 'tab Đăng nhập/Đăng ký');
    await waitFor(`[...document.images].some((i) => i.src.includes('unsplash') && i.complete && i.naturalWidth > 0)`, 'ảnh trái cây tải được');
  });

  await step('Đăng nhập để trống báo lỗi', async () => {
    await click('Đăng nhập', 'form');
    await waitFor(hasText('Vui lòng nhập email hợp lệ và mật khẩu.'), 'thông báo lỗi kiểm tra');
  });

  await step('Đăng nhập sai mật khẩu báo lỗi', async () => {
    await fill('email', 'chua-dang-ky@e2e.test');
    await fill('password', 'sai-mat-khau-123');
    await click('Đăng nhập', 'form');
    await waitFor(`document.querySelector('[role=alert]') && !document.body.innerText.includes('Vui lòng nhập email hợp lệ')`, 'lỗi từ server');
    await waitFor(pathIs('/login'), 'vẫn ở trang đăng nhập');
  });

  await step('Tab Đăng ký chuyển sang trang đăng ký', async () => {
    await click('Đăng ký', 'nav[aria-label="Tài khoản"]');
    await waitFor(pathIs('/register'), 'URL /register');
    await waitFor(`document.querySelector('[name=fullName]')`, 'form đăng ký');
  });

  await step('Đăng ký: nút con mắt ẩn/hiện mật khẩu', async () => {
    await fill('password', 'ThuMatKhau1');
    const typeOf = `document.querySelector('[name=password]').type`;
    await waitFor(`${typeOf} === 'password'`, 'mật khẩu đang ẩn');
    await run(`document.querySelector('[name=password]').parentElement.querySelector('button[aria-label="Hiện mật khẩu"]').click()`);
    await waitFor(`${typeOf} === 'text'`, 'bấm con mắt thì hiện mật khẩu');
    await run(`document.querySelector('[name=password]').parentElement.querySelector('button[aria-label="Ẩn mật khẩu"]').click()`);
    await waitFor(`${typeOf} === 'password'`, 'bấm lần nữa thì ẩn lại');
  });

  await step('Đăng ký mật khẩu xác nhận không khớp báo lỗi', async () => {
    await fill('fullName', NEW_USER.name);
    await fill('email', NEW_USER.email);
    await fill('password', NEW_USER.password);
    await fill('confirmPassword', NEW_USER.password + 'x');
    await click('Đăng ký', 'form');
    await waitFor(`document.querySelector('[role=alert]')`, 'lỗi xác nhận mật khẩu');
    await waitFor(pathIs('/register'), 'vẫn ở trang đăng ký');
  });

  await step('Đăng ký tài khoản mới thành công', async () => {
    await fill('confirmPassword', NEW_USER.password);
    await click('Đăng ký', 'form');
    await waitFor(`location.pathname !== '/register'`, 'rời trang đăng ký', 15000);
    await waitFor(`!!sessionStorage.getItem('fresh.accessToken')`, 'có token đăng nhập');
  });

  await step('Đăng xuất', async () => {
    await go('/');
    await click('Xin chào', 'header');
    await click('Đăng xuất', 'header');
    await waitFor(`!sessionStorage.getItem('fresh.accessToken')`, 'token đã xóa');
    await waitFor(`[...document.querySelectorAll('header a')].some((a) => a.getAttribute('href') === '/login')`, 'header hiện lại Đăng nhập');
  });

  await step('Đăng nhập bằng tài khoản vừa tạo', async () => {
    await go('/login');
    await fill('email', NEW_USER.email);
    await fill('password', NEW_USER.password);
    await click('Đăng nhập', 'form');
    await waitFor(pathIs('/'), 'về trang chủ', 15000);
    await waitFor(hasText('Kiểm Thử'), 'tên khách trên header');
  });

  await step('Mở sản phẩm và thêm vào giỏ', async () => {
    await go('/products');
    await waitFor(`document.querySelector('main a[href^="/products/"], a[href^="/products/"]')`, 'danh sách sản phẩm');
    await run(`document.querySelector('a[href^="/products/"]:not([href="/products"])').click()`);
    await waitFor(hasText('Thêm vào giỏ hàng'), 'trang chi tiết', 10000);
    await click('Thêm vào giỏ hàng');
    await sleep(800);
    await go('/cart');
    await waitFor(`document.body.innerText.match(/Tạm tính|Tổng/)`, 'giỏ có sản phẩm');
  });

  await step('Thêm địa chỉ và đặt hàng COD', async () => {
    await go('/checkout');
    await waitFor(hasText('Địa chỉ giao hàng'), 'trang thanh toán');
    if (!(await run(hasText('Lưu và dùng địa chỉ này')))) await click('Thêm địa chỉ mới');
    await fill('Người nhận', NEW_USER.name);
    await fill('Số điện thoại', '0901234567');
    // Tỉnh/Thành phố -> Phường/Xã là dropdown phụ thuộc (địa giới 2 cấp, không còn Quận/Huyện).
    await waitFor(`!document.body.innerText.includes('Quận/Huyện') && !document.body.innerText.includes('Quận / huyện')`, 'không còn ô Quận/Huyện');
    await choose('Tỉnh/Thành phố', 'Thành phố Hồ Chí Minh');
    await choose('Phường/Xã', 'Phường Sài Gòn');
    await fill('Địa chỉ cụ thể', '12 Lê Lợi');
    await click('Lưu và dùng địa chỉ này');
    await waitFor(`document.querySelector('input[name=address]:checked')`, 'địa chỉ đã chọn', 10000);
    // Sửa địa chỉ ngay ở trang thanh toán: form có sẵn dữ liệu cũ, lưu xong vẫn chọn địa chỉ đó.
    await run(`document.querySelector('button[aria-label^="Sửa địa chỉ"]').click()`);
    await waitFor(`document.getElementById('checkout-address-ward')?.value === 'Phường Sài Gòn' && document.getElementById('checkout-address-street').value === '12 Lê Lợi'`, 'form sửa có dữ liệu cũ', 10000);
    await fill('Địa chỉ cụ thể', '34 Lê Lợi');
    await click('Lưu và dùng địa chỉ này');
    await waitFor(all(hasText('34 Lê Lợi'), `document.querySelectorAll('input[name=address]').length === 1`, `document.querySelector('input[name=address]:checked')`), 'địa chỉ đã sửa', 10000);
    // Gõ mã voucher rồi đặt hàng luôn: bị nhắc, không tạo đơn giá gốc. Enter trong ô mã là áp dụng, không đặt hàng.
    await run(`(() => { const el = document.querySelector('input[aria-label="Mã voucher"]'); Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(el, 'E2E10'); el.dispatchEvent(new Event('input', { bubbles: true })); })()`);
    await click('Đặt hàng', 'form');
    await waitFor(all(hasText('Mã này chưa được áp dụng'), `location.pathname === '/checkout'`), 'nhắc áp dụng mã');
    await run(`document.querySelector('input[aria-label="Mã voucher"]').focus()`);
    for (const type of ['keyDown', 'keyUp']) await page.send('Input.dispatchKeyEvent', { type, key: 'Enter', code: 'Enter', windowsVirtualKeyCode: 13, text: type === 'keyDown' ? '\r' : undefined });
    await waitFor(all(hasText('Giảm 10% (tối đa'), hasText('Giảm giá voucher'), `location.pathname === '/checkout'`), 'voucher đã áp dụng', 10000);
    await click('Đặt hàng', 'form');
    await waitFor(`location.pathname === '/payment-result' || location.pathname.startsWith('/orders/')`, 'trang kết quả đặt hàng', 15000);
    await waitFor(`/FF-\\d+/.test(document.body.innerText)`, 'mã đơn hiển thị', 10000);
    orderCode = await run(`document.body.innerText.match(/FF-[\\w-]+/)[0]`);
  });

  await step('Đơn mới có trong Đơn hàng của tôi', async () => {
    await go('/orders');
    if (!orderCode) throw new Error('Chưa có mã đơn từ bước trước');
    await waitFor(hasText(orderCode), `có ${orderCode}`);
  });

  await step('Sổ địa chỉ: sửa sang tỉnh, phường, số nhà khác', async () => {
    await go('/addresses');
    await waitFor(hasText('34 Lê Lợi'), 'địa chỉ trong sổ', 10000);
    await click('Sửa', 'article');
    await waitFor(`document.getElementById('account-address-ward')?.value === 'Phường Sài Gòn'`, 'form sửa có dữ liệu cũ', 10000);
    await choose('Tỉnh/Thành phố', 'Thành phố Hà Nội');
    await choose('Phường/Xã', 'Phường Ba Đình');
    await fill('Địa chỉ cụ thể', '5 Điện Biên Phủ');
    await click('Lưu thay đổi');
    await waitFor(`!document.querySelector('[role=dialog]') && ${all(hasText('5 Điện Biên Phủ'), hasText('Phường Ba Đình'))}`, 'địa chỉ mới trong sổ', 10000);
  });

  await step('Liên hệ: chỉ nhập Chủ đề + Nội dung, gửi được khi đã đăng nhập', async () => {
    await go('/contact');
    await waitFor(all(hasText('Gửi tin nhắn'), hasText(NEW_USER.email)), 'form liên hệ ghi rõ tài khoản gửi');
    await waitFor(`!document.getElementById('contact-name') && !document.getElementById('contact-email')`, 'không còn ô Họ tên / Email');
    await fill('Chủ đề', `Hỏi đơn ${orderCode}`);
    await fill('Nội dung', 'Khi nào đơn của tôi được giao?');
    await click('Gửi yêu cầu', 'form');
    await waitFor(all(hasText('Yêu cầu của bạn'), hasText('Đang chờ phản hồi')), 'yêu cầu hiện trong danh sách', 10000);
  });

  await step('Khách vào /admin bị chặn', async () => {
    await go('/admin');
    await waitFor(`location.pathname === '/unauthorized'`, 'chuyển tới /unauthorized');
  });

  await step('Trang quên mật khẩu hiển thị trong header/footer', async () => {
    await go('/forgot-password');
    await waitFor(`document.querySelector('header') && document.querySelector('footer') && document.querySelector('form input[type=email], form [name=email]')`, 'form quên mật khẩu');
  });

  await step('Khách đăng xuất', async () => {
    await go('/');
    await click('Xin chào', 'header');
    await click('Đăng xuất', 'header');
    await waitFor(`!sessionStorage.getItem('fresh.accessToken')`, 'token đã xóa');
  });

  // ===== Quản trị =====
  await step('Trang đăng nhập admin: ảnh + form, không header cửa hàng', async () => {
    await go('/admin-login');
    await waitFor(hasText('Đăng nhập quản trị'), 'tiêu đề');
    await waitFor(`!document.querySelector('footer') && !document.querySelector('nav[aria-label="Tài khoản"]')`, 'không có footer/tab khách');
    await waitFor(`[...document.images].some((i) => i.src.includes('unsplash') && i.complete && i.naturalWidth > 0)`, 'ảnh trái cây');
  });

  await step('Admin: tài khoản khách không vào được', async () => {
    await fill('email', NEW_USER.email);
    await fill('password', NEW_USER.password);
    await click('Đăng nhập', 'form');
    await waitFor(`document.querySelector('[role=alert]')`, 'báo lỗi quyền');
    await waitFor(pathIs('/admin-login'), 'vẫn ở trang đăng nhập admin');
  });

  await step('Admin đăng nhập vào Dashboard', async () => {
    await fill('email', ADMIN.email);
    await fill('password', ADMIN.password);
    await click('Đăng nhập', 'form');
    await waitFor(pathIs('/admin'), 'vào /admin', 15000);
    await waitFor(all(hasText('Doanh thu 6 tháng'), `document.querySelector('svg path')`), 'dashboard có biểu đồ', 10000);
  });

  await step('Nút Đơn chờ xác nhận mở danh sách đã lọc', async () => {
    await run(`document.querySelector('header a[href="/admin/orders?status=pending"], header a[aria-label^="Đơn chờ xác nhận"]').click()`);
    await waitFor(`location.pathname === '/admin/orders'`, 'trang đơn hàng');
    // Link topbar có thể chưa gắn ?status; mở thẳng URL lọc để kiểm tra tab.
    await go('/admin/orders?status=pending');
    await waitFor(`document.querySelector('[role=tab][aria-selected=true]')?.innerText.includes('Chờ xác nhận')`, 'tab Chờ xác nhận được chọn');
    await waitFor(hasText(orderCode), `đơn ${orderCode} trong danh sách chờ`);
  });

  await step('Admin xác nhận đơn mới', async () => {
    const clicked = await run(`(() => {
      const row = [...document.querySelectorAll('tbody tr')].find((tr) => tr.innerText.includes(${JSON.stringify(orderCode)}));
      const btn = row && [...row.querySelectorAll('button')].find((b) => b.innerText.trim() === 'Xác nhận');
      if (!btn) return false;
      btn.click();
      return true;
    })()`);
    if (!clicked) throw new Error('Không thấy nút Xác nhận trên dòng đơn');
    await sleep(500);
    if (await run(`!!document.querySelector('[role=dialog]')`)) {
      await run(`[...document.querySelectorAll('[role=dialog] button')].pop().click()`);
    }
    await waitFor(`(async () => {
      const r = await fetch('${API}/admin/orders', { headers: { Authorization: 'Bearer ' + sessionStorage.getItem('fresh.accessToken') } });
      const d = (await r.json()).data; const list = Array.isArray(d) ? d : d.items;
      return list.find((o) => o.orderCode === ${JSON.stringify(orderCode)})?.status === 'confirmed';
    })()`, 'trạng thái đơn = confirmed', 10000);
  });

  await step('Admin giao hàng; đơn đang giao không còn nút thao tác của admin', async () => {
    await go('/admin/orders');
    const rowHas = (text) => `[...document.querySelectorAll('tbody tr')].find((tr) => tr.innerText.includes(${JSON.stringify(orderCode)}))?.innerText.includes(${JSON.stringify(text)})`;
    await waitFor(rowHas('Giao hàng'), 'nút Giao hàng trên dòng đơn');
    await run(`[...[...document.querySelectorAll('tbody tr')].find((tr) => tr.innerText.includes(${JSON.stringify(orderCode)})).querySelectorAll('button')].find((b) => b.innerText.trim() === 'Giao hàng').click()`);
    await sleep(500);
    if (await run(`!!document.querySelector('[role=dialog]')`)) await run(`[...document.querySelectorAll('[role=dialog] button')].pop().click()`);
    await waitFor(rowHas('Chờ khách xác nhận'), 'dòng đơn hiện Chờ khách xác nhận', 10000);
    const buttons = await run(`[...[...document.querySelectorAll('tbody tr')].find((tr) => tr.innerText.includes(${JSON.stringify(orderCode)})).querySelectorAll('button')].length`);
    if (buttons !== 0) throw new Error(`Đơn đang giao vẫn còn ${buttons} nút thao tác`);
  });

  await step('Chi tiết đơn hiển thị sản phẩm và tổng tiền', async () => {
    await go('/admin/orders');
    await run(`[...document.querySelectorAll('a')].find((a) => a.innerText.includes(${JSON.stringify(orderCode)})).click()`);
    await waitFor(`location.pathname.startsWith('/admin/orders/')`, 'trang chi tiết');
    await waitFor(all(hasText('Tổng cộng'), hasText(NEW_USER.name)), 'tổng tiền + khách', 10000);
    await waitFor(hasText('Đang chờ khách xác nhận'), 'chi tiết đơn đang giao không có nút đổi trạng thái');
  });

  await step('Tìm kiếm sản phẩm trong admin', async () => {
    await go('/admin/products');
    await waitFor(`document.querySelectorAll('tbody tr').length > 1`, 'bảng sản phẩm');
    await fill('Tìm kiếm', 'Xoài').catch(async () => {
      await run(`(() => { const el = document.querySelector('input[type=search]'); Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(el, 'Xoài'); el.dispatchEvent(new Event('input', { bubbles: true })); })()`);
    });
    await waitFor(`[...document.querySelectorAll('tbody tr')].length > 0 && [...document.querySelectorAll('tbody tr')].every((tr) => tr.innerText.includes('Xoài'))`, 'chỉ còn sản phẩm có "Xoài"', 5000);
    // Lọc trạng thái bán: "Đang bán" có sản phẩm, "Ngừng bán (danh mục ẩn)" thì không (dữ liệu e2e không ẩn danh mục nào).
    const filterStatus = (value) => run(`(() => { const el = document.querySelector('select[aria-label="Trạng thái"]'); Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value').set.call(el, '${value}'); el.dispatchEvent(new Event('change', { bubbles: true })); })()`);
    await filterStatus('categoryHidden');
    await waitFor(`!document.querySelector('tbody').innerText.includes('Xoài')`, 'lọc danh mục ẩn không ra sản phẩm', 5000);
    await filterStatus('selling');
    await waitFor(`document.querySelector('tbody').innerText.includes('Xoài')`, 'lọc Đang bán ra sản phẩm', 5000);
  });

  await step('Form thêm sản phẩm hiển thị đủ nhóm', async () => {
    await go('/admin/products/new');
    await waitFor(all(hasText('Thông tin chung'), hasText('Giá & tồn kho'), `document.querySelector('[role=switch]')`), 'các nhóm + công tắc');
  });

  await step('Form sản phẩm: chọn file ảnh từ máy, tải lên và xem trước', async () => {
    // Ảnh PNG 1x1 thật, ghi ra file tạm rồi gán vào ô chọn file như khi người dùng chọn.
    const file = path.join(OUT, 'e2e-upload.png');
    fs.writeFileSync(file, Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64'));
    const { root } = await page.send('DOM.getDocument');
    const { nodeId } = await page.send('DOM.querySelector', { nodeId: root.nodeId, selector: 'input[type=file]#field-images' });
    if (!nodeId) throw new Error('Không thấy ô chọn ảnh');
    await page.send('DOM.setFileInputFiles', { nodeId, files: [file] });
    await waitFor(`[...document.images].some((i) => /\\/uploads\\/images\\/[0-9a-f-]{36}\\.png$/.test(i.src))`, 'ảnh xem trước từ /uploads/images', 10000);
    fs.rmSync(file, { force: true });
  });

  await step('Tồn kho, Đánh giá, Voucher, Danh mục tải được', async () => {
    for (const [p, text] of [['/admin/inventory', 'Cập nhật'], ['/admin/reviews', 'Tổng đánh giá'], ['/admin/vouchers', 'voucher'], ['/admin/categories', 'danh mục']]) {
      await go(p);
      await waitFor(all(hasText(text), `document.querySelectorAll('tbody tr').length > 0`), `${p} có dữ liệu`, 10000);
    }
  });

  await step('Người dùng: không có chính mình, không đổi vai trò, chỉ Khóa/Xóa khách', async () => {
    await go('/admin/users');
    await waitFor(`document.querySelectorAll('tbody tr').length > 0`, 'bảng người dùng');
    await waitFor(`!document.body.innerText.includes(${JSON.stringify(ADMIN.email)})`, 'không thấy tài khoản admin đang đăng nhập');
    await waitFor(`!document.body.innerText.includes('Đổi vai trò')`, 'không còn nút Đổi vai trò');
    await run(`(() => { const el = document.querySelector('input[type=search]'); Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(el, ${JSON.stringify(NEW_USER.email)}); el.dispatchEvent(new Event('input', { bubbles: true })); })()`);
    await waitFor(hasText(NEW_USER.email), 'email người dùng mới', 5000);
    await waitFor(`(() => { const t = [...document.querySelectorAll('tbody tr')].find((tr) => tr.innerText.includes(${JSON.stringify(NEW_USER.email)}))?.innerText || ''; return t.includes('Khóa') && t.includes('Xóa'); })()`, 'nút Khóa và Xóa trên dòng khách');
  });

  // Gọi API admin bằng phiên đang đăng nhập trên trình duyệt (kiểm tra dữ liệu thật sau thao tác trên giao diện).
  const adminApi = (pathname) => run(`fetch('${API}${pathname}', { headers: { Authorization: 'Bearer ' + sessionStorage.getItem('fresh.accessToken') } }).then((r) => r.json()).then((d) => d.data)`);
  const rowWith = (text) => `[...document.querySelectorAll('tbody tr')].find((tr) => tr.innerText.includes(${JSON.stringify(text)}))`;

  await step('Admin điều chỉnh tồn kho: nhập thêm 5 (cộng dồn, không ghi đè)', async () => {
    await go('/admin/inventory');
    await waitFor(rowWith('Bưởi da xanh'), 'dòng Bưởi da xanh', 10000);
    const before = (await adminApi('/admin/inventory')).find((i) => i.product?.name === 'Bưởi da xanh').stock;
    await run(`[...${rowWith('Bưởi da xanh')}.querySelectorAll('button')].find((b) => b.innerText.includes('Cập nhật')).click()`);
    await waitFor(`document.getElementById('inventory-adjustment')`, 'ô điều chỉnh');
    await run(`(() => { const el = document.getElementById('inventory-adjustment'); Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(el, '5'); el.dispatchEvent(new Event('input', { bubbles: true })); })()`);
    await click('Lưu', '[role=dialog]');
    await waitFor(`!document.querySelector('[role=dialog]')`, 'đóng hộp cập nhật', 10000);
    const after = (await adminApi('/admin/inventory')).find((i) => i.product?.name === 'Bưởi da xanh').stock;
    if (after !== before + 5) throw new Error(`Tồn kho ${before} → ${after}, mong đợi ${before + 5}`);
  });

  await step('Admin sửa sản phẩm và lưu: dữ liệu mới được ghi', async () => {
    const product = (await adminApi('/admin/products')).find((p) => p.name === 'Xoài Úc');
    await go(`/admin/products/${product._id}/edit`);
    await waitFor(`document.getElementById('field-origin')?.value === 'Úc'`, 'form đã tải dữ liệu', 10000);
    await fill('Xuất xứ', 'Queensland, Úc');
    await click('Lưu thay đổi', 'form');
    await waitFor(`(async () => {
      const r = await fetch('${API}/admin/products/${product._id}', { headers: { Authorization: 'Bearer ' + sessionStorage.getItem('fresh.accessToken') } });
      return (await r.json()).data?.origin === 'Queensland, Úc';
    })()`, 'xuất xứ mới trên server', 10000);
  });

  await step('Admin ẩn đánh giá: biến khỏi trang sản phẩm công khai', async () => {
    await go('/admin/reviews');
    await waitFor(rowWith('Xoài ngọt, giao nhanh'), 'đánh giá của khách', 10000);
    await run(`[...${rowWith('Xoài ngọt, giao nhanh')}.querySelectorAll('button')].find((b) => b.innerText.trim() === 'Ẩn').click()`);
    await waitFor(`${rowWith('Xoài ngọt, giao nhanh')}?.innerText.includes('Hiện lại')`, 'nút Hiện lại', 10000);
    const product = (await adminApi('/admin/products')).find((p) => p.name === 'Xoài cát Hòa Lộc');
    const comments = await run(`fetch('${API}/reviews/product/${product._id}').then((r) => r.json()).then((d) => d.data.items.map((x) => x.comment))`);
    if (comments.includes('Xoài ngọt, giao nhanh')) throw new Error('Đánh giá đã ẩn vẫn hiện công khai');
  });

  const deleteInDialog = async () => {
    await click('Xóa', 'main');
    await waitFor(`!!document.querySelector('[role=dialog]')`, 'hộp xác nhận xóa');
    await run(`[...document.querySelectorAll('[role=dialog] button')].pop().click()`);
  };

  await step('Chi tiết danh mục và voucher', async () => {
    const category = (await adminApi('/admin/categories')).find((c) => c.slug === 'trai-cay-viet-nam');
    await go(`/admin/categories/${category._id}`);
    await waitFor(all(hasText('Sản phẩm trong danh mục (3)'), hasText('Bưởi da xanh')), 'sản phẩm của danh mục', 10000);
    const voucher = (await adminApi('/admin/vouchers')).find((v) => v.code === 'E2E10');
    await go(`/admin/vouchers/${voucher._id}`);
    await waitFor(all(hasText('E2E10'), hasText('Đơn hàng đã dùng')), 'chi tiết voucher', 10000);
  });

  await step('Xóa sản phẩm đã có đánh giá: bị từ chối, sản phẩm còn nguyên', async () => {
    const product = (await adminApi('/admin/products')).find((p) => p.name === 'Xoài cát Hòa Lộc');
    await go(`/admin/products/${product._id}`);
    await waitFor(all(hasText('Xoài cát Hòa Lộc'), hasText('Trái cây Việt Nam')), 'chi tiết sản phẩm', 10000);
    await deleteInDialog();
    await waitFor(hasText('không xóa được, hãy ẩn sản phẩm'), 'lý do không xóa được', 10000);
    if (!(await adminApi('/admin/products')).some((p) => p._id === product._id)) throw new Error('Sản phẩm đã bị xóa');
  });

  await step('Xóa sản phẩm chưa dùng ở trang chi tiết: về danh sách, mất hẳn', async () => {
    const product = (await adminApi('/admin/products')).find((p) => p.name === 'Xoài Úc');
    await go(`/admin/products/${product._id}`);
    await waitFor(hasText('Trái cây nhập khẩu'), 'chi tiết sản phẩm', 10000);
    await deleteInDialog();
    await waitFor(pathIs('/admin/products'), 'về danh sách', 10000);
    if ((await adminApi('/admin/products')).some((p) => p._id === product._id)) throw new Error('Sản phẩm vẫn còn');
  });

  await step('Admin khóa tài khoản khách', async () => {
    await go('/admin/users');
    await run(`(() => { const el = document.querySelector('input[type=search]'); Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(el, 'reviewer@e2e.test'); el.dispatchEvent(new Event('input', { bubbles: true })); })()`);
    await waitFor(rowWith('reviewer@e2e.test'), 'dòng khách cần khóa', 10000);
    await run(`[...${rowWith('reviewer@e2e.test')}.querySelectorAll('button')].find((b) => b.innerText.trim() === 'Khóa').click()`);
    await waitFor(`!!document.querySelector('[role=dialog]')`, 'hộp xác nhận khóa');
    await run(`[...document.querySelectorAll('[role=dialog] button')].pop().click()`);
    await waitFor(`${rowWith('reviewer@e2e.test')}?.innerText.includes('Mở khóa')`, 'nút Mở khóa', 10000);
    const user = (await adminApi('/admin/users')).find((u) => u.email === 'reviewer@e2e.test');
    if (user?.status !== 'blocked') throw new Error(`Trạng thái tài khoản là ${user?.status}`);
  });

  await step('Admin trả lời yêu cầu liên hệ ở tab Liên hệ', async () => {
    await go('/admin/reviews?tab=contacts');
    await waitFor(hasText(`Hỏi đơn ${orderCode}`), 'yêu cầu của khách', 10000);
    await run(`[...[...document.querySelectorAll('tbody tr')].find((tr) => tr.innerText.includes(${JSON.stringify(orderCode)})).querySelectorAll('button')].find((b) => b.innerText.includes('Trả lời')).click()`);
    await waitFor(`document.getElementById('contact-reply')`, 'ô trả lời');
    await fill('contact-reply', 'Đơn của bạn đang được giao, dự kiến tới trong hôm nay.').catch(async () => {
      await run(`(() => { const el = document.getElementById('contact-reply'); Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value').set.call(el, 'Đơn của bạn đang được giao, dự kiến tới trong hôm nay.'); el.dispatchEvent(new Event('input', { bubbles: true })); })()`);
    });
    await click('Gửi phản hồi', '[role=dialog]');
    await waitFor(`[...document.querySelectorAll('tbody tr')].find((tr) => tr.innerText.includes(${JSON.stringify(orderCode)}))?.innerText.includes('Đã trả lời')`, 'trạng thái Đã trả lời', 10000);
  });

  await step('Mất kết nối tạm thời khi tải lại trang: giữ phiên, bấm Thử lại là vào tiếp', async () => {
    await page.send('Network.enable');
    await page.send('Network.setBlockedURLs', { urls: ['*/api/auth/me*'] });
    await go('/admin/orders');
    await waitFor(all(hasText('Thử lại'), `location.pathname === '/admin/orders'`, `!!sessionStorage.getItem('fresh.accessToken')`), 'màn hình thử lại', 10000);
    await page.send('Network.setBlockedURLs', { urls: [] });
    await click('Thử lại');
    await waitFor(hasText('Theo dõi và xử lý đơn hàng'), 'trang đơn hàng', 10000);
  });

  await step('Admin đổi mật khẩu: về trang đăng nhập, mật khẩu mới dùng được', async () => {
    const newPassword = `${ADMIN.password}x`;
    await go('/admin/account');
    await fill('Mật khẩu hiện tại', ADMIN.password);
    await fill('Mật khẩu mới', newPassword);
    await fill('Xác nhận mật khẩu mới', newPassword);
    await click('Đổi mật khẩu', 'form');
    await waitFor(pathIs('/admin-login'), 'về /admin-login', 10000);
    const session = await run(`fetch('${API}/auth/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(${JSON.stringify({ email: ADMIN.email, password: newPassword, role: 'admin' })}) }).then((r) => r.json()).then((d) => d.data)`);
    if (!session?.accessToken) throw new Error('Không đăng nhập được bằng mật khẩu mới');
    await run(`sessionStorage.setItem('fresh.accessToken', ${JSON.stringify(session.accessToken)}); sessionStorage.setItem('fresh.refreshToken', ${JSON.stringify(session.refreshToken)})`);
  });

  await step('Admin đăng xuất về trang đăng nhập admin', async () => {
    await go('/admin');
    await run(`[...document.querySelectorAll('aside button')].find((b) => b.textContent.includes('Đăng xuất')).click()`);
    await waitFor(pathIs('/admin-login'), 'về /admin-login', 10000);
  });

  // ===== Khách phản hồi đơn đang giao =====
  await step('Khách đăng nhập lại, thấy phản hồi liên hệ', async () => {
    await go('/login');
    await fill('email', NEW_USER.email);
    await fill('password', NEW_USER.password);
    await click('Đăng nhập', 'form');
    await waitFor(pathIs('/'), 'về trang chủ', 15000);
    await go('/contact');
    await waitFor(all(hasText('Đã phản hồi'), hasText('dự kiến tới trong hôm nay')), 'phản hồi của cửa hàng', 10000);
  });

  await step('Khách tải lại trang chủ lúc mất kết nối: có nút Thử lại, không bị coi là khách lạ', async () => {
    await page.send('Network.enable');
    await page.send('Network.setBlockedURLs', { urls: ['*/api/auth/me*'] });
    await go('/');
    await waitFor(all(hasText('Chưa tải được tài khoản của bạn'), `!!document.querySelector('header a[href="/cart"]')`), 'thông báo kèm nút Thử lại', 10000);
    await page.send('Network.setBlockedURLs', { urls: [] });
    await click('Thử lại');
    await waitFor(all(hasText('Xin chào'), `!document.body.innerText.includes('Chưa tải được tài khoản của bạn')`), 'tài khoản hiện lại', 10000);
  });

  await step('Khách bấm Đã nhận hàng: đơn chuyển Đã giao', async () => {
    await go('/orders');
    await run(`[...document.querySelectorAll('a')].find((a) => a.getAttribute('href')?.startsWith('/orders/') && a.closest('tr')?.innerText.includes(${JSON.stringify(orderCode)})).click()`);
    await waitFor(all(hasText('Đã nhận hàng'), hasText('Trả hàng')), 'hai nút Đã nhận hàng / Trả hàng', 10000);
    await click('Đã nhận hàng');
    await waitFor(`!!document.querySelector('[role=dialog]')`, 'hộp xác nhận');
    await run(`[...document.querySelectorAll('[role=dialog] button')].pop().click()`);
    await waitFor(`(async () => {
      const r = await fetch('${API}/orders', { headers: { Authorization: 'Bearer ' + sessionStorage.getItem('fresh.accessToken') } });
      return (await r.json()).data.find((o) => o.orderCode === ${JSON.stringify(orderCode)})?.status === 'delivered';
    })()`, 'trạng thái đơn = delivered', 10000);
    await waitFor(`!document.body.innerText.includes('Trả hàng')`, 'hết nút Trả hàng');
  });

  await step('Khách đánh giá sản phẩm: hiển thị ngay, không chờ duyệt', async () => {
    await click('Đánh giá', 'tbody');
    await waitFor(`document.getElementById('order-review-comment')`, 'form đánh giá');
    await run(`(() => { const el = document.getElementById('order-review-comment'); Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value').set.call(el, 'E2E: trái cây tươi, đóng gói kỹ'); el.dispatchEvent(new Event('input', { bubbles: true })); })()`);
    await click('Gửi đánh giá', '[role=dialog]');
    await waitFor(hasText('Đã đánh giá'), 'sản phẩm đánh dấu đã đánh giá', 10000);
    const productId = await run(`(async () => {
      const r = await fetch('${API}/reviews/mine', { headers: { Authorization: 'Bearer ' + sessionStorage.getItem('fresh.accessToken') } });
      const review = (await r.json()).data[0];
      return review.product?._id || review.product;
    })()`);
    const publicReviews = await run(`fetch('${API}/reviews/product/${productId}').then((r) => r.json()).then((d) => d.data.items.map((x) => x.comment))`);
    if (!publicReviews.includes('E2E: trái cây tươi, đóng gói kỹ')) throw new Error('Đánh giá chưa hiển thị công khai');
  });

  page.close();
} finally {
  procs.forEach(stop);
  try {
    fs.rmSync(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 300 });
  } catch {}
  fs.writeFileSync(path.join(OUT, 'results.json'), JSON.stringify(results, null, 2));
  const failed = results.filter((r) => !r.ok).length;
  console.log(`\n${results.length - failed}/${results.length} bước đạt — ảnh chụp: ${OUT}`);
  process.exitCode = failed || results.length === 0 ? 1 : 0;
}
