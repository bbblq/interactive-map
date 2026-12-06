'use strict';

// ============================================================================
// State
// ============================================================================
let mapData = null;
let markers = [];
let iconTypes = {};
let tagGroupsData = [];
let publicViews = [];
let currentView = null;
let globalMarkerSizeMultiplier = 1.0;

// Camera & Physics State
let scale = 1;
let translateX = 0;
let translateY = 0;
let targetScale = 1;
let targetX = 0;
let targetY = 0;
let baseScale = 1;

// Inertia / Velocity
let isDragging = false;
let dragMoved = false;
let dragStartPointerX = 0;
let dragStartPointerY = 0;
let dragOriginX = 0;
let dragOriginY = 0;
let dragSamples = [];
let velX = 0;
let velY = 0;
let isInertiaActive = false;
let flyAnim = null;
let cameraRafId = null;
let lastFrameTime = 0;

// Touch pinch
let touchStartDist = 0;
let touchStartScale = 1;

// Filter & UI State
const hiddenCategories = new Set();
const hiddenTagGroups = new Set();
let activeRoleFilter = 'all'; // 'all' | 'spaces' | 'iot' | 'zones'
let showAllMarkers = true;
let showMarkerLabels = true;
let blueprintDark = false;
let activeMarkerId = null;
let activeRightTab = 'directory';

// Cached DOM References
const markerElsById = new Map();
const markerLabelMetaById = new Map();
let zoneChildrenMap = new Map();
let markerParentZonesMap = new Map();

// DOM Elements
const workbench = document.getElementById('workbench');
const mapWrapper = document.getElementById('mapWrapper');
const mapImage = document.getElementById('mapImage');
const mapImg = document.getElementById('mapImg');
const markersContainer = document.getElementById('markers');
const emptyState = document.getElementById('emptyState');
const zoomControls = document.getElementById('zoomControls');
const zoomLevelBtn = document.getElementById('resetZoom');
const visibleCounter = document.getElementById('visibleCounter');
const categoriesContainer = document.getElementById('categoriesContainer');
const directoryList = document.getElementById('directoryList');
const directorySummary = document.getElementById('directorySummary');
const zonesList = document.getElementById('zonesList');
const searchInput = document.getElementById('searchInput');
const searchClearBtn = document.getElementById('searchClearBtn');
const searchResults = document.getElementById('searchResults');
const markerPopup = document.getElementById('markerPopup');
const popupArrow = document.getElementById('popupArrow');
const popupCatIcon = document.getElementById('popupCatIcon');
const popupTitle = document.getElementById('popupTitle');
const popupBody = document.getElementById('popupBody');
const popupFooter = document.getElementById('popupFooter');
const popupCenterBtn = document.getElementById('popupCenterBtn');
const popupCopyLinkBtn = document.getElementById('popupCopyLinkBtn');
const popupEditLink = document.getElementById('popupEditLink');
const popupCloseBtn = document.getElementById('popupCloseBtn');
const toastBanner = document.getElementById('toastBanner');

const SVG_ICONS = window.SVG_ICONS || {};

const ARROW_PRESETS = {
  solid: '0,15 70,15 70,0 100,50 70,100 70,85 0,85',
  thin: '0,40 70,40 70,15 100,50 70,85 70,60 0,60',
  double: '0,50 15,15 35,15 35,0 65,0 65,15 85,15 100,50 85,85 65,85 65,100 35,100 35,85 15,85'
};

const ROLE_PEOPLE_CATS = new Set(['person', 'seat', 'reception']);
const ROLE_DEVICE_CATS = new Set([
  'printer', 'shredder', 'wifi', 'camera', 'server', 'screen', 'tv', 'console',
  'water', 'coffee', 'icemaker', 'snacks', 'light', 'climate', 'sensor', 'lock', 'plug', 'curtain', 'speaker', 'hub'
]);

const GROUP_LABELS = {
  spaces: '人员与空间',
  iot: '网络与办公设备',
  facilities: '公共设施与区域'
};

// ============================================================================
// Utilities
// ============================================================================
function escapeHtml(text) {
  if (text === null || text === undefined) return '';
  return String(text)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

function showToast(msg) {
  if (!toastBanner) return;
  toastBanner.textContent = msg;
  toastBanner.classList.add('show');
  clearTimeout(showToast._timer);
  showToast._timer = setTimeout(() => {
    toastBanner.classList.remove('show');
  }, 2400);
}

function clamp(v, min, max) {
  return Math.max(min, Math.min(max, v));
}

function getMarkerDisplayName(m) {
  if (!m) return '';
  if (m.type === 'text') return m.content || m.label || '文字标注';
  if (m.type === 'fill') return m.label || m.textContent || '联动区域';
  if (m.type === 'shape') {
    const shapeNames = { rect: '矩形', circle: '圆形', arrow: '箭头' };
    return m.label || (shapeNames[m.shape] || '形状标注');
  }
  return m.label || '未命名点位';
}

function getCategoryMeta(catKey) {
  return (iconTypes && iconTypes[catKey]) || (iconTypes && iconTypes.other) || {
    name: '其他',
    icon: 'other',
    color: '#9ca3af',
    bgColor: '#1f242d',
    textColor: '#f3f4f6'
  };
}

function renderCategoryIconHtml(catKey) {
  const cat = getCategoryMeta(catKey);
  if (cat.imageUrl) {
    return `<img src="${escapeHtml(cat.imageUrl)}" alt="">`;
  }
  const svg = SVG_ICONS[cat.icon] || SVG_ICONS.other || '';
  const color = cat.color || '#e0b25b';
  return `<span style="color:${escapeHtml(color)};display:inline-flex;align-items:center;justify-content:center;width:100%;height:100%;">${svg}</span>`;
}

function getStatusLabel(status) {
  const map = {
    online: '在线 · 正常',
    busy: '使用中',
    offline: '离线',
    maintenance: '待维护'
  };
  return map[status] || '';
}

// ============================================================================
// Geometry & Spatial Zone Containment
// ============================================================================
function computePolygonBBox(points) {
  if (!Array.isArray(points) || points.length === 0) return null;
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const p of points) {
    if (!p || !Number.isFinite(Number(p.x)) || !Number.isFinite(Number(p.y))) continue;
    const x = Number(p.x);
    const y = Number(p.y);
    if (x < minX) minX = x;
    if (y < minY) minY = y;
    if (x > maxX) maxX = x;
    if (y > maxY) maxY = y;
  }
  if (minX === Infinity) return null;
  return {
    minX,
    minY,
    maxX,
    maxY,
    width: Math.max(1, maxX - minX),
    height: Math.max(1, maxY - minY),
    centerX: (minX + maxX) / 2,
    centerY: (minY + maxY) / 2
  };
}

function sanitizeFillPoints(points) {
  if (!Array.isArray(points)) return [];
  return points
    .map(p => ({ x: Number(p && p.x), y: Number(p && p.y) }))
    .filter(p => Number.isFinite(p.x) && Number.isFinite(p.y));
}

function getFillTextLayout(bbox, position) {
  const parts = String(position || 'center').split('-');
  const vertical = parts[0] || 'center';
  const horizontal = parts[1] || 'center';
  let x = bbox.centerX;
  let y = bbox.centerY;
  let textAnchor = 'middle';
  let dominantBaseline = 'middle';

  if (vertical === 'top') {
    y = bbox.minY - 6;
    dominantBaseline = 'auto';
  } else if (vertical === 'bottom') {
    y = bbox.maxY + 6;
    dominantBaseline = 'hanging';
  }
  if (horizontal === 'left') {
    x = bbox.minX;
    textAnchor = 'start';
  } else if (horizontal === 'right') {
    x = bbox.maxX;
    textAnchor = 'end';
  }
  return { x, y, textAnchor, dominantBaseline };
}

function pointInPolygon(px, py, polygon) {
  let inside = false;
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    const xi = polygon[i].x;
    const yi = polygon[i].y;
    const xj = polygon[j].x;
    const yj = polygon[j].y;
    const intersect = ((yi > py) !== (yj > py)) &&
      (px < ((xj - xi) * (py - yi)) / ((yj - yi) || 1e-9) + xi);
    if (intersect) inside = !inside;
  }
  return inside;
}

function getZoneWorldPolygon(zoneMarker) {
  const pts = sanitizeFillPoints(zoneMarker.points);
  if (pts.length < 3) return [];
  const factor = (zoneMarker.scale || 1.0) * (globalMarkerSizeMultiplier || 1.0);
  const rotRad = ((zoneMarker.rotation || 0) * Math.PI) / 180;
  const cos = Math.cos(rotRad);
  const sin = Math.sin(rotRad);
  return pts.map(p => {
    const sx = p.x * factor;
    const sy = p.y * factor;
    return {
      x: zoneMarker.x + (sx * cos - sy * sin),
      y: zoneMarker.y + (sx * sin + sy * cos)
    };
  });
}

function rebuildSpatialLinks() {
  zoneChildrenMap = new Map();
  markerParentZonesMap = new Map();

  const fillZones = markers.filter(m => m.type === 'fill');
  const markerById = new Map(markers.map(m => [String(m.id), m]));

  for (const zone of fillZones) {
    const poly = getZoneWorldPolygon(zone);
    const children = new Set();

    // Explicit manual links
    if (Array.isArray(zone.linkedMarkerIds)) {
      for (const lid of zone.linkedMarkerIds) {
        const target = markerById.get(String(lid));
        if (target && target.id !== zone.id) children.add(target);
      }
    }

    // Automatic spatial containment
    if (poly.length >= 3) {
      for (const candidate of markers) {
        if (candidate.id === zone.id || candidate.type === 'fill') continue;
        if (pointInPolygon(candidate.x, candidate.y, poly)) {
          children.add(candidate);
        }
      }
    }

    const childList = Array.from(children);
    zoneChildrenMap.set(String(zone.id), childList);
    for (const child of childList) {
      const cid = String(child.id);
      if (!markerParentZonesMap.has(cid)) markerParentZonesMap.set(cid, []);
      markerParentZonesMap.get(cid).push(zone);
    }
  }
}

// ============================================================================
// SVG Builders (Preserved + Shared)
// ============================================================================
function buildShapeSvg(marker) {
  const shape = marker.shape || 'rect';
  const fill = marker.fillColor || '#4a90e2ff';
  const stroke = marker.strokeColor || '#222222ff';
  const strokeWidth = (marker.strokeWidth != null) ? marker.strokeWidth : 2;
  if (shape === 'circle') {
    return `<svg class="shape-svg" viewBox="0 0 100 100" preserveAspectRatio="none"><ellipse cx="50" cy="50" rx="50" ry="50" fill="${fill}" stroke="${stroke}" stroke-width="${strokeWidth}" vector-effect="non-scaling-stroke"></ellipse></svg>`;
  }
  if (shape === 'arrow') {
    const points = ARROW_PRESETS[marker.arrowStyle || 'solid'] || ARROW_PRESETS.solid;
    const anchor = marker.anchor || 'tip';
    const transform = anchor === 'tip' ? 'translate(-50,0)' : anchor === 'tail' ? 'translate(50,0)' : '';
    return `<svg class="shape-svg" viewBox="0 0 100 100" preserveAspectRatio="none" style="overflow:visible"><g transform="${transform}"><polygon points="${points}" fill="${fill}" stroke="${stroke}" stroke-width="${strokeWidth}" stroke-linejoin="round" vector-effect="non-scaling-stroke"></polygon></g></svg>`;
  }
  return `<svg class="shape-svg" viewBox="0 0 100 100" preserveAspectRatio="none"><rect x="0" y="0" width="100" height="100" fill="${fill}" stroke="${stroke}" stroke-width="${strokeWidth}" vector-effect="non-scaling-stroke"></rect></svg>`;
}

