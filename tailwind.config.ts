import type { Config } from 'tailwindcss';

const config: Config = {
  content: [
    './src/pages/**/*.{js,ts,jsx,tsx,mdx}',
    './src/components/**/*.{js,ts,jsx,tsx,mdx}',
    './src/app/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  theme: {
    extend: {
      fontSize: {
        meta: ['12px', { lineHeight: '16px' }],
        table: ['13px', { lineHeight: '18px' }],
        body: ['15px', { lineHeight: '22px' }],
        'section-title': ['18px', { lineHeight: '24px' }],
        kpi: ['24px', { lineHeight: '28px' }],
      },
      colors: {
        hpi: {
          blue: '#0B2545',
          navy: '#133C55',
          teal: '#134074',
          accent: '#006494',
          light: '#EEF4F8',
        },
      },
    },
  },
  plugins: [],
};
export default config;
