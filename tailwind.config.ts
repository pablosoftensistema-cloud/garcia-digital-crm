import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        ink: { DEFAULT: "#14202B", soft: "#4B5B6B", mute: "#7A8794" },
        paper: "#F3F5F7",
        line: "#DDE2E7",
        accent: { DEFAULT: "#1F6F5C", dark: "#17564A", tint: "#E3F1ED" },
        warn: { DEFAULT: "#B4531C", tint: "#FBEBDF" },
        danger: { DEFAULT: "#B42318", tint: "#FDECEA" },
      },
      fontFamily: { sans: ["var(--font-sans)", "system-ui", "sans-serif"] },
    },
  },
  plugins: [],
};
export default config;