function buildFillMarkerSvg(marker) {
  const points = sanitizeFillPoints(marker.points);
  const bbox = computePolygonBBox(points);
  if (!bbox || points.length < 3) return '';
  const pointString = points.map(p => `${p.x.toFixed(3)},${p.y.toFixed(3)}`).join(' ');
  const fill = marker.fillColor || '#e0b25b28';
  const stroke = marker.strokeColor || '#e0b25bcc';
  const strokeWidth = (marker.strokeWidth != null) ? marker.strokeWidth : 2;
  const content = marker.textContent || marker.label || '';
  const fontSize = marker.fontSize || 16;
  const textColor = marker.textColor || '#e0b25bff';
  const layout = getFillTextLayout(bbox, marker.textPosition);
  const viewBox = `${bbox.minX} ${bbox.minY} ${bbox.width} ${bbox.height}`;
  const text = content
    ? `<text x="${layout.x}" y="${layout.y}" text-anchor="${layout.textAnchor}" dominant-baseline="${layout.dominantBaseline}" fill="${textColor}" font-size="${fontSize}" font-weight="600" style="paint-order:stroke;stroke:#111419;stroke-opacity:.85;stroke-width:3.5px;stroke-linejoin:round;pointer-events:none;user-select:none">${escapeHtml(content)}</text>`
    : '';
  return `<svg class="fill-svg" viewBox="${viewBox}" preserveAspectRatio="none" style="overflow:visible"><polygon points="${pointString}" fill="${fill}" stroke="${stroke}" stroke-width="${strokeWidth}" stroke-linejoin="round" vector-effect="non-scaling-stroke"></polygon>${text}</svg>`;
}

// ============================================================================
// Data Loading & Initialization
// ============================================================================
async function init() {
  restoreLocalPreferences();
  await Promise.all([
    loadViewConfig(),
    loadPublicViews(),
    loadSettings(),
    loadIconTypes(),
    loadTagGroups()
  ]);
  await loadMap();
  await loadMarkers();
  setupEventListeners();
  setupExportButton();
  renderViewSwitcher();
  renderSidebarAndDirectory();
  applyDeepLinkIfPresent();
}

function restoreLocalPreferences() {
  try {
    const savedLabels = localStorage.getItem('im_show_labels');
    if (savedLabels !== null) showMarkerLabels = savedLabels !== 'false';
    const savedBlueprint = localStorage.getItem('im_blueprint_dark');
    if (savedBlueprint !== null) blueprintDark = savedBlueprint === 'true';
  } catch (_) {}

  const labelsSwitch = document.getElementById('toggleLabelsSwitch');
  const bpSwitch = document.getElementById('toggleBlueprintSwitch');
  if (labelsSwitch) labelsSwitch.checked = showMarkerLabels;
  if (bpSwitch) bpSwitch.checked = blueprintDark;
  markersContainer.classList.toggle('hide-labels', !showMarkerLabels);
  mapWrapper.classList.toggle('blueprint-dark', blueprintDark);

  // Default collapse right panel on medium viewports (<1240px) so map gets breathing room
  if (window.innerWidth < 1240 && window.innerWidth >= 1024) {
    workbench.classList.add('right-collapsed');
    updateCollapseTabLabels();
  }
}

async function loadViewConfig() {
  const route = window.location.pathname.replace(/^\/|\/$/g, '');
  if (route && route !== 'admin') {
    try {
      const resp = await fetch('/api/view/' + encodeURIComponent(route));
      if (resp.ok) currentView = await resp.json();
    } catch (e) {
      console.error('Failed to load view config:', e);
    }
  } else if (!route) {
    try {
      const resp = await fetch('/api/view/__main__');
      if (resp.ok) {
        const data = await resp.json();
        if (data && data.id) currentView = data;
      }
    } catch (_) {}
  }
}

async function loadPublicViews() {
  try {
    const resp = await fetch('/api/views/public');
    if (resp.ok) publicViews = await resp.json();
  } catch (_) {
    publicViews = [];
  }
}

function renderViewSwitcher() {
  const container = document.getElementById('viewSwitcher');
  if (!container) return;
  if (!publicViews || publicViews.length === 0) {
    container.innerHTML = '';
    return;
  }

  const currentRoute = window.location.pathname.replace(/^\/|\/$/g, '');
  const isAllActive = !currentRoute && !currentView;

  let html = `<a href="/" class="view-tab ${isAllActive ? 'active' : ''}">全部视图</a>`;
  for (const v of publicViews) {
    const isActive = (currentView && currentView.route === v.route) || currentRoute === v.route;
    html += `<a href="/${escapeHtml(v.route)}" class="view-tab ${isActive ? 'active' : ''}">${escapeHtml(v.name)}</a>`;
  }
  container.innerHTML = html;
}

async function loadSettings() {
  try {
    const resp = await fetch('/api/settings');
    if (!resp.ok) return;
    const settings = await resp.json();
    if (settings.title) {
      document.getElementById('headerTitle').textContent = settings.title;
      document.title = settings.title;
    }
    if (settings.markerSizeMultiplier !== undefined && settings.markerSizeMultiplier !== null) {
      globalMarkerSizeMultiplier = settings.markerSizeMultiplier;
    }
    if (settings.logoUrl) {
      const logoImg = document.getElementById('headerLogo');
      const defaultIcon = document.getElementById('defaultLogoIcon');
      logoImg.src = settings.logoUrl;
      logoImg.style.display = 'block';
      if (defaultIcon) defaultIcon.style.display = 'none';
    }
  } catch (e) {
    console.error('Failed to load settings:', e);
  }
}

async function loadIconTypes() {
  try {
    const resp = await fetch('/api/icon-types');
    if (resp.ok) iconTypes = await resp.json();
  } catch (e) {
    console.error('Failed to load icon types:', e);
  }
}

async function loadTagGroups() {
  try {
    const resp = await fetch('/api/tag-groups');
    if (resp.ok) tagGroupsData = await resp.json();
  } catch (e) {
    console.error('Failed to load tag groups:', e);
  }
}

async function loadMap() {
  try {
    const resp = await fetch('/api/map');
    mapData = await resp.json();
    if (mapData && mapData.imageUrl) {
      mapImg.src = mapData.imageUrl;
      mapImg.style.display = 'block';
      emptyState.style.display = 'none';
      zoomControls.style.display = 'flex';
      await new Promise((resolve) => {
        if (mapImg.complete && mapImg.naturalWidth > 0) {
          resolve();
        } else {
          mapImg.onload = () => resolve();
          mapImg.onerror = () => resolve();
        }
      });
      centerMapImmediate();
    } else {
      emptyState.style.display = 'flex';
      zoomControls.style.display = 'none';
    }
  } catch (e) {
    console.error('Failed to load map:', e);
  }
}

async function loadMarkers() {
  try {
    const resp = await fetch('/api/markers');
    let allMarkers = await resp.json();
    if (currentView) {
      const hasCats = currentView.categories && currentView.categories.length > 0;
      const hasTg = currentView.tagGroupMarkerIds && currentView.tagGroupMarkerIds.length > 0;
      if (hasCats || hasTg) {
        const catSet = new Set(currentView.categories || []);
        const tgSet = new Set(currentView.tagGroupMarkerIds || []);
        allMarkers = allMarkers.filter(m => {
          const matchCat = hasCats && catSet.has(m.category || 'other');
          const matchTg = hasTg && tgSet.has(m.id);
          return matchCat || matchTg;
        });
      }
    }
    markers = allMarkers;
    rebuildSpatialLinks();
    renderMarkers();
  } catch (e) {
    console.error('Failed to load markers:', e);
  }
}

// ============================================================================
// Smooth Camera Engine (60fps+ Lerp + Inertial Pan + Fly-To)
// ============================================================================
function getFitCamera() {
  const cw = mapWrapper.offsetWidth || window.innerWidth;
  const ch = mapWrapper.offsetHeight || window.innerHeight;
  const iw = mapImg.naturalWidth || 1024;
  const ih = mapImg.naturalHeight || 1024;
  const pad = window.innerWidth < 768 ? 0.92 : 0.88;
  const fitScale = Math.min(cw / iw, ch / ih) * pad;
  return {
    scale: fitScale,
    x: (cw - iw * fitScale) / 2,
    y: (ch - ih * fitScale) / 2
  };
}

function centerMapImmediate() {
  if (!mapImg.naturalWidth) return;
  const fit = getFitCamera();
  baseScale = fit.scale;
  scale = targetScale = fit.scale;
  translateX = targetX = fit.x;
  translateY = targetY = fit.y;
  isInertiaActive = false;
  flyAnim = null;
  applyCameraFrame();
}

function resetMapSmooth() {
  if (!mapImg.naturalWidth) return;
  const fit = getFitCamera();
  baseScale = fit.scale;
  flyToCamera(fit.scale, fit.x, fit.y, 420);
}

function flyToCamera(destScale, destX, destY, duration = 480, onDone = null) {
  isInertiaActive = false;
  const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (prefersReduced || duration <= 0) {
    scale = targetScale = destScale;
    translateX = targetX = destX;
    translateY = targetY = destY;
    flyAnim = null;
    applyCameraFrame();
    if (onDone) onDone();
    return;
  }
  flyAnim = {
    fromScale: scale,
    fromX: translateX,
    fromY: translateY,
    toScale: destScale,
    toX: destX,
    toY: destY,
    startTime: performance.now(),
    duration,
    onDone
  };
  ensureCameraLoop();
}

function zoomAt(factor, clientX, clientY) {
  flyAnim = null;
  isInertiaActive = false;
  const minS = Math.max(0.08, baseScale * 0.35);
  const newScale = clamp(targetScale * factor, minS, 6);

  if (clientX !== undefined && clientY !== undefined) {
    const rect = mapWrapper.getBoundingClientRect();
    const mx = clientX - rect.left;
    const my = clientY - rect.top;
    const ratio = newScale / targetScale;
    targetX = mx - (mx - targetX) * ratio;
    targetY = my - (my - targetY) * ratio;
  }
  // When clientX/clientY is omitted (+/- buttons), keep top-left map anchor fixed (transform-origin: 0 0)
  targetScale = newScale;
  ensureCameraLoop();
}

function ensureCameraLoop() {
  if (cameraRafId !== null) return;
  lastFrameTime = performance.now();
  cameraRafId = requestAnimationFrame(stepCamera);
}

