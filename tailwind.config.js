import typography from '@tailwindcss/typography'

// `slate` and `indigo` read CSS variables so a blog's theme (src/lib/theme.js)
// can recolor them. The defaults live in src/index.css and match Tailwind's own.
/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        slate: {
        50: 'rgb(var(--slate-50) / <alpha-value>)',
        100: 'rgb(var(--slate-100) / <alpha-value>)',
        200: 'rgb(var(--slate-200) / <alpha-value>)',
        300: 'rgb(var(--slate-300) / <alpha-value>)',
        400: 'rgb(var(--slate-400) / <alpha-value>)',
        500: 'rgb(var(--slate-500) / <alpha-value>)',
        600: 'rgb(var(--slate-600) / <alpha-value>)',
        700: 'rgb(var(--slate-700) / <alpha-value>)',
        800: 'rgb(var(--slate-800) / <alpha-value>)',
        900: 'rgb(var(--slate-900) / <alpha-value>)',
        950: 'rgb(var(--slate-950) / <alpha-value>)',
      },
        indigo: {
        50: 'rgb(var(--indigo-50) / <alpha-value>)',
        100: 'rgb(var(--indigo-100) / <alpha-value>)',
        200: 'rgb(var(--indigo-200) / <alpha-value>)',
        300: 'rgb(var(--indigo-300) / <alpha-value>)',
        400: 'rgb(var(--indigo-400) / <alpha-value>)',
        500: 'rgb(var(--indigo-500) / <alpha-value>)',
        600: 'rgb(var(--indigo-600) / <alpha-value>)',
        700: 'rgb(var(--indigo-700) / <alpha-value>)',
        800: 'rgb(var(--indigo-800) / <alpha-value>)',
        900: 'rgb(var(--indigo-900) / <alpha-value>)',
        950: 'rgb(var(--indigo-950) / <alpha-value>)',
      },
      },
    },
  },
  plugins: [typography],
}
