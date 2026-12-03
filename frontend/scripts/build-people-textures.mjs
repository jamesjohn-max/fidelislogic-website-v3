/**
 * Turns the Rocketbox avatars' source textures into something the web can use.
 *
 * The avatars ship 2048² uncompressed TGAs — 12 MB each, a format no browser decodes.
 * This reads them, scales them down and writes JPEGs, so a character costs a few hundred
 * KB of texture instead of 24 MB.
 *
 *   node scripts/build-people-textures.mjs <out-dir> <size> <file.tga> [more.tga ...]
 *
 * TGA decoding is done here rather than with an image library because the format is a
 * header and a block of pixels, and the project has no native image dependency — the
 * same reason the preview capture resizes in a browser canvas. The scaling is a box
 * filter in plain JS; the JPEG encoding is Chrome's, through the canvas that the hero
 * capture already uses.
 */
import { readFile, writeFile, mkdir } from "fs/promises";
import { basename, join } from "path";
import puppeteer from "puppeteer-core";

const CHROME = process.env.CHROME_PATH || "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
const QUALITY = 0.86;

// --- TGA ---------------------------------------------------------------------------------

function decodeTga(buffer) {
  const idLength = buffer[0];
  const imageType = buffer[2];
  const width = buffer.readUInt16LE(12);
  const height = buffer.readUInt16LE(14);
  const bpp = buffer[16];
  const descriptor = buffer[17];
  if (![2, 10].includes(imageType)) throw new Error(`unsupported TGA image type ${imageType}`);
  if (![24, 32].includes(bpp)) throw new Error(`unsupported TGA depth ${bpp}`);
  const channels = bpp / 8;
  const pixels = Buffer.alloc(width * height * channels);
  let at = 18 + idLength;

  if (imageType === 2) {
    buffer.copy(pixels, 0, at, at + pixels.length);
  } else {
    // Run-length encoded: a packet header, then either one repeated pixel or a run of
    // literal ones.
    let out = 0;
    while (out < pixels.length) {
      const header = buffer[at++];
      const count = (header & 0x7f) + 1;
      if (header & 0x80) {
        for (let i = 0; i < count; i++) {
          buffer.copy(pixels, out, at, at + channels);
          out += channels;
        }
        at += channels;
      } else {
        buffer.copy(pixels, out, at, at + count * channels);
        out += count * channels;
        at += count * channels;
      }
    }
  }

  // TGA stores BGR(A), and bottom-up unless the descriptor says otherwise.
  const topDown = (descriptor & 0x20) !== 0;
  const rgba = new Uint8ClampedArray(width * height * 4);
  for (let y = 0; y < height; y++) {
    const row = topDown ? y : height - 1 - y;
    for (let x = 0; x < width; x++) {
      const from = (row * width + x) * channels;
      const to = (y * width + x) * 4;
      rgba[to] = pixels[from + 2];
      rgba[to + 1] = pixels[from + 1];
      rgba[to + 2] = pixels[from];
      rgba[to + 3] = channels === 4 ? pixels[from + 3] : 255;
    }
  }
  return { width, height, rgba };
}

// Box filter: average every source pixel that falls inside each destination pixel.
function downscale({ width, height, rgba }, size) {
  if (width <= size && height <= size) return { width, height, rgba };
  const scale = Math.max(width, height) / size;
  const w = Math.max(1, Math.round(width / scale));
  const h = Math.max(1, Math.round(height / scale));
  const out = new Uint8ClampedArray(w * h * 4);
  for (let y = 0; y < h; y++) {
    const y0 = Math.floor((y * height) / h);
    const y1 = Math.max(y0 + 1, Math.floor(((y + 1) * height) / h));
    for (let x = 0; x < w; x++) {
      const x0 = Math.floor((x * width) / w);
      const x1 = Math.max(x0 + 1, Math.floor(((x + 1) * width) / w));
      let r = 0, g = 0, b = 0, a = 0, n = 0;
      for (let sy = y0; sy < y1; sy++) {
        for (let sx = x0; sx < x1; sx++) {
          const i = (sy * width + sx) * 4;
          r += rgba[i]; g += rgba[i + 1]; b += rgba[i + 2]; a += rgba[i + 3];
          n++;
        }
      }
      const o = (y * w + x) * 4;
      out[o] = r / n; out[o + 1] = g / n; out[o + 2] = b / n; out[o + 3] = a / n;
    }
  }
  return { width: w, height: h, rgba: out };
}

// --- main --------------------------------------------------------------------------------

const [outDir, sizeArg, ...files] = process.argv.slice(2);
if (!outDir || !files.length) {
  console.error("usage: node scripts/build-people-textures.mjs <out-dir> <size> <file.tga> ...");
  process.exit(1);
}
const size = Number(sizeArg) || 1024;

await mkdir(outDir, { recursive: true });
const browser = await puppeteer.launch({ executablePath: CHROME, headless: "new" });
try {
  const page = await browser.newPage();
  await page.goto("about:blank");
  for (const file of files) {
    const image = downscale(decodeTga(await readFile(file)), size);
    const dataUrl = await page.evaluate(
      (pixels, w, h, quality) => {
        const canvas = document.createElement("canvas");
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext("2d");
        ctx.putImageData(new ImageData(new Uint8ClampedArray(pixels), w, h), 0, 0);
        return canvas.toDataURL("image/jpeg", quality);
      },
      Array.from(image.rgba),
      image.width,
      image.height,
      QUALITY
    );
    const name = basename(file).replace(/\.tga$/i, ".jpg");
    const bytes = Buffer.from(dataUrl.split(",")[1], "base64");
    await writeFile(join(outDir, name), bytes);
    console.log(`  ${name}  ${image.width}×${image.height}  ${(bytes.length / 1024).toFixed(0)} KB`);
  }
} finally {
  await browser.close();
}