function stepCamera(now) {
  const dt = Math.min(0.05, Math.max(0.001, (now - lastFrameTime) / 1000));
  lastFrameTime = now;
  let keepRunning = false;

  if (flyAnim) {
    const elapsed = now - flyAnim.startTime;
    const p = Math.min(1, elapsed / flyAnim.duration);
    // Cubic ease-out for responsive Mapbox feel
    const t = 1 - Math.pow(1 - p, 3);
    scale = targetScale = flyAnim.fromScale + (flyAnim.toScale - flyAnim.fromScale) * t;
    translateX = targetX = flyAnim.fromX + (flyAnim.toX - flyAnim.fromX) * t;
    translateY = targetY = flyAnim.fromY + (flyAnim.toY - flyAnim.fromY) * t;

    if (p < 1) {
      keepRunning = true;
    } else {
      const done = flyAnim.onDone;
      flyAnim = null;
      if (done) done();
    }
  } else if (isInertiaActive && !isDragging) {
    const decay = Math.exp(-dt * 6.8);
    velX *= decay;
    velY *= decay;
    translateX += velX * dt * 1000;
    translateY += velY * dt * 1000;
    targetX = translateX;
    targetY = translateY;
    if (Math.hypot(velX, velY) > 0.015) {
      keepRunning = true;
    } else {
      isInertiaActive = false;
      velX = 0;
      velY = 0;
    }
  } else if (!isDragging) {
    const alpha = 1 - Math.exp(-dt * 20);
    const ds = Math.abs(targetScale - scale);
    const dx = Math.abs(targetX - translateX);
    const dy = Math.abs(targetY - translateY);
    if (ds > 0.0004 || dx > 0.25 || dy > 0.25) {
      scale += (targetScale - scale) * alpha;
      translateX += (targetX - translateX) * alpha;
      translateY += (targetY - translateY) * alpha;
      keepRunning = true;
    } else {
      scale = targetScale;
      translateX = targetX;
      translateY = targetY;
    }
  }

  applyCameraFrame();

  if (keepRunning) {
    cameraRafId = requestAnimationFrame(stepCamera);
  } else {
    cameraRafId = null;
  }
}

function applyCameraFrame() {
  mapImage.style.transform = `translate3d(${translateX}px, ${translateY}px, 0) scale(${scale})`;
  if (zoomLevelBtn) {
    zoomLevelBtn.textContent = Math.round(scale * 100) + '%';
  }
  updateMarkerTransforms();
  updatePopupPosition();
}

// ============================================================================
// Marker Rendering & O(1) Transform Updates
// ============================================================================
const MARKER_BASE_SIZE = 24;
const MARKER_FONT_BASE = 12;

function isMarkerVisibleByFilter(marker) {
  if (!showAllMarkers) return false;

  // Role segmented filter
  if (activeRoleFilter === 'people') {
    if (marker.type === 'fill' || marker.type === 'shape') return false;
    if (!ROLE_PEOPLE_CATS.has(marker.category)) return false;
  } else if (activeRoleFilter === 'devices') {
    if (marker.type === 'fill' || marker.type === 'shape') return false;
    if (!ROLE_DEVICE_CATS.has(marker.category)) return false;
  } else if (activeRoleFilter === 'areas') {
    if (marker.type !== 'fill' && marker.type !== 'shape' && marker.category !== 'area' && marker.category !== 'meeting') return false;
  }

  // Category filter
  const cat = marker.category || 'other';
  if (hiddenCategories.has(cat)) return false;

  // Tag group filter (only hide if marker belongs to tag groups and ALL its groups are hidden)
  if (hiddenTagGroups.size > 0) {
    const memberGroups = tagGroupsData.filter(g => (g.markerIds || []).includes(marker.id));
    if (memberGroups.length > 0 && memberGroups.every(g => hiddenTagGroups.has(g.id))) {
      return false;
    }
  }

  return true;
}

function renderMarkers() {
  markersContainer.innerHTML = '';
  markerElsById.clear();
  markerLabelMetaById.clear();

  const frag = document.createDocumentFragment();

  for (const marker of markers) {
    const markerEl = document.createElement('div');
    const cat = marker.category || 'other';
    markerEl.dataset.markerId = marker.id;
    markerEl.style.zIndex = String(parseInt(marker.zIndex, 10) || (marker.type === 'fill' ? 1 : 10));

    if (marker.type === 'text') {
      markerEl.className = `marker marker-text-only ${cat}`;
      const content = escapeHtml(marker.content || marker.label);
      const textColor = marker.textColor || '#f2f4f8';
      const bgColor = marker.bgColor || '#1d2129ee';
      const borderColor = marker.borderColor || '#ffffff22';
      const borderWidth = marker.borderWidth != null ? marker.borderWidth : 1;
      const colorStyle = [
        'width:100%',
        'height:100%',
        'box-sizing:border-box',
        'display:flex',
        'align-items:center',
        'justify-content:center',
        `color:${textColor}`,
        `background:${bgColor}`,
        `border:${borderWidth}px solid ${borderColor}`
      ].join(';');
      markerEl.innerHTML = `<div class="text-label" style="${colorStyle}">${content}</div>`;
    } else if (marker.type === 'shape') {
      markerEl.className = `marker marker-shape ${cat}`;
      markerEl.innerHTML = buildShapeSvg(marker);
    } else if (marker.type === 'fill') {
      markerEl.className = `marker marker-fill ${cat}`;
      markerEl.innerHTML = buildFillMarkerSvg(marker);
    } else {
      markerEl.className = `marker ${cat}`;
      const type = getCategoryMeta(cat);
      const accentColor = type.color || '#e0b25b';
      let iconContent;
      if (type.imageUrl) {
        iconContent = `<img src="${escapeHtml(type.imageUrl)}" alt="">`;
      } else if (typeof window.buildMapGlyphSvg === 'function') {
        iconContent = window.buildMapGlyphSvg(cat, type);
      } else {
        const svg = SVG_ICONS[type.icon] || SVG_ICONS.other || '';
        iconContent = `<span style="color:${escapeHtml(accentColor)};display:flex;align-items:center;justify-content:center;width:100%;height:100%;">${svg}</span>`;
      }

      const showIcon = marker.showIcon !== false;
      const showLabel = marker.showLabel !== false && !!marker.label;
      const statusDot = marker.status && marker.status !== 'normal'
        ? `<span class="marker-status-dot ${escapeHtml(marker.status)}"></span>`
        : '';

      if (!showIcon && showLabel) {
        markerEl.innerHTML = `
          <div class="marker-pin-wrap">
            <div class="marker-label-part">${escapeHtml(marker.label)}</div>
          </div>
        `;
      } else {
        markerEl.innerHTML = `
          <div class="marker-pin-wrap">
            ${showLabel ? `<div class="marker-label-part">${escapeHtml(marker.label)}</div>` : ''}
            <div class="marker-glyph">
              ${showIcon ? iconContent : `<span style="width:10px;height:10px;border-radius:50%;background:${escapeHtml(accentColor)};border:1.5px solid #111419;display:block;"></span>`}
              ${statusDot}
            </div>
          </div>
        `;
      }

      if (showLabel) {
        const labelEl = markerEl.querySelector('.marker-label-part');
        if (labelEl && typeof window.applyIconLabelStyle === 'function') {
          window.applyIconLabelStyle(labelEl, marker, 1, !showIcon);
        }
        // Estimate label width in px without forcing DOM reflow per frame
        const labelStr = String(marker.label || '');
        let estW = 8;
        for (let c = 0; c < labelStr.length; c++) {
          estW += labelStr.charCodeAt(c) > 255 ? 12 : 7;
        }
        markerLabelMetaById.set(String(marker.id), {
          w: Math.min(160, Math.max(28, estW)),
          h: 16
        });
      }
    }

    markerEl.addEventListener('click', (e) => {
      e.stopPropagation();
      if (dragMoved) return;
      selectAndInspectMarker(marker, { fly: false });
    });

    markerElsById.set(String(marker.id), markerEl);
    frag.appendChild(markerEl);
  }

  markersContainer.appendChild(frag);
  updateMarkerVisibility();
  updateMarkerTransforms();
}

function updateMarkerTransforms() {
  if (!mapImg.naturalWidth) return;
  const sizeMul = globalMarkerSizeMultiplier || 1.0;
  const zoomRatio = baseScale > 0 ? scale / baseScale : 1;
  const screenPinScale = clamp(Math.pow(zoomRatio, 0.24), 0.86, 1.24);

  const visibleIconBoxes = [];
  const labelCandidates = [];

  for (let i = 0; i < markers.length; i++) {
    const marker = markers[i];
    const idStr = String(marker.id);
    const markerEl = markerElsById.get(idStr);
    if (!markerEl) continue;

    const markerScale = marker.scale || 1.0;
    const rotation = marker.rotation || 0;
    const isText = marker.type === 'text';
    const isShape = marker.type === 'shape';
    const isFill = marker.type === 'fill';

    const screenX = translateX + marker.x * scale;
    const screenY = translateY + marker.y * scale;
    markerEl.style.left = screenX + 'px';
    markerEl.style.top = screenY + 'px';

    if (isText || isShape || isFill) {
      if (isFill) {
        const bbox = computePolygonBBox(sanitizeFillPoints(marker.points));
        markerEl.style.width = ((bbox ? bbox.width : 100) * markerScale * sizeMul) + 'px';
        markerEl.style.height = ((bbox ? bbox.height : 100) * markerScale * sizeMul) + 'px';
      } else {
        markerEl.style.width = (isText && !marker.width) ? 'max-content' : ((marker.width || 48 * markerScale) * sizeMul) + 'px';
        markerEl.style.height = (isText && !marker.height) ? 'max-content' : ((marker.height || 32 * markerScale) * sizeMul) + 'px';
      }
      if (isText) {
        const label = markerEl.querySelector('.text-label');
        if (label) label.style.fontSize = ((marker.fontSize || 14) * sizeMul) + 'px';
      }
      markerEl.style.transform = `translate(-50%, -50%) rotate(${rotation}deg) scale(${scale})`;
    } else {
      const pinFactor = screenPinScale * clamp(markerScale, 0.78, 1.35) * clamp(sizeMul, 0.7, 1.5);
      markerEl.style.transform = `translate(-50%, -50%) rotate(${rotation}deg) scale(${pinFactor})`;

      if (!markerEl.classList.contains('category-hidden')) {
        const pinHalf = 13 * pinFactor;
        visibleIconBoxes.push({
          x1: screenX - pinHalf,
          y1: screenY - pinHalf,
          x2: screenX + pinHalf,
          y2: screenY + pinHalf
        });
        const labelMeta = markerLabelMetaById.get(idStr);
        if (labelMeta && showMarkerLabels) {
          const prio = (activeMarkerId && String(activeMarkerId) === idStr)
            ? 1000
            : (marker.category === 'meeting' || marker.category === 'reception' || marker.category === 'server')
              ? 100 + (parseInt(marker.zIndex, 10) || 0)
              : (parseInt(marker.zIndex, 10) || 0);
          const rect = (typeof window.computeIconLabelRect === 'function')
            ? window.computeIconLabelRect(screenX, screenY, pinHalf, pinFactor, labelMeta.w, labelMeta.h, marker)
            : {
                x1: screenX - (labelMeta.w * pinFactor) / 2 - 2,
                y1: screenY - pinHalf - (3 + labelMeta.h) * pinFactor,
                x2: screenX + (labelMeta.w * pinFactor) / 2 + 2,
                y2: screenY - pinHalf - 2 * pinFactor
              };
          labelCandidates.push({
            markerEl,
            prio,
            x1: rect.x1,
            y1: rect.y1,
            x2: rect.x2,
            y2: rect.y2
          });
        }
      }
    }
  }

  // Greedy screen-space AABB collision avoidance for marker labels
  if (showMarkerLabels && labelCandidates.length > 0) {
    labelCandidates.sort((a, b) => b.prio - a.prio);
    const occupied = visibleIconBoxes.slice();
    for (const cand of labelCandidates) {
      const labelEl = cand.markerEl.querySelector('.marker-label-part');
      if (!labelEl) continue;
      let collides = false;
      for (let k = 0; k < occupied.length; k++) {
        const b = occupied[k];
        if (cand.x1 < b.x2 && cand.x2 > b.x1 && cand.y1 < b.y2 && cand.y2 > b.y1) {
          collides = true;
          break;
        }
      }
      if (collides) {
        labelEl.classList.add('label-collided');
      } else {
        labelEl.classList.remove('label-collided');
        occupied.push({ x1: cand.x1, y1: cand.y1, x2: cand.x2, y2: cand.y2 });
      }
    }
  }
}

