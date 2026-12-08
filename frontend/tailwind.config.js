/** @type {import('tailwindcss').Config} */
const brandPalette = {
  50: "#fef2f2",
  100: "#fee2e2",
  200: "#fecaca",
  300: "#fca5a5",
  400: "#f87171",
  500: "#dc2626",
  600: "#bd1e1e",
  700: "#a71919",
  800: "#991b1b",
  900: "#7f1d1d",
  950: "#450a0a",
};

const neutralPalette = {
  50: "#f7f7f6",
  100: "#f1f1ef",
  200: "#e2e8f0",
  300: "#cbd5e1",
  400: "#94a3b8",
  500: "#64748b",
  600: "#475569",
  700: "#334155",
  800: "#1e293b",
  900: "#0f172a",
  950: "#020617",
};

module.exports = {
  content: [
    "./src/pages/**/*.{js,jsx}",
    "./src/components/**/*.{js,jsx}",
    "./src/app/**/*.{js,jsx}",
  ],
  theme: {
    extend: {
      fontFamily: {
        sans: ["Plus Jakarta Sans", "sans-serif"],
        heading: ["Outfit", "sans-serif"],
      },
      borderRadius: {
        "3xl": "1.25rem",
      },
      colors: {
        blue: brandPalette,
        slate: neutralPalette,
        indigo: neutralPalette,
        purple: neutralPalette,
        sky: neutralPalette,
        cyan: neutralPalette,
        brand: {
          50: brandPalette[50],
          100: brandPalette[100],
          500: brandPalette[500],
          600: brandPalette[600],
          700: brandPalette[700],
        },
        primary: {
          DEFAULT: "#bd1e1e",
          light: "#dc2626",
          dark: "#a71919",
        },
        accent: {
          cyan: "#64748b",
          purple: "#475569",
        },
        status: {
          passed: "#059669",
          confidential: "#e11d48",
          pending: "#d97706",
        },
      },
      boxShadow: {
        xs: "0 1px 2px 0 rgba(0, 0, 0, 0.04)",
        card: "0 1px 3px 0 rgba(0, 0, 0, 0.05), 0 1px 2px 0 rgba(0, 0, 0, 0.03)",
      },
      animation: {
        "pulse-glow": "pulseGlow 1.5s ease-in-out infinite",
        "slide-up": "slideUp 0.3s ease-out",
        "fade-in": "fadeIn 0.4s ease-out",
      },
      keyframes: {
        pulseGlow: {
          "0%, 100%": { opacity: "1" },
          "50%": { opacity: "0.4" },
        },
        slideUp: {
          "0%": { opacity: "0", transform: "translateY(10px)" },
          "100%": { opacity: "1", transform: "translateY(0)" },
        },
        fadeIn: {
          "0%": { opacity: "0" },
          "100%": { opacity: "1" },
        },
      },
    },
  },
  plugins: [],
};
