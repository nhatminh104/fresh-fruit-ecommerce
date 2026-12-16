// Trạng thái bán của Sản phẩm: danh mục bị ẩn thì sản phẩm cũng ngừng bán dù bản thân đang bật (GLOSSARY: Danh mục).
export const SALE_STATUS = {
  selling: { label: 'Đang bán', tone: 'brand' },
  categoryHidden: { label: 'Ngừng bán (danh mục ẩn)', tone: 'warning' },
  hidden: { label: 'Đã ẩn' },
};

export const saleStatus = (product, category = product.category) => {
  if (product.isActive === false) return 'hidden';
  return category?.isActive === false ? 'categoryHidden' : 'selling';
};