function updateMarkerVisibility() {
  let visibleCount = 0;
  for (const marker of markers) {
    const el = markerElsById.get(String(marker.id));
    if (!el) continue;
    const vis = isMarkerVisibleByFilter(marker);
    el.classList.toggle('category-hidden', !vis);
    if (vis) visibleCount++;
  }
  if (visibleCounter) {
    visibleCounter.textContent = `${visibleCount} / ${markers.length} 点位`;
  }
  updateMarkerTransforms();
  renderRightDirectory();
}

// ============================================================================
// Left Sidebar (2-Column GamerSky-Style Grid) & Right Spatial Directory
// ============================================================================
function renderSidebarAndDirectory() {
  renderCategoryGrid();
  renderRightDirectory();
  renderZonesInspector();
}

function renderCategoryGrid() {
  if (!categoriesContainer) return;

  // Count markers per category
  const catCounts = new Map();
  for (const m of markers) {
    const cat = m.category || 'other';
    catCounts.set(cat, (catCounts.get(cat) || 0) + 1);
  }

  let html = '';

  // Section 1: Custom Tag Groups (if any exist)
  if (tagGroupsData && tagGroupsData.length > 0) {
    const validGroups = tagGroupsData.filter(g =>
      (g.markerIds || []).some(id => markers.some(m => m.id === id))
    );
    if (validGroups.length > 0) {
      html += `<section class="cat-group-block">
        <div class="cat-group-title"><span>快捷分组</span><span class="cat-group-count">${validGroups.length}</span></div>
        <div class="cat-grid">`;
      for (const g of validGroups) {
        const count = (g.markerIds || []).filter(id => markers.some(m => m.id === id)).length;
        const isHidden = hiddenTagGroups.has(g.id);
        html += `
          <button type="button" class="cat-item ${isHidden ? 'hidden-cat' : 'active'}" data-tg-id="${escapeHtml(g.id)}">
            <span class="cat-icon">${escapeHtml(g.icon || '📦')}</span>
            <span class="cat-name">${escapeHtml(g.name)}</span>
            <span class="cat-count">${count}</span>
          </button>`;
      }
      html += `</div></section>`;
    }
  }

  // Section 2: Grouped Icon Types (only render types with markers > 0, plus keep clean semantic sections)
  const groupedEntries = { spaces: [], iot: [], facilities: [] };
  const sortedTypes = Object.entries(iconTypes)
    .filter(([, meta]) => meta && meta.showInSidebar !== false)
    .sort((a, b) => (a[1].order || 999) - (b[1].order || 999));

  for (const [key, meta] of sortedTypes) {
    const count = catCounts.get(key) || 0;
    if (count === 0) continue;
    let groupKey = meta.group;
    if (!groupKey) {
      if (ROLE_PEOPLE_CATS.has(key) || key === 'meeting') groupKey = 'spaces';
      else if (ROLE_DEVICE_CATS.has(key)) groupKey = 'iot';
      else groupKey = 'facilities';
    }
    if (!groupedEntries[groupKey]) groupedEntries[groupKey] = [];
    groupedEntries[groupKey].push([key, meta, count]);
  }

  for (const groupKey of ['spaces', 'iot', 'facilities']) {
    const items = groupedEntries[groupKey];
    if (!items || items.length === 0) continue;
    const totalInGroup = items.reduce((sum, item) => sum + item[2], 0);
    html += `<section class="cat-group-block">
      <div class="cat-group-title"><span>${GROUP_LABELS[groupKey]}</span><span class="cat-group-count">${totalInGroup}</span></div>
      <div class="cat-grid">`;
    for (const [key, meta, count] of items) {
      const isHidden = hiddenCategories.has(key);
      html += `
        <button type="button" class="cat-item ${isHidden ? 'hidden-cat' : 'active'}" data-cat-key="${escapeHtml(key)}">
          <span class="cat-icon">${renderCategoryIconHtml(key)}</span>
          <span class="cat-name">${escapeHtml(meta.name)}</span>
          <span class="cat-count">${count}</span>
        </button>`;
    }
    html += `</div></section>`;
  }

  categoriesContainer.innerHTML = html;

  // Bind click events
  categoriesContainer.querySelectorAll('[data-cat-key]').forEach(btn => {
    btn.addEventListener('click', () => {
      const key = btn.dataset.catKey;
      if (hiddenCategories.has(key)) hiddenCategories.delete(key);
      else hiddenCategories.add(key);
      showAllMarkers = true;
      updateBulkMarkerButton();
      renderCategoryGrid();
      updateMarkerVisibility();
    });
  });

  categoriesContainer.querySelectorAll('[data-tg-id]').forEach(btn => {
    btn.addEventListener('click', () => {
      const id = btn.dataset.tgId;
      if (hiddenTagGroups.has(id)) hiddenTagGroups.delete(id);
      else hiddenTagGroups.add(id);
      showAllMarkers = true;
      updateBulkMarkerButton();
      renderCategoryGrid();
      updateMarkerVisibility();
    });
  });
}

function renderRightDirectory() {
  if (!directoryList) return;
  const visible = markers.filter(isMarkerVisibleByFilter);
  if (directorySummary) {
    directorySummary.textContent = `当前筛选下共 ${visible.length} 个点位，点击即可定位`;
  }

  if (visible.length === 0) {
    directoryList.innerHTML = `<div class="search-empty">当前筛选条件下暂无点位</div>`;
    return;
  }

  const sorted = visible.slice().sort((a, b) =>
    getMarkerDisplayName(a).localeCompare(getMarkerDisplayName(b), 'zh-CN', { numeric: true })
  );

  directoryList.innerHTML = sorted.map(m => {
    const cat = m.category || 'other';
    const meta = getCategoryMeta(cat);
    const subParts = [];
    if (m.deviceCode) subParts.push(m.deviceCode);
    if (m.department) subParts.push(m.department);
    else subParts.push(meta.name);
    const statusDot = m.status && m.status !== 'normal'
      ? `<span class="dir-status-dot ${escapeHtml(m.status)}" title="${escapeHtml(getStatusLabel(m.status))}"></span>`
      : '';

    return `
      <button type="button" class="dir-item ${activeMarkerId === m.id ? 'active' : ''}" data-marker-id="${escapeHtml(m.id)}">
        <span class="dir-icon">${renderCategoryIconHtml(cat)}</span>
        <span class="dir-info">
          <span class="dir-title" style="display:block;">${escapeHtml(getMarkerDisplayName(m))}</span>
          <span class="dir-sub" style="display:block;">${escapeHtml(subParts.join(' · '))}</span>
        </span>
        ${statusDot}
      </button>
    `;
  }).join('');

  directoryList.querySelectorAll('.dir-item').forEach(btn => {
    btn.addEventListener('click', () => {
      const marker = markers.find(m => String(m.id) === String(btn.dataset.markerId));
      if (!marker) return;
      closeMobileDrawers();
      selectAndInspectMarker(marker, { fly: true });
    });
  });
}

function renderZonesInspector() {
  if (!zonesList) return;
  const zones = markers.filter(m => m.type === 'fill');
  if (zones.length === 0) {
    zonesList.innerHTML = `<div class="search-empty">暂无多边形联动区域，可在管理后台使用“绘制填色标记”创建区域。</div>`;
    return;
  }

  zonesList.innerHTML = zones.map(zone => {
    const children = zoneChildrenMap.get(String(zone.id)) || [];
    const childHtml = children.length > 0
      ? children.map(ch => `<button type="button" class="zone-child-btn" data-jump-id="${escapeHtml(ch.id)}">${escapeHtml(getMarkerDisplayName(ch))}</button>`).join('')
      : `<span class="dir-sub">区域内暂未包含设备或工位</span>`;

    return `
      <div class="zone-card">
        <div class="zone-card-head" data-jump-id="${escapeHtml(zone.id)}">
          <span class="zone-card-title">${escapeHtml(getMarkerDisplayName(zone))}</span>
          <span class="zone-card-count">${children.length} 个点位</span>
        </div>
        ${zone.description ? `<p class="zone-card-desc">${escapeHtml(zone.description)}</p>` : ''}
        <div class="zone-children">${childHtml}</div>
      </div>
    `;
  }).join('');

  zonesList.querySelectorAll('[data-jump-id]').forEach(el => {
    el.addEventListener('click', () => {
      const marker = markers.find(m => String(m.id) === String(el.dataset.jumpId));
      if (!marker) return;
      closeMobileDrawers();
      selectAndInspectMarker(marker, { fly: true });
    });
  });
}

// ============================================================================
// Anchored Marker Popup Card & Focus Fly-To
// ============================================================================
function selectAndInspectMarker(marker, { fly = true } = {}) {
  if (!marker) return;
  activeMarkerId = marker.id;

  // Update active class on markers & directory items
  markerElsById.forEach((el, id) => {
    el.classList.toggle('active-selected', id === String(marker.id));
    el.classList.toggle('zone-focused', id === String(marker.id) && marker.type === 'fill');
  });
  renderRightDirectory();

  // Ensure marker category is visible
  const cat = marker.category || 'other';
  if (hiddenCategories.has(cat)) {
    hiddenCategories.delete(cat);
    renderCategoryGrid();
    updateMarkerVisibility();
  }
  if (!showAllMarkers) {
    showAllMarkers = true;
    updateBulkMarkerButton();
    updateMarkerVisibility();
  }

  const openCard = () => {
    highlightMarker(marker.id);
    if (marker.showDetails !== false) {
      openAnchoredPopup(marker);
    } else {
      closeAnchoredPopup();
    }
  };

  if (fly) {
    const cw = mapWrapper.offsetWidth || window.innerWidth;
    const ch = mapWrapper.offsetHeight || window.innerHeight;
    const targetZoom = marker.type === 'fill'
      ? clamp(baseScale * 1.85, baseScale * 1.2, 3.5)
      : clamp(Math.max(baseScale * 2.6, 1.15), 0.7, 4.0);
    // Offset slightly downward so popup has plenty of room above the marker
    const destX = cw / 2 - marker.x * targetZoom;
    const destY = ch * 0.56 - marker.y * targetZoom;
    flyToCamera(targetZoom, destX, destY, 460, openCard);
  } else {
    updateMarkerTransforms();
    openCard();
  }
}

