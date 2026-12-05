/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', 'sans-serif'],
        display: ['"Plus Jakarta Sans"', 'Inter', 'system-ui', 'sans-serif'],
        mono: ['"JetBrains Mono"', 'ui-monospace', 'monospace'],
      },
      colors: {
        curator: {
          canvas: '#faf8ff',
          desk: '#f8f9fa',
          paper: '#ffffff',
          surface: '#faf8ff',
          container: '#eaedff',
          border: '#e2e8f0',
          'border-subtle': '#eef2f6',
          'border-focus': '#4f46e5',
          ink: {
            DEFAULT: '#0f172a',
            primary: '#0f172a',
            secondary: '#475569',
            muted: '#94a3b8',
            faint: '#cbd5e1',
          },
          primary: {
            DEFAULT: '#4f46e5',
            hover: '#4338ca',
            deep: '#3525cd',
            light: '#eef2ff',
            container: '#dad7ff',
          },
          emerald: {
            DEFAULT: '#10b981',
            hover: '#059669',
            deep: '#006c49',
            light: '#ecfdf5',
            container: '#6cf8bb',
            text: '#065f46',
          },
          amber: {
            DEFAULT: '#f59e0b',
            hover: '#d97706',
            light: '#fef3c7',
            text: '#92400e',
          },
          violet: {
            DEFAULT: '#8b5cf6',
            hover: '#7c3aed',
            deep: '#571ac0',
            light: '#f5f3ff',
            container: '#e3d5ff',
            text: '#6d28d9',
          },
          rose: {
            DEFAULT: '#ef4444',
            hover: '#dc2626',
            deep: '#ba1a1a',
            light: '#fef2f2',
            container: '#ffdad6',
            text: '#991b1b',
          }
        },
        brand: {
          50: '#eef2ff',
          100: '#e0e7ff',
          500: '#6366f1',
          600: '#4f46e5',
          700: '#4338ca',
        }
      },
      boxShadow: {
        'curator-card': '0 1px 3px 0 rgba(15, 23, 42, 0.04), 0 10px 25px -5px rgba(15, 23, 42, 0.05)',
        'curator-inspector': '0 4px 6px -1px rgba(15, 23, 42, 0.04), 0 2px 4px -2px rgba(15, 23, 42, 0.03)',
        'curator-float': '0 20px 25px -5px rgba(15, 23, 42, 0.08), 0 8px 10px -6px rgba(15, 23, 42, 0.04)',
      },
      borderRadius: {
        'curator-sm': '0.25rem',
        'curator': '0.5rem',
        'curator-md': '0.75rem',
        'curator-lg': '1rem',
        'curator-xl': '1.5rem',
      }
    },
  },
  plugins: [],
}
