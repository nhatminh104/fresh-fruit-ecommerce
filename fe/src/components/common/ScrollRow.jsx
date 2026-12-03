import { useRef } from 'react';
import SectionHeading from './SectionHeading';

// Section cuộn ngang có mũi tên trên tiêu đề (không dùng thư viện carousel).
// itemClassName quy định bề rộng mỗi ô, ví dụ "w-1/2 sm:w-1/3 lg:w-1/4".
export default function ScrollRow({ title, link, linkLabel, items, renderItem, itemClassName = 'w-[46%] sm:w-1/3 lg:w-1/4' }) {
  const ref = useRef(null);
  const scroll = (direction) => {
    const node = ref.current;
    if (node) node.scrollBy({ left: direction * node.clientWidth * 0.9, behavior: 'smooth' });
  };
  if (!items?.length) return null;
  return (
    <section>
      <SectionHeading title={title} link={link} linkLabel={linkLabel} onPrev={() => scroll(-1)} onNext={() => scroll(1)} />
      <div ref={ref} className="-mx-1.5 flex snap-x snap-mandatory overflow-x-auto scroll-smooth pb-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {items.map((item, index) => (
          <div key={item._id || index} className={`shrink-0 snap-start px-1.5 ${itemClassName}`}>
            {renderItem(item)}
          </div>
        ))}
      </div>
    </section>
  );
}
