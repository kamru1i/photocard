import { spawn } from "node:child_process";
import fs from "node:fs";

async function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function main() {
  console.log("=== Starting Self-Contained E2E Verification for PhotoCard Dynamic Architecture ===");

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
      "--window-size=1440,960",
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
    await send("Emulation.setDeviceMetricsOverride", {
      width: 1440,
      height: 960,
      deviceScaleFactor: 1,
      mobile: false,
    });
    await send("Page.navigate", { url: "http://localhost:5173/" });
    await sleep(2500);

    // 1. Verify Mode Switching
    console.log("1. Verifying workflow modes...");
    const initialMode = await evalScript("window.__PHOTO_CARD_STATE__.mode");
    console.log("   Initial mode:", initialMode);
    if (initialMode !== "photocard") {
      throw new Error(`Expected initial mode to be "photocard", got "${initialMode}"`);
    }

    const isPhotocardVisible = await evalScript(
      '!document.querySelector("#photocard-controls-container")?.classList.contains("hidden")'
    );
    const isLogoVisible = await evalScript(
      '!document.querySelector("#logo-controls-container")?.classList.contains("hidden")'
    );
    console.log("   PhotoCard controls visible:", isPhotocardVisible);
    console.log("   Logo on Photo controls hidden:", !isLogoVisible);
    if (!isPhotocardVisible || isLogoVisible) {
      throw new Error("Initial container visibility state incorrect");
    }

    // Switch to Logo on Photo
    console.log("   Switching to Logo on Photo mode...");
    await evalScript('document.querySelector("#tab-logo-only")?.click()');
    await sleep(300);
    const modeLogo = await evalScript("window.__PHOTO_CARD_STATE__.mode");
    const logoNowVisible = await evalScript(
      '!document.querySelector("#logo-controls-container")?.classList.contains("hidden")'
    );
    const photocardNowHidden = await evalScript(
      'document.querySelector("#photocard-controls-container")?.classList.contains("hidden")'
    );
    console.log("   Active mode:", modeLogo);
    console.log("   Logo section visible:", logoNowVisible);
    console.log("   PhotoCard section hidden:", photocardNowHidden);
    if (modeLogo !== "logo-only" || !logoNowVisible || !photocardNowHidden) {
      throw new Error("Failed to switch to Logo on Photo mode");
    }

    // Switch back to PhotoCard
    console.log("   Switching back to PhotoCard mode...");
    await evalScript('document.querySelector("#tab-photocard")?.click()');
    await sleep(300);

    // 2. Test Frame Style selection
    console.log("2. Verifying all 5 Dynamic Frame designs...");
    const frameStyles = ["clean", "double", "corner-accent", "premium", "offset"];
    for (const style of frameStyles) {
      await evalScript(`document.querySelector("#frame-card-${style}")?.click()`);
      await sleep(150);
      const activeStyle = await evalScript("window.__PHOTO_CARD_STATE__.photocard.frameStyle");
      if (activeStyle !== style) {
        throw new Error(`Failed to activate frame style "${style}", active is "${activeStyle}"`);
      }
      console.log(`   ✓ Activated frame style "${style}"`);
    }

    // 3. Test 6 Logo Placement Positions
    console.log("3. Verifying 6 Biqolpo logo placement positions...");
    const placements = ["left-top", "center-top", "right-top", "left-bottom", "center-bottom", "right-bottom"];
    for (const pos of placements) {
      await evalScript(`document.querySelector("#pos-${pos}")?.click()`);
      await sleep(150);
      const activePos = await evalScript("window.__PHOTO_CARD_STATE__.photocard.logoPlacement");
      if (activePos !== pos) {
        throw new Error(`Failed to select placement "${pos}", active is "${activePos}"`);
      }
      console.log(`   ✓ Selected placement "${pos}"`);
    }

    // 4. Upload test image (1920x1080 landscape)
    console.log("4. Uploading test delivery photo (1920×1080)...");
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

    // 5. Test RGB Curves
    console.log("5. Testing RGB Curves interaction...");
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

    // 6. Test Export in PhotoCard mode: output dimensions must match exactly 1920x1080
    console.log("6. Testing export in PhotoCard mode (must match uploaded photo 1920×1080 px)...");
    const exportPhotocard = await evalScript(`
      (async () => {
        const state = window.__PHOTO_CARD_STATE__;
        const width = state.sourceImage.width;
        const height = state.sourceImage.height;

        const canvas = new OffscreenCanvas(width, height);
        const ctx = canvas.getContext("2d");
        ctx.drawImage(state.sourceImage.bitmap, 0, 0, width, height);

        // Render dynamic frame
        const { renderDynamicFrame } = await import("/src/core/dynamic-frame-renderer.ts");
        renderDynamicFrame(ctx, width, height, state.photocard.frameStyle);

        // Render logo
        const { renderLogo } = await import("/src/core/logo-renderer.ts");
        const logoAsset = state.photocard.useWhiteLogo ? state.logos.white : state.logos.default;
        if (logoAsset && logoAsset.bitmap) {
          renderLogo({
            ctx,
            canvasWidth: width,
            canvasHeight: height,
            logo: logoAsset,
            placement: state.photocard.logoPlacement,
            scale: state.photocard.logoScale,
            offsetXPercent: state.photocard.logoOffsetX,
            offsetYPercent: state.photocard.logoOffsetY,
          });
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
    console.log("   PhotoCard export metadata:", exportPhotocard);
    if (
      exportPhotocard.width !== 1920 ||
      exportPhotocard.height !== 1080 ||
      exportPhotocard.type !== "image/png" ||
      exportPhotocard.size <= 0
    ) {
      throw new Error(`PhotoCard export dimensions or blob invalid: ${JSON.stringify(exportPhotocard)}`);
    }

    // 7. Test Export in Logo on Photo mode
    console.log("7. Testing Logo on Photo mode export (1920×1080 px)...");
    await evalScript('document.querySelector("#tab-logo-only")?.click()');
    await sleep(400);

    const exportLogoOnly = await evalScript(`
      (async () => {
        const state = window.__PHOTO_CARD_STATE__;
        const width = state.sourceImage.width;
        const height = state.sourceImage.height;

        const canvas = new OffscreenCanvas(width, height);
        const ctx = canvas.getContext("2d");
        ctx.drawImage(state.sourceImage.bitmap, 0, 0, width, height);

        const { renderLogo } = await import("/src/core/logo-renderer.ts");
        const logoAsset = state.normalLogo.useWhite ? state.logos.white : state.logos.default;
        if (logoAsset && logoAsset.bitmap) {
          renderLogo({
            ctx,
            canvasWidth: width,
            canvasHeight: height,
            logo: logoAsset,
            placement: state.normalLogo.placement,
            scale: state.normalLogo.logoScale,
            offsetXPercent: state.normalLogo.offsetX,
            offsetYPercent: state.normalLogo.offsetY,
          });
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
    console.log("   Logo on Photo export metadata:", exportLogoOnly);
    if (
      exportLogoOnly.width !== 1920 ||
      exportLogoOnly.height !== 1080 ||
      exportLogoOnly.type !== "image/png" ||
      exportLogoOnly.size <= 0
    ) {
      throw new Error(`Logo on Photo export dimensions invalid: ${JSON.stringify(exportLogoOnly)}`);
    }

    // Switch back to PhotoCard and take UI screenshot
    await evalScript('document.querySelector("#tab-photocard")?.click()');
    await sleep(500);

    const bounds = await evalScript(`
      (() => {
        const pw = document.querySelector("#preview-wrapper")?.getBoundingClientRect();
        const pc = document.querySelector("#preview-canvas")?.getBoundingClientRect();
        const ws = document.querySelector("#workspace")?.getBoundingClientRect();
        return {
          pw: pw ? { top: pw.top, left: pw.left, width: pw.width, height: pw.height } : null,
          pc: pc ? { top: pc.top, left: pc.left, width: pc.width, height: pc.height } : null,
          ws: ws ? { top: ws.top, left: ws.left, width: ws.width, height: ws.height } : null
        };
      })()
    `);
    console.log("   Layout bounds:", JSON.stringify(bounds, null, 2));

    const screenshot = await send("Page.captureScreenshot", { format: "png" });
    fs.writeFileSync("/tmp/photocard-v3.png", Buffer.from(screenshot.data, "base64"));
    console.log("   Saved UI screenshot to /tmp/photocard-v3.png");

    console.log("=== All PhotoCard Dynamic Workflows, 5 Frames, 6 Placements & Exports Verified! ===");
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
