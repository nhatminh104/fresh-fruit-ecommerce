// Xóa hẳn sản phẩm / danh mục / voucher: lời xác nhận dùng chung cho trang danh sách và trang chi tiết.
// Backend từ chối (409, kèm lý do) khi bản ghi còn được dùng; lúc đó Admin ẩn hoặc tắt thay vì xóa.
export const DELETE_CONFIRM = {
  products: {
    title: 'Xóa sản phẩm',
    message: (item) =>
      `Xóa hẳn sản phẩm "${item.name}"? Sản phẩm cũng bị gỡ khỏi giỏ hàng và wishlist của khách. Không thể hoàn tác. Sản phẩm đã có đơn hàng hoặc đánh giá thì chỉ ẩn được.`,
  },
  categories: {
    title: 'Xóa danh mục',
    message: (item) => `Xóa hẳn danh mục "${item.name}"? Không thể hoàn tác. Danh mục còn sản phẩm thì không xóa được.`,
  },
  vouchers: {
    title: 'Xóa voucher',
    message: (item) => `Xóa hẳn voucher ${item.code}? Không thể hoàn tác. Voucher đã dùng trong đơn hàng thì chỉ tắt được.`,
  },
};

// Nút "Xóa" trên mỗi dòng của AdminDataPage.
export const deleteAction = (resource) => ({
  label: 'Xóa',
  variant: 'danger',
  confirmTitle: DELETE_CONFIRM[resource].title,
  confirm: DELETE_CONFIRM[resource].message,
  confirmLabel: 'Xóa',
  danger: true,
  run: (item, service) => service.deleteAdmin(resource, item._id),
});
