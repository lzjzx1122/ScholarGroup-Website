import type { Config } from "tailwindcss";
import typography from "@tailwindcss/typography";

const config: Config = {
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        paper: {
          DEFAULT: "#FAF8F4",
          subtle: "#F3EFE7",
          border: "#E5DFD5",
        },
        ink: {
          DEFAULT: "#171A1F",
          muted: "#5A554E",
          subtle: "#8B847A",
        },
        brand: {
          50: "#F0F4F9",
          100: "#DCE5F2",
          200: "#B8CBE4",
          400: "#4A72A8",
          500: "#264D82",
          600: "#163661",
          700: "#0F2748",
          800: "#0B1D36",
          900: "#081426",
          950: "#050D1A",
        },
        gold: {
          50: "#FDF8EC",
          100: "#F7E9C6",
          200: "#ECD396",
          500: "#C58B2E",
          600: "#A6701E",
          700: "#855614",
        },
      },
      fontFamily: {
        sans: [
          "var(--font-sans)",
          '"PingFang SC"',
          '"Hiragino Sans GB"',
          '"Microsoft YaHei"',
          "system-ui",
          "sans-serif",
        ],
        serif: [
          "var(--font-serif)",
          '"Songti SC"',
          '"STSong"',
          "Georgia",
          "serif",
        ],
        mono: [
          "var(--font-mono)",
          "ui-monospace",
          "SFMono-Regular",
          "Menlo",
          "monospace",
        ],
      },
    },
  },
  plugins: [typography],
};

export default config;
