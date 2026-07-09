/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        // 冷淡中性色板（Base UI / Radix Colors 风格）
        ink:  { DEFAULT: "#0a0a0a", muted: "#525252", faint: "#a3a3a3" },
        line: { DEFAULT: "#e5e5e5", strong: "#d4d4d4" },
        bg:   { DEFAULT: "#ffffff", soft: "#fafafa", panel: "#f5f5f5" }
      },
      fontFamily: {
        sans: [
          "ui-sans-serif","system-ui","-apple-system","Segoe UI",
          "Roboto","Helvetica","Arial","sans-serif"
        ],
        mono: [
          "ui-monospace","SFMono-Regular","Menlo","Consolas","monospace"
        ]
      }
    }
  }
};
