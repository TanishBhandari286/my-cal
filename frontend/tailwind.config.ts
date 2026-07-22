import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./src/**/*.{js,ts,jsx,tsx,mdx}"],
  theme: {
    extend: {
      colors: {
        "bg-base":       "#0d0e1a",
        "bg-surface":    "#12132a",
        "bg-elevated":   "#1a1d3b",
        "bg-panel":      "#1e2240",
        "border":        "#2a2e5e",
        "border-subtle": "#1e2244",
        "border-bright": "#4a5280",
        "accent-blue":   "#6366f1",
        "accent-primary":"#6366f1",
        "accent-secondary":"#8b5cf6",
        "accent-purple": "#8b5cf6",
        "accent-cyan":   "#22d3ee",
        "accent-green":  "#10b981",
        "accent-red":    "#f43f5e",
        "accent-orange": "#f59e0b",
        "text-primary":  "#f1f5f9",
        "text-secondary":"#c7d0ea",
        "text-muted":    "#8892b0",
        "text-dim":      "#5a6380",
        "text-yellow":   "#fbbf24",
      },
      fontFamily: {
        sans:    ["Inter", "-apple-system", "BlinkMacSystemFont", "sans-serif"],
        display: ["Outfit", "Inter", "sans-serif"],
        mono:    ["JetBrains Mono", "Fira Code", "monospace"],
      },
      backgroundImage: {
        "gradient-primary": "linear-gradient(135deg, #6366f1 0%, #8b5cf6 100%)",
        "gradient-dark":    "linear-gradient(180deg, #0d0e1a 0%, #12132a 100%)",
      },
      boxShadow: {
        "glow-sm":  "0 0 12px rgba(99,102,241,0.25)",
        "glow":     "0 0 24px rgba(99,102,241,0.35)",
        "glow-lg":  "0 0 48px rgba(99,102,241,0.4)",
        "panel":    "0 4px 24px rgba(0,0,0,0.4)",
        "modal":    "0 20px 60px rgba(0,0,0,0.6)",
      },
      borderRadius: {
        "xl":  "12px",
        "2xl": "16px",
        "3xl": "24px",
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
