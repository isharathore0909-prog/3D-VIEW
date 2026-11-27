/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    './index.html',
    './script/**/*.js',
    './css/input.css'
  ],
  safelist: [
    // KPI accent classes toggled at runtime
    'kpi-trees', 'kpi-height', 'kpi-max-height', 'kpi-diameter',
    'kpi-area', 'kpi-agb', 'kpi-carbon', 'kpi-co2',
    // State classes toggled via JS
    'open', 'active', 'visible', 'done', 'analyzing', 'complete', 'error',
    'loading', 'selected', 'tree-table-empty'
  ],
  theme: {
    extend: {
      fontFamily: {
        sans: [
          '-apple-system', 'BlinkMacSystemFont', '"Segoe UI"',
          'Roboto', '"Helvetica Neue"', 'Arial', 'sans-serif'
        ]
      }
    }
  },
  plugins: []
}
