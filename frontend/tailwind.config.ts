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
      },
      fontFamily: {
        sans: ["Nunito Sans", "Avenir", "-apple-system", "BlinkMacSystemFont", "sans-serif"],
      },
      borderRadius: {
        "lg":  "6px",
        "xl":  "8px",
        "2xl": "10px",
      },
    },
  },
  plugins: [],
};

export default config;
