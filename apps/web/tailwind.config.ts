import type { Config } from "tailwindcss";

export default {
  content: ["./index.html", "./src/**/*.{js,ts,jsx,tsx}"],
  theme: {
    extend: {
      colors: {
        openmap: {
          bg: "#0d1117",
        },
        vsc: {
          editor: "var(--vsc-editor-bg)",
          sideBar: "var(--vsc-sideBar-bg)",
          activity: "var(--vsc-activityBar-bg)",
          titleBar: "var(--vsc-titleBar-bg)",
          panel: "var(--vsc-panel-bg)",
          input: "var(--vsc-input-bg)",
          fg: "var(--vsc-fg)",
          muted: "var(--vsc-fg-muted)",
          heading: "var(--vsc-fg-heading)",
          accent: "var(--vsc-accent)",
          border: "var(--vsc-sideBar-border)",
          listHover: "var(--vsc-list-hover)",
          listActive: "var(--vsc-list-active)",
          extTile: "var(--vsc-extension-tile-bg)",
          extBorder: "var(--vsc-extension-tile-border)",
        },
      },
    },
  },
  plugins: [],
} satisfies Config;
