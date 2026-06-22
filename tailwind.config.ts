import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        // ---- "Notary" palette: cream + maroon + dusty rose + brown ----
        cream: "#ece4d6", // warm oatmeal background
        creamsoft: "#f4eee2", // lighter cards
        maroon: "#7a3142", // deep burgundy — primary
        maroondark: "#5e2533", // darker burgundy
        blush: "#c05a6e", // dusty rose — secondary accent
        blushlight: "#d98a98", // soft rose
        ink: "#3f2b28", // warm dark-brown text
        inksoft: "#7a615b", // muted brown text
        sand: "#ddd2bf", // borders / dividers
      },
    },
  },
  plugins: [],
};

export default config;
