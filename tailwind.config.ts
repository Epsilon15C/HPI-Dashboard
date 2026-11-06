import type { Config } from 'tailwindcss';

const config: Config = {
  content: [
    './src/pages/**/*.{js,ts,jsx,tsx,mdx}',
    './src/components/**/*.{js,ts,jsx,tsx,mdx}',
    './src/app/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  theme: {
    extend: {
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
