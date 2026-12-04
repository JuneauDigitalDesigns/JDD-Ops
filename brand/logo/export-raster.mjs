import { readFileSync } from "node:fs";
import { Resvg } from "@resvg/resvg-js";
import sharp from "sharp";

const CREAM = "#f4ecd8";

/** @type {Record<string, number | undefined>} */
const WIDTH = {
  wordmark: 4800,
  "wordmark-padded": 6400,
  "wordmark-stacked": 4800,
  monogram: 3200,
  "monogram-inverse": 3200,
  "facebook-cover": 851,
  "facebook-profile": 720,
};

const files = [
  "monogram",
  "wordmark",
  "wordmark-padded",
  "wordmark-stacked",
  "monogram-inverse",
  "facebook-cover",
  "facebook-profile",
];

for (const name of files) {
  const svg = readFileSync(`${name}.svg`);
  const outW = WIDTH[name] ?? 2400;
  const resvg = new Resvg(svg, {
    fitTo: { mode: "width", value: outW },
    background: "rgba(0,0,0,0)",
  });
  const png = resvg.render().asPng();
  await sharp(png).webp({ quality: 92, alphaQuality: 100 }).toFile(`${name}.webp`);
  const flatBg = name === "facebook-profile" ? "#14120c" : CREAM;
  await sharp(png)
    .flatten({ background: flatBg })
    .jpeg({ quality: 92, mozjpeg: true })
    .toFile(`${name}.jpg`);
  if (name.startsWith("facebook-") || name === "wordmark" || name === "wordmark-padded") {
    await sharp(png).png({ compressionLevel: 9 }).toFile(`${name}.png`);
  }
  console.log(name, "->", outW + "px wide");
}