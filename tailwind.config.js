/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,jsx}"],
  theme: {
    extend: {
      colors: {
        plum: { 50: "#fcf6fa", 100: "#f7e8f2", 200: "#ebcfe1", 300: "#d6a7c6", 600: "#8a4076", 700: "#6f2f5e", 800: "#572549", 900: "#351530" },
        ink: { DEFAULT: "#33202e", soft: "#65515e" },
        marigold: { 100: "#fdeccf", 300: "#f6c878", 500: "#d9772b", 700: "#944812" },
        leaf: { 50: "#ecf6f0", 200: "#bfdfca", 700: "#28663f" },
        amber: { 50: "#fdf5e4", 200: "#f0d9a6", 800: "#774c06" },
        alert: { 50: "#fdf0ee", 200: "#f3c9c3", 600: "#b9291c", 700: "#981f14" }
      },
      fontFamily: { sans: ['"Hind Madurai"', '"Hind Guntur"', "system-ui", "sans-serif"] },
      boxShadow: {
        glass: "0 1px 0 rgba(255,255,255,.8) inset, 0 18px 40px -22px rgba(87,37,73,.45)",
        lift: "0 1px 0 rgba(255,255,255,.9) inset, 0 28px 50px -24px rgba(87,37,73,.55)"
      },
      keyframes: {
        float: { "0%,100%": { transform: "translate3d(0,0,0) rotate(0)" }, "50%": { transform: "translate3d(0,-16px,0) rotate(8deg)" } },
        page: { from: { opacity: "0", transform: "translateY(10px)" }, to: { opacity: "1", transform: "none" } },
        pop: { "0%": { transform: "scale(.6)", opacity: "0" }, "70%": { transform: "scale(1.12)" }, "100%": { transform: "scale(1)", opacity: "1" } },
        sheet: { from: { opacity: "0", transform: "translateY(28px)" }, to: { opacity: "1", transform: "none" } },
        shimmer: { from: { backgroundPosition: "200% 0" }, to: { backgroundPosition: "-200% 0" } }
      },
      animation: { float: "float 9s ease-in-out infinite", page: "page .4s ease-out both", pop: "pop .35s ease-out both", sheet: "sheet .35s cubic-bezier(.2,.8,.2,1) both", shimmer: "shimmer 1.6s linear infinite" }
    }
  },
  plugins: []
};
