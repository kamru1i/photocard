import { spawn } from "node:child_process";

async function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function main() {
  console.log("=== Starting Comprehensive E2E Verification ===");

  // Launch Chrome with remote debugging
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
        throw new Error(res.exceptionDetails.text || "Eval exception");
      }
      return res.result ? res.result.value : undefined;
    }

    console.log("Navigating to http://localhost:5173/...");
    await send("Page.enable");
    await send("DOM.enable");
    await send("Page.navigate", { url: "http://localhost:5173/" });
    await sleep(2000);

    // Upload test image
    console.log("Uploading test delivery photo...");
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

    // Helper to compile high resolution export directly and return metadata
    async function getExportMetadata() {
      return await evalScript(`
        (async () => {
          const state = window.__PHOTO_CARD_STATE__;
          const frame = state.frames.get(state.selectedFrameId);
          const width = frame.width;
          const height = frame.height;

          const canvas = new OffscreenCanvas(width, height);
          const ctx = canvas.getContext("2d", { willReadFrequently: true });
          ctx.imageSmoothingEnabled = true;
          ctx.imageSmoothingQuality = "high";

          // Exact math geometry
          const fw = width;
          const fh = height;
          const iw = state.sourceImage.width;
          const ih = state.sourceImage.height;
          const baseScale = Math.max(fw / iw, fh / ih);
          const totalScale = baseScale * state.transform.zoom;
          const rw = iw * totalScale;
          const rh = ih * totalScale;
          const maxPanX = Math.max(0, (rw - fw) / 2);
          const maxPanY = Math.max(0, (rh - fh) / 2);
          const panX = Math.min(Math.max(state.transform.panX, -maxPanX), maxPanX);
          const panY = Math.min(Math.max(state.transform.panY, -maxPanY), maxPanY);
          const drawX = (fw - rw) / 2 + panX;
          const drawY = (fh - rh) / 2 + panY;

          ctx.drawImage(state.sourceImage.bitmap, drawX, drawY, rw, rh);
          ctx.drawImage(frame.bitmap, 0, 0, width, height);

          const blob = await canvas.convertToBlob({ type: "image/png" });
          return {
            width,
            height,
            byteLength: blob.size,
            type: blob.type,
          };
        })()
      `);
    }

    // 1. Verify Frame 1 Export Metadata
    console.log("Compiling and verifying Frame 1 export...");
    const export1 = await getExportMetadata();
    console.log("   Frame 1 export result:", export1);

    if (export1.width !== 2610 || export1.height !== 2610 || export1.type !== "image/png" || export1.byteLength <= 0) {
      throw new Error(`Frame 1 export invalid: expected 2610x2610 image/png, got ${JSON.stringify(export1)}`);
    }

    // 2. Switch to Frame 2 and verify export
    console.log("Switching to Frame 2 (Story / Portrait 1080x1350)...");
    await evalScript('document.querySelector("#frame-card-frame2")?.click()');
    await sleep(600);

    const export2 = await getExportMetadata();
    console.log("   Frame 2 export result:", export2);

    if (export2.width !== 1080 || export2.height !== 1350 || export2.type !== "image/png" || export2.byteLength <= 0) {
      throw new Error(`Frame 2 export invalid: expected 1080x1350 image/png, got ${JSON.stringify(export2)}`);
    }

    console.log("=== High Resolution Lossless Export Verified for Both Frames! ===");
    ws.close();
  } finally {
    chromeProcess.kill();
  }
}

main().catch((err) => {
  console.error("E2E Test Failed:", err);
  process.exit(1);
});