function highlightMarker(markerId) {
  const el = markerElsById.get(String(markerId));
  if (!el) return;
  el.classList.remove('highlighted');
  void el.offsetWidth;
  el.classList.add('highlighted');
  clearTimeout(highlightMarker._timer);
  highlightMarker._timer = setTimeout(() => {
    el.classList.remove('highlighted');
  }, 3900);
}

function openAnchoredPopup(marker) {
  const cat = marker.category || 'other';
  const catMeta = getCategoryMeta(cat);

  popupCatIcon.innerHTML = renderCategoryIconHtml(cat);
  popupTitle.textContent = getMarkerDisplayName(marker);
  if (popupEditLink) {
    popupEditLink.href = `/admin?edit=${encodeURIComponent(marker.id)}`;
  }

  const statusText = getStatusLabel(marker.status);
  const typeLabel = marker.type === 'fill' ? '高亮区域' : marker.type === 'text' ? '文字标注' : marker.type === 'shape' ? '形状标注' : '空间点位';

  let bodyHtml = `
    <div class="popup-meta-bar">
      <span class="popup-meta-item"><span class="popup-meta-label">分类</span>${escapeHtml(catMeta.name || typeLabel)}</span>
      ${marker.deviceCode ? `<span class="popup-meta-item"><span class="popup-meta-label">编号</span>${escapeHtml(marker.deviceCode)}</span>` : ''}
      ${statusText ? `<span class="status-pill ${escapeHtml(marker.status)}">${escapeHtml(statusText)}</span>` : ''}
    </div>
  `;

  if (marker.description) {
    bodyHtml += `<div class="popup-desc">${escapeHtml(marker.description)}</div>`;
  }

  if (marker.details && String(marker.details).trim()) {
    bodyHtml += `<div class="popup-details">${marker.details}</div>`;
  }

  const extraFields = [];
  if (marker.department) extraFields.push(['所属部门', marker.department]);
  if (marker.phone) extraFields.push(['联系电话', marker.phone]);
  if (marker.email) extraFields.push(['电子邮箱', marker.email]);
  if (extraFields.length > 0) {
    bodyHtml += `<div class="popup-fields">
      ${extraFields.map(([k, v]) => `<div><span class="popup-field-label">${escapeHtml(k)}</span><span class="popup-field-val">${escapeHtml(v)}</span></div>`).join('')}
    </div>`;
  }

  // Zone Children or Parent Highlight Zones
  if (marker.type === 'fill') {
    const children = zoneChildrenMap.get(String(marker.id)) || [];
    if (children.length > 0) {
      bodyHtml += `
        <div class="popup-linked-section">
          <div class="popup-linked-title">区域内点位 (${children.length})</div>
          <div class="popup-linked-list">
            ${children.map(ch => `<button type="button" class="popup-linked-chip" data-popup-jump="${escapeHtml(ch.id)}">${escapeHtml(getMarkerDisplayName(ch))}</button>`).join('')}
          </div>
        </div>`;
    }
  } else {
    const parents = markerParentZonesMap.get(String(marker.id)) || [];
    if (parents.length > 0) {
      bodyHtml += `
        <div class="popup-linked-section">
          <div class="popup-linked-title">所在区域</div>
          <div class="popup-linked-list">
            ${parents.map(pz => `<button type="button" class="popup-linked-chip" data-popup-jump="${escapeHtml(pz.id)}">${escapeHtml(getMarkerDisplayName(pz))}</button>`).join('')}
          </div>
        </div>`;
    }
  }

  popupBody.innerHTML = bodyHtml;

  // Enforce safe external links inside rich details
  popupBody.querySelectorAll('a').forEach(a => {
    a.setAttribute('target', '_blank');
    a.setAttribute('rel', 'noopener noreferrer');
  });

  // Linked chip jump handlers
  popupBody.querySelectorAll('[data-popup-jump]').forEach(btn => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      const target = markers.find(m => String(m.id) === String(btn.dataset.popupJump));
      if (target) selectAndInspectMarker(target, { fly: true });
    });
  });

  // Footer
  const coordText = `X ${Math.round(marker.x)} · Y ${Math.round(marker.y)}`;
  popupFooter.innerHTML = `
    <span class="popup-coord">${coordText}</span>
    <button type="button" class="popup-primary-btn" id="popupFocusAction">聚焦居中</button>
  `;

  const focusBtn = document.getElementById('popupFocusAction');
  if (focusBtn) {
    focusBtn.addEventListener('click', () => selectAndInspectMarker(marker, { fly: true }));
  }

  markerPopup.setAttribute('aria-hidden', 'false');
  markerPopup.classList.add('visible');
  updatePopupPosition();
}

function closeAnchoredPopup() {
  activeMarkerId = null;
  markerPopup.classList.remove('visible');
  markerPopup.setAttribute('aria-hidden', 'true');
  markerElsById.forEach(el => {
    el.classList.remove('active-selected', 'zone-focused');
  });
  renderRightDirectory();
}

function updatePopupPosition() {
  if (!activeMarkerId || !markerPopup.classList.contains('visible')) return;
  const marker = markers.find(m => String(m.id) === String(activeMarkerId));
  if (!marker) return;

  const wrapperW = mapWrapper.offsetWidth;
  const wrapperH = mapWrapper.offsetHeight;
  const popupW = markerPopup.offsetWidth || 380;
  const popupH = markerPopup.offsetHeight || 240;

  const sx = translateX + marker.x * scale;
  const sy = translateY + marker.y * scale;
  const isIcon = !marker.type || marker.type === 'icon';
  const hasVisibleLabel = isIcon && marker.showLabel !== false && !!marker.label;
  const lPos = (marker.labelPosition || 'top');
  const lOy = Number(marker.labelOffsetY) || 0;
  const labelOnTop = hasVisibleLabel && (
    lPos === 'top' || lPos === 'top-left' || lPos === 'top-right' || (lPos === 'custom' && lOy < -4)
  );
  const labelOnBottom = hasVisibleLabel && (
    lPos === 'bottom' || lPos === 'bottom-left' || lPos === 'bottom-right' || (lPos === 'custom' && lOy > 4)
  );
  const topGap = labelOnTop ? 38 : 24;
  const bottomGap = labelOnBottom ? 38 : 24;

  // Prefer placing above the marker (clearing floating top label), flip below if near top edge
  let placement = 'top';
  let top = sy - popupH - topGap;
  if (top < 12) {
    placement = 'bottom';
    top = sy + bottomGap;
  }
  top = clamp(top, 12, Math.max(12, wrapperH - popupH - 76));

  let left = sx - popupW / 2;
  left = clamp(left, 12, Math.max(12, wrapperW - popupW - 12));

  // Position arrow horizontally toward the marker even when popup clamps at edges
  const arrowLeft = clamp(sx - left, 22, popupW - 22);
  if (popupArrow) {
    popupArrow.style.left = arrowLeft + 'px';
    popupArrow.style.marginLeft = '-6px';
  }

  markerPopup.dataset.placement = placement;
  markerPopup.style.left = left + 'px';
  markerPopup.style.top = top + 'px';
}

// ============================================================================
// Search Popover (Grouped by Name vs Details/Dept/DeviceCode)
// ============================================================================
function highlightMatch(text, query) {
  const safe = escapeHtml(text || '');
  if (!query) return safe;
  const escapedQuery = query.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return safe.replace(new RegExp(`(${escapedQuery})`, 'gi'), '<span class="search-match">$1</span>');
}

function handleSearchInput() {
  const raw = searchInput.value.trim();
  if (searchClearBtn) searchClearBtn.style.display = raw ? 'block' : 'none';

  if (!raw) {
    searchResults.classList.remove('active');
    return;
  }

  const q = raw.toLowerCase();
  const titleMatches = [];
  const detailMatches = [];

  for (const m of markers) {
    const name = getMarkerDisplayName(m);
    const catMeta = getCategoryMeta(m.category || 'other');
    const nameHit = name.toLowerCase().includes(q);
    const metaBlob = [
      catMeta.name,
      m.deviceCode,
      m.department,
      m.description,
      m.phone,
      m.email
    ].filter(Boolean).join(' · ');

    if (nameHit) {
      titleMatches.push({ marker: m, metaBlob, catName: catMeta.name });
    } else if (metaBlob.toLowerCase().includes(q)) {
      detailMatches.push({ marker: m, metaBlob, catName: catMeta.name });
    }
  }

  if (searchResults && titleMatches.length === 0 && detailMatches.length === 0) {
    searchResults.innerHTML = `<div class="search-empty">未找到与 "${escapeHtml(raw)}" 匹配的人员、设备或区域</div>`;
    searchResults.classList.add('active');
    return;
  }

  const renderGroup = (label, list) => {
    if (list.length === 0) return '';
    return `<div class="search-group-label">${label}</div>` + list.slice(0, 12).map(({ marker, metaBlob, catName }) => `
      <div class="search-result-item" data-search-id="${escapeHtml(marker.id)}" role="option">
        <span class="search-result-icon">${renderCategoryIconHtml(marker.category || 'other')}</span>
        <div class="search-result-body">
          <div class="search-result-head">
            <span class="search-result-title">${highlightMatch(getMarkerDisplayName(marker), raw)}</span>
            <span class="search-result-cat">${escapeHtml(catName)}</span>
          </div>
          ${metaBlob ? `<div class="search-result-meta">${highlightMatch(metaBlob, raw)}</div>` : ''}
        </div>
      </div>
    `).join('');
  };

  searchResults.innerHTML = renderGroup('名称中包含', titleMatches) + renderGroup('部门 · 设备 · 描述中包含', detailMatches);
  searchResults.classList.add('active');

  searchResults.querySelectorAll('[data-search-id]').forEach(item => {
    item.addEventListener('click', () => {
      const m = markers.find(x => String(x.id) === String(item.dataset.searchId));
      searchResults.classList.remove('active');
      if (m) selectAndInspectMarker(m, { fly: true });
    });
  });
}

