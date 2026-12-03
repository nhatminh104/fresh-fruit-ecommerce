// Lớp Tailwind dùng chung cho trang admin (ô nhập, nhãn, liên kết, bảng).
export const inputCls =
  'w-full rounded-md border border-surface-border bg-white px-3.5 py-2.5 text-sm text-ink outline-none transition-colors placeholder:text-ink-light focus:border-brand-500 focus:ring-2 focus:ring-brand-100';
// Ô chọn trong thanh lọc: rộng theo nội dung, không kéo hết hàng.
export const selectCls =
  'w-auto rounded-md border border-surface-border bg-white py-2 pl-3 pr-8 text-sm text-ink outline-none transition-colors focus:border-brand-500 focus:ring-2 focus:ring-brand-100';
export const labelCls = 'block text-sm font-semibold text-ink';
export const linkCls = 'inline-flex items-center gap-1 text-xs font-bold text-brand-600 hover:text-brand-700';

// Bảng: thead nền subtle, hàng phân cách mảnh, chữ ink.
export const table = {
  wrap: 'overflow-x-auto',
  table: 'w-full text-sm',
  headRow: 'border-y border-surface-border bg-surface-subtle text-left text-xs font-semibold text-ink-muted',
  th: 'whitespace-nowrap px-4 py-3 first:pl-5 last:pr-5',
  body: 'divide-y divide-surface-border',
  row: 'transition-colors hover:bg-surface-subtle',
  td: 'px-4 py-3 align-middle text-ink first:pl-5 last:pr-5',
};
