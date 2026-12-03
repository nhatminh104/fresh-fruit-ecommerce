import Login from './Login';

// Đăng nhập quản trị: cùng form với khách, hiển thị trong AuthLayout (ảnh trái cây + form, không header/footer).
export default function AdminLogin() {
  return <Login portal="admin" />;
}
