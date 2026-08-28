import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./src/**/*.{js,ts,jsx,tsx,mdx}"],
  theme: {
    extend: {
      colors: {
        // Was a separate navy-tinted palette (#0d0e1a family) that had drifted
        // from globals.css's true-black CSS custom properties — unified to the
        // same values so a component styled with Tailwind classes (bg-bg-surface)
        // and one styled with var(--bg-surface) never disagree again.
        "bg-base":       "#000000",
        "bg-surface":    "#0a0a0a",
        "bg-elevated":   "#141414",
        "bg-panel":      "#1a1a1a",
        "border":        "#2a2a2a",
        "border-subtle": "#1a1a1a",
        "border-bright": "#404040",
        // Indigo/emerald duo — same signature as the emails and landing page.
        // -secondary/-purple/-cyan kept as aliases onto emerald rather than
        // removed, so existing call sites collapse onto the two-color
        // signature without a rename; -red/-orange stay separate (status, not brand).
        "accent-blue":   "#818cf8",
        "accent-primary":"#818cf8",
        "accent-secondary":"#34d399",
        "accent-purple": "#34d399",
        "accent-cyan":   "#34d399",
        "accent-green":  "#34d399",
        "accent-red":    "#f87171",
        "accent-orange": "#f59e0b",
        "text-primary":  "#ffffff",
        "text-secondary":"#e5e5e5",
        "text-muted":    "#888888",
        "text-dim":      "#555555",
        "text-yellow":   "#fbbf24",
      },
      fontFamily: {
        sans:    ["Inter", "-apple-system", "BlinkMacSystemFont", "sans-serif"],
        display: ["Outfit", "Inter", "sans-serif"],
        mono:    ["JetBrains Mono", "Fira Code", "monospace"],
      },
      backgroundImage: {
        "gradient-primary": "linear-gradient(90deg, #818cf8 0%, #34d399 100%)",
        "gradient-dark":    "linear-gradient(180deg, #000000 0%, #0a0a0a 100%)",
      },
      boxShadow: {
        "glow-sm":  "0 0 12px rgba(129,140,248,0.25)",
        "glow":     "0 0 24px rgba(129,140,248,0.35)",
        "glow-lg":  "0 0 48px rgba(129,140,248,0.4)",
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
