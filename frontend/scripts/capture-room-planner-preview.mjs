/**
 * Regenerates the Room Planner hero preview images from the live app.
 *
 *   npm run capture:preview          (with the dev server already running)
 *
 * The planner's look changes often — the 3D render, the plan's colours, the review
 * panel — and the hero on /tools/room-configurator is a screenshot of it. Taking that
 * screenshot by hand goes stale quietly, so this does it reproducibly: it seeds a fixed
 * plan, opens the Review step in the 3D view, and writes all four responsive files.
 *
 * It drives the Chrome already installed on the machine through puppeteer-core, rather
 * than downloading a second browser. Point CHROME_PATH at another binary if needed.
 *
 * The page is rendered at deviceScaleFactor 2 and the result is scaled down to the
 * published sizes, so the 1280 pair is a true 2× capture rather than an upscale.
 * Resizing and encoding both happen in the browser's own canvas, which keeps this script
 * free of native image dependencies.
 */
import puppeteer from "puppeteer-core";
import { readFile, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import path from "node:path";

const here = path.dirname(fileURLToPath(import.meta.url));
const frontend = path.resolve(here, "..");

const CHROME = process.env.CHROME_PATH || "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
const URL = process.env.PLANNER_URL || "http://localhost:3000/tools/room-configurator";
const FIXTURE = path.join(frontend, "scripts/fixtures/room-planner-preview-plan.json");
const OUT_DIR = path.join(frontend, "public/img/room-planner");

// The published asset is 1.6:1. The viewport is chosen so the whole planner — nav,
// stepper, plan and review panel — fills that frame with no cropping; a narrower one
// makes the page taller than 1.6:1 and something has to be cut off.
const VIEWPORT = { width: 1824, height: 1140, deviceScaleFactor: 2 };
const SIZES = [
  { width: 1280, height: 800 },
  { width: 768, height: 480 },
];
const JPEG_QUALITY = 0.86;
const WEBP_QUALITY = 0.8;

const log = (msg) => process.stdout.write(`  ${msg}\n`);

// Scales the capture to one published size and encodes it, using the browser's own
// canvas: high-quality downsampling and both encoders, with nothing to install.
async function encode(page, dataUrl, { width, height }) {
  return page.evaluate(
    async (src, w, h, jpegQ, webpQ) => {
      const img = new Image();
      img.src = src;
      await img.decode();
      const canvas = document.createElement("canvas");
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext("2d");
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = "high";
      ctx.drawImage(img, 0, 0, w, h);
      return {
        jpeg: canvas.toDataURL("image/jpeg", jpegQ),
        webp: canvas.toDataURL("image/webp", webpQ),
      };
    },
    dataUrl,
    width,
    height,
    JPEG_QUALITY,
    WEBP_QUALITY
  );
}

const writeDataUrl = (file, dataUrl) => writeFile(file, Buffer.from(dataUrl.split(",")[1], "base64"));

async function main() {
  const draft = await readFile(FIXTURE, "utf8");

  const browser = await puppeteer.launch({ executablePath: CHROME, headless: "new", args: ["--force-device-scale-factor=2"] });
  try {
    const page = await browser.newPage();
    await page.setViewport(VIEWPORT);

    // First load only to get an origin to write storage against.
    await page.goto(URL, { waitUntil: "domcontentloaded" });
    await page.evaluate(
      (plan) => {
        localStorage.setItem("rc_draft_v1", plan);
        // A fresh profile would otherwise show the cookie banner over the hero.
        localStorage.setItem("fl_cookie_consent", "denied");
      },
      // savedAt is stamped now, or the draft reads as expired and is ignored.
      JSON.stringify({ ...JSON.parse(draft), savedAt: Date.now() })
    );
    await page.goto(URL, { waitUntil: "networkidle0" });
    log("plan seeded, Review step open");

    // Switch the plan to 3D. The control is a radio in the view switcher.
    await page.waitForSelector('[role="radio"]');
    const switched = await page.evaluate(() => {
      const el = [...document.querySelectorAll('[role="radio"],button')].find((n) => n.textContent.trim() === "3D view");
      if (!el) return false;
      el.click();
      return true;
    });
    if (!switched) throw new Error("could not find the 3D view toggle — has the view switcher changed?");

    // The room builds its environment map and renders on demand; give it a moment to
    // settle rather than catching a half-lit first frame.
    await new Promise((r) => setTimeout(r, 6000));
    log("3D view rendered");

    const shot = await page.screenshot({ encoding: "base64", clip: { x: 0, y: 0, ...VIEWPORT } });
    const dataUrl = `data:image/png;base64,${shot}`;

    for (const size of SIZES) {
      const { jpeg, webp } = await encode(page, dataUrl, size);
      await writeDataUrl(path.join(OUT_DIR, `preview-${size.width}.jpg`), jpeg);
      await writeDataUrl(path.join(OUT_DIR, `preview-${size.width}.webp`), webp);
      log(`wrote preview-${size.width}.jpg and .webp (${size.width}×${size.height})`);
    }
  } finally {
    await browser.close();
  }
}

main().catch((err) => {
  console.error(`\ncapture failed: ${err.message}`);
  console.error("is the dev server running on the URL above? start it with: npm start\n");
  process.exit(1);
});
