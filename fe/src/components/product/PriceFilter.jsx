import { useEffect, useState } from 'react';
import { formatCurrency } from '../../utils/formatCurrency';

const PRESETS = [
  { label: 'Dưới 100.000đ', min: '', max: '100000' },
  { label: '100.000đ – 200.000đ', min: '100000', max: '200000' },
  { label: '200.000đ – 500.000đ', min: '200000', max: '500000' },
  { label: 'Trên 500.000đ', min: '500000', max: '' },
];

// Lọc theo khoảng giá ở sidebar: chọn nhanh một khoảng, hoặc nhập tay rồi bấm Áp dụng.
export default function PriceFilter({ minPrice, maxPrice, onChange }) {
  const [min, setMin] = useState(minPrice);
  const [max, setMax] = useState(maxPrice);
  useEffect(() => {
    setMin(minPrice);
    setMax(maxPrice);
  }, [minPrice, maxPrice]);

  const submit = (event) => {
    event.preventDefault();
    onChange({ minPrice: min, maxPrice: max });
  };

  const input =
    'h-9 w-full min-w-0 rounded-md border border-surface-border bg-white px-2.5 text-sm text-ink outline-none focus:border-brand-400 focus:ring-2 focus:ring-brand-100';

  return (
    <section className="rounded-lg border border-surface-border bg-white p-4">
      <h2 className="border-b border-surface-border pb-3 font-display text-lg font-bold text-ink">Lọc theo giá</h2>
      <ul className="mt-3 space-y-1">
        {PRESETS.map((preset) => {
          const active = minPrice === preset.min && maxPrice === preset.max;
          return (
            <li key={preset.label}>
              <button
                type="button"
                onClick={() => onChange(active ? { minPrice: '', maxPrice: '' } : { minPrice: preset.min, maxPrice: preset.max })}
                aria-pressed={active}
                className={`flex w-full items-center gap-2.5 rounded px-1 py-1.5 text-left text-sm ${active ? 'font-bold text-brand-700' : 'text-ink hover:text-brand-600'}`}
              >
                <span className={`grid h-4 w-4 shrink-0 place-items-center rounded-full border ${active ? 'border-brand-500' : 'border-surface-border'}`}>
                  {active && <span className="h-2 w-2 rounded-full bg-brand-500" />}
                </span>
                {preset.label}
              </button>
            </li>
          );
        })}
      </ul>
      <form onSubmit={submit} className="mt-3 border-t border-surface-border pt-3">
        <div className="flex items-center gap-2">
          <input className={input} type="number" min="0" step="5000" placeholder="Từ" aria-label="Giá tối thiểu" value={min} onChange={(e) => setMin(e.target.value)} />
          <span className="text-ink-light">–</span>
          <input className={input} type="number" min="0" step="5000" placeholder="Đến" aria-label="Giá tối đa" value={max} onChange={(e) => setMax(e.target.value)} />
        </div>
        <button type="submit" className="btn-primary mt-3 w-full py-2 text-xs">
          Áp dụng
        </button>
        {(minPrice || maxPrice) && (
          <p className="mt-2 text-center text-xs text-ink-muted">
            Đang lọc: {minPrice ? formatCurrency(minPrice) : '0đ'} – {maxPrice ? formatCurrency(maxPrice) : 'không giới hạn'}
          </p>
        )}
      </form>
    </section>
  );
}