// ============================================================================
// Event Listeners & Deep Links
// ============================================================================
function updateCollapseTabLabels() {
  const leftTab = document.getElementById('leftCollapseTab');
  const rightTab = document.getElementById('rightCollapseTab');
  if (leftTab) {
    const collapsed = workbench.classList.contains('left-collapsed');
    leftTab.querySelector('.edge-arrow').textContent = collapsed ? '»' : '«';
    leftTab.querySelector('.edge-text').textContent = collapsed ? '展开' : '收起';
  }
  if (rightTab) {
    const collapsed = workbench.classList.contains('right-collapsed');
    rightTab.querySelector('.edge-text').textContent = collapsed ? '展开' : '收起';
    rightTab.querySelector('.edge-arrow').textContent = collapsed ? '«' : '»';
  }
}

function closeMobileDrawers() {
  workbench.classList.remove('mobile-left-open', 'mobile-right-open');
}

function updateBulkMarkerButton() {
  const btn = document.getElementById('dockToggleMarkersBtn');
  const text = document.getElementById('dockToggleMarkersText');
  if (btn) btn.classList.toggle('active', !showAllMarkers);
  if (text) text.textContent = showAllMarkers ? '隐藏' : '显示';
}

function setupEventListeners() {
  // Desktop edge collapse tabs
  document.getElementById('leftCollapseTab').addEventListener('click', () => {
    workbench.classList.toggle('left-collapsed');
    updateCollapseTabLabels();
  });

  document.getElementById('rightCollapseTab').addEventListener('click', () => {
    workbench.classList.toggle('right-collapsed');
    updateCollapseTabLabels();
  });

  // Mobile drawer toggles
  document.getElementById('mobileLeftToggle').addEventListener('click', () => {
    const willOpen = !workbench.classList.contains('mobile-left-open');
    closeMobileDrawers();
    if (willOpen) workbench.classList.add('mobile-left-open');
  });

  document.getElementById('mobileRightToggle').addEventListener('click', () => {
    const willOpen = !workbench.classList.contains('mobile-right-open');
    closeMobileDrawers();
    if (willOpen) workbench.classList.add('mobile-right-open');
  });

  document.getElementById('drawerScrim').addEventListener('click', closeMobileDrawers);

  // Display switches
  document.getElementById('toggleLabelsSwitch').addEventListener('change', (e) => {
    showMarkerLabels = e.target.checked;
    markersContainer.classList.toggle('hide-labels', !showMarkerLabels);
    updateMarkerTransforms();
    try { localStorage.setItem('im_show_labels', String(showMarkerLabels)); } catch (_) {}
  });

  document.getElementById('toggleBlueprintSwitch').addEventListener('change', (e) => {
    blueprintDark = e.target.checked;
    mapWrapper.classList.toggle('blueprint-dark', blueprintDark);
    try { localStorage.setItem('im_blueprint_dark', String(blueprintDark)); } catch (_) {}
  });

  // Role segmented filter
  document.getElementById('roleFilterGroup').addEventListener('click', (e) => {
    const btn = e.target.closest('.seg-btn');
    if (!btn) return;
    activeRoleFilter = btn.dataset.role || 'all';
    document.querySelectorAll('#roleFilterGroup .seg-btn').forEach(b => {
      const isAct = b === btn;
      b.classList.toggle('active', isAct);
      b.setAttribute('aria-selected', String(isAct));
    });
    updateMarkerVisibility();
  });

  // Bulk category actions
  document.getElementById('showAllBtn').addEventListener('click', () => {
    hiddenCategories.clear();
    hiddenTagGroups.clear();
    showAllMarkers = true;
    updateBulkMarkerButton();
    renderCategoryGrid();
    updateMarkerVisibility();
  });

  document.getElementById('hideAllBtn').addEventListener('click', () => {
    Object.keys(iconTypes).forEach(k => hiddenCategories.add(k));
    tagGroupsData.forEach(g => hiddenTagGroups.add(g.id));
    renderCategoryGrid();
    updateMarkerVisibility();
  });

  document.getElementById('resetFiltersBtn').addEventListener('click', () => {
    hiddenCategories.clear();
    hiddenTagGroups.clear();
    activeRoleFilter = 'all';
    showAllMarkers = true;
    document.querySelectorAll('#roleFilterGroup .seg-btn').forEach(b => {
      b.classList.toggle('active', b.dataset.role === 'all');
    });
    updateBulkMarkerButton();
    renderCategoryGrid();
    updateMarkerVisibility();
  });

  // Right panel tabs
  document.querySelectorAll('.right-tab').forEach(tab => {
    tab.addEventListener('click', () => {
      activeRightTab = tab.dataset.tab;
      document.querySelectorAll('.right-tab').forEach(t => {
        t.classList.toggle('active', t === tab);
        t.setAttribute('aria-selected', String(t === tab));
      });
      document.getElementById('rightDirectoryTab').style.display = activeRightTab === 'directory' ? 'block' : 'none';
      document.getElementById('rightZonesTab').style.display = activeRightTab === 'zones' ? 'block' : 'none';
    });
  });

  // Bottom dock actions
  document.getElementById('dockFitBtn').addEventListener('click', resetMapSmooth);

  document.getElementById('dockToggleMarkersBtn').addEventListener('click', () => {
    showAllMarkers = !showAllMarkers;
    updateBulkMarkerButton();
    updateMarkerVisibility();
  });

  document.getElementById('dockZonesBtn').addEventListener('click', () => {
    if (window.innerWidth < 1024) {
      closeMobileDrawers();
      workbench.classList.add('mobile-right-open');
    } else {
      workbench.classList.remove('right-collapsed');
      updateCollapseTabLabels();
    }
    const zonesTabBtn = document.querySelector('.right-tab[data-tab="zones"]');
    if (zonesTabBtn) zonesTabBtn.click();
  });

  // Zoom controls
  document.getElementById('zoomIn').addEventListener('click', () => zoomAt(1.3));
  document.getElementById('zoomOut').addEventListener('click', () => zoomAt(1 / 1.3));
  document.getElementById('resetZoom').addEventListener('click', resetMapSmooth);

  // Wheel zoom
  mapWrapper.addEventListener('wheel', (e) => {
    e.preventDefault();
    const factor = Math.exp(-e.deltaY * 0.0018);
    zoomAt(clamp(factor, 0.72, 1.38), e.clientX, e.clientY);
  }, { passive: false });

  // Pointer Pan with Velocity Sampling (Mouse)
  mapWrapper.addEventListener('mousedown', (e) => {
    if (e.button !== 0) return;
    if (markerPopup.contains(e.target)) return;
    isDragging = true;
    dragMoved = false;
    isInertiaActive = false;
    flyAnim = null;
    dragStartPointerX = e.clientX;
    dragStartPointerY = e.clientY;
    dragOriginX = translateX;
    dragOriginY = translateY;
    dragSamples = [{ x: e.clientX, y: e.clientY, t: performance.now() }];
    mapWrapper.classList.add('grabbing');
  });

  window.addEventListener('mousemove', (e) => {
    if (!isDragging) return;
    const dx = e.clientX - dragStartPointerX;
    const dy = e.clientY - dragStartPointerY;
    if (!dragMoved && Math.hypot(dx, dy) > 5) dragMoved = true;
    translateX = targetX = dragOriginX + dx;
    translateY = targetY = dragOriginY + dy;

    const now = performance.now();
    dragSamples.push({ x: e.clientX, y: e.clientY, t: now });
    while (dragSamples.length > 5 && now - dragSamples[0].t > 110) {
      dragSamples.shift();
    }
    applyCameraFrame();
  });

  window.addEventListener('mouseup', () => {
    if (!isDragging) return;
    isDragging = false;
    mapWrapper.classList.remove('grabbing');
    triggerInertiaFromSamples();
    setTimeout(() => { dragMoved = false; }, 0);
  });

  // Touch Pan & Pinch
  mapWrapper.addEventListener('touchstart', (e) => {
    if (markerPopup.contains(e.target)) return;
    flyAnim = null;
    isInertiaActive = false;
    if (e.touches.length === 1) {
      const t = e.touches[0];
      isDragging = true;
      dragMoved = false;
      dragStartPointerX = t.clientX;
      dragStartPointerY = t.clientY;
      dragOriginX = translateX;
      dragOriginY = translateY;
      dragSamples = [{ x: t.clientX, y: t.clientY, t: performance.now() }];
    } else if (e.touches.length === 2) {
      isDragging = false;
      touchStartDist = Math.hypot(
        e.touches[0].clientX - e.touches[1].clientX,
        e.touches[0].clientY - e.touches[1].clientY
      );
      touchStartScale = scale;
    }
  }, { passive: true });

  mapWrapper.addEventListener('touchmove', (e) => {
    if (markerPopup.contains(e.target)) return;
    e.preventDefault();
    if (e.touches.length === 1 && isDragging) {
      const t = e.touches[0];
      const dx = t.clientX - dragStartPointerX;
      const dy = t.clientY - dragStartPointerY;
      if (!dragMoved && Math.hypot(dx, dy) > 5) dragMoved = true;
      translateX = targetX = dragOriginX + dx;
      translateY = targetY = dragOriginY + dy;
      const now = performance.now();
      dragSamples.push({ x: t.clientX, y: t.clientY, t: now });
      while (dragSamples.length > 5 && now - dragSamples[0].t > 120) dragSamples.shift();
      applyCameraFrame();
    } else if (e.touches.length === 2 && touchStartDist > 0) {
      const t1 = e.touches[0];
      const t2 = e.touches[1];
      const dist = Math.hypot(t1.clientX - t2.clientX, t1.clientY - t2.clientY);
      const rect = mapWrapper.getBoundingClientRect();
      const cx = (t1.clientX + t2.clientX) / 2 - rect.left;
      const cy = (t1.clientY + t2.clientY) / 2 - rect.top;
      const minS = Math.max(0.08, baseScale * 0.35);
      const newScale = clamp(touchStartScale * (dist / touchStartDist), minS, 6);
      if (newScale !== scale) {
        translateX = targetX = cx - (cx - translateX) * (newScale / scale);
        translateY = targetY = cy - (cy - translateY) * (newScale / scale);
        scale = targetScale = newScale;
        applyCameraFrame();
      }
    }
  }, { passive: false });

  mapWrapper.addEventListener('touchend', () => {
    if (isDragging) {
      isDragging = false;
      triggerInertiaFromSamples();
      setTimeout(() => { dragMoved = false; }, 0);
    }
  });

  // Click empty canvas closes popup
  mapWrapper.addEventListener('click', (e) => {
    if (dragMoved) return;
    if (markerPopup.contains(e.target)) return;
    closeAnchoredPopup();
  });

  // Popup actions
  popupCloseBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    closeAnchoredPopup();
  });

  popupCenterBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    const m = markers.find(x => String(x.id) === String(activeMarkerId));
    if (m) selectAndInspectMarker(m, { fly: true });
  });

  popupCopyLinkBtn.addEventListener('click', async (e) => {
    e.stopPropagation();
    if (!activeMarkerId) return;
    const url = new URL(window.location.href);
    url.searchParams.set('marker', activeMarkerId);
    try {
      await navigator.clipboard.writeText(url.toString());
      showToast('已复制该点位直达链接');
    } catch (_) {
      showToast('链接已准备: ?marker=' + activeMarkerId);
    }
  });

  // Search events
  searchInput.addEventListener('input', handleSearchInput);
  searchInput.addEventListener('focus', () => {
    if (searchInput.value.trim()) handleSearchInput();
  });

  if (searchClearBtn) {
    searchClearBtn.addEventListener('click', () => {
      searchInput.value = '';
      searchClearBtn.style.display = 'none';
      searchResults.classList.remove('active');
      searchInput.focus();
    });
  }

  document.addEventListener('click', (e) => {
    if (!searchInput.contains(e.target) && !searchResults.contains(e.target)) {
      searchResults.classList.remove('active');
    }
  });

  // Keyboard shortcuts
  document.addEventListener('keydown', (e) => {
    const inInput = ['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement?.tagName);
    if (e.key === 'Escape') {
      searchResults.classList.remove('active');
      closeAnchoredPopup();
      if (inInput) document.activeElement.blur();
      return;
    }
    if ((e.key === '/' && !inInput) || ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k')) {
      e.preventDefault();
      searchInput.focus();
      return;
    }
    if (inInput) return;
    if (e.key === '+' || e.key === '=') zoomAt(1.25);
    else if (e.key === '-') zoomAt(1 / 1.25);
    else if (e.key === '0') resetMapSmooth();
  });

  window.addEventListener('resize', () => {
    updatePopupPosition();
  });
}

