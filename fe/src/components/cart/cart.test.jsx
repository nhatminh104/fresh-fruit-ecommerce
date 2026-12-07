import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import CartItem from './CartItem';
import CartSummary from './CartSummary';
import { formatCurrency } from '../../utils/formatCurrency';

const render = (node) => renderToStaticMarkup(<MemoryRouter>{node}</MemoryRouter>);
const line = (extra = {}) => ({ id: 'p1', name: 'Táo', price: 100000, quantity: 2, stock: 10, unit: 'kg', sellable: true, ...extra });
const noop = () => {};

describe('CartItem', () => {
  it('dòng ngừng bán hiện nhãn và khóa nút tăng số lượng', () => {
    const html = render(<table><tbody><CartItem item={line({ sellable: false })} onRemove={noop} onQuantityChange={noop} /></tbody></table>);
    expect(html).toContain('Ngừng bán, vui lòng xóa khỏi giỏ');
    expect(html).toMatch(/<button[^>]*disabled[^>]*aria-label="Tăng số lượng Táo"/);
  });

  it('dòng đang bán không có nhãn ngừng bán', () => {
    const html = render(<ul><CartItem variant="card" item={line()} onRemove={noop} onQuantityChange={noop} /></ul>);
    expect(html).not.toContain('Ngừng bán');
  });
});

describe('CartSummary', () => {
  it('giỏ có dòng ngừng bán: tạm tính chỉ gồm dòng còn bán, nút thanh toán bị khóa kèm lời nhắc', () => {
    const html = render(<CartSummary items={[line(), line({ id: 'p2', name: 'Lê', price: 50000, quantity: 1, sellable: false })]} />);
    expect(html).toContain('Tạm tính (1 sản phẩm)');
    expect(html).toContain(formatCurrency(200000));
    expect(html).not.toContain(formatCurrency(250000));
    expect(html).toContain('Giỏ có sản phẩm đã ngừng bán');
    expect(html).toMatch(/<button[^>]*disabled[^>]*>\s*<span>Tiến hành thanh toán/);
    expect(html).not.toContain('href="/checkout"');
  });

  it('giỏ toàn sản phẩm đang bán: có link sang checkout', () => {
    const html = render(<CartSummary items={[line()]} />);
    expect(html).toContain('href="/checkout"');
    expect(html).not.toContain('ngừng bán');
  });
});
