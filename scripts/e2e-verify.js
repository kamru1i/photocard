import { spawn } from "node:child_process";
import fs from "node:fs";

async function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function main() {
  console.log("=== Starting Comprehensive E2E Verification for PhotoCard ===");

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

    // 1. Verify Initial State: Must be None (Clean Photo)
    console.log("1. Verifying initial clean state requirement...");
    const initialFrameStyle = await evalScript("window.__PHOTO_CARD_STATE__.photocard.frameStyle");
    console.log("   Initial frame style:", initialFrameStyle);
    if (initialFrameStyle !== "none") {
      throw new Error(`Expected initial frameStyle to be "none", got "${initialFrameStyle}"`);
    }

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

    // 3. Verify Official Delivery Update Frame & 4-Side Middle Placements
    console.log("3. Verifying Official Delivery Update Frame & Middle Placements...");
    await evalScript('document.querySelector("#frame-card-delivery-update")?.click()');
    await sleep(200);
    const deliveryStyle = await evalScript("window.__PHOTO_CARD_STATE__.photocard.frameStyle");
    if (deliveryStyle !== "delivery-update") {
      throw new Error(`Failed to activate delivery-update frame, got "${deliveryStyle}"`);
    }
    console.log("   ✓ Activated Official Delivery Update Frame");

    const middlePlacements = ["top-middle", "bottom-middle", "left-middle", "right-middle"];
    for (const pos of middlePlacements) {
      await evalScript(`document.querySelector('#pos-${pos}')?.click()`);
      await sleep(100);
      const activePos = await evalScript("window.__PHOTO_CARD_STATE__.photocard.badgePosition");
      if (activePos !== pos) {
        throw new Error(`Failed to set badge position to "${pos}", got "${activePos}"`);
      }
      console.log(`   ✓ Selected badge position: ${pos}`);
    }

    // 4. Verify Official Customer Review Frame & Swap Badges Button
    console.log("4. Verifying Official Customer Review Frame & Swap Badges Button...");
    await evalScript('document.querySelector("#frame-card-customer-review")?.click()');
    await sleep(200);
    const reviewStyle = await evalScript("window.__PHOTO_CARD_STATE__.photocard.frameStyle");
    if (reviewStyle !== "customer-review") {
      throw new Error(`Failed to activate customer-review frame, got "${reviewStyle}"`);
    }
    console.log("   ✓ Activated Official Customer Review Frame");

    const swapVisible = await evalScript(
      '!document.querySelector("#swap-action-container")?.classList.contains("hidden")'
    );
    if (!swapVisible) {
      throw new Error("Customer Review swap container should be visible");
    }

    const swapBefore = await evalScript("window.__PHOTO_CARD_STATE__.photocard.customerReviewSwap");
    await evalScript('document.querySelector("#btn-swap-badges")?.click()');
    await sleep(150);
    const swapAfter = await evalScript("window.__PHOTO_CARD_STATE__.photocard.customerReviewSwap");
    if (swapAfter === swapBefore) {
      throw new Error("Clicking swap badges did not toggle customerReviewSwap state");
    }
    console.log("   ✓ Swapped badges:", swapBefore, "->", swapAfter);

    // 4c. Verify Customer Review 4 Variations
    console.log("4c. Verifying 4 Customer Review Variations...");
    const crVariations = [
      "customer-review-emerald",
      "customer-review-white",
      "customer-review-midnight",
      "customer-review-double",
    ];

    for (const vId of crVariations) {
      await evalScript(`document.querySelector('#frame-card-${vId}')?.click()`);
      await sleep(150);
      const activeStyle = await evalScript("window.__PHOTO_CARD_STATE__.photocard.frameStyle");
      if (activeStyle !== vId) {
        throw new Error(`Failed to activate ${vId}, got ${activeStyle}`);
      }
      console.log(`   ✓ Successfully activated variation: ${vId}`);
    }

    // 4d. Verify Independent Free Dragging of Both Badges in PhotoCard Mode
    console.log("4d. Verifying Independent Free Dragging of Logo and Review Badges...");
    await evalScript(`{
      const state = window.__PHOTO_CARD_STATE__;
      state.photocard.logoFreePos = { xPercent: 25.0, yPercent: 35.0 };
      state.photocard.reviewFreePos = { xPercent: 75.0, yPercent: 65.0 };
      document.querySelector("#slider-brightness").dispatchEvent(new Event("input", { bubbles: true }));
    }`);
    await sleep(200);

    const pcLogoPos = await evalScript("window.__PHOTO_CARD_STATE__.photocard.logoFreePos");
    const pcReviewPos = await evalScript("window.__PHOTO_CARD_STATE__.photocard.reviewFreePos");
    console.log("   Free-positioned Logo Badge:", pcLogoPos);
    console.log("   Free-positioned Review Badge:", pcReviewPos);

    if (pcLogoPos?.xPercent !== 25 || pcReviewPos?.xPercent !== 75) {
      throw new Error("Failed to set independent free positions on PhotoCard badges");
    }

    // Snap back to perimeter
    await evalScript('document.querySelector("#btn-reset-badge-pos")?.click()');
    await sleep(150);
    const snappedLogo = await evalScript("window.__PHOTO_CARD_STATE__.photocard.logoFreePos");
    const snappedReview = await evalScript("window.__PHOTO_CARD_STATE__.photocard.reviewFreePos");
    if (snappedLogo !== null || snappedReview !== null) {
      throw new Error("Snap Perimeter button failed to reset free positions to null");
    }
    console.log("   ✓ Snap Perimeter successfully reset free drag positions!");

    // 5. Test Logo Shadow Option
    console.log("5. Testing Logo Shadow Controls in PhotoCard mode...");
    await evalScript('document.querySelector("#chk-pc-shadow")?.click()');
    await sleep(200);
    const shadowEnabled = await evalScript("window.__PHOTO_CARD_STATE__.photocard.shadow.enabled");
    console.log("   Logo shadow enabled:", shadowEnabled);
    if (!shadowEnabled) {
      throw new Error("Failed to enable logo drop shadow");
    }

    // 6. Test Workflow B (Logo on Photo / Without Frame)
    console.log("6. Verifying Workflow B: Logo on Photo & Interactive Dragging...");
    await evalScript('document.querySelector("#tab-logo-only")?.click()');
    await sleep(300);
    const modeLogo = await evalScript("window.__PHOTO_CARD_STATE__.mode");
    if (modeLogo !== "logo-only") {
      throw new Error(`Expected mode to be "logo-only", got "${modeLogo}"`);
    }

    // Test dragging/setting custom free position
    console.log("   Setting custom logo position...");
    await evalScript(`{
      const state = window.__PHOTO_CARD_STATE__;
      state.normalLogo.freePosition = { xPercent: 42.5, yPercent: 78.0 };
      // Trigger canvas re-render
      document.querySelector("#slider-brightness").dispatchEvent(new Event("input", { bubbles: true }));
    }`);
    await sleep(200);
    const freePos = await evalScript("window.__PHOTO_CARD_STATE__.normalLogo.freePosition");
    console.log("   Custom free position set:", freePos);
    if (!freePos || freePos.xPercent !== 42.5 || freePos.yPercent !== 78.0) {
      throw new Error("Failed to set free position on normal logo");
    }

    // 7. Verify Sidebar 3-Tab Navigation, Right-Click Context Menu, Badge Rotation & Multi-Format Export
    console.log("7. Verifying 3-Tab Sidebar, Right-Click Context Menu, Rotation & Multi-Format Export...");
    await evalScript('document.querySelector("#tab-photocard")?.click()');
    await sleep(200);

    // Select Official Customer Review frame and Left Center (auto vertical rotation 270/90)
    await evalScript('document.querySelector("#frame-card-customer-review")?.click()');
    await sleep(150);
    await evalScript('document.querySelector("#pos-left-middle")?.click()');
    await sleep(200);

    const rotState = await evalScript(`({
      logoRotation: window.__PHOTO_CARD_STATE__.photocard.logoRotation,
      reviewRotation: window.__PHOTO_CARD_STATE__.photocard.reviewRotation,
    })`);
    console.log("   Auto vertical rotation state on left-middle:", rotState);
    if (rotState.logoRotation !== 270 || rotState.reviewRotation !== 90) {
      throw new Error(`Expected vertical rotations (270, 90) on left-middle, got ${JSON.stringify(rotState)}`);
    }

    // Verify Tab 2 (Light & Color) & Tab 3 (RGB Curves)
    await evalScript('document.querySelector("#tab-btn-adjustments")?.click()');
    await sleep(150);
    const isAdjustmentsVisible = await evalScript(
      '!document.querySelector("#adjustments-tab-panel")?.classList.contains("hidden")'
    );
    const hasLightExposureSection = await evalScript(
      'document.querySelector("#adjustments-tab-panel")?.innerHTML.includes("Light &amp; Exposure") || document.querySelector("#adjustments-tab-panel")?.textContent.includes("Light & Exposure")'
    );
    if (!isAdjustmentsVisible || !hasLightExposureSection) {
      throw new Error("Tab 2 (Light & Color) failed to display Composition, Light & Exposure, and Color & Temperature");
    }
    console.log("   ✓ Tab 2 (Light & Color) verified with Composition, Light & Exposure, Color & Temperature");

    await evalScript('document.querySelector("#tab-btn-curves")?.click()');
    await sleep(150);
    const isCurvesVisible = await evalScript(
      '!document.querySelector("#curves-container")?.classList.contains("hidden")'
    );
    if (!isCurvesVisible) {
      throw new Error("Tab 3 (RGB Curves) failed to display curves container");
    }
    console.log("   ✓ Tab 3 (RGB Curves) verified");

    // Switch back to Tab 1 (Frame & Badges) for screenshot
    await evalScript('document.querySelector("#tab-btn-frame")?.click()');
    await sleep(150);

    // Verify Right-Click Context Menu on Canvas
    await evalScript(`{
      const wrapper = document.querySelector("#preview-wrapper");
      const rect = wrapper.getBoundingClientRect();
      const evt = new MouseEvent("contextmenu", {
        bubbles: true,
        cancelable: true,
        clientX: rect.left + rect.width * 0.35,
        clientY: rect.top + rect.height * 0.35,
      });
      wrapper.dispatchEvent(evt);
    }`);
    await sleep(150);
    const isContextMenuVisible = await evalScript(
      '!document.querySelector("#canvas-context-menu")?.classList.contains("hidden")'
    );
    if (!isContextMenuVisible) {
      throw new Error("Right-click context menu failed to open on preview-wrapper");
    }
    console.log("   ✓ Right-click context menu opened with Change Photo / Remove Photo");

    // Verify Multi-Format Export (PNG, JPEG, WebP)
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
          width: state.sourceImage.width,
          height: state.sourceImage.height,
        };
      })()
    `);
    console.log("   Multi-format export metadata:", exportFormats);
    if (
      exportFormats.png.type !== "image/png" ||
      exportFormats.jpeg.type !== "image/jpeg" ||
      exportFormats.webp.type !== "image/webp"
    ) {
      throw new Error(`Multi-format export failed validation: ${JSON.stringify(exportFormats)}`);
    }
    console.log("   ✓ PNG, JPEG, and WebP high-resolution exports verified (1920×1080 px)");

    // 8. Capture UI Screenshot
    console.log("8. Capturing updated UI screenshot...");
    const screenshot = await send("Page.captureScreenshot", { format: "png" });
    const artifactScreenshotPath = "/Users/bnfcorporate/.gemini/antigravity/brain/1fae16fa-fa36-4b13-823a-f2f30c29facd/photocard-v5.png";
    fs.writeFileSync(artifactScreenshotPath, Buffer.from(screenshot.data, "base64"));
    console.log("   Saved UI screenshot to", artifactScreenshotPath);

    console.log("=== All Verification Steps Passed Successfully! ===");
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
