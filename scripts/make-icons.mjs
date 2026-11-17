// Generates the app icons from the school seal.
// Run from the repo root:  node scripts/make-icons.mjs
//
// iOS masks the home-screen icon to a rounded square and fills any
// transparency with black, so every icon is drawn full-bleed on the app's
// own black. The "maskable" icon keeps the seal inside the central safe zone
// that Android is allowed to crop to.
import sharp from "sharp";
import { mkdir } from "node:fs/promises";

const SEAL = "docs/brand/vivit-seal-gold.png";
const TORCH = "docs/brand/vivit-torch-gold.png";
const BLACK = "#0a0a0a";

async function sealIcon(size, scale, out) {
  const inner = Math.round(size * scale);
  const seal = await sharp(SEAL)
    .resize(inner, inner, { fit: "contain", background: { r: 0, g: 0, b: 0, alpha: 0 } })
    .png()
    .toBuffer();
  await sharp({ create: { width: size, height: size, channels: 4, background: BLACK } })
    .composite([{ input: seal, gravity: "centre" }])
    .png()
    .toFile(out);
  console.log("wrote", out);
}

await mkdir("public/icons", { recursive: true });
await mkdir("public/brand", { recursive: true });

// Next.js file conventions: app/icon.png and app/apple-icon.png become <link> tags.
await sealIcon(192, 0.9, "app/icon.png");
await sealIcon(180, 0.86, "app/apple-icon.png");

// Web app manifest icons.
await sealIcon(192, 0.86, "public/icons/icon-192.png");
await sealIcon(512, 0.86, "public/icons/icon-512.png");
await sealIcon(512, 0.66, "public/icons/maskable-512.png");

// The torch on its own, for small in-app marks (sidebar, header).
await sharp(TORCH).resize({ height: 192 }).png().toFile("public/brand/torch.png");
console.log("wrote public/brand/torch.png");
