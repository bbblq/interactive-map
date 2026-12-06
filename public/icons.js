// SVG Icons Library - Single source of truth shared between frontend, admin, and Node
(function (root) {
const SVG_ICONS_LIB = {
    // Office & Personnel
    person: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="7" r="4"/><path d="M5.5 21v-2a7.5 7.5 0 0115 0v2"/></svg>`,
    seat: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 13V6a2 2 0 012-2h10a2 2 0 012 2v7"/><path d="M3 13h18v3a2 2 0 01-2 2H5a2 2 0 01-2-2v-3z"/><path d="M7 18v3M17 18v3"/></svg>`,
    meeting: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 9l9-7 9 7v11a2 2 0 01-2 2H5a2 2 0 01-2-2z"/><path d="M9 22V12h6v10"/></svg>`,
    reception: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 18h18"/><path d="M5 18v-3a7 7 0 0114 0v3"/><path d="M12 8V5M10 5h4"/></svg>`,
    area: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><path d="M4 18L6 6l11-2 4 8-7 8z"/><path d="M8 15l4-6 5 4"/></svg>`,
    restroom: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="8" cy="5" r="2"/><path d="M6 9h4l1 6H9v6H7v-6H5l1-6z"/><circle cx="17" cy="5" r="2"/><path d="M15 9h4v6h-1.5v6h-1v-6H15V9z"/></svg>`,

    // IoT & Smart Home
    wifi: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="1.5" fill="currentColor"/><path d="M8.5 8.5a5 5 0 0 0 0 7"/><path d="M15.5 8.5a5 5 0 0 1 0 7"/><path d="M5.5 5.5a10 10 0 0 0 0 13"/><path d="M18.5 5.5a10 10 0 0 1 0 13"/></svg>`,
    camera: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M23 7l-7 5 7 5V7z"/><rect x="1" y="5" width="15" height="14" rx="2" ry="2"/></svg>`,
    light: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 18h6M10 22h4"/><path d="M15.09 14c.18-.98.65-1.74 1.41-2.5A4.65 4.65 0 0018 8 6 6 0 006 8c0 1 .23 2.23 1.5 3.5A4.61 4.61 0 018.91 14"/></svg>`,
    climate: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14 14.76V3.5a2.5 2.5 0 00-5 0v11.26a4.5 4.5 0 105 0z"/></svg>`,
    sensor: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M2 12h4l3-7 4 14 3-7h6"/></svg>`,
    lock: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="11" width="18" height="11" rx="2" ry="2"/><path d="M7 11V7a5 5 0 0110 0v4"/></svg>`,
    plug: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 22v-5"/><path d="M9 8V2M15 8V2"/><path d="M18 8v5a6 6 0 01-12 0V8z"/></svg>`,
    curtain: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 4h18"/><path d="M5 4v16c2 0 3-2 3-5V4"/><path d="M19 4v16c-2 0-3-2-3-5V4"/><path d="M8 12h8"/></svg>`,
    speaker: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="4" y="2" width="16" height="20" rx="2"/><circle cx="12" cy="14" r="4"/><line x1="12" y1="6" x2="12.01" y2="6"/></svg>`,
    hub: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="2" y="6" width="20" height="12" rx="2"/><path d="M6 12h.01M10 12h.01M14 12h4"/><path d="M8 6V3M16 6V3"/></svg>`,

    // Facilities & Equipment
    printer: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 9V2h12v7M6 18H4a2 2 0 01-2-2v-5a2 2 0 012-2h16a2 2 0 012 2v5a2 2 0 01-2 2h-2"/><path d="M6 14h12v8H6z"/></svg>`,
    shredder: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="4" y="2" width="16" height="10" rx="1"/><path d="M6 12v2m4-2v2m4-2v2m4-2v2M6 18v3m4-3v3m4-3v3m4-3v3"/></svg>`,
    tv: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="2" y="7" width="20" height="15" rx="2"/><path d="M17 2l-5 5-5-5"/></svg>`,
    screen: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="2" y="3" width="20" height="14" rx="2"/><path d="M8 21h8M12 17v4"/></svg>`,
    server: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="2" y="2" width="20" height="8" rx="2"/><rect x="2" y="14" width="20" height="8" rx="2"/><path d="M6 6h.01M6 18h.01"/></svg>`,
    console: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="2" y="4" width="20" height="16" rx="2"/><path d="M6 8l4 4-4 4M12 16h6"/></svg>`,
    icemaker: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="18" height="18" rx="2"/><path d="M12 3v18M3 12h18M7 7l10 10M17 7L7 17"/></svg>`,
    water: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 2.69l5.66 5.66a8 8 0 11-11.31 0z"/></svg>`,
    snacks: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 3h18v18H3z"/><path d="M3 9h18M3 15h18M9 3v18M15 3v18"/></svg>`,
    coffee: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M18 8h1a4 4 0 010 8h-1M2 8h16v9a4 4 0 01-4 4H6a4 4 0 01-4-4V8zM6 1v3M10 1v3M14 1v3"/></svg>`,
    other: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0118 0z"/><circle cx="12" cy="10" r="3"/></svg>`
};

// Map Glyph Emblem Builder (GamerSky-inspired solid-colored geometric badges with crisp dark outline)
function buildMapGlyphSvg(catKey, meta) {
    const type = meta || {};
    const iconKey = type.icon || catKey || 'other';
    const fill = type.color || '#e0b25b';
    const rawSvg = SVG_ICONS_LIB[iconKey] || SVG_ICONS_LIB.other;
    // Extract inner SVG shapes from 24x24 viewBox
    const innerMatch = rawSvg.match(/<svg[^>]*>([\s\S]*?)<\/svg>/i);
    const innerShapes = innerMatch ? innerMatch[1] : '';

    // Pick distinct geometric emblem silhouette per role so categories read immediately without boxes
    let badgeBg;
    if (iconKey === 'meeting' || iconKey === 'reception' || iconKey === 'area') {
        // Chamfered Octagon (like GamerSky landmark/shop octagon)
        badgeBg = `<polygon points="8,1.5 16,1.5 22.5,8 22.5,16 16,22.5 8,22.5 1.5,16 1.5,8" fill="${fill}" stroke="#111419" stroke-width="2" stroke-linejoin="round"/>`;
    } else if (iconKey === 'printer' || iconKey === 'shredder' || iconKey === 'server' || iconKey === 'console' || iconKey === 'camera' || iconKey === 'screen' || iconKey === 'tv') {
        // Rounded Tactical Square (like GamerSky red/blue square event emblems)
        badgeBg = `<rect x="2" y="2" width="20" height="20" rx="5.5" fill="${fill}" stroke="#111419" stroke-width="2"/>`;
    } else if (iconKey === 'wifi' || iconKey === 'hub' || iconKey === 'sensor' || iconKey === 'lock') {
        // Crisp Hexagon
        badgeBg = `<polygon points="12,1.2 21.5,6.6 21.5,17.4 12,22.8 2.5,17.4 2.5,6.6" fill="${fill}" stroke="#111419" stroke-width="2" stroke-linejoin="round"/>`;
    } else {
        // Crisp Circle Pin (person, seat, water, coffee, snacks, etc.)
        badgeBg = `<circle cx="12" cy="12" r="10.2" fill="${fill}" stroke="#111419" stroke-width="2"/>`;
    }

    // Use high-contrast dark ink on bright yellow/gold fills, crisp white ink on saturated/dark fills
    const isLightFill = /^#(e0b25b|facc15|fbbf24|ffd|ffeb|fef|fff)/i.test(fill);
    const glyphStroke = isLightFill ? '#14171e' : '#ffffff';

    return `<svg class="map-glyph-svg" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg" style="overflow:visible;">
        ${badgeBg}
        <g transform="translate(4.8, 4.8) scale(0.6)" color="${glyphStroke}" stroke="${glyphStroke}" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" fill="none">
            ${innerShapes}
        </g>
    </svg>`;
}

// Shared Icon <-> Label Position Layout Helper (single source of truth for frontend & admin)
function applyIconLabelStyle(labelEl, marker, unitRatio, standalone) {
    if (!labelEl) return;
    const ratio = Number.isFinite(unitRatio) && unitRatio > 0 ? unitRatio : 1;
    if (standalone) {
        labelEl.style.position = 'static';
        labelEl.style.top = 'auto';
        labelEl.style.right = 'auto';
        labelEl.style.bottom = 'auto';
        labelEl.style.left = 'auto';
        labelEl.style.transform = 'none';
        labelEl.style.textAlign = 'center';
        return;
    }

    const pos = (marker && marker.labelPosition) || 'top';
    const ox = (Number(marker && marker.labelOffsetX) || 0) * ratio;
    const oy = (Number(marker && marker.labelOffsetY) || 0) * ratio;

    labelEl.style.position = 'absolute';
    labelEl.style.top = 'auto';
    labelEl.style.right = 'auto';
    labelEl.style.bottom = 'auto';
    labelEl.style.left = 'auto';

    if (pos === 'custom') {
        labelEl.style.left = `calc(50% + ${ox.toFixed(2)}px)`;
        labelEl.style.top = `calc(50% + ${oy.toFixed(2)}px)`;
        labelEl.style.transform = 'translate(-50%, -50%)';
        labelEl.style.textAlign = 'center';
        return;
    }

    const gapY = (3 * ratio).toFixed(2);
    const gapX = (5 * ratio).toFixed(2);
    const diagY = (2 * ratio).toFixed(2);
    const diagX = (3 * ratio).toFixed(2);
    const nx = ox.toFixed(2);
    const ny = oy.toFixed(2);

    switch (pos) {
        case 'bottom':
            labelEl.style.left = '50%';
            labelEl.style.top = `calc(100% + ${gapY}px)`;
            labelEl.style.transform = `translate(calc(-50% + ${nx}px), ${ny}px)`;
            labelEl.style.textAlign = 'center';
            break;
        case 'left':
            labelEl.style.right = `calc(100% + ${gapX}px)`;
            labelEl.style.top = '50%';
            labelEl.style.transform = `translate(${nx}px, calc(-50% + ${ny}px))`;
            labelEl.style.textAlign = 'right';
            break;
        case 'right':
            labelEl.style.left = `calc(100% + ${gapX}px)`;
            labelEl.style.top = '50%';
            labelEl.style.transform = `translate(${nx}px, calc(-50% + ${ny}px))`;
            labelEl.style.textAlign = 'left';
            break;
        case 'top-left':
            labelEl.style.right = `calc(100% + ${diagX}px)`;
            labelEl.style.bottom = `calc(100% + ${diagY}px)`;
            labelEl.style.transform = `translate(${nx}px, ${ny}px)`;
            labelEl.style.textAlign = 'right';
            break;
        case 'top-right':
            labelEl.style.left = `calc(100% + ${diagX}px)`;
            labelEl.style.bottom = `calc(100% + ${diagY}px)`;
            labelEl.style.transform = `translate(${nx}px, ${ny}px)`;
            labelEl.style.textAlign = 'left';
            break;
        case 'bottom-left':
            labelEl.style.right = `calc(100% + ${diagX}px)`;
            labelEl.style.top = `calc(100% + ${diagY}px)`;
            labelEl.style.transform = `translate(${nx}px, ${ny}px)`;
            labelEl.style.textAlign = 'right';
            break;
        case 'bottom-right':
            labelEl.style.left = `calc(100% + ${diagX}px)`;
            labelEl.style.top = `calc(100% + ${diagY}px)`;
            labelEl.style.transform = `translate(${nx}px, ${ny}px)`;
            labelEl.style.textAlign = 'left';
            break;
        case 'top':
        default:
            labelEl.style.left = '50%';
            labelEl.style.bottom = `calc(100% + ${gapY}px)`;
            labelEl.style.transform = `translate(calc(-50% + ${nx}px), ${ny}px)`;
            labelEl.style.textAlign = 'center';
            break;
    }
}

function computeIconLabelRect(screenX, screenY, pinHalf, pinFactor, labelW, labelH, marker) {
    const pos = (marker && marker.labelPosition) || 'top';
    const ox = (Number(marker && marker.labelOffsetX) || 0) * pinFactor;
    const oy = (Number(marker && marker.labelOffsetY) || 0) * pinFactor;
    const lw = labelW * pinFactor;
    const lh = labelH * pinFactor;

    if (pos === 'custom') {
        const cx = screenX + ox;
        const cy = screenY + oy;
        return { x1: cx - lw / 2 - 2, y1: cy - lh / 2 - 1, x2: cx + lw / 2 + 2, y2: cy + lh / 2 + 1 };
    }
    const gapY = 3 * pinFactor;
    const gapX = 5 * pinFactor;
    const diagX = 3 * pinFactor;
    const diagY = 2 * pinFactor;
    let x1, y1, x2, y2;
    switch (pos) {
        case 'bottom':
            x1 = screenX - lw / 2 - 2; x2 = screenX + lw / 2 + 2;
            y1 = screenY + pinHalf + gapY; y2 = y1 + lh;
            break;
        case 'left':
            x2 = screenX - pinHalf - gapX; x1 = x2 - lw;
            y1 = screenY - lh / 2 - 1; y2 = screenY + lh / 2 + 1;
            break;
        case 'right':
            x1 = screenX + pinHalf + gapX; x2 = x1 + lw;
            y1 = screenY - lh / 2 - 1; y2 = screenY + lh / 2 + 1;
            break;
        case 'top-left':
            x2 = screenX - pinHalf - diagX; x1 = x2 - lw;
            y2 = screenY - pinHalf - diagY; y1 = y2 - lh;
            break;
        case 'top-right':
            x1 = screenX + pinHalf + diagX; x2 = x1 + lw;
            y2 = screenY - pinHalf - diagY; y1 = y2 - lh;
            break;
        case 'bottom-left':
            x2 = screenX - pinHalf - diagX; x1 = x2 - lw;
            y1 = screenY + pinHalf + diagY; y2 = y1 + lh;
            break;
        case 'bottom-right':
            x1 = screenX + pinHalf + diagX; x2 = x1 + lw;
            y1 = screenY + pinHalf + diagY; y2 = y1 + lh;
            break;
        case 'top':
        default:
            x1 = screenX - lw / 2 - 2; x2 = screenX + lw / 2 + 2;
            y2 = screenY - pinHalf - gapY; y1 = y2 - lh;
            break;
    }
    return { x1: x1 + ox, y1: y1 + oy, x2: x2 + ox, y2: y2 + oy };
}

if (typeof window !== 'undefined') {
    window.SVG_ICONS = SVG_ICONS_LIB;
    window.buildMapGlyphSvg = buildMapGlyphSvg;
    window.applyIconLabelStyle = applyIconLabelStyle;
    window.computeIconLabelRect = computeIconLabelRect;
}
if (typeof module !== 'undefined' && module.exports) {
    module.exports = SVG_ICONS_LIB;
    module.exports.buildMapGlyphSvg = buildMapGlyphSvg;
    module.exports.applyIconLabelStyle = applyIconLabelStyle;
    module.exports.computeIconLabelRect = computeIconLabelRect;
}
})(typeof window !== 'undefined' ? window : globalThis);
