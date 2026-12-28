import { readFileSync } from "node:fs";
import { expect, test } from "vitest";
import { cabins } from "@/lib/hemme";
import photos from "@/lib/photos.json";

test("У каждой фотографии есть миниатюра и прогрессивный JPEG без увеличения оригинала", () => {
  for (const name of cabins.flatMap(cabin => cabin.gallery)) expect(photos).toHaveProperty(name);
  for (const [name, { widths, width, preview }] of Object.entries(photos)) {
    expect(widths.at(-1)).toBe(width);
    expect(Buffer.from(preview, "base64").readUInt16BE()).toBe(0xffd8);
    for (const w of widths) {
      const bytes = readFileSync("public/hemme/photos/" + name + "-" + w + ".jpg");
      const frame = bytes.indexOf(Buffer.from([0xff, 0xc2])); // SOF2, progressive DCT
      const scan = Buffer.from([0xff, 0xda]);
      const first = bytes.indexOf(scan);
      expect(frame).toBeGreaterThan(0);
      expect(bytes.readUInt16BE(frame + 7)).toBe(w);
      expect(first).toBeGreaterThan(frame);
      expect(bytes.indexOf(scan, first + 2)).toBeGreaterThan(first);
    }
  }
});
