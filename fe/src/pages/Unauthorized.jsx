import { Link } from 'react-router-dom';
import PageContainer from '../components/layout/PageContainer';

export default function Unauthorized() {
  return (
    <PageContainer>
      <p className="eyebrow">Truy cập bị từ chối</p>
      <h1 className="mt-3 font-display text-5xl text-forest">Không có quyền truy cập</h1>
      <div className="mt-8 max-w-3xl rounded-3xl bg-white p-8 shadow-sm">
        <p className="leading-8 text-slate-600">Tài khoản của bạn không được phép xem trang này.</p>
        <Link className="btn-primary mt-7 inline-flex" to="/">
          Về trang chủ
        </Link>
      </div>
    </PageContainer>
  );
}
