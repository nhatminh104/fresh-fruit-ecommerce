import { createContext, useContext } from 'react';

// Số đếm badge admin (đơn chờ xác nhận, sắp hết hàng, liên hệ chưa trả lời) do AdminLayout giữ.
// Trang gọi refreshCounters() sau thao tác làm đổi số đếm, vì layout chỉ tự tải lại khi đổi URL.
export const AdminCountersContext = createContext({ refreshCounters: () => {} });

export const useAdminCounters = () => useContext(AdminCountersContext);
