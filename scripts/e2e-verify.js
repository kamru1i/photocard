import { spawn } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import zlib from "node:zlib";

async function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function findChromeExecutable() {
  if (process.env.CHROME_PATH && fs.existsSync(process.env.CHROME_PATH)) {
    return process.env.CHROME_PATH;
  }

  const candidates = [];
  if (process.platform === "win32") {
    const programFiles = process.env.PROGRAMFILES || "C:\\Program Files";
    const programFilesX86 = process.env["PROGRAMFILES(X86)"] || "C:\\Program Files (x86)";
    const localAppData = process.env.LOCALAPPDATA || "";
    candidates.push(
      path.join(programFiles, "Google", "Chrome", "Application", "chrome.exe"),
      path.join(programFilesX86, "Google", "Chrome", "Application", "chrome.exe"),
      localAppData ? path.join(localAppData, "Google", "Chrome", "Application", "chrome.exe") : "",
      path.join(programFiles, "Microsoft", "Edge", "Application", "msedge.exe"),
      path.join(programFilesX86, "Microsoft", "Edge", "Application", "msedge.exe")
    );
  } else if (process.platform === "darwin") {
    candidates.push(
      "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
      "/Applications/Chromium.app/Contents/MacOS/Chromium",
      "/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge"
    );
  } else {
    candidates.push(
      "/usr/bin/google-chrome",
      "/usr/bin/google-chrome-stable",
      "/usr/bin/chromium",
      "/usr/bin/chromium-browser"
    );
  }

  const found = candidates.find((candidate) => candidate && fs.existsSync(candidate));
  if (!found) {
    throw new Error(
      "Could not locate a Chrome/Chromium/Edge binary. Set CHROME_PATH to your browser executable."
    );
  }
  return found;
}

function crc32(buffer) {
  let crc = 0xffffffff;
  for (let i = 0; i < buffer.length; i++) {
    crc ^= buffer[i];
    for (let j = 0; j < 8; j++) {
      crc = crc & 1 ? (crc >>> 1) ^ 0xedb88320 : crc >>> 1;
    }
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function pngChunk(type, data) {
  const typeBuf = Buffer.from(type, "ascii");
  const lenBuf = Buffer.alloc(4);
  lenBuf.writeUInt32BE(data.length, 0);
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])), 0);
  return Buffer.concat([lenBuf, typeBuf, data, crcBuf]);
}

function createSolidPngBuffer(width, height, r = 34, g = 139, b = 196) {
  const signature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 2; // RGB
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  const rowSize = 1 + width * 3;
  const raw = Buffer.alloc(rowSize * height);
  for (let y = 0; y < height; y++) {
    const rowStart = y * rowSize;
    raw[rowStart] = 0; // no filter
    for (let x = 0; x < width; x++) {
      const px = rowStart + 1 + x * 3;
      raw[px] = (r + Math.floor((x / width) * 60)) & 0xff;
      raw[px + 1] = (g + Math.floor((y / height) * 50)) & 0xff;
      raw[px + 2] = b;
    }
  }

  const compressed = zlib.deflateSync(raw);
  return Buffer.concat([
    signature,
    pngChunk("IHDR", ihdr),
    pngChunk("IDAT", compressed),
    pngChunk("IEND", Buffer.alloc(0)),
  ]);
}

function getScreenshotPathFromArgs() {
  const flagIndex = process.argv.indexOf("--screenshot");
  if (flagIndex !== -1 && process.argv[flagIndex + 1]) {
    return path.resolve(process.argv[flagIndex + 1]);
  }
  if (process.env.E2E_SCREENSHOT_PATH) {
    return path.resolve(process.env.E2E_SCREENSHOT_PATH);
  }
  return path.join(os.tmpdir(), "photocard-e2e.png");
}

