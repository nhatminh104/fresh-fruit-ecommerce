/** @type {import('tailwindcss').Config} */
// Phong cách xanh lá non, nền sáng, viền mảnh, bo góc nhỏ.
// brand-500/600 là màu nút: chữ trắng trên nền này đạt tương phản ≥ 4.5:1 (WCAG AA).
// brand-400 là lime của mẫu, chỉ dùng cho icon, viền, điểm nhấn trang trí (không đặt chữ nhỏ lên).
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        brand: {
          50: '#F2F8EA',
          100: '#E3F0D2',
          200: '#C8E2A8',
          300: '#A5CF78',
          400: '#6BA03A',
          500: '#56802E',
          600: '#4A6E27',
          700: '#3D5B20',
          800: '#2F4619',
          900: '#213112',
        },
        surface: {
          DEFAULT: '#FFFFFF',
          subtle: '#F7FAF3',
          muted: '#EEF5E6',
          border: '#E3EADB',
        },
        ink: {
          DEFAULT: '#1F2A1F',
          muted: '#5B6B5B',
          light: '#8A988A',
        },
        // Vàng: sao đánh giá, điểm nhấn nhỏ.
        accent: {
          DEFAULT: '#F5B400',
          hover: '#D99A00',
          light: '#FFF4CC',
        },
        // Cam: nhãn Đang giảm giá, badge giỏ hàng (chữ trắng đạt ≥ 4.5:1).
        sale: {
          DEFAULT: '#C2410C',
          light: '#FFEDD5',
        },
        // Alias cũ, giữ để các trang hiện có nhận màu mới.
        forest: '#1F2A1F',
        leaf: '#56802E',
        cream: '#FFFFFF',
        'cream-alt': '#F7FAF3',
        orange: '#C2410C',
      },
      fontFamily: {
        sans: ['"Be Vietnam Pro"', 'sans-serif'],
        display: ['Quicksand', 'sans-serif'],
        script: ['"Dancing Script"', 'cursive'],
      },
      // Bo góc nhỏ như mẫu: thu nhỏ các cấp lớn đang dùng khắp nơi.
      borderRadius: {
        xl: '0.625rem',
        '2xl': '0.75rem',
        '3xl': '1rem',
      },
      boxShadow: {
        subtle: '0 1px 2px 0 rgba(31, 42, 31, 0.05)',
        card: '0 2px 10px -2px rgba(31, 42, 31, 0.08)',
        elevated: '0 10px 28px -6px rgba(31, 42, 31, 0.16)',
      },
    },
  },
  plugins: [],
};
