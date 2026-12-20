import { definePages } from "./vendor/pages/src/index.ts";

export default definePages({
  source: "web",
  out: "site",
  pages: [
    { from: "index.html", route: "/" },
    { from: "faq/index.html", route: "/faq/" },
    { from: "privacy/index.html", route: "/privacy/" },
    { from: "readme/index.html", route: "/readme/" },
    { from: "404.html", route: "/404.html", baseHref: "/ficrol-plus/" }
  ],
  copy: [
    { from: "assets/ficrol-plus.svg", to: "assets/ficrol-plus.svg" },
    { from: "package.json", to: "version.json" }
  ],
  css: {
    files: [
      "tokens.css", "base.css", "type.css", "shell.css", "nav.css",
      "theme.css", "panel.css", "button.css", "footer.css", "kofi.css",
      "markdown.css", "util.css", "responsive.css"
    ]
  },
  runtime: {
    base: "/ficrol-plus/",
    theme: {
      key: "ficrol-plus.pages.theme",
      colours: { light: "#f5f6f8", dark: "#11131a" }
    },
    kofi: {
      user: "kittycrow",
      header: "[data-pages-header]",
      footer: "[data-pages-footer-links]",
      footerText: "Invítame a un café",
      desktopText: "¿Un café?",
      background: "#5bc0de",
      text: "#323842",
      wideAt: 721
    },
    version: { file: "version.json", selector: "[data-version]", prefix: "v" },
    readme: { owner: "kitty-crow", repo: "ficrol-plus", branch: "main", path: "README.md" }
  }
});
