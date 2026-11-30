/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,jsx}"],
  theme: {
    extend: {
      colors: {
        ink: "#252c24",
        cream: "#f8f7f2",
        moss: "#667b52",
        orange: "#e88555",
      },
      fontFamily: {
        sans: ["Inter", "ui-sans-serif", "system-ui", "sans-serif"],
      },
      boxShadow: {
        soft: "0 16px 45px rgba(37, 44, 36, 0.08)",
      },
    },
  },
  plugins: [],
};
