// Mô tả OpenAPI 3 của Fresh Fruit API, hiển thị bằng Swagger UI tại /api/docs.
// Đây là tài liệu API duy nhất của dự án: khi thêm/sửa endpoint hoặc trường trả về, cập nhật file này.
import { ADMIN_ORDER_TARGETS } from '../config/businessRules.js';

const ref = (name) => ({ $ref: `#/components/schemas/${name}` });
const idParam = (name = 'id', description = 'ObjectId') => ({ name, in: 'path', required: true, schema: { type: 'string' }, description });
const json = (schema, example) => ({ required: true, content: { 'application/json': { schema, ...(example ? { example } : {}) } } });
const ok = (description = 'Thành công') => ({ description, content: { 'application/json': { schema: ref('Success') } } });
const errors = (...codes) => Object.fromEntries(codes.map((code) => [code, { $ref: `#/components/responses/E${code}` }]));
const auth = [{ bearerAuth: [] }];

const op = (tag, summary, { description, params, body, secured = false, status = 200, codes = [] } = {}) => ({
  tags: [tag],
  summary,
  ...(description ? { description } : {}),
  ...(params ? { parameters: params } : {}),
  ...(body ? { requestBody: body } : {}),
  ...(secured ? { security: auth } : {}),
  responses: { [status]: ok(status === 201 ? 'Đã tạo' : 'Thành công'), ...errors(...(secured ? [401, 403, ...codes] : codes)) }
});

const productBody = {
  type: 'object',
  properties: {
    name: { type: 'string' }, slug: { type: 'string', example: 'tao-envy' }, description: { type: 'string' },
    category: { type: 'string', description: 'ObjectId danh mục' }, price: { type: 'integer', description: 'VND, số nguyên' }, originalPrice: { type: 'integer', nullable: true, description: 'Giá trước giảm, không thấp hơn price' },
    unit: { type: 'string', example: 'kg' }, origin: { type: 'string', example: 'New Zealand' }, images: { type: 'array', items: { type: 'string' } },
    stock: { type: 'integer', description: 'Chỉ nhận khi tạo; sau đó dùng /admin/inventory' }, lowStockAt: { type: 'integer', example: 5, description: 'Chỉ nhận khi tạo; sau đó dùng /admin/inventory' },
    isFeatured: { type: 'boolean' }, isActive: { type: 'boolean' }
  }
};
const categoryBody = { type: 'object', properties: { name: { type: 'string' }, slug: { type: 'string' }, description: { type: 'string' }, image: { type: 'string' }, isActive: { type: 'boolean' } } };
const voucherBody = {
  type: 'object',
  properties: {
    code: { type: 'string', example: 'TET2026' }, description: { type: 'string' }, discountType: { type: 'string', enum: ['percent', 'fixed'] },
    discountValue: { type: 'number', description: 'percent: 0–100; fixed: số nguyên VND, không lớn hơn minOrderValue' }, minOrderValue: { type: 'integer' }, maxDiscount: { type: 'integer', minimum: 1, nullable: true, description: 'Chỉ cho voucher percent; bỏ trống = không giới hạn. Voucher fixed luôn bỏ trống field này.' },
    startDate: { type: 'string', format: 'date-time' }, endDate: { type: 'string', format: 'date-time' }, usageLimit: { type: 'integer', nullable: true, description: 'Tổng lượt cho cả cửa hàng; trống = không giới hạn' }, perUserLimit: { type: 'integer', nullable: true, description: 'Số đơn chưa hủy tối đa mỗi khách dùng mã; trống = không giới hạn theo khách' }, isPublic: { type: 'boolean', description: 'false = mã riêng, không hiện ở trang voucher' }, isActive: { type: 'boolean' }
  }
};
const addressBody = {
  type: 'object',
  properties: {
    recipientName: { type: 'string' }, phone: { type: 'string' },
    province: { type: 'string', description: 'Tên Tỉnh/Thành phố theo địa giới 2 cấp (34 tỉnh, từ 01/07/2025).' },
    ward: { type: 'string', description: 'Tên Phường/Xã, phải thuộc province. Quận/Huyện không còn nhận.' },
    streetAddress: { type: 'string' }, isDefault: { type: 'boolean' }
  },
  example: { recipientName: 'Nguyễn Văn A', phone: '0901234567', province: 'Thành phố Hồ Chí Minh', ward: 'Phường Sài Gòn', streetAddress: '1 Lê Lợi', isDefault: true }
};
const cartItemBody = json({ type: 'object', required: ['product', 'quantity'], properties: { product: { type: 'string' }, quantity: { type: 'integer', minimum: 1 } } });

