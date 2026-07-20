export default {
  content: ["./index.html", "./src/**/*.{js,jsx}"],
  theme: {
    extend: {
      colors: {
        ink: "#090f1f",
        muted: "#737a8a",
        line: "#e9edf3",
        brand: {
          50: "#effaff",
          100: "#d9f4ff",
          300: "#81d8fb",
          500: "#20aeea",
          600: "#087fb8",
          700: "#056493"
        }
      },
      boxShadow: {
        soft: "0 18px 50px rgba(15, 23, 42, 0.08)",
        card: "0 8px 24px rgba(15, 23, 42, 0.06)"
      },
      fontFamily: {
        sans: ["Inter", "ui-sans-serif", "system-ui", "sans-serif"]
      }
    }
  },
  plugins: []
};
