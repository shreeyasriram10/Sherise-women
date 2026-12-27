/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,jsx}"],
  theme: {
    extend: {
      colors: {
        plum: { 50: "#fbf5f9", 100: "#f5e8f1", 200: "#e8cfe0", 300: "#d3a9c5", 600: "#8a4577", 700: "#6f345f", 800: "#5a2a4d", 900: "#3a1a32" },
        ink: { DEFAULT: "#33232f", soft: "#67545f" },
        leaf: { 50: "#eef6f0", 200: "#c4dfcb", 700: "#2f6b45" },
        amber: { 50: "#fdf5e4", 200: "#f0d9a6", 800: "#7a4f08" },
        alert: { 50: "#fdf0ee", 200: "#f3c9c3", 600: "#b9291c", 700: "#981f14" }
      },
      fontFamily: { sans: ['"Hind Madurai"', '"Hind Guntur"', "system-ui", "sans-serif"] }
    }
  },
  plugins: []
};