function triggerInertiaFromSamples() {
  if (dragSamples.length < 2) return;
  const first = dragSamples[0];
  const last = dragSamples[dragSamples.length - 1];
  const dt = last.t - first.t;
  if (dt <= 0 || dt > 160) return;
  const vx = (last.x - first.x) / dt;
  const vy = (last.y - first.y) / dt;
  if (Math.hypot(vx, vy) > 0.1) {
    velX = clamp(vx, -2.5, 2.5);
    velY = clamp(vy, -2.5, 2.5);
    isInertiaActive = true;
    ensureCameraLoop();
  }
}

function applyDeepLinkIfPresent() {
  const params = new URLSearchParams(window.location.search);
  const markerId = params.get('marker');
  if (markerId) {
    const target = markers.find(m => String(m.id) === String(markerId));
    if (target) {
      setTimeout(() => selectAndInspectMarker(target, { fly: true }), 120);
      return;
    }
  }
  const x = parseFloat(params.get('x'));
  const y = parseFloat(params.get('y'));
  const z = parseFloat(params.get('z'));
  if (Number.isFinite(x) && Number.isFinite(y)) {
    const cw = mapWrapper.offsetWidth || window.innerWidth;
    const ch = mapWrapper.offsetHeight || window.innerHeight;
    const targetZ = Number.isFinite(z) ? clamp(z, 0.2, 5) : Math.max(baseScale * 2, 1);
    flyToCamera(targetZ, cw / 2 - x * targetZ, ch / 2 - y * targetZ, 450);
  }
}

// ============================================================================
// Export Engine (JPG via html2canvas + Vector PDF via jsPDF/svg2pdf)
// ============================================================================
let exportRange = 'viewport';
let exportFormat = 'jpg';

function openExportModal() {
  document.getElementById('exportModal').classList.add('active');
  setExportStatus('', '');
}

function closeExportModal() {
  document.getElementById('exportModal').classList.remove('active');
}

function setExportStatus(text, kind) {
  const el = document.getElementById('exportStatus');
  el.textContent = text || '';
  el.className = 'export-status' + (kind ? ' ' + kind : '');
}

function getVisibleMarkers() {
  return markers.filter(isMarkerVisibleByFilter);
}

async function renderExportCanvas(range) {
  if (!mapImg.naturalWidth) throw new Error('地图未加载');
  if (typeof html2canvas !== 'function') throw new Error('html2canvas 未加载');

  const wrapperW = mapWrapper.offsetWidth;
  const wrapperH = mapWrapper.offsetHeight;
  mapWrapper.classList.add('is-exporting');

  let savedState = null;
  let exportScale = 2;
  if (range === 'full') {
    const srcW = mapImg.naturalWidth;
    const srcH = mapImg.naturalHeight;
    const tmpScale = Math.min(wrapperW / srcW, wrapperH / srcH);
    const tmpTx = (wrapperW - srcW * tmpScale) / 2;
    const tmpTy = (wrapperH - srcH * tmpScale) / 2;
    savedState = { scale, translateX, translateY, targetScale, targetX, targetY };
    scale = targetScale = tmpScale;
    translateX = targetX = tmpTx;
    translateY = targetY = tmpTy;
    applyCameraFrame();
    await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
    exportScale = Math.max(2, 1 / tmpScale);
  } else {
    await new Promise(r => requestAnimationFrame(r));
  }

  let canvas;
  try {
    canvas = await html2canvas(mapWrapper, {
      backgroundColor: '#0d0f12',
      scale: exportScale,
      logging: false,
      useCORS: true,
      allowTaint: false
    });
  } finally {
    mapWrapper.classList.remove('is-exporting');
    if (savedState) {
      scale = savedState.scale;
      translateX = savedState.translateX;
      translateY = savedState.translateY;
      targetScale = savedState.targetScale;
      targetX = savedState.targetX;
      targetY = savedState.targetY;
      applyCameraFrame();
    }
  }

  const visibleMarkers = getVisibleMarkers();
  return { canvas, visibleMarkers, outW: canvas.width, outH: canvas.height, range };
}

function exportAsJpg(exportData) {
  return new Promise((resolve, reject) => {
    exportData.canvas.toBlob(blob => {
      if (!blob) return reject(new Error('canvas 编码失败'));
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      const ts = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
      a.href = url;
      a.download = `spatial-map-${ts}.jpg`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      resolve();
    }, 'image/jpeg', 0.92);
  });
}

let pdfFontBase64 = null;

function arrayBufferToBase64(buffer) {
  const uint8 = new Uint8Array(buffer);
  const chunkSize = 0x8000;
  let binary = '';
  for (let i = 0; i < uint8.length; i += chunkSize) {
    binary += String.fromCharCode.apply(null, uint8.subarray(i, i + chunkSize));
  }
  return btoa(binary);
}

async function loadPdfFont() {
  if (pdfFontBase64) return;
  try {
    const resp = await fetch('/fonts/NotoSansSC-Regular.ttf');
    if (!resp.ok) throw new Error('HTTP ' + resp.status);
    pdfFontBase64 = arrayBufferToBase64(await resp.arrayBuffer());
  } catch (e) {
    console.warn('PDF font load skipped:', e.message);
  }
}

function ensurePdfFont(doc) {
  if (!pdfFontBase64) { doc.setFont('Helvetica'); return; }
  try {
    doc.addFileToVFS('NotoSansSC-Regular.ttf', pdfFontBase64);
    doc.addFont('NotoSansSC-Regular.ttf', 'NotoSansSC', 'normal');
    doc.setFont('NotoSansSC');
  } catch (_) {
    doc.setFont('Helvetica');
  }
}

function loadImageAsync(url) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('图片加载失败'));
    img.src = url;
  });
}

function applyPdfColor(doc, colorStr, type) {
  if (!colorStr || colorStr === 'transparent') {
    doc.setGState(new doc.GState({ opacity: 0 }));
    return;
  }
  let r = 0, g = 0, b = 0, a = 1.0;
  if (colorStr.startsWith('#')) {
    let hex = colorStr.substring(1);
    if (hex.length === 3 || hex.length === 4) hex = hex.split('').map(c => c + c).join('');
    if (hex.length >= 6) {
      r = parseInt(hex.substring(0, 2), 16);
      g = parseInt(hex.substring(2, 4), 16);
      b = parseInt(hex.substring(4, 6), 16);
      if (hex.length === 8) a = parseInt(hex.substring(6, 8), 16) / 255;
    }
  } else if (colorStr.startsWith('rgb')) {
    const parts = colorStr.match(/[\d.]+/g);
    if (parts && parts.length >= 3) {
      r = parseInt(parts[0], 10);
      g = parseInt(parts[1], 10);
      b = parseInt(parts[2], 10);
      if (parts.length >= 4) a = parseFloat(parts[3]);
    }
  }
  if (type === 'fill') doc.setFillColor(r, g, b);
  else if (type === 'draw') doc.setDrawColor(r, g, b);
  else doc.setTextColor(r, g, b);
  doc.setGState(new doc.GState({ opacity: a }));
}

async function drawSvgToPdf(doc, svgString, x, y, width, height, color) {
  if (!doc.svg) return;
  let svg = svgString;
  if (color) svg = svg.replace(/currentColor/g, color);
  if (!svg.includes('xmlns=')) svg = svg.replace('<svg', '<svg xmlns="http://www.w3.org/2000/svg"');
  const svgDoc = new DOMParser().parseFromString(svg, 'image/svg+xml');
  if (svgDoc.querySelector('parsererror')) return;
  const svgEl = svgDoc.documentElement;
  svgEl.setAttribute('width', String(width));
  svgEl.setAttribute('height', String(height));
  try {
    doc.saveGraphicsState();
    await doc.svg(svgEl, { x, y, width, height });
    doc.restoreGraphicsState();
  } catch (_) {
    try { doc.restoreGraphicsState(); } catch (__) {}
  }
}

