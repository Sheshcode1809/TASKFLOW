module.exports = {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    colors: {
      transparent: 'transparent', current: 'currentColor', white: '#FFFFFF',
      paper: '#FAF9F6', ink: '#1A1A19', stone: '#6B6A65', rule: '#E6E4DD',
      terracotta: '#C2410C', 'terracotta-light': '#D95D39', medium: '#B45309',
    },
    fontFamily: {
      serif: ['Instrument Serif', 'Georgia', 'serif'],
      sans: ['Inter', 'Segoe UI', 'sans-serif'],
      mono: ['JetBrains Mono', 'Consolas', 'monospace'],
    },
    borderRadius: { none: '0', sm: '2px', DEFAULT: '4px', md: '4px', lg: '6px', xl: '6px', '2xl': '6px', '3xl': '6px', full: '9999px' },
    boxShadow: { none: 'none' },
  },
  corePlugins: { ringWidth: false, ringColor: false, ringOpacity: false, ringOffsetWidth: false, ringOffsetColor: false, boxShadow: false },
  plugins: [],
}