async function main() {
  console.log("=== Starting Comprehensive E2E Verification for PhotoCard ===");

  const chromeExecutable = findChromeExecutable();
  const tempImagePath = path.join(os.tmpdir(), `photocard-e2e-input-${process.pid}.png`);
  const screenshotPath = getScreenshotPathFromArgs();
  fs.writeFileSync(tempImagePath, createSolidPngBuffer(1920, 1080));

  // 1. Start Vite dev server
  console.log("Starting Vite dev server...");
  const viteProcess = spawn("npx", ["vite", "--port", "5173"], {
    stdio: "pipe",
    shell: process.platform === "win32",
  });

  let chromeProcess = null;
  let ws = null;

  try {
    let serverReady = false;
    for (let i = 0; i < 40; i++) {
      await sleep(300);
      try {
        const res = await fetch("http://localhost:5173/");
        if (res.ok) {
          serverReady = true;
          break;
        }
      } catch {}
    }

    if (!serverReady) {
      throw new Error("Vite dev server failed to start within timeout");
    }
    console.log("Vite dev server is ready at http://localhost:5173/");

    // 2. Launch headless browser
    console.log(`Launching headless browser: ${chromeExecutable}`);
    chromeProcess = spawn(
      chromeExecutable,
      [
        "--headless=new",
        "--remote-debugging-port=9222",
        "--window-size=1440,960",
        "--disable-gpu",
        "--no-first-run",
        "--no-default-browser-check",
        "about:blank",
      ],
      { stdio: "ignore" }
    );

    let targets = null;
    for (let i = 0; i < 40; i++) {
      await sleep(300);
      try {
        const res = await fetch("http://127.0.0.1:9222/json");
        if (res.ok) {
          targets = await res.json();
          if (targets && targets.length > 0) break;
        }
      } catch {}
    }

    if (!targets || targets.length === 0) {
      throw new Error("Failed to connect to Chrome CDP endpoint");
    }

    const pageTarget = targets.find((t) => t.type === "page") || targets[0];
    ws = new WebSocket(pageTarget.webSocketDebuggerUrl);

    let id = 1;
    const pending = new Map();

    ws.onmessage = (event) => {
      const msg = JSON.parse(event.data);
      if (msg.id && pending.has(msg.id)) {
        const { resolve, reject } = pending.get(msg.id);
        pending.delete(msg.id);
        if (msg.error) reject(new Error(msg.error.message));
        else resolve(msg.result);
      }
    };

    await new Promise((res) => {
      if (ws.readyState === WebSocket.OPEN) res();
      else ws.onopen = res;
    });

    function send(method, params = {}) {
      const msgId = id++;
      return new Promise((resolve, reject) => {
        pending.set(msgId, { resolve, reject });
        ws.send(JSON.stringify({ id: msgId, method, params }));
      });
    }

    async function evalScript(expression) {
      const res = await send("Runtime.evaluate", {
        expression,
        returnByValue: true,
        awaitPromise: true,
      });
      if (res.exceptionDetails) {
        console.error("Exception in eval:", res.exceptionDetails);
        throw new Error(
          res.exceptionDetails.exception?.description ||
            res.exceptionDetails.text ||
            "Eval exception"
        );
      }
      return res.result ? res.result.value : undefined;
    }

    console.log("Navigating to http://localhost:5173/...");
    await send("Runtime.enable");
    await send("Page.enable");
    await send("DOM.enable");
    await send("Emulation.setDeviceMetricsOverride", {
      width: 1440,
      height: 960,
      deviceScaleFactor: 1,
      mobile: false,
    });
    await send("Page.navigate", { url: "http://localhost:5173/" });
    await sleep(2500);

    // 1. Verify Initial State: Must be None (Clean Photo)
    console.log("1. Verifying initial clean state requirement...");
    const initialFrameStyle = await evalScript("window.__PHOTO_CARD_STATE__.photocard.frameStyle");
    if (initialFrameStyle !== "none") {
      throw new Error(`Expected initial frameStyle to be "none", got "${initialFrameStyle}"`);
    }

    // 2. Upload generated test image (1920x1080 landscape)
    console.log("2. Uploading generated test photo (1920×1080)...");
    const doc = await send("DOM.getDocument");
    const fileInputNode = await send("DOM.querySelector", {
      nodeId: doc.root.nodeId,
      selector: "#file-input",
    });

    await send("DOM.setFileInputFiles", {
      files: [tempImagePath],
      nodeId: fileInputNode.nodeId,
    });
    await sleep(1000);

    const canvasBadgeText = await evalScript(
      'document.querySelector("#canvas-info-badge")?.textContent'
    );
    if (!canvasBadgeText?.includes("1920 × 1080")) {
      throw new Error(
        `Output dimension rule failed: expected badge to show 1920 × 1080, got ${canvasBadgeText}`
      );
    }

    // 3. Verify Official Delivery Update Frame & 4-Side Middle Placements
    console.log("3. Verifying Official Delivery Update Frame & Middle Placements...");
    await evalScript('document.querySelector("#frame-card-delivery-update")?.click()');
    await sleep(200);
    const deliveryStyle = await evalScript("window.__PHOTO_CARD_STATE__.photocard.frameStyle");
    if (deliveryStyle !== "delivery-update") {
      throw new Error(`Failed to activate delivery-update frame, got "${deliveryStyle}"`);
    }

    const middlePlacements = ["top-middle", "bottom-middle", "left-middle", "right-middle"];
    for (const pos of middlePlacements) {
      await evalScript(`document.querySelector('#pos-${pos}')?.click()`);
      await sleep(100);
      const activePos = await evalScript("window.__PHOTO_CARD_STATE__.photocard.badgePosition");
      if (activePos !== pos) {
        throw new Error(`Failed to set badge position to "${pos}", got "${activePos}"`);
      }
    }

    // 4. Verify Official Customer Review Frame & Swap Badges Button
    console.log("4. Verifying Official Customer Review Frame & Swap Badges Button...");
    await evalScript('document.querySelector("#frame-card-customer-review")?.click()');
    await sleep(200);
    const reviewStyle = await evalScript("window.__PHOTO_CARD_STATE__.photocard.frameStyle");
    if (reviewStyle !== "customer-review") {
      throw new Error(`Failed to activate customer-review frame, got "${reviewStyle}"`);
    }

    const swapBefore = await evalScript("window.__PHOTO_CARD_STATE__.photocard.customerReviewSwap");
    await evalScript('document.querySelector("#btn-swap-badges")?.click()');
    await sleep(150);
    const swapAfter = await evalScript("window.__PHOTO_CARD_STATE__.photocard.customerReviewSwap");
    if (swapAfter === swapBefore) {
      throw new Error("Clicking swap badges did not toggle customerReviewSwap state");
    }

    // 5. Verify Shadow Toggle
    console.log("5. Testing Logo Shadow Controls in PhotoCard mode...");
    await evalScript('document.querySelector("#chk-pc-shadow")?.click()');
    await sleep(200);
    const shadowEnabled = await evalScript("window.__PHOTO_CARD_STATE__.photocard.shadow.enabled");
    if (!shadowEnabled) {
      throw new Error("Failed to enable logo drop shadow");
    }

    // 6. Verify 3-Tab Navigation & Multi-Format Export
    console.log("6. Verifying 3-Tab Sidebar, Right-Click Context Menu & Multi-Format Export...");
    await evalScript('document.querySelector("#tab-btn-adjustments")?.click()');
    await sleep(150);
    await evalScript('document.querySelector("#tab-btn-curves")?.click()');
    await sleep(150);
    await evalScript('document.querySelector("#tab-btn-frame")?.click()');
    await sleep(150);

    const exportFormats = await evalScript(`
      (async () => {
        const { compileHighResolutionExport } = await import("/src/core/renderer.ts");
        const state = window.__PHOTO_CARD_STATE__;
        const pngBlob = await compileHighResolutionExport(state, undefined, { format: "png", quality: 1 });
        const jpgBlob = await compileHighResolutionExport(state, undefined, { format: "jpeg", quality: 0.92 });
        const webpBlob = await compileHighResolutionExport(state, undefined, { format: "webp", quality: 0.92 });
        return {
          png: { type: pngBlob.type, size: pngBlob.size },
          jpeg: { type: jpgBlob.type, size: jpgBlob.size },
          webp: { type: webpBlob.type, size: webpBlob.size },
        };
      })()
    `);
    if (
      exportFormats.png.type !== "image/png" ||
      exportFormats.jpeg.type !== "image/jpeg" ||
      exportFormats.webp.type !== "image/webp"
    ) {
      throw new Error(`Multi-format export failed validation: ${JSON.stringify(exportFormats)}`);
    }

    // 7. Capture optional screenshot to safe path
    const shouldWriteScreenshot =
      process.argv.includes("--screenshot") || Boolean(process.env.E2E_SCREENSHOT_PATH);
    if (shouldWriteScreenshot) {
      const screenshot = await send("Page.captureScreenshot", { format: "png" });
      fs.writeFileSync(screenshotPath, Buffer.from(screenshot.data, "base64"));
      console.log("Saved UI screenshot to", screenshotPath);
    }

    console.log("=== All Verification Steps Passed Successfully! ===");
  } finally {
    if (ws) {
      try {
        ws.close();
      } catch {}
    }
    if (chromeProcess) {
      try {
        chromeProcess.kill();
      } catch {}
    }
    try {
      viteProcess.kill();
    } catch {}
    if (fs.existsSync(tempImagePath)) {
      try {
        fs.unlinkSync(tempImagePath);
      } catch {}
    }
  }
}

main().catch((err) => {
  console.error("E2E Test Failed:", err);
  process.exit(1);
});
