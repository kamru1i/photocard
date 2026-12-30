import type { FrameStyleConfig } from "../types/index.ts";

/**
 * Generates a crisp miniature SVG preview depicting each frame style's border geometry
 * and pill badge(s) over a subtle stylized photo card backdrop.
 */
export function renderFrameMiniSvg(
  style: FrameStyleConfig,
  accentOverride?: string | null
): string {
  const accent = accentOverride?.trim() || style.primaryColor || "#e2e8f0";
  const isWhiteAccent = accent.toUpperCase() === "#FFFFFF" || accent.toUpperCase() === "#FFF";
  const pillStroke = isWhiteAccent ? "#94a3b8" : accent;
  const gradId = `fg-${style.id}`;

  let frameOverlay = "";

  switch (style.id) {
    case "none":
      frameOverlay = "";
      break;

    case "delivery-update":
    case "delivery-emerald":
    case "delivery-white":
    case "delivery-midnight":
      frameOverlay = `
        <rect x="6" y="6" width="76" height="46" rx="4" fill="none" stroke="${accent}" stroke-width="2.2"/>
        <rect x="30" y="2" width="28" height="8.5" rx="4.25" fill="#ffffff" stroke="${pillStroke}" stroke-width="1.3"/>
        <rect x="35" y="5" width="18" height="2.4" rx="1.2" fill="${pillStroke}" opacity="0.85"/>
      `;
      break;

    case "delivery-double":
      frameOverlay = `
        <rect x="5" y="5" width="78" height="48" rx="4" fill="none" stroke="${accent}" stroke-width="2"/>
        <rect x="9" y="9" width="70" height="40" rx="2.5" fill="none" stroke="${accent}" stroke-width="0.9" opacity="0.9"/>
        <rect x="30" y="1.5" width="28" height="8.5" rx="4.25" fill="#ffffff" stroke="${pillStroke}" stroke-width="1.3"/>
        <rect x="35" y="4.5" width="18" height="2.4" rx="1.2" fill="${pillStroke}" opacity="0.85"/>
      `;
      break;

    case "customer-review":
    case "customer-review-emerald":
    case "customer-review-white":
    case "customer-review-midnight":
      frameOverlay = `
        <rect x="6" y="6" width="76" height="46" rx="4" fill="none" stroke="${accent}" stroke-width="2.2"/>
        <rect x="28" y="2" width="32" height="8.5" rx="4.25" fill="#ffffff" stroke="${pillStroke}" stroke-width="1.3"/>
        <rect x="34" y="5" width="20" height="2.4" rx="1.2" fill="${pillStroke}" opacity="0.85"/>
        <rect x="25" y="47.5" width="38" height="8.5" rx="4.25" fill="#ffffff" stroke="${pillStroke}" stroke-width="1.3"/>
        <rect x="31" y="50.5" width="26" height="2.4" rx="1.2" fill="${isWhiteAccent ? "#0f172a" : accent}" opacity="0.85"/>
      `;
      break;

    case "customer-review-double":
      frameOverlay = `
        <rect x="5" y="5" width="78" height="48" rx="4" fill="none" stroke="${accent}" stroke-width="2"/>
        <rect x="9" y="9" width="70" height="40" rx="2.5" fill="none" stroke="${accent}" stroke-width="0.9" opacity="0.9"/>
        <rect x="28" y="1.5" width="32" height="8.5" rx="4.25" fill="#ffffff" stroke="${pillStroke}" stroke-width="1.3"/>
        <rect x="25" y="48" width="38" height="8.5" rx="4.25" fill="#ffffff" stroke="${pillStroke}" stroke-width="1.3"/>
        <rect x="31" y="51" width="26" height="2.4" rx="1.2" fill="${isWhiteAccent ? "#0f172a" : accent}" opacity="0.85"/>
      `;
      break;

    case "clean":
      frameOverlay = `
        <rect x="7" y="7" width="74" height="44" rx="3" fill="none" stroke="${accentOverride?.trim() || "#ffffff"}" stroke-width="1.6"/>
        <circle cx="7" cy="7" r="1.8" fill="${accentOverride?.trim() || "#ffffff"}"/>
        <circle cx="81" cy="7" r="1.8" fill="${accentOverride?.trim() || "#ffffff"}"/>
        <circle cx="7" cy="51" r="1.8" fill="${accentOverride?.trim() || "#ffffff"}"/>
        <circle cx="81" cy="51" r="1.8" fill="${accentOverride?.trim() || "#ffffff"}"/>
        <rect x="31" y="2.5" width="26" height="8" rx="4" fill="#ffffff" stroke="${pillStroke}" stroke-width="1.1"/>
      `;
      break;

    case "double":
      frameOverlay = `
        <rect x="6" y="6" width="76" height="46" fill="none" stroke="${accentOverride?.trim() || "#e2e8f0"}" stroke-width="1.6"/>
        <rect x="10" y="10" width="68" height="38" fill="none" stroke="${accentOverride?.trim() || "#cbd5e1"}" stroke-width="0.9" opacity="0.8"/>
        <rect x="31" y="2" width="26" height="8" rx="4" fill="#ffffff" stroke="${pillStroke}" stroke-width="1.1"/>
      `;
      break;

    case "corner-accent":
      frameOverlay = `
        <rect x="7" y="7" width="74" height="44" fill="none" stroke="rgba(255,255,255,0.45)" stroke-width="1"/>
        <path d="M7 18V7h11M70 7h11v11M81 40v11H70M18 51H7V40" fill="none" stroke="${accent}" stroke-width="2.6" stroke-linecap="square"/>
        <rect x="31" y="2.5" width="26" height="8" rx="4" fill="#ffffff" stroke="${pillStroke}" stroke-width="1.1"/>
      `;
      break;

    case "premium":
      frameOverlay = `
        <polygon points="12,6 76,6 82,12 82,46 76,52 12,52 6,46 6,12" fill="none" stroke="${accent}" stroke-width="1.7"/>
        <rect x="10" y="10" width="68" height="38" fill="none" stroke="${accent}" stroke-width="0.8" opacity="0.55"/>
        <rect x="31" y="2" width="26" height="8" rx="4" fill="#ffffff" stroke="${pillStroke}" stroke-width="1.1"/>
      `;
      break;

    case "offset":
      frameOverlay = `
        <rect x="6" y="6" width="72" height="42" fill="none" stroke="${accent}" stroke-width="1.6"/>
        <path d="M78 12h4v40H12v-4" fill="none" stroke="${accent}" stroke-width="1" opacity="0.6"/>
        <rect x="30" y="2" width="26" height="8" rx="4" fill="#ffffff" stroke="${pillStroke}" stroke-width="1.1"/>
      `;
      break;
  }

  return `
    <svg class="frame-mini-svg" viewBox="0 0 88 58" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
      <defs>
        <linearGradient id="${gradId}" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="#1e3a5f"/>
          <stop offset="55%" stop-color="#1e293b"/>
          <stop offset="100%" stop-color="#0f2922"/>
        </linearGradient>
      </defs>
      <rect width="88" height="58" rx="5" fill="url(#${gradId})"/>
      <circle cx="24" cy="20" r="5" fill="rgba(255,255,255,0.2)"/>
      <path d="M0 44 L24 27 L42 40 L60 23 L88 42 L88 58 L0 58 Z" fill="rgba(255,255,255,0.1)"/>
      ${frameOverlay}
    </svg>
  `;
}