export const openapiSpec = {
  openapi: '3.0.3',
  info: {
    title: 'Fresh Fruit API',
    version: '1.0.0',
    description: [
      'API cửa hàng trái cây Fresh. Mọi response: `{ success, data }` hoặc `{ success: false, message }`.',
      '',
      '**Cách thử API cần đăng nhập:** gọi `POST /auth/login` (khách) hoặc đăng nhập admin, copy `data.accessToken`,',
      'bấm nút **Authorize** và dán token. Access token sống ngắn; hết hạn thì dùng `POST /auth/refresh`.',
      '',
      'Lưu ý: các thao tác ở đây ghi thẳng vào database mà server đang kết nối.'
    ].join('\n')
  },
  servers: [{ url: '/api' }],
  tags: [
    { name: 'Hệ thống' }, { name: 'Auth' }, { name: 'Hồ sơ & Sổ địa chỉ' }, { name: 'Sản phẩm & Danh mục' },
    { name: 'Giỏ hàng' }, { name: 'Đơn hàng & Thanh toán' }, { name: 'Voucher' }, { name: 'Wishlist' }, { name: 'Đánh giá' }, { name: 'Liên hệ' },
    { name: 'Admin' }
  ],
  components: {
    securitySchemes: { bearerAuth: { type: 'http', scheme: 'bearer', bearerFormat: 'JWT' } },
    schemas: {
      Success: { type: 'object', properties: { success: { type: 'boolean', example: true }, data: {} } },
      Error: { type: 'object', properties: { success: { type: 'boolean', example: false }, message: { type: 'string' } } }
    },
    responses: Object.fromEntries(
      [
        [400, 'Dữ liệu không hợp lệ'], [401, 'Chưa đăng nhập hoặc token hết hạn'], [403, 'Không đủ quyền'],
        [404, 'Không tìm thấy'], [409, 'Xung đột trạng thái / tồn kho'], [429, 'Quá nhiều yêu cầu']
      ].map(([code, description]) => [`E${code}`, { description, content: { 'application/json': { schema: ref('Error') } } }])
    )
  },
  paths: {
    '/health': { get: op('Hệ thống', 'Tình trạng API và kết nối database') },

    '/auth/register': {
      post: op('Auth', 'Đăng ký tài khoản khách hàng', {
        status: 201, codes: [400, 409, 429],
        body: json({ type: 'object', required: ['fullName', 'email', 'password'], properties: { fullName: { type: 'string' }, email: { type: 'string' }, password: { type: 'string', description: 'Tối thiểu 8 ký tự, có chữ và số' }, confirmPassword: { type: 'string' }, phone: { type: 'string' } } },
          { fullName: 'Khách Test', email: 'khach@example.com', password: 'Matkhau123', confirmPassword: 'Matkhau123' })
      })
    },
    '/auth/login': {
      post: op('Auth', 'Đăng nhập (khách hàng hoặc admin)', {
        description: 'Gửi `role` để giới hạn cổng: `"admin"` như trang /admin-login, `"customer"` như trang /login. Sai cổng → 403.',
        codes: [400, 401, 403, 429],
        body: json({ type: 'object', required: ['email', 'password'], properties: { email: { type: 'string' }, password: { type: 'string' }, role: { type: 'string', enum: ['customer', 'admin'] } } }, { email: 'khach@example.com', password: 'Matkhau123', role: 'customer' })
      })
    },
    '/auth/refresh': { post: op('Auth', 'Đổi refresh token (token cũ bị vô hiệu)', { codes: [400, 401, 429], body: json({ type: 'object', required: ['refreshToken'], properties: { refreshToken: { type: 'string' } } }) }) },
    '/auth/logout': { post: op('Auth', 'Đăng xuất (thu hồi phiên)', { body: json({ type: 'object', properties: { refreshToken: { type: 'string' } } }) }) },
    '/auth/forgot-password': { post: op('Auth', 'Quên mật khẩu', { description: 'Chỉ khi `NODE_ENV=development` response mới kèm `resetToken`.', codes: [400, 429], body: json({ type: 'object', required: ['email'], properties: { email: { type: 'string' } } }) }) },
    '/auth/reset-password': { post: op('Auth', 'Đặt lại mật khẩu bằng reset token', { codes: [400, 429], body: json({ type: 'object', required: ['token', 'password'], properties: { token: { type: 'string' }, password: { type: 'string' }, confirmPassword: { type: 'string' } } }) }) },
    '/auth/me': { get: op('Auth', 'Người dùng hiện tại', { secured: true }) },
    '/auth/logout-all': { post: op('Auth', 'Đăng xuất mọi thiết bị', { secured: true }) },
    '/auth/change-password': { post: op('Auth', 'Đổi mật khẩu (thu hồi mọi phiên)', { secured: true, codes: [400, 429], body: json({ type: 'object', required: ['currentPassword', 'newPassword'], properties: { currentPassword: { type: 'string' }, newPassword: { type: 'string' } } }) }) },

    '/users/me': {
      get: op('Hồ sơ & Sổ địa chỉ', 'Xem hồ sơ', { secured: true }),
      patch: op('Hồ sơ & Sổ địa chỉ', 'Sửa hồ sơ', { secured: true, codes: [400], body: json({ type: 'object', properties: { fullName: { type: 'string' }, phone: { type: 'string' } } }) })
    },
    '/addresses': {
      get: op('Hồ sơ & Sổ địa chỉ', 'Danh sách địa chỉ (khách hàng)', { secured: true }),
      post: op('Hồ sơ & Sổ địa chỉ', 'Thêm địa chỉ', { secured: true, status: 201, codes: [400], body: json(addressBody) })
    },
    '/addresses/{id}': {
      patch: op('Hồ sơ & Sổ địa chỉ', 'Sửa địa chỉ (cho phép sửa một phần)', { secured: true, params: [idParam()], codes: [400, 404], body: json(addressBody) }),
      delete: op('Hồ sơ & Sổ địa chỉ', 'Xóa địa chỉ', { secured: true, params: [idParam()], codes: [404] })
    },

    '/products': {
      get: op('Sản phẩm & Danh mục', 'Danh sách sản phẩm đang bán', {
        codes: [400],
        params: [
          { name: 'search', in: 'query', schema: { type: 'string' } },
          { name: 'category', in: 'query', schema: { type: 'string' }, description: 'slug hoặc ObjectId' },
          { name: 'minPrice', in: 'query', schema: { type: 'number' } },
          { name: 'maxPrice', in: 'query', schema: { type: 'number' } },
          { name: 'sort', in: 'query', schema: { type: 'string', enum: ['newest', 'price_asc', 'price_desc', 'popular'] } },
          { name: 'featured', in: 'query', schema: { type: 'string', enum: ['true'] } },
          { name: 'page', in: 'query', schema: { type: 'integer', default: 1 } },
          { name: 'limit', in: 'query', schema: { type: 'integer', default: 12, maximum: 50 } }
        ]
      })
    },
    '/products/{idOrSlug}': { get: op('Sản phẩm & Danh mục', 'Chi tiết sản phẩm', { params: [idParam('idOrSlug', 'ObjectId hoặc slug')], codes: [404] }) },
    '/categories': { get: op('Sản phẩm & Danh mục', 'Danh sách danh mục') },

    '/carts': {
      get: op('Giỏ hàng', 'Xem giỏ hàng', { secured: true, description: 'items[].product.sellable = false khi sản phẩm đã tắt hoặc thuộc danh mục đã ẩn (không đặt được).' }),
      delete: op('Giỏ hàng', 'Xóa toàn bộ giỏ', { secured: true })
    },
    '/carts/items': {
      post: op('Giỏ hàng', 'Thêm sản phẩm vào giỏ', { secured: true, status: 201, codes: [400, 404, 409], description: 'Cộng dồn nếu đã có dòng; tổng mỗi sản phẩm không quá Tồn kho và không quá 50.', body: cartItemBody }),
      patch: op('Giỏ hàng', 'Đổi số lượng', { secured: true, codes: [400, 404, 409], description: 'Số lượng không quá Tồn kho và không quá 50.', body: cartItemBody })
    },
    '/carts/items/{productId}': { delete: op('Giỏ hàng', 'Bỏ sản phẩm khỏi giỏ', { secured: true, params: [idParam('productId')] }) },

    '/orders': {
      get: op('Đơn hàng & Thanh toán', 'Đơn hàng của tôi', { secured: true }),
      post: op('Đơn hàng & Thanh toán', 'Checkout: tạo đơn từ toàn bộ giỏ trên server', {
        secured: true, status: 201, codes: [400, 404, 409, 429],
        description: 'Giỏ rỗng → 400. `addressId` phải thuộc sổ địa chỉ của chính khách. Tổng tiền do server tính. Gửi lại cùng `idempotencyKey` trả về đơn đã tạo; cùng key mà khác addressId/voucherCode/paymentMethod → 409.',
        body: json({ type: 'object', required: ['addressId', 'paymentMethod'], properties: { addressId: { type: 'string' }, paymentMethod: { type: 'string', enum: ['cod', 'mock'] }, voucherCode: { type: 'string' }, note: { type: 'string' }, idempotencyKey: { type: 'string', minLength: 8, maxLength: 120 } } })
      })
    },
    '/orders/{id}': { get: op('Đơn hàng & Thanh toán', 'Chi tiết đơn', { secured: true, description: 'Đơn đã hoàn tiền kèm refund: { amount, refundedAt }.', params: [idParam()], codes: [404] }) },
    '/orders/{id}/cancel': { post: op('Đơn hàng & Thanh toán', 'Hủy đơn chưa thanh toán', { secured: true, params: [idParam()], codes: [400, 404, 409] }) },
    '/orders/{id}/receive': { post: op('Đơn hàng & Thanh toán', 'Đã nhận hàng: đơn đang giao → đã giao', { secured: true, description: 'Chỉ đơn shipping của chính khách. Đơn COD được ghi nhận đã thanh toán (paidAt). Khách không phản hồi sau 7 ngày thì hệ thống tự xác nhận.', params: [idParam()], codes: [400, 403, 404, 409] }) },
    '/orders/{id}/return': { post: op('Đơn hàng & Thanh toán', 'Trả hàng: đơn đang giao → đã hủy', { secured: true, description: 'Chỉ đơn shipping của chính khách. Hoàn Tồn kho, lượt Voucher, hoàn tiền nếu đã thanh toán (kèm refund: { amount, refundedAt }); ghi returnedAt.', params: [idParam()], codes: [400, 403, 404, 409] }) },
    '/payments': {
      post: op('Đơn hàng & Thanh toán', 'Thanh toán đơn (online hoặc khi nhận hàng)', {
        secured: true, status: 201, codes: [400, 404, 409, 429],
        description: 'Thanh toán online (method `mock`): chỉ khi đơn còn pending; trả paid ngay và chuyển đơn sang confirmed. Đơn thanh toán online chưa trả tiền quá 30 phút bị tự hủy; trả tiền cho đơn đã quá hạn thì đơn bị hủy ngay và trả 400.',
        body: json({ type: 'object', required: ['orderId', 'method'], properties: { orderId: { type: 'string' }, method: { type: 'string', enum: ['cod', 'mock'] }, amount: { type: 'integer' } } })
      })
    },

    '/vouchers': { get: op('Voucher', 'Voucher công khai đang dùng được', { description: 'Không cần đăng nhập. Chỉ người đã đăng nhập mới nhận trường code (và không thấy mã đã dùng hết số lần perUserLimit); khách vãng lai chỉ thấy ưu đãi.' }) },
    '/vouchers/quote': { post: op('Voucher', 'Kiểm tra voucher cho giỏ hiện tại', { secured: true, codes: [400, 409], description: 'Cùng luật với tạo đơn. 409 khi sản phẩm trong giỏ không đủ tồn kho.', body: json({ type: 'object', required: ['code'], properties: { code: { type: 'string' } } }, { code: 'GIAM50K' }) }) },

    '/wishlists': { get: op('Wishlist', 'Danh sách wishlist', { secured: true, description: 'Chỉ gồm sản phẩm đang bán (ẩn sản phẩm đã tắt hoặc thuộc danh mục đã ẩn).' }) },
    '/wishlists/items': { post: op('Wishlist', 'Thêm vào wishlist', { secured: true, status: 201, codes: [400, 404], body: json({ type: 'object', required: ['product'], properties: { product: { type: 'string' } } }) }) },
    '/wishlists/items/{productId}': { delete: op('Wishlist', 'Bỏ khỏi wishlist', { secured: true, params: [idParam('productId')] }) },

    '/contacts': {
      post: op('Liên hệ', 'Gửi yêu cầu liên hệ', { secured: true, status: 201, codes: [400, 429], description: 'Tên, email lấy từ tài khoản đăng nhập.', body: json({ type: 'object', required: ['subject', 'message'], properties: { subject: { type: 'string', maxLength: 200 }, message: { type: 'string', maxLength: 2000 } } }) })
    },
    '/contacts/mine': { get: op('Liên hệ', 'Yêu cầu liên hệ của tôi (kèm phản hồi của cửa hàng)', { secured: true }) },

    '/reviews/product/{productId}': { get: op('Đánh giá', 'Đánh giá đang hiển thị của sản phẩm, mới nhất trước', { description: 'Trả về { items, pagination: { page, limit, total, totalPages } }.', codes: [400], params: [idParam('productId'), { name: 'page', in: 'query', schema: { type: 'integer', default: 1 } }, { name: 'limit', in: 'query', schema: { type: 'integer', default: 10, maximum: 50 } }] }) },
    '/reviews/latest': { get: op('Đánh giá', 'Đánh giá đang hiển thị mới nhất của sản phẩm đang bán', { params: [{ name: 'limit', in: 'query', schema: { type: 'integer', default: 6, maximum: 20 } }] }) },
    '/reviews/mine': { get: op('Đánh giá', 'Đánh giá của tôi', { secured: true }) },
    '/reviews': {
      post: op('Đánh giá', 'Gửi đánh giá (hiển thị ngay)', {
        secured: true, status: 201, codes: [400, 404, 409],
        description: 'Chỉ cho sản phẩm trong đơn đã giao hoặc đã trả hàng; mỗi khách một đánh giá cho mỗi sản phẩm.',
        body: json({ type: 'object', required: ['product', 'rating'], properties: { product: { type: 'string' }, rating: { type: 'integer', minimum: 1, maximum: 5 }, comment: { type: 'string', maxLength: 1000 }, order: { type: 'string' } } })
      })
    },

    '/admin/dashboard': { get: op('Admin', 'Số liệu tổng quan', { secured: true, description: 'Trả về: users, customers, products (đang bán), orders, pendingOrders, revenue (đơn đã thanh toán, chưa hủy), ordersByStatus, ordersByPayment, monthlyRevenue (6 tháng theo ngày thanh toán, giờ Việt Nam), dailyRevenue (từng ngày của tháng này, theo ngày thanh toán), topProducts (5 sản phẩm, kèm image, price, unit, slug, sellable; revenue = doanh số trước giảm giá voucher), totalSold (tổng số lượng đã bán của mọi sản phẩm — mẫu số cho % bán chạy), lowStockCount, lowStockProducts (tối đa 5 sản phẩm tồn thấp nhất: name, stock, lowStockAt, images), recentOrders, latestReviews (4 đánh giá mới nhất).' }) },
    '/admin/counters': { get: op('Admin', 'Số đếm cho badge topbar/sidebar', { secured: true, description: 'Trả về: pendingOrders (đơn chờ xác nhận mà admin xác nhận được, không gồm đơn thanh toán online chưa trả tiền), lowStockCount (sản phẩm đang bán sắp hết hàng), openContacts (yêu cầu liên hệ chưa trả lời). Nhẹ hơn /admin/dashboard, gọi mỗi lần đổi trang.' }) },
    '/admin/products': {
      get: op('Admin', 'Danh sách sản phẩm (gồm cả ngừng bán)', { secured: true }),
      post: op('Admin', 'Tạo sản phẩm', { secured: true, status: 201, codes: [400, 409], body: json(productBody) })
    },
    '/admin/products/{id}': {
      get: op('Admin', 'Chi tiết sản phẩm', { secured: true, params: [idParam()], codes: [400, 404] }),
      patch: op('Admin', 'Sửa sản phẩm (không nhận stock, lowStockAt; gửi null/"" để xóa field tùy chọn)', { secured: true, params: [idParam()], codes: [400, 404], body: json(productBody) }),
      delete: op('Admin', 'Xóa hẳn sản phẩm (gỡ khỏi giỏ hàng, wishlist; 409 nếu đã có đơn hàng hoặc đánh giá, khi đó ẩn bằng PATCH isActive=false)', { secured: true, params: [idParam()], codes: [400, 404, 409] })
    },
    '/admin/categories': {
      get: op('Admin', 'Danh sách danh mục', { secured: true }),
      post: op('Admin', 'Tạo danh mục', { secured: true, status: 201, codes: [400, 409], body: json(categoryBody) })
    },
    '/admin/categories/{id}': {
      get: op('Admin', 'Chi tiết danh mục', { secured: true, params: [idParam()], codes: [404] }),
      patch: op('Admin', 'Sửa danh mục', { secured: true, params: [idParam()], codes: [400, 404], body: json(categoryBody) }),
      delete: op('Admin', 'Xóa hẳn danh mục (409 nếu còn sản phẩm)', { secured: true, params: [idParam()], codes: [400, 404, 409] })
    },
    '/admin/orders': { get: op('Admin', 'Tất cả đơn hàng', { secured: true }) },
    '/admin/orders/{id}': {
      get: op('Admin', 'Chi tiết đơn', { secured: true, description: 'Đơn đã hoàn tiền kèm refund: { amount, refundedAt }.', params: [idParam()], codes: [404] }),
      patch: op('Admin', 'Đổi trạng thái đơn', {
        secured: true, params: [idParam()], codes: [400, 404, 409],
        description: 'pending → confirmed → shipping; pending|confirmed → cancelled. Đơn shipping chỉ khách chuyển tiếp (receive/return). 409 nếu trạng thái vừa bị đổi.',
        body: json({ type: 'object', required: ['status'], properties: { status: { type: 'string', enum: ADMIN_ORDER_TARGETS } } })
      })
    },
    '/admin/users': { get: op('Admin', 'Danh sách người dùng', { secured: true, description: 'Không gồm tài khoản đã xóa và chính admin đang gọi.' }) },
    '/admin/users/{id}/temporary-password': {
      post: op('Admin', 'Đặt mật khẩu tạm cho khách hàng (trả về một lần, thu hồi mọi phiên đăng nhập của khách; không dùng cho chính mình hoặc tài khoản admin)', { secured: true, params: [idParam()], codes: [400, 404] })
    },
    '/admin/users/{id}': {
      get: op('Admin', 'Chi tiết người dùng', { secured: true, params: [idParam()], codes: [404] }),
      patch: op('Admin', 'Khóa / Mở khóa khách hàng (khóa thì thu hồi mọi phiên; không sửa hồ sơ, không đổi role, không áp cho tài khoản admin)', { secured: true, params: [idParam()], codes: [400, 404], body: json({ type: 'object', required: ['status'], properties: { status: { type: 'string', enum: ['active', 'blocked'] } } }) }),
      delete: op('Admin', 'Xóa mềm tài khoản khách hàng (status=deleted, thu hồi phiên; giữ đơn hàng, đánh giá)', { secured: true, params: [idParam()], codes: [400, 404] })
    },
    '/admin/reviews': { get: op('Admin', 'Tất cả đánh giá', { secured: true, description: 'Kèm user { fullName, email } và product { name, images }.' }) },
    '/admin/reviews/{id}': {
      patch: op('Admin', 'Ẩn / hiện lại đánh giá', { secured: true, params: [idParam()], codes: [400, 404], body: json({ type: 'object', required: ['isHidden'], properties: { isHidden: { type: 'boolean' } } }) }),
      delete: op('Admin', 'Xóa đánh giá', { secured: true, params: [idParam()], codes: [404] })
    },
    '/admin/contacts': { get: op('Admin', 'Tất cả yêu cầu liên hệ', { secured: true, description: 'Kèm user { fullName, email, phone }. Chưa trả lời: không có repliedAt.' }) },
    '/admin/contacts/{id}': {
      patch: op('Admin', 'Trả lời yêu cầu liên hệ', { secured: true, params: [idParam()], codes: [400, 404], body: json({ type: 'object', required: ['reply'], properties: { reply: { type: 'string', maxLength: 2000 } } }) })
    },
    '/admin/vouchers': {
      get: op('Admin', 'Tất cả voucher', { secured: true }),
      post: op('Admin', 'Tạo voucher', { secured: true, status: 201, codes: [400, 409], body: json(voucherBody) })
    },
    '/admin/vouchers/{id}': {
      get: op('Admin', 'Chi tiết voucher', { secured: true, params: [idParam()], codes: [404] }),
      patch: op('Admin', 'Sửa voucher', { secured: true, params: [idParam()], codes: [400, 404], body: json(voucherBody) }),
      delete: op('Admin', 'Xóa hẳn voucher (409 nếu đã dùng trong đơn hàng, khi đó tắt bằng PATCH isActive=false)', { secured: true, params: [idParam()], codes: [400, 404, 409] })
    },
    '/admin/uploads': {
      post: op('Admin', 'Tải ảnh sản phẩm/danh mục lên', {
        secured: true, status: 201, codes: [400, 413],
        description: 'Body là nội dung file ảnh (Content-Type image/jpeg, image/png hoặc image/webp), tối đa 5MB. Định dạng được kiểm tra theo nội dung file. Trả về: url dạng /uploads/images/<uuid>.<đuôi>, dùng cho Product.images hoặc Category.image.',
        body: { required: true, content: { 'image/jpeg': { schema: { type: 'string', format: 'binary' } }, 'image/png': { schema: { type: 'string', format: 'binary' } }, 'image/webp': { schema: { type: 'string', format: 'binary' } } } }
      })
    },
    '/admin/inventory': { get: op('Admin', 'Tồn kho theo sản phẩm', { secured: true, description: 'Mỗi phần tử: product { _id, name, unit, isActive, sellable (đang bán: sản phẩm bật và danh mục bật), images (ảnh đầu tiên) }, stock, lowStockAt.' }) },
    '/admin/inventory/{productId}': {
      patch: op('Admin', 'Điều chỉnh tồn kho (cộng/trừ)', {
        secured: true, params: [idParam('productId')], codes: [400, 404, 409],
        body: json({ type: 'object', description: 'Gửi ít nhất một trong hai field.', properties: { adjustment: { type: 'integer', description: 'Số dương = nhập, số âm = xuất' }, lowStockAt: { type: 'integer', minimum: 0 } } }, { adjustment: 10 })
      })
    }
  }
};
