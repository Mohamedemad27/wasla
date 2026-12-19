// Renders the app icons from the SVG sources. Run: node make-icons.mjs
import { Resvg } from "@resvg/resvg-js";
import fs from "node:fs";
const out = (src, size, file) => {
  const png = new Resvg(fs.readFileSync(src, "utf8"), { fitTo: { mode: "width", value: size } }).render().asPng();
  fs.writeFileSync(file, png);
};
out("public/icon.svg", 192, "public/icon-192.png");
out("public/icon.svg", 512, "public/icon-512.png");
out("public/icon-full.svg", 512, "public/icon-maskable-512.png");
out("public/icon-full.svg", 180, "public/apple-touch-icon.png");
console.log("icons written");
