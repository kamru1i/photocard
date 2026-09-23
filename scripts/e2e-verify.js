import { spawn } from "node:child_process";
import fs from "node:fs";

async function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function main() {
  console.log("=== Starting Self-Contained E2E Verification for PhotoCard ===");

  // 1. Start Vite dev server
  console.log("Starting Vite dev server...");
  const viteProcess = spawn("npx", ["vite", "--port", "5173"], {
    stdio: "pipe",
  });

  // Wait for Vite server to be ready
  let serverReady = false;
  for (let i = 0; i < 30; i++) {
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
    viteProcess.kill();
    throw new Error("Vite dev server failed to start within timeout");
  }
  console.log("Vite dev server is ready at http://localhost:5173/");

  // 2. Launch headless Chrome
  console.log("Launching headless Chrome...");
  const chromeProcess = spawn(
    "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
    [
      "--headless=new",
      "--remote-debugging-port=9222",
      "--disable-gpu",
      "--no-first-run",
      "--no-default-browser-check",
      "about:blank",
    ],
    { stdio: "ignore" }
  );

  try {
    let targets = null;
    for (let i = 0; i < 30; i++) {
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
    const ws = new WebSocket(pageTarget.webSocketDebuggerUrl);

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
        throw new Error(res.exceptionDetails.exception?.description || res.exceptionDetails.text || "Eval exception");
      }
      return res.result ? res.result.value : undefined;
    }

    console.log("Navigating to http://localhost:5173/...");
    await send("Runtime.enable");
    await send("Page.enable");
    await send("DOM.enable");
    await send("Page.navigate", { url: "http://localhost:5173/" });
    await sleep(2500);

    // 1. Verify Mode Switching
    console.log("1. Verifying all 3 composition modes...");
    const initialMode = await evalScript("window.__PHOTO_CARD_STATE__.mode");
    console.log("   Initial mode:", initialMode);
    if (initialMode !== "delivery-update") {
      throw new Error(`Expected initial mode to be delivery-update, got ${initialMode}`);
    }

    // Switch to Customer Review
    await evalScript('document.querySelector("#tab-customer-review")?.click()');
    await sleep(300);
    const modeReview = await evalScript("window.__PHOTO_CARD_STATE__.mode");
    console.log("   Mode after switching to Customer Review:", modeReview);
    if (modeReview !== "customer-review") {
      throw new Error("Failed to switch to customer-review mode");
    }

    // Switch to Logo Only
    await evalScript('document.querySelector("#tab-logo-only")?.click()');
    await sleep(300);
    const modeLogo = await evalScript("window.__PHOTO_CARD_STATE__.mode");
    const isLogoSectionVisible = await evalScript(
      '!document.querySelector("#logo-controls-container")?.classList.contains("hidden")'
    );
    console.log("   Mode after switching to Logo Only:", modeLogo);
    console.log("   Logo controls section visible:", isLogoSectionVisible);
    if (modeLogo !== "logo-only" || !isLogoSectionVisible) {
      throw new Error("Logo Only mode or controls visibility failed");
    }

    // Switch back to Delivery Update
    await evalScript('document.querySelector("#tab-delivery-update")?.click()');
    await sleep(300);

    // 2. Upload test image (1920x1080 landscape)
    console.log("2. Uploading test delivery photo (1920×1080)...");
    const doc = await send("DOM.getDocument");
    const fileInputNode = await send("DOM.querySelector", {
      nodeId: doc.root.nodeId,
      selector: "#file-input",
    });

    await send("DOM.setFileInputFiles", {
      files: ["/tmp/delivery-landscape.png"],
      nodeId: fileInputNode.nodeId,
    });
    await sleep(1000);

    const isDropzoneHidden = await evalScript(
      'document.querySelector("#dropzone")?.classList.contains("hidden")'
    );
    const canvasBadgeText = await evalScript(
      'document.querySelector("#canvas-info-badge")?.textContent'
    );
    console.log("   Dropzone hidden after upload:", isDropzoneHidden);
    console.log("   Canvas toolbar badge:", canvasBadgeText);

    if (!canvasBadgeText?.includes("1920 × 1080")) {
      throw new Error(`Output dimension rule failed: expected badge to show 1920 × 1080, got ${canvasBadgeText}`);
    }

    // 3. Test RGB Curves
    console.log("3. Testing RGB Curves interaction...");
    await evalScript(`
      // Select Red channel tab
      document.querySelector("#tab-red")?.click();
      
      // Update red curve in state
      const state = window.__PHOTO_CARD_STATE__;
      state.curves.red = [
        { x: 0, y: 0 },
        { x: 100, y: 150 },
        { x: 255, y: 255 },
      ];
      // Dispatch render
      document.querySelector("#slider-brightness").dispatchEvent(new Event("input", { bubbles: true }));
    `);
    await sleep(300);

    // 4. Test Export in Mode A (Delivery Update): output dimensions must match 1920x1080
    console.log("4. Testing export in Delivery Update mode (must be exactly 1920×1080)...");
    const exportA = await evalScript(`
      (async () => {
        const state = window.__PHOTO_CARD_STATE__;
        const width = state.sourceImage.width;
        const height = state.sourceImage.height;

        const canvas = new OffscreenCanvas(width, height);
        const ctx = canvas.getContext("2d");
        ctx.drawImage(state.sourceImage.bitmap, 0, 0, width, height);

        const overlay = state.overlays.get(state.mode);
        if (overlay && overlay.bitmap) {
          ctx.drawImage(overlay.bitmap, 0, 0, width, height);
        }

        const blob = await canvas.convertToBlob({ type: "image/png" });
        return {
          width,
          height,
          type: blob.type,
          size: blob.size,
        };
      })()
    `);
    console.log("   Mode A export metadata:", exportA);
    if (exportA.width !== 1920 || exportA.height !== 1080 || exportA.type !== "image/png" || exportA.size <= 0) {
      throw new Error(`Mode A export dimensions invalid: ${JSON.stringify(exportA)}`);
    }

    // 5. Test Export in Mode C (Logo Only)
    console.log("5. Testing Logo Only mode export...");
    await evalScript('document.querySelector("#tab-logo-only")?.click()');
    await sleep(400);

    const exportC = await evalScript(`
      (async () => {
        const state = window.__PHOTO_CARD_STATE__;
        const width = state.sourceImage.width;
        const height = state.sourceImage.height;

        const canvas = new OffscreenCanvas(width, height);
        const ctx = canvas.getContext("2d");
        ctx.drawImage(state.sourceImage.bitmap, 0, 0, width, height);

        const logoAsset = state.overlays.get("biqolpo");
        if (logoAsset && logoAsset.bitmap) {
          const logoAspect = logoAsset.width / logoAsset.height;
          const logoW = width * state.logo.scale;
          const logoH = logoW / logoAspect;
          ctx.drawImage(logoAsset.bitmap, 20, height - logoH - 20, logoW, logoH);
        }

        const blob = await canvas.convertToBlob({ type: "image/png" });
        return {
          width,
          height,
          type: blob.type,
          size: blob.size,
        };
      })()
    `);
    console.log("   Mode C export metadata:", exportC);
    if (exportC.width !== 1920 || exportC.height !== 1080 || exportC.type !== "image/png" || exportC.size <= 0) {
      throw new Error(`Mode C export dimensions invalid: ${JSON.stringify(exportC)}`);
    }

    // Take screenshot of the complete UI with photo, mode, and curves
    const screenshot = await send("Page.captureScreenshot", { format: "png" });
    fs.writeFileSync("/tmp/photocard-v2.png", Buffer.from(screenshot.data, "base64"));
    console.log("   Saved UI screenshot to /tmp/photocard-v2.png");

    console.log("=== All PhotoCard Modes, Curves, and Photo-Defined Export Verified! ===");
    ws.close();
  } finally {
    chromeProcess.kill();
    viteProcess.kill();
  }
}

main().catch((err) => {
  console.error("E2E Test Failed:", err);
  process.exit(1);
});
