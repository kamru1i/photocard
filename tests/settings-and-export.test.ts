import { describe, expect, it } from "vitest";
import {
  createDefaultNormalLogoSettings,
  createDefaultPhotoCardSettings,
  DEFAULT_LOGO_SHADOW,
  DEFAULT_NORMALLOGO_SETTINGS,
  DEFAULT_PHOTOCARD_SETTINGS,
} from "../src/config/frame-styles.ts";
import { hexOrColorToRgba } from "../src/core/canvas-utils.ts";
import { generateExportFilename } from "../src/core/renderer.ts";
import type { EditorState } from "../src/types/index.ts";

describe("Settings Immutability, Color Utils & Export Naming", () => {
  it("should deeply freeze default shadow configs and return isolated clones from factories", () => {
    expect(Object.isFrozen(DEFAULT_LOGO_SHADOW)).toBe(true);
    expect(Object.isFrozen(DEFAULT_PHOTOCARD_SETTINGS.shadow)).toBe(true);
    expect(Object.isFrozen(DEFAULT_NORMALLOGO_SETTINGS.shadow)).toBe(true);

    const pc = createDefaultPhotoCardSettings();
    pc.shadow.enabled = true;
    pc.shadow.blur = 40;
    pc.shadow.opacity = 0.2;
    expect(DEFAULT_PHOTOCARD_SETTINGS.shadow.enabled).toBe(false);
    expect(DEFAULT_PHOTOCARD_SETTINGS.shadow.blur).toBe(14);
    expect(DEFAULT_PHOTOCARD_SETTINGS.shadow.opacity).toBe(0.65);

    const nl = createDefaultNormalLogoSettings();
    nl.shadow.enabled = true;
    nl.shadow.blur = 32;
    expect(DEFAULT_NORMALLOGO_SETTINGS.shadow.enabled).toBe(false);
    expect(DEFAULT_NORMALLOGO_SETTINGS.shadow.blur).toBe(14);
  });

  it("should convert 3-digit, 6-digit hex, rgb, and fallback colors safely", () => {
    expect(hexOrColorToRgba("#0f8", 0.5)).toBe("rgba(0, 255, 136, 0.5)");
    expect(hexOrColorToRgba("#112233", 0.75)).toBe("rgba(17, 34, 51, 0.75)");
    expect(hexOrColorToRgba("#000000", 2)).toBe("rgba(0, 0, 0, 1)");
    expect(hexOrColorToRgba("#000000", -1)).toBe("rgba(0, 0, 0, 0)");
    expect(hexOrColorToRgba("rgb(10, 20, 30)", 0.5)).toBe("rgb(10, 20, 30)");
    expect(hexOrColorToRgba("invalid", 0.4)).toBe("rgba(0, 0, 0, 0.4)");
  });

  it("should generate accurate export filenames across modes and formats", () => {
    const baseState = {
      photocard: createDefaultPhotoCardSettings(),
    } as EditorState;

    baseState.photocard.frameStyle = "delivery-update";
    expect(generateExportFilename("photocard", baseState, "png")).toMatch(
      /^delivery-update-\d{8}-\d{6}\.png$/
    );

    baseState.photocard.frameStyle = "customer-review-emerald";
    expect(generateExportFilename("photocard", baseState, "jpeg")).toMatch(
      /^customer-review-\d{8}-\d{6}\.jpg$/
    );

    baseState.photocard.frameStyle = "clean";
    expect(generateExportFilename("photocard", baseState, "webp")).toMatch(
      /^photocard-\d{8}-\d{6}\.webp$/
    );

    expect(generateExportFilename("logo-only", baseState, "png")).toMatch(
      /^photo-logo-\d{8}-\d{6}\.png$/
    );
  });
});
