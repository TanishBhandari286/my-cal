import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./src/**/*.{js,ts,jsx,tsx,mdx}"],
  theme: {
    extend: {
      colors: {
        "bg-base":       "#111112",
        "bg-surface":    "#161617",
        "bg-elevated":   "#212123",
        "bg-panel":      "#2a2a2d",
        "border":        "#2c2c2f",
        "border-subtle": "#1f1f21",
        "border-bright": "#3f3f43",
        "accent-blue":   "#4a9eff",
        "accent-primary":"#4a9eff",
        "accent-secondary":"#9a7cf5",
        "accent-purple": "#9a7cf5",
        "accent-cyan":   "#4fb3d9",
        "accent-green":  "#4cc38a",
        "accent-red":    "#ef5f6b",
        "accent-orange": "#f2a93b",
        "text-primary":  "#e6e6e6",
        "text-secondary":"#c4c4c8",
        "text-muted":    "#8b8b91",
        "text-dim":      "#5d5d63",
        "text-yellow":   "#f2c14b",
      },
      fontFamily: {
        sans:    ["Nunito Sans", "Avenir", "-apple-system", "BlinkMacSystemFont", "sans-serif"],
        display: ["Nunito Sans", "Avenir", "sans-serif"],
        mono:    ["JetBrains Mono", "Fira Code", "monospace"],
      },
      backgroundImage: {
        "gradient-primary": "linear-gradient(135deg, #4a9eff 0%, #4a9eff 100%)",
        "gradient-dark":    "linear-gradient(180deg, #0d0e1a 0%, #12132a 100%)",
      },
      boxShadow: {
        "glow-sm":  "none",
        "glow":     "none",
        "glow-lg":  "none",
        "panel":    "0 1px 2px rgba(0,0,0,0.4)",
        "modal":    "0 20px 60px rgba(0,0,0,0.6)",
      },
      borderRadius: {
        "lg":  "6px",
        "xl":  "8px",
        "2xl": "10px",
        "3xl": "14px",
      },
      transitionTimingFunction: {
        "spring": "cubic-bezier(0.34, 1.56, 0.64, 1)",
      },
      keyframes: {
        "sidebar-open": {
          from: { width: "64px" },
          to:   { width: "240px" },
        },
        "sidebar-close": {
          from: { width: "240px" },
          to:   { width: "64px" },
        },
      },
      animation: {
        "sidebar-open":  "sidebar-open 0.25s cubic-bezier(0.4,0,0.2,1) forwards",
        "sidebar-close": "sidebar-close 0.25s cubic-bezier(0.4,0,0.2,1) forwards",
      },
    },
  },
  plugins: [require("tailwindcss-animate")],
};

export default config;
