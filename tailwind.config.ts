import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        canvas: "var(--bg-canvas)",
        surface: "var(--bg-surface)",
        subtle: "var(--bg-subtle)",
        elevated: "var(--bg-elevated)",
        ink: "var(--text-ink)",
        muted: "var(--text-muted)",
        "ink-subtle": "var(--text-subtle)",
        "ink-soft": "var(--ink-soft)",
        "on-brand": "var(--text-on-brand)",
        border: {
          DEFAULT: "var(--border-subtle)",
          subtle: "var(--border-subtle)",
          strong: "var(--border-strong)",
        },
        brand: {
          primary: "var(--brand-primary)",
          hover: "var(--brand-hover)",
          subtle: "var(--brand-subtle)",
          soft: "var(--brand-soft)",
          border: "var(--brand-border)",
        },
        emerald: {
          bg: "var(--semantic-emerald-bg)",
          border: "var(--semantic-emerald-border)",
          text: "var(--semantic-emerald-text)",
          solid: "var(--semantic-emerald-solid)",
        },
        amber: {
          bg: "var(--semantic-amber-bg)",
          border: "var(--semantic-amber-border)",
          text: "var(--semantic-amber-text)",
          solid: "var(--semantic-amber-solid)",
        },
        rose: {
          bg: "var(--semantic-rose-bg)",
          border: "var(--semantic-rose-border)",
          text: "var(--semantic-rose-text)",
          solid: "var(--semantic-rose-solid)",
        },
      },
      fontFamily: {
        sans: ["var(--font-sans)"],
        mono: ["var(--font-mono)"],
      },
      fontSize: {
        xs: ["var(--text-xs)", { lineHeight: "1.4" }],
        sm: ["var(--text-sm)", { lineHeight: "1.45" }],
        base: ["var(--text-base)", { lineHeight: "1.5" }],
        lg: ["var(--text-lg)", { lineHeight: "1.45" }],
        xl: ["var(--text-xl)", { lineHeight: "1.35" }],
        "2xl": ["var(--text-2xl)", { lineHeight: "1.25" }],
        "3xl": ["var(--text-3xl)", { lineHeight: "1.2" }],
        "4xl": ["var(--text-4xl)", { lineHeight: "1.1" }],
      },
      borderRadius: {
        xs: "var(--radius-xs)",
        sm: "var(--radius-sm)",
        md: "var(--radius-md)",
        lg: "var(--radius-lg)",
        xl: "var(--radius-xl)",
        "2xl": "var(--radius-2xl)",
        full: "var(--radius-full)",
      },
      boxShadow: {
        xs: "var(--shadow-xs)",
        sm: "var(--shadow-sm)",
        md: "var(--shadow-md)",
        lg: "var(--shadow-lg)",
        focus: "var(--shadow-focus)",
      },
    },
  },
  plugins: [],
};

export default config;