async function drawIconMarkerPdf(doc, marker, mx, my, sizeMul, pdfH) {
  const markerScale = marker.scale || 1.0;
  const type = getCategoryMeta(marker.category);
  const baseUnit = markerScale * sizeMul;
  const showIcon = marker.showIcon !== false;
  const hasLabel = marker.showLabel !== false && !!marker.label;
  const iconSize = showIcon ? MARKER_BASE_SIZE * baseUnit : 0;
  const fontSize = Math.max(6, MARKER_FONT_BASE * baseUnit);
  const accentColor = type.color || '#e0b25b';
  const iconKey = type.icon || marker.category || 'other';
  const isLightFill = /^#(e0b25b|facc15|fbbf24|ffd|ffeb|fef|fff)/i.test(accentColor);
  const glyphInk = isLightFill ? '#14171e' : '#ffffff';

  if (showIcon) {
    const badgeX = mx - iconSize / 2;
    const badgeY = my - iconSize / 2;
    if (type.imageUrl) {
      try {
        const img = await loadImageAsync(type.imageUrl);
        doc.addImage(img, 'PNG', badgeX, badgeY, iconSize, iconSize);
      } catch (_) {}
    } else {
      applyPdfColor(doc, accentColor, 'fill');
      applyPdfColor(doc, '#111419', 'draw');
      doc.setLineWidth(Math.max(0.4, 1.8 * baseUnit));
      if (iconKey === 'printer' || iconKey === 'shredder' || iconKey === 'server' || iconKey === 'console' || iconKey === 'camera' || iconKey === 'screen' || iconKey === 'tv') {
        const r = iconSize * 0.22;
        doc.roundedRect(badgeX, badgeY, iconSize, iconSize, r, r, 'FD');
      } else {
        doc.circle(mx, my, iconSize * 0.45, 'FD');
      }
      doc.setGState(new doc.GState({ opacity: 1 }));
      const svgStr = SVG_ICONS[iconKey] || SVG_ICONS.other;
      if (svgStr) {
        const innerSize = iconSize * 0.6;
        await drawSvgToPdf(doc, svgStr, mx - innerSize / 2, my - innerSize / 2, innerSize, innerSize, glyphInk);
      }
    }
  }
  if (hasLabel) {
    ensurePdfFont(doc);
    doc.setFontSize(fontSize);
    const labelText = marker.label || '';
    const pos = marker.labelPosition || 'top';
    const ox = (Number(marker.labelOffsetX) || 0) * baseUnit;
    const oy = (Number(marker.labelOffsetY) || 0) * baseUnit;
    let textX = mx + ox;
    let textY = my + oy;
    let align = 'center';
    let baseline = 'middle';

    if (showIcon && pos !== 'custom') {
      const half = iconSize / 2;
      const gapY = 4 * baseUnit;
      const gapX = 5 * baseUnit;
      const diagX = 4 * baseUnit;
      const diagY = 3 * baseUnit;
      switch (pos) {
        case 'bottom': textY = my + half + gapY + oy; align = 'center'; baseline = 'top'; break;
        case 'left': textX = mx - half - gapX + ox; align = 'right'; baseline = 'middle'; break;
        case 'right': textX = mx + half + gapX + ox; align = 'left'; baseline = 'middle'; break;
        case 'top-left': textX = mx - half - diagX + ox; textY = my - half - diagY + oy; align = 'right'; baseline = 'bottom'; break;
        case 'top-right': textX = mx + half + diagX + ox; textY = my - half - diagY + oy; align = 'left'; baseline = 'bottom'; break;
        case 'bottom-left': textX = mx - half - diagX + ox; textY = my + half + diagY + oy; align = 'right'; baseline = 'top'; break;
        case 'bottom-right': textX = mx + half + diagX + ox; textY = my + half + diagY + oy; align = 'left'; baseline = 'top'; break;
        case 'top':
        default: textY = my - half - gapY + oy; align = 'center'; baseline = 'bottom'; break;
      }
    }

    // Subtle dark halo + crisp white label matching on-screen legend
    const d = Math.max(0.35, 0.55 * baseUnit);
    applyPdfColor(doc, '#0d1015', 'text');
    doc.text(labelText, textX - d, textY, { align, baseline });
    doc.text(labelText, textX + d, textY, { align, baseline });
    doc.text(labelText, textX, textY - d, { align, baseline });
    doc.text(labelText, textX, textY + d, { align, baseline });
    applyPdfColor(doc, '#ffffff', 'text');
    doc.text(labelText, textX, textY, { align, baseline });
    doc.setGState(new doc.GState({ opacity: 1 }));
  }
}

async function drawFillMarkerPdf(doc, marker, mx, my, sizeMul) {
  const points = sanitizeFillPoints(marker.points);
  const bbox = computePolygonBBox(points);
  if (!bbox || points.length < 3) return;
  const factor = (marker.scale || 1.0) * sizeMul;
  const scaled = points.map(p => ({ x: mx + p.x * factor, y: my + p.y * factor }));
  const vectors = [];
  for (let i = 1; i < scaled.length; i++) {
    vectors.push([scaled[i].x - scaled[i - 1].x, scaled[i].y - scaled[i - 1].y]);
  }
  const fillColor = marker.fillColor || '#e0b25b28';
  if (fillColor !== 'transparent') {
    applyPdfColor(doc, fillColor, 'fill');
    doc.lines(vectors, scaled[0].x, scaled[0].y, [1, 1], 'F', true);
    doc.setGState(new doc.GState({ opacity: 1 }));
  }
  const strokeColor = marker.strokeColor || '#e0b25bcc';
  const strokeWidth = (marker.strokeWidth != null) ? marker.strokeWidth : 2;
  if (strokeColor !== 'transparent' && strokeWidth > 0) {
    applyPdfColor(doc, strokeColor, 'draw');
    doc.setLineWidth(Math.max(0.25, strokeWidth * sizeMul));
    doc.lines(vectors, scaled[0].x, scaled[0].y, [1, 1], 'S', true);
    doc.setGState(new doc.GState({ opacity: 1 }));
  }
  const content = marker.textContent || marker.label || '';
  if (content) {
    const layout = getFillTextLayout(bbox, marker.textPosition);
    const align = layout.textAnchor === 'start' ? 'left' : layout.textAnchor === 'end' ? 'right' : 'center';
    const baseline = layout.dominantBaseline === 'hanging' ? 'top' : layout.dominantBaseline === 'auto' ? 'bottom' : 'middle';
    ensurePdfFont(doc);
    doc.setFontSize(Math.max(6, (marker.fontSize || 16) * factor));
    applyPdfColor(doc, marker.textColor || '#e0b25bff', 'text');
    doc.text(content, mx + layout.x * factor, my + layout.y * factor, { align, baseline });
    doc.setGState(new doc.GState({ opacity: 1 }));
  }
}

async function exportAsPdf(range) {
  if (!mapImg.naturalWidth) throw new Error('地图未加载');
  if (!window.jspdf) throw new Error('jsPDF 库未加载');
  const { jsPDF } = window.jspdf;
  const srcW = mapImg.naturalWidth;
  const srcH = mapImg.naturalHeight;
  const sizeMul = globalMarkerSizeMultiplier || 1.0;

  let pdfW, pdfH, offsetX = 0, offsetY = 0;
  if (range === 'full') {
    pdfW = srcW; pdfH = srcH;
  } else {
    const vw = mapWrapper.offsetWidth;
    const vh = mapWrapper.offsetHeight;
    const vx = Math.max(0, -translateX / scale);
    const vy = Math.max(0, -translateY / scale);
    const vx2 = Math.min(srcW, (-translateX + vw) / scale);
    const vy2 = Math.min(srcH, (-translateY + vh) / scale);
    pdfW = vx2 - vx; pdfH = vy2 - vy;
    offsetX = vx; offsetY = vy;
  }
  if (pdfW <= 0 || pdfH <= 0) throw new Error('可见区域为空');

  const doc = new jsPDF({
    orientation: pdfW > pdfH ? 'landscape' : 'portrait',
    unit: 'pt',
    format: [pdfW, pdfH],
    compress: true
  });
  ensurePdfFont(doc);

  const bgCanvas = document.createElement('canvas');
  if (range === 'full') {
    bgCanvas.width = srcW; bgCanvas.height = srcH;
    bgCanvas.getContext('2d').drawImage(mapImg, 0, 0, srcW, srcH);
  } else {
    bgCanvas.width = Math.round(pdfW); bgCanvas.height = Math.round(pdfH);
    bgCanvas.getContext('2d').drawImage(mapImg, offsetX, offsetY, pdfW, pdfH, 0, 0, Math.round(pdfW), Math.round(pdfH));
  }
  doc.addImage(bgCanvas.toDataURL('image/jpeg', 0.92), 'JPEG', 0, 0, pdfW, pdfH);

  const visibleMarkers = getVisibleMarkers().slice().sort((a, b) => (parseInt(a.zIndex, 10) || 0) - (parseInt(b.zIndex, 10) || 0));
  for (const marker of visibleMarkers) {
    const mx = marker.x - offsetX;
    const my = marker.y - offsetY;
    if (mx < -300 || mx > pdfW + 300 || my < -300 || my > pdfH + 300) continue;
    if (marker.type === 'fill') await drawFillMarkerPdf(doc, marker, mx, my, sizeMul);
    else if (marker.type === 'shape') {
      const svg = buildShapeSvg(marker);
      const w = (marker.width || 48 * (marker.scale || 1)) * sizeMul;
      const h = (marker.height || 32 * (marker.scale || 1)) * sizeMul;
      if (svg) await drawSvgToPdf(doc, svg, mx - w / 2, my - h / 2, w, h, null);
    } else if (marker.type === 'text') {
      ensurePdfFont(doc);
      doc.setFontSize(Math.max(6, (marker.fontSize || 14) * sizeMul));
      applyPdfColor(doc, marker.textColor || '#f2f4f8', 'text');
      doc.text(marker.content || marker.label || '', mx, my, { align: 'center', baseline: 'middle' });
      doc.setGState(new doc.GState({ opacity: 1 }));
    } else {
      await drawIconMarkerPdf(doc, marker, mx, my, sizeMul, pdfH);
    }
  }

  const ts = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
  doc.save(`spatial-map-${ts}.pdf`);
  return { visibleMarkers, outW: Math.round(pdfW), outH: Math.round(pdfH) };
}

async function performExport() {
  const confirmBtn = document.getElementById('exportConfirmBtn');
  const cancelBtn = document.getElementById('exportCancelBtn');
  confirmBtn.disabled = true;
  cancelBtn.disabled = true;
  setExportStatus('正在准备导出...');

  try {
    await new Promise(r => setTimeout(r, 40));
    if (exportFormat === 'pdf') {
      setExportStatus('正在加载字体与矢量...');
      await loadPdfFont();
      const res = await exportAsPdf(exportRange);
      setExportStatus(`✓ PDF 导出完成 (${res.outW}×${res.outH}, ${res.visibleMarkers.length} 个点位)`, 'success');
    } else {
      setExportStatus('正在渲染高清画布...');
      const data = await renderExportCanvas(exportRange);
      await exportAsJpg(data);
      setExportStatus(`✓ JPG 导出完成 (${data.outW}×${data.outH}, ${data.visibleMarkers.length} 个点位)`, 'success');
    }
    setTimeout(closeExportModal, 1300);
  } catch (err) {
    setExportStatus('✗ 导出失败: ' + err.message, 'error');
  } finally {
    confirmBtn.disabled = false;
    cancelBtn.disabled = false;
  }
}

function setupExportButton() {
  const btn = document.getElementById('exportBtn');
  const modal = document.getElementById('exportModal');
  const cancelBtn = document.getElementById('exportCancelBtn');
  const closeX = document.getElementById('exportCloseX');
  const confirmBtn = document.getElementById('exportConfirmBtn');
  const rangeGrid = document.getElementById('exportRangeGrid');
  const formatGrid = document.getElementById('exportFormatGrid');

  if (btn) btn.addEventListener('click', openExportModal);
  if (cancelBtn) cancelBtn.addEventListener('click', closeExportModal);
  if (closeX) closeX.addEventListener('click', closeExportModal);
  if (confirmBtn) confirmBtn.addEventListener('click', performExport);
  if (modal) modal.addEventListener('click', (e) => { if (e.target === modal) closeExportModal(); });

  if (formatGrid) {
    formatGrid.addEventListener('click', (e) => {
      const card = e.target.closest('.export-option-card');
      if (!card) return;
      exportFormat = card.dataset.format;
      formatGrid.querySelectorAll('.export-option-card').forEach(c => c.classList.toggle('selected', c === card));
    });
  }
  if (rangeGrid) {
    rangeGrid.addEventListener('click', (e) => {
      const card = e.target.closest('.export-option-card');
      if (!card) return;
      exportRange = card.dataset.range;
      rangeGrid.querySelectorAll('.export-option-card').forEach(c => c.classList.toggle('selected', c === card));
    });
  }
}

// Start
init();
