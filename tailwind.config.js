/** @type {import('tailwindcss').Config} */
export default {
  // Tailwind hanya menghasilkan CSS untuk class yang benar-benar dipakai di file-file ini
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        // Warna utama aplikasi (indigo gelap) agar konsisten di seluruh komponen
        brand: {
          50: '#eef2ff',
          100: '#e0e7ff',
          500: '#6366f1',
          600: '#4f46e5',
          700: '#4338ca',
          900: '#1e1b4b',
        },
      },
      boxShadow: {
        card: '0 1px 2px rgba(15, 23, 42, 0.06), 0 4px 16px rgba(15, 23, 42, 0.06)',
        float: '0 8px 24px rgba(15, 23, 42, 0.18)',
      },
    },
  },
  plugins: [],
};
