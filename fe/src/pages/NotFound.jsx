import { Link } from 'react-router-dom';
import PageContainer from '../components/layout/PageContainer';

export default function NotFound() {
  return (
    <PageContainer>
      <p className="eyebrow">Lỗi 404</p>
      <h1 className="mt-3 font-display text-5xl text-forest">Không tìm thấy trang</h1>
      <div className="mt-8 max-w-3xl rounded-3xl bg-white p-8 shadow-sm">
        <p className="leading-8 text-slate-600">Trang bạn tìm không tồn tại hoặc đã được di chuyển.</p>
        <Link className="btn-primary mt-7 inline-flex" to="/products">
          Khám phá sản phẩm
        </Link>
      </div>
    </PageContainer>
  );
}
