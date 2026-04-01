/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,jsx}"],
  theme: {
    extend: {
      colors: {
        sherise: {
          lavender: "#DCCEF5",
          blush: "#F9D7E4",
          cream: "#FFF9FC",
          berry: "#7A4E6D",
          moss: "#65836F"
        }
      },
      boxShadow: {
        soft: "0 12px 30px rgba(122, 78, 109, 0.15)"
      },
      animation: {
        drift: "drift 7s ease-in-out infinite",
        riseIn: "riseIn 0.7s ease-out forwards"
      },
      keyframes: {
        drift: {
          "0%, 100%": { transform: "translateY(0px)" },
          "50%": { transform: "translateY(-10px)" }
        },
        riseIn: {
          "0%": { opacity: "0", transform: "translateY(16px)" },
          "100%": { opacity: "1", transform: "translateY(0)" }
        }
      }
    }
  },
  plugins: []
};