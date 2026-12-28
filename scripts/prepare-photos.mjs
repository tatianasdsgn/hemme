// Run from the project root when a source photo changes. Uses the sharp
// version already installed by Next. Deployment serves the generated files.
import { mkdir, writeFile } from "node:fs/promises";
import sharp from "sharp";

const directory = "public/hemme/photos";
const photos = {};
await mkdir(directory, { recursive: true });
for (const name of [
  "cover", "pine", "pine-2", "pine-3", "forest", "rock",
  "route-turn", "route-gate", "key-box",
]) {
  const photo = sharp("public/hemme/" + name + ".png");
  const { width, height } = await photo.metadata();
  const widths = [144, 384, 640, 828, 1080].filter(w => w < width);
  widths.push(width);
  for (const w of widths) {
    await photo.clone().resize(w).jpeg({ quality: 80, mozjpeg: true, progressive: true })
      .toFile(directory + "/" + name + "-" + w + ".jpg");
  }
  const preview = await photo.clone().resize(20).blur(0.8).jpeg({ quality: 42 }).toBuffer();
  photos[name] = { width, height, widths, preview: preview.toString("base64") };
}
await writeFile("lib/photos.json", JSON.stringify(photos, null, 2) + "\n");
