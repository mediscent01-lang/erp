/* SHIFTI ERP Tailwind 빌드 설정 (2026-12-04)
 * erp-tailwind.css 를 만든다. 화면에서 Tailwind 클래스를 새로 쓰면 다시 빌드한다:
 *   npx tailwindcss@3.4.16 -c tailwind.config.cjs -i tailwind.input.css -o erp-tailwind.css --minify
 * 클래스 이름을 문자열로 조합하면('bg-' + 색 + '-50') 빌드가 찾지 못하므로 safelist 에 넣는다.
 */
module.exports = {
  content: ['./index.html', './*.js'],
  safelist: [
    /* index.html AI 운영 브리핑: 'bg-' + x.tone + '-50' 등 (tone: emerald·orange·yellow·slate) */
    'bg-emerald-50', 'border-emerald-200', 'text-emerald-700',
    'bg-orange-50', 'border-orange-200', 'text-orange-700',
    'bg-yellow-50', 'border-yellow-200', 'text-yellow-700',
    'bg-slate-50', 'border-slate-200', 'text-slate-700'
  ],
  theme: {
    extend: {
      colors: { brand: { 50: '#f0fdf9', 100: '#ccfbef', 400: '#2dd4bf', 500: '#0d9488', 600: '#0f766e', 900: '#134e4a' } },
      fontFamily: { sans: ['Pretendard', 'system-ui', 'sans-serif'], mono: ['IBM Plex Mono', 'monospace'] }
    }
  }
};
