/**
 * SquiggleMap — Minimalist Zen Mindmapping Web App
 * - Browser-only persistence (localStorage)
 * - Procedural seeded squiggly SVG thought cards floating above an infinite canvas
 * - Lossless JSON Canvas (.canvas) export & import, plus SVG (.svg) and Markdown (.md)
 */

(() => {
  "use strict";

  const STORAGE_KEY = "squigglemap.state.v1";
  const MIN_ZOOM = 0.28;
  const MAX_ZOOM = 2.4;
  const SVG_NS = "http://www.w3.org/2000/svg";

  const COLOR_MAP_TO_CANVAS = {
    paper: "",
    clay: "1",
    ochre: "2",
    sage: "4",
    mist: "5",
    plum: "6"
  };

  const CANVAS_COLOR_TO_TINT = {
    "": "paper",
    "1": "clay",
    "2": "ochre",
    "3": "ochre",
    "4": "sage",
    "5": "mist",
    "6": "plum"
  };

  const TINT_HEX = {
    washi: {
      bg: "#f4f0e8",
      edge: "#857e73",
      ink: "#2e2b26",
      paper: { fill: "#fcfaf5", stroke: "#565047" },
      sage:  { fill: "#eff3ec", stroke: "#4c6149" },
      clay:  { fill: "#f8eee9", stroke: "#845547" },
      mist:  { fill: "#edf2f5", stroke: "#4c6270" },
      ochre: { fill: "#f8f2e4", stroke: "#7c673b" },
      plum:  { fill: "#f3eef3", stroke: "#6b526b" }
    },
    sumi: {
      bg: "#171715",
      edge: "#6e695f",
      ink: "#eae5dc",
      paper: { fill: "#23221f", stroke: "#9d9689" },
      sage:  { fill: "#202720", stroke: "#85a080" },
      clay:  { fill: "#2a211e", stroke: "#b58273" },
      mist:  { fill: "#1e2529", stroke: "#7e9aad" },
      ochre: { fill: "#29251c", stroke: "#b39b66" },
      plum:  { fill: "#262027", stroke: "#a185a3" }
    }
  };

  /* ========================================================================
     Deterministic PRNG & Organic Squiggle Geometry
     ======================================================================== */

  function mulberry32(seed) {
    let a = seed >>> 0;
    return function () {
      a |= 0;
      a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function uid(prefix = "n") {
    return `${prefix}_${Math.random().toString(36).slice(2, 9)}${Date.now().toString(36).slice(-4)}`;
  }

  function randomSeed() {
    return Math.floor(Math.random() * 900000) + 100000;
  }

  /**
   * Converts a closed array of points [{x, y}] into a smooth closed Cubic Bezier SVG path
   * using Catmull-Rom spline conversion so squiggles are silky and organic, never jagged.
   */
  function closedCatmullRomToBezierPath(pts, tension = 0.5) {
    const n = pts.length;
    if (n < 3) return "";
    const parts = [`M ${pts[0].x.toFixed(2)} ${pts[0].y.toFixed(2)}`];
    const k = tension / 3;

    for (let i = 0; i < n; i++) {
      const p0 = pts[(i - 1 + n) % n];
      const p1 = pts[i];
      const p2 = pts[(i + 1) % n];
      const p3 = pts[(i + 2) % n];

      const cp1x = p1.x + (p2.x - p0.x) * k;
      const cp1y = p1.y + (p2.y - p0.y) * k;
      const cp2x = p2.x - (p3.x - p1.x) * k;
      const cp2y = p2.y - (p3.y - p1.y) * k;

      parts.push(
        `C ${cp1x.toFixed(2)} ${cp1y.toFixed(2)}, ${cp2x.toFixed(2)} ${cp2y.toFixed(2)}, ${p2.x.toFixed(2)} ${p2.y.toFixed(2)}`
      );
    }
    parts.push("Z");
    return parts.join(" ");
  }

  /**
   * Generates a subtly squiggly hand-drawn rounded card SVG path.
   * Built inside a box padded by `pad` (6px) around `[0..width, 0..height]`.
   */
  function generateSquiggleCardPath(width, height, seed, wobble = 1.45, pad = 6) {
    const rand = mulberry32(seed);
    const r = Math.min(15, width * 0.22, height * 0.34);
    const left = pad;
    const top = pad;
    const right = pad + width;
    const bottom = pad + height;

    const rawPoints = [];
    const step = 30;

    function addSegment(x1, y1, x2, y2, nx, ny) {
      const len = Math.hypot(x2 - x1, y2 - y1);
      const count = Math.max(2, Math.round(len / step));
      for (let i = 0; i < count; i++) {
        const t = i / count;
        rawPoints.push({
          x: x1 + (x2 - x1) * t,
          y: y1 + (y2 - y1) * t,
          nx,
          ny
        });
      }
    }

    function addCorner(cx, cy, startAngle) {
      const steps = 2;
      for (let i = 0; i < steps; i++) {
        const angle = startAngle + (i / steps) * (Math.PI / 2);
        const nx = Math.cos(angle);
        const ny = Math.sin(angle);
        rawPoints.push({
          x: cx + nx * r,
          y: cy + ny * r,
          nx,
          ny
        });
      }
    }

    // Clockwise perimeter with rounded corners
    addSegment(left + r, top, right - r, top, 0, -1);
    addCorner(right - r, top + r, -Math.PI / 2);
    addSegment(right, top + r, right, bottom - r, 1, 0);
    addCorner(right - r, bottom - r, 0);
    addSegment(right - r, bottom, left + r, bottom, 0, 1);
    addCorner(left + r, bottom - r, Math.PI / 2);
    addSegment(left, bottom - r, left, top + r, -1, 0);
    addCorner(left + r, top + r, Math.PI);

    // Apply low-frequency organic wave + gentle seeded jitter
    const phaseA = rand() * Math.PI * 2;
    const phaseB = rand() * Math.PI * 2;
    const total = rawPoints.length;

    const displaced = rawPoints.map((pt, idx) => {
      const theta = (idx / total) * Math.PI * 2;
      const wave =
        Math.sin(theta * 3 + phaseA) * 0.58 +
        Math.cos(theta * 5 + phaseB) * 0.32 +
        (rand() - 0.5) * 0.45;
      const offset = wave * wobble;
      return {
        x: pt.x + pt.nx * offset,
        y: pt.y + pt.ny * offset
      };
    });

    return closedCatmullRomToBezierPath(displaced, 0.95);
  }

  /**
   * Computes intersection point where ray from center `(cx, cy)` toward `(tx, ty)`
   * exits a rounded rectangle of size `(w, h)` with small visual breathing gap.
   */
  function getCardAnchor(cx, cy, w, h, tx, ty, gap = 4) {
    const dx = tx - cx;
    const dy = ty - cy;
    const dist = Math.hypot(dx, dy);
    if (dist < 1) return { x: cx, y: cy, nx: 1, ny: 0 };

    const ux = dx / dist;
    const uy = dy / dist;
    const hw = w / 2 + gap;
    const hh = h / 2 + gap;

    // Soft superellipse / rounded box intersection for organic attachment
    const rx = Math.abs(ux) > 1e-5 ? hw / Math.abs(ux) : Infinity;
    const ry = Math.abs(uy) > 1e-5 ? hh / Math.abs(uy) : Infinity;
    const rectT = Math.min(rx, ry);
    // Blend 82% rounded rect + 18% ellipse so corners don't stick out
    const ellT = 1 / Math.hypot(ux / hw, uy / hh);
    const t = rectT * 0.82 + ellT * 0.18;

    return {
      x: cx + ux * t,
      y: cy + uy * t,
      nx: ux,
      ny: uy
    };
  }

  /**
   * Generates a subtly hand-drawn organic S-curve branch between two anchors.
   */
  function generateSquiggleBranchPath(p1, p2, seed = 101) {
    const rand = mulberry32(seed);
    const dx = p2.x - p1.x;
    const dy = p2.y - p1.y;
    const dist = Math.hypot(dx, dy);
    if (dist < 2) return "";

    const horizontalBias = Math.abs(dx) >= Math.abs(dy) * 0.75;
    const pull = Math.min(140, Math.max(28, dist * 0.36));

    // Gentle seeded perpendicular drift so branches feel hand-inked
    const perpX = -dy / dist;
    const perpY = dx / dist;
    const drift1 = (rand() - 0.5) * Math.min(11, dist * 0.055);
    const drift2 = (rand() - 0.5) * Math.min(11, dist * 0.055);

    let c1x, c1y, c2x, c2y;
    if (horizontalBias) {
      const sign = dx >= 0 ? 1 : -1;
      c1x = p1.x + sign * pull + perpX * drift1;
      c1y = p1.y + dy * 0.08 + perpY * drift1;
      c2x = p2.x - sign * pull + perpX * drift2;
      c2y = p2.y - dy * 0.08 + perpY * drift2;
    } else {
      const sign = dy >= 0 ? 1 : -1;
      c1x = p1.x + dx * 0.08 + perpX * drift1;
      c1y = p1.y + sign * pull + perpY * drift1;
      c2x = p2.x - dx * 0.08 + perpX * drift2;
      c2y = p2.y - sign * pull + perpY * drift2;
    }

    return `M ${p1.x.toFixed(1)} ${p1.y.toFixed(1)} C ${c1x.toFixed(1)} ${c1y.toFixed(1)}, ${c2x.toFixed(1)} ${c2y.toFixed(1)}, ${p2.x.toFixed(1)} ${p2.y.toFixed(1)}`;
  }

  /* ========================================================================
     Starter Mindmap ("Quiet Mind")
     ======================================================================== */

  function createStarterMap() {
    const rootId = uid("n");
    const n1 = uid("n");
    const n2 = uid("n");
    const n3 = uid("n");
    const n4 = uid("n");

    return {
      id: uid("map"),
      title: "Quiet Mind",
      updatedAt: Date.now(),
      camera: { x: 0, y: 0, zoom: 1 },
      nodes: [
        {
          id: rootId,
          x: 0,
          y: 0,
          text: "Quiet Mind",
          color: "paper",
          seed: 418291,
          isRoot: true
        },
        {
          id: n1,
          x: 245,
          y: -92,
          text: "Press Tab to branch\na new thought",
          color: "sage",
          seed: 729104,
          isRoot: false
        },
        {
          id: n2,
          x: 255,
          y: 86,
          text: "Saved quietly in\nyour browser",
          color: "ochre",
          seed: 530192,
          isRoot: false
        },
        {
          id: n3,
          x: -245,
          y: -68,
          text: "Double-click canvas\nfor freefloating ideas",
          color: "mist",
          seed: 193847,
          isRoot: false
        },
        {
          id: n4,
          x: -235,
          y: 88,
          text: "Export to .canvas,\n.svg, or .md",
          color: "clay",
          seed: 847261,
          isRoot: false
        }
      ],
      edges: [
        { id: uid("e"), from: rootId, to: n1, seed: 11203 },
        { id: uid("e"), from: rootId, to: n2, seed: 44821 },
        { id: uid("e"), from: rootId, to: n3, seed: 88312 },
        { id: uid("e"), from: rootId, to: n4, seed: 99104 }
      ]
    };
  }

  function createBlankMap(title = "Untitled Mind") {
    const rootId = uid("n");
    return {
      id: uid("map"),
      title,
      updatedAt: Date.now(),
      camera: { x: 0, y: 0, zoom: 1 },
      nodes: [
        {
          id: rootId,
          x: 0,
          y: 0,
          text: "Central Thought",
          color: "paper",
          seed: randomSeed(),
          isRoot: true
        }
      ],
      edges: []
    };
  }

  /* ========================================================================
     Application State & DOM References
     ======================================================================== */

  const dom = {
    viewport: document.getElementById("viewport"),
    backdrop: document.getElementById("canvas-backdrop"),
    world: document.getElementById("world"),
    edgesGroup: document.getElementById("edges-group"),
    draftEdge: document.getElementById("draft-edge"),
    nodesLayer: document.getElementById("nodes-layer"),

    mapsMenuBtn: document.getElementById("maps-menu-btn"),
    mapsPopover: document.getElementById("maps-popover"),
    mapsList: document.getElementById("maps-list"),
    newMapBtn: document.getElementById("new-map-btn"),
    importFileInput: document.getElementById("import-file-input"),
    mapTitleInput: document.getElementById("map-title-input"),
    saveIndicator: document.getElementById("save-indicator"),

    undoBtn: document.getElementById("undo-btn"),
    redoBtn: document.getElementById("redo-btn"),
    themeBtn: document.getElementById("theme-btn"),
    exportMenuBtn: document.getElementById("export-menu-btn"),
    exportPopover: document.getElementById("export-popover"),

    nodeToolbar: document.getElementById("node-toolbar"),
    addChildBtn: document.getElementById("add-child-btn"),
    deleteNodeBtn: document.getElementById("delete-node-btn"),

    zoomOutBtn: document.getElementById("zoom-out-btn"),
    zoomResetBtn: document.getElementById("zoom-reset-btn"),
    zoomInBtn: document.getElementById("zoom-in-btn")
  };

  let store = loadStore();
  let currentMap = store.maps[store.activeMapId];

  // Runtime caches
  const nodeEls = new Map(); // nodeId -> { rootEl, contentEl, fillPath, whisperPath, haloEl, width, height }
  const edgeEls = new Map(); // edgeId -> { groupEl, hitPath, visPath }

  let selectedNodeId = null;
  let selectedEdgeId = null;
  let editingNodeId = null;

  // Undo / Redo stacks per active map session
  let undoStack = [];
  let redoStack = [];
  let saveTimer = null;

  // Pointer interaction state
  let interaction = null;
  let spacePressed = false;

  const resizeObserver = new ResizeObserver((entries) => {
    let changed = false;
    for (const entry of entries) {
      const el = entry.target;
      const nodeId = el.dataset.id;
      const record = nodeEls.get(nodeId);
      const node = getNode(nodeId);
      if (!record || !node) continue;

      const w = el.offsetWidth;
      const h = el.offsetHeight;
      if (w > 0 && h > 0 && (Math.abs(w - record.width) > 0.5 || Math.abs(h - record.height) > 0.5)) {
        record.width = w;
        record.height = h;
        updateNodeSquiggleGeometry(node, record);
        positionNodeElement(node, record);
        changed = true;
      }
    }
    if (changed) {
      renderAllEdges();
    }
  });

  /* ========================================================================
     Storage & History
     ======================================================================== */

  function loadStore() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && parsed.maps && Object.keys(parsed.maps).length > 0) {
          if (!parsed.maps[parsed.activeMapId]) {
            parsed.activeMapId = Object.keys(parsed.maps)[0];
          }
          return {
            theme: parsed.theme === "sumi" ? "sumi" : "washi",
            activeMapId: parsed.activeMapId,
            maps: parsed.maps
          };
        }
      }
    } catch (_) {
      // Ignore malformed storage and start fresh
    }
    const starter = createStarterMap();
    return {
      theme: "washi",
      activeMapId: starter.id,
      maps: { [starter.id]: starter }
    };
  }

  function scheduleSave(label = "saved") {
    dom.saveIndicator.textContent = "saving…";
    dom.saveIndicator.style.opacity = "0.95";
    clearTimeout(saveTimer);
    saveTimer = setTimeout(() => {
      currentMap.updatedAt = Date.now();
      store.maps[currentMap.id] = currentMap;
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(store));
        dom.saveIndicator.textContent = label;
        dom.saveIndicator.style.opacity = "0.72";
      } catch (_) {
        dom.saveIndicator.textContent = "storage full";
      }
    }, 180);
  }

  function snapshotMap() {
    return JSON.stringify({
      title: currentMap.title,
      nodes: currentMap.nodes,
      edges: currentMap.edges
    });
  }

  function pushHistory() {
    const snap = snapshotMap();
    if (undoStack.length > 0 && undoStack[undoStack.length - 1] === snap) return;
    undoStack.push(snap);
    if (undoStack.length > 60) undoStack.shift();
    redoStack = [];
    updateHistoryButtons();
  }

  function restoreSnapshot(snap) {
    const data = JSON.parse(snap);
    currentMap.title = data.title;
    currentMap.nodes = data.nodes;
    currentMap.edges = data.edges;
    dom.mapTitleInput.value = currentMap.title;
    if (selectedNodeId && !getNode(selectedNodeId)) selectedNodeId = null;
    if (selectedEdgeId && !getEdge(selectedEdgeId)) selectedEdgeId = null;
    editingNodeId = null;
    rebuildScene();
    updateSelectionUI();
    scheduleSave();
  }

  function undo() {
    if (undoStack.length === 0) return;
    redoStack.push(snapshotMap());
    const prev = undoStack.pop();
    restoreSnapshot(prev);
    updateHistoryButtons();
  }

  function redo() {
    if (redoStack.length === 0) return;
    undoStack.push(snapshotMap());
    const next = redoStack.pop();
    restoreSnapshot(next);
    updateHistoryButtons();
  }

  function updateHistoryButtons() {
    dom.undoBtn.disabled = undoStack.length === 0;
    dom.redoBtn.disabled = redoStack.length === 0;
  }

  /* ========================================================================
     Camera & Coordinate Transforms
     ======================================================================== */

  function screenToWorld(clientX, clientY) {
    const rect = dom.viewport.getBoundingClientRect();
    const cx = rect.width / 2;
    const cy = rect.height / 2;
    const { x, y, zoom } = currentMap.camera;
    return {
      x: (clientX - rect.left - cx - x) / zoom,
      y: (clientY - rect.top - cy - y) / zoom
    };
  }

  function updateCameraTransform() {
    const rect = dom.viewport.getBoundingClientRect();
    const cx = rect.width / 2;
    const cy = rect.height / 2;
    const { x, y, zoom } = currentMap.camera;

    const tx = cx + x;
    const ty = cy + y;
    dom.world.style.transform = `translate3d(${tx.toFixed(2)}px, ${ty.toFixed(2)}px, 0) scale(${zoom.toFixed(4)})`;

    // Subtle parallax / sync of underlying dot grid
    const gridSize = 28 * zoom;
    dom.backdrop.style.backgroundSize = `100% 100%, ${gridSize.toFixed(2)}px ${gridSize.toFixed(2)}px`;
    dom.backdrop.style.backgroundPosition = `0 0, ${tx.toFixed(2)}px ${ty.toFixed(2)}px`;

    dom.zoomResetBtn.textContent = `${Math.round(zoom * 100)}%`;
  }

  function zoomAtPoint(newZoom, clientX, clientY) {
    const clamped = Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, newZoom));
    const rect = dom.viewport.getBoundingClientRect();
    const cx = rect.width / 2;
    const cy = rect.height / 2;
    const px = clientX - rect.left - cx;
    const py = clientY - rect.top - cy;

    const oldZoom = currentMap.camera.zoom;
    const wx = (px - currentMap.camera.x) / oldZoom;
    const wy = (py - currentMap.camera.y) / oldZoom;

    currentMap.camera.zoom = clamped;
    currentMap.camera.x = px - wx * clamped;
    currentMap.camera.y = py - wy * clamped;

    updateCameraTransform();
    scheduleSave();
  }

  function centerAndFitMap() {
    if (currentMap.nodes.length === 0) {
      currentMap.camera = { x: 0, y: 0, zoom: 1 };
      updateCameraTransform();
      return;
    }

    let minX = Infinity;
    let minY = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;

    for (const n of currentMap.nodes) {
      const rec = nodeEls.get(n.id);
      const hw = (rec ? rec.width : 150) / 2;
      const hh = (rec ? rec.height : 56) / 2;
      minX = Math.min(minX, n.x - hw);
      maxX = Math.max(maxX, n.x + hw);
      minY = Math.min(minY, n.y - hh);
      maxY = Math.max(maxY, n.y + hh);
    }

    const rect = dom.viewport.getBoundingClientRect();
    const pad = 120;
    const contentW = Math.max(200, maxX - minX + pad * 2);
    const contentH = Math.max(200, maxY - minY + pad * 2);

    const fitZoom = Math.min(1, rect.width / contentW, rect.height / contentH);
    const zoom = Math.max(MIN_ZOOM, Math.min(1, fitZoom));
    const midX = (minX + maxX) / 2;
    const midY = (minY + maxY) / 2;

    currentMap.camera.zoom = zoom;
    currentMap.camera.x = -midX * zoom;
    currentMap.camera.y = -midY * zoom;
    updateCameraTransform();
    scheduleSave();
  }

  /* ========================================================================
     Scene Rendering (Squiggly Cards & Branches)
     ======================================================================== */

  function getNode(id) {
    return currentMap.nodes.find((n) => n.id === id) || null;
  }

  function getEdge(id) {
    return currentMap.edges.find((e) => e.id === id) || null;
  }

  function updateNodeSquiggleGeometry(node, record) {
    const w = Math.max(80, record.width);
    const h = Math.max(36, record.height);
    const wobble = node.isRoot ? 1.65 : 1.38;
    record.svgEl.setAttribute("viewBox", `0 0 ${w + 12} ${h + 12}`);
    record.fillPath.setAttribute("d", generateSquiggleCardPath(w, h, node.seed, wobble, 6));
    record.whisperPath.setAttribute(
      "d",
      generateSquiggleCardPath(w, h, node.seed + 7919, wobble * 1.35, 6)
    );
  }

  function positionNodeElement(node, record) {
    const left = node.x - record.width / 2;
    const top = node.y - record.height / 2;
    record.rootEl.style.transform = `translate3d(${left.toFixed(1)}px, ${top.toFixed(1)}px, 0)`;
  }

  function createNodeElement(node) {
    const rootEl = document.createElement("div");
    rootEl.className = "squiggle-node" + (node.isRoot ? " is-root" : "");
    rootEl.dataset.id = node.id;
    rootEl.dataset.color = node.color || "paper";

    const svgEl = document.createElementNS(SVG_NS, "svg");
    svgEl.setAttribute("class", "node-svg");
    svgEl.setAttribute("aria-hidden", "true");

    const whisperPath = document.createElementNS(SVG_NS, "path");
    whisperPath.setAttribute("class", "node-shape-whisper");

    const fillPath = document.createElementNS(SVG_NS, "path");
    fillPath.setAttribute("class", "node-shape-fill");

    svgEl.appendChild(whisperPath);
    svgEl.appendChild(fillPath);

    const contentEl = document.createElement("div");
    contentEl.className = "node-content";
    contentEl.dataset.placeholder = "a quiet thought…";
    contentEl.textContent = node.text;

    const haloEl = document.createElement("button");
    haloEl.type = "button";
    haloEl.className = "connect-halo";
    haloEl.title = "Click to branch · Drag to connect";
    haloEl.setAttribute("aria-label", "Branch or connect thought");
    haloEl.textContent = "+";

    rootEl.appendChild(svgEl);
    rootEl.appendChild(contentEl);
    rootEl.appendChild(haloEl);
    dom.nodesLayer.appendChild(rootEl);

    const record = {
      rootEl,
      svgEl,
      fillPath,
      whisperPath,
      contentEl,
      haloEl,
      width: rootEl.offsetWidth || 140,
      height: rootEl.offsetHeight || 52
    };

    nodeEls.set(node.id, record);
    updateNodeSquiggleGeometry(node, record);
    positionNodeElement(node, record);
    resizeObserver.observe(rootEl);

    // Events on content editing
    contentEl.addEventListener("input", () => {
      node.text = contentEl.innerText.replace(/\n$/, "");
      scheduleSave();
    });

    contentEl.addEventListener("keydown", (ev) => {
      if (ev.key === "Escape") {
        ev.preventDefault();
        stopEditing();
      } else if (ev.key === "Enter" && !ev.shiftKey) {
        ev.preventDefault();
        stopEditing();
      } else if (ev.key === "Tab") {
        ev.preventDefault();
        stopEditing();
        spawnChildThought(node.id);
      }
    });

    contentEl.addEventListener("blur", () => {
      if (editingNodeId === node.id) {
        stopEditing();
      }
    });

    return record;
  }

  function renderEdge(edge) {
    const fromNode = getNode(edge.from);
    const toNode = getNode(edge.to);
    if (!fromNode || !toNode) return;

    const fromRec = nodeEls.get(edge.from);
    const toRec = nodeEls.get(edge.to);
    const fw = fromRec ? fromRec.width : 140;
    const fh = fromRec ? fromRec.height : 52;
    const tw = toRec ? toRec.width : 140;
    const th = toRec ? toRec.height : 52;

    const p1 = getCardAnchor(fromNode.x, fromNode.y, fw, fh, toNode.x, toNode.y, 3);
    const p2 = getCardAnchor(toNode.x, toNode.y, tw, th, fromNode.x, fromNode.y, 3);
    const d = generateSquiggleBranchPath(p1, p2, edge.seed || 101);

    let rec = edgeEls.get(edge.id);
    if (!rec) {
      const groupEl = document.createElementNS(SVG_NS, "g");
      groupEl.setAttribute("class", "edge-group");
      groupEl.dataset.id = edge.id;

      const hitPath = document.createElementNS(SVG_NS, "path");
      hitPath.setAttribute("class", "edge-hit");

      const visPath = document.createElementNS(SVG_NS, "path");
      visPath.setAttribute("class", "edge-path");

      groupEl.appendChild(hitPath);
      groupEl.appendChild(visPath);
      dom.edgesGroup.appendChild(groupEl);

      groupEl.addEventListener("pointerdown", (ev) => {
        ev.stopPropagation();
        stopEditing();
        selectEdge(edge.id);
      });

      rec = { groupEl, hitPath, visPath };
      edgeEls.set(edge.id, rec);
    }

    rec.hitPath.setAttribute("d", d);
    rec.visPath.setAttribute("d", d);
    rec.groupEl.classList.toggle("selected", selectedEdgeId === edge.id);
  }

  function renderAllEdges() {
    const validIds = new Set(currentMap.edges.map((e) => e.id));
    for (const [id, rec] of edgeEls.entries()) {
      if (!validIds.has(id)) {
        rec.groupEl.remove();
        edgeEls.delete(id);
      }
    }
    for (const edge of currentMap.edges) {
      renderEdge(edge);
    }
  }

  function rebuildScene() {
    for (const rec of nodeEls.values()) {
      resizeObserver.unobserve(rec.rootEl);
      rec.rootEl.remove();
    }
    nodeEls.clear();

    for (const rec of edgeEls.values()) {
      rec.groupEl.remove();
    }
    edgeEls.clear();

    for (const node of currentMap.nodes) {
      createNodeElement(node);
    }
    renderAllEdges();
    updateCameraTransform();
  }

  /* ========================================================================
     Selection, Editing & Thought Creation
     ======================================================================== */

  function selectNode(nodeId) {
    selectedNodeId = nodeId;
    selectedEdgeId = null;
    updateSelectionUI();
  }

  function selectEdge(edgeId) {
    selectedEdgeId = edgeId;
    selectedNodeId = null;
    updateSelectionUI();
  }

  function clearSelection() {
    selectedNodeId = null;
    selectedEdgeId = null;
    updateSelectionUI();
  }

  function updateSelectionUI() {
    for (const [id, rec] of nodeEls.entries()) {
      rec.rootEl.classList.toggle("selected", id === selectedNodeId);
    }
    for (const [id, rec] of edgeEls.entries()) {
      rec.groupEl.classList.toggle("selected", id === selectedEdgeId);
    }

    const selNode = selectedNodeId ? getNode(selectedNodeId) : null;
    if (selNode) {
      dom.nodeToolbar.classList.remove("hidden");
      dom.nodeToolbar.querySelectorAll(".swatch").forEach((btn) => {
        btn.classList.toggle("active", btn.dataset.color === (selNode.color || "paper"));
      });
    } else {
      dom.nodeToolbar.classList.add("hidden");
    }
  }

  function startEditing(nodeId, selectAll = false) {
    const node = getNode(nodeId);
    const rec = nodeEls.get(nodeId);
    if (!node || !rec) return;

    pushHistory();
    selectNode(nodeId);
    editingNodeId = nodeId;
    rec.rootEl.classList.add("editing");
    rec.contentEl.contentEditable = "plaintext-only";
    // Fallback for browsers without plaintext-only support
    if (rec.contentEl.contentEditable !== "plaintext-only") {
      rec.contentEl.contentEditable = "true";
    }
    rec.contentEl.focus();

    const sel = window.getSelection();
    const range = document.createRange();
    range.selectNodeContents(rec.contentEl);
    if (!selectAll) {
      range.collapse(false);
    }
    sel.removeAllRanges();
    sel.addRange(range);
  }

  function stopEditing() {
    if (!editingNodeId) return;
    const node = getNode(editingNodeId);
    const rec = nodeEls.get(editingNodeId);
    editingNodeId = null;

    if (rec) {
      rec.rootEl.classList.remove("editing");
      rec.contentEl.contentEditable = "false";
      if (node) {
        node.text = rec.contentEl.innerText.trim();
        rec.contentEl.textContent = node.text;
        updateNodeSquiggleGeometry(node, rec);
        positionNodeElement(node, rec);
        renderAllEdges();
      }
    }
    window.getSelection()?.removeAllRanges();
    scheduleSave();
  }

  /**
   * Finds an open, balanced position around `parent` to place a new child branch.
   */
  function findBalancedChildSpot(parent) {
    const parentEdges = currentMap.edges.filter(
      (e) => e.from === parent.id || e.to === parent.id
    );
    const incomingEdge = currentMap.edges.find((e) => e.to === parent.id);
    const grandParent = incomingEdge ? getNode(incomingEdge.from) : null;

    let baseAngle = 0;
    if (grandParent) {
      baseAngle = Math.atan2(parent.y - grandParent.y, parent.x - grandParent.x);
    } else {
      // Alternate right and left sides for root children
      const rightCount = currentMap.edges
        .filter((e) => e.from === parent.id)
        .map((e) => getNode(e.to))
        .filter((n) => n && n.x >= parent.x).length;
      const leftCount = currentMap.edges
        .filter((e) => e.from === parent.id)
        .map((e) => getNode(e.to))
        .filter((n) => n && n.x < parent.x).length;
      baseAngle = rightCount <= leftCount ? 0 : Math.PI;
    }

    const candidates = [0, 0.42, -0.42, 0.82, -0.82, 1.18, -1.18, Math.PI];
    const dist = 235;

    for (const offset of candidates) {
      const angle = baseAngle + offset;
      const cx = parent.x + Math.cos(angle) * dist;
      const cy = parent.y + Math.sin(angle) * (dist * 0.72);
      const collision = currentMap.nodes.some(
        (other) => Math.abs(other.x - cx) < 155 && Math.abs(other.y - cy) < 68
      );
      if (!collision) {
        return { x: Math.round(cx), y: Math.round(cy) };
      }
    }

    const fallbackOffset = (parentEdges.length + 1) * 0.48;
    return {
      x: Math.round(parent.x + Math.cos(baseAngle + fallbackOffset) * (dist + 25)),
      y: Math.round(parent.y + Math.sin(baseAngle + fallbackOffset) * (dist * 0.8))
    };
  }

  function addThought({ x, y, text = "", color = "paper", isRoot = false, connectFromId = null }) {
    pushHistory();
    const node = {
      id: uid("n"),
      x: Math.round(x),
      y: Math.round(y),
      text,
      color,
      seed: randomSeed(),
      isRoot
    };
    currentMap.nodes.push(node);
    createNodeElement(node);

    if (connectFromId && getNode(connectFromId)) {
      currentMap.edges.push({
        id: uid("e"),
        from: connectFromId,
        to: node.id,
        seed: randomSeed()
      });
      renderAllEdges();
    }

    scheduleSave();
    startEditing(node.id, true);
    return node;
  }

  function spawnChildThought(parentId) {
    const parent = getNode(parentId);
    if (!parent) return;
    const spot = findBalancedChildSpot(parent);
    const inheritedColor = parent.isRoot ? "paper" : parent.color || "paper";
    addThought({
      x: spot.x,
      y: spot.y,
      text: "",
      color: inheritedColor,
      connectFromId: parent.id
    });
  }

  function spawnSiblingThought(nodeId) {
    const node = getNode(nodeId);
    if (!node) return;
    const parentEdge = currentMap.edges.find((e) => e.to === node.id);
    if (parentEdge) {
      spawnChildThought(parentEdge.from);
    } else {
      // Root / free thought -> spawn a child thought
      spawnChildThought(node.id);
    }
  }

  function deleteSelection() {
    if (selectedEdgeId) {
      pushHistory();
      currentMap.edges = currentMap.edges.filter((e) => e.id !== selectedEdgeId);
      selectedEdgeId = null;
      renderAllEdges();
      updateSelectionUI();
      scheduleSave();
      return;
    }

    if (selectedNodeId) {
      const node = getNode(selectedNodeId);
      if (!node) return;
      // Keep at least one thought or allow empty canvas (double-click anytime to add)
      pushHistory();
      const rec = nodeEls.get(node.id);
      if (rec) {
        resizeObserver.unobserve(rec.rootEl);
        rec.rootEl.remove();
        nodeEls.delete(node.id);
      }
      const parentEdge = currentMap.edges.find((e) => e.to === node.id);
      currentMap.nodes = currentMap.nodes.filter((n) => n.id !== node.id);
      currentMap.edges = currentMap.edges.filter(
        (e) => e.from !== node.id && e.to !== node.id
      );
      selectedNodeId = parentEdge ? parentEdge.from : null;
      renderAllEdges();
      updateSelectionUI();
      scheduleSave();
    }
  }

  function getDescendants(rootNodeId) {
    const visited = new Set([rootNodeId]);
    const queue = [rootNodeId];
    while (queue.length > 0) {
      const curr = queue.shift();
      for (const edge of currentMap.edges) {
        if (edge.from === curr && !visited.has(edge.to)) {
          visited.add(edge.to);
          queue.push(edge.to);
        }
      }
    }
    visited.delete(rootNodeId);
    return Array.from(visited);
  }

  /* ========================================================================
     Pointer Interactions (Pan, Drag Floating Cards, Drag Halo to Connect)
     ======================================================================== */

  dom.viewport.addEventListener("pointerdown", (ev) => {
    closePopovers();
    if (ev.button !== 0 && ev.button !== 1) return;

    const haloBtn = ev.target.closest(".connect-halo");
    const nodeCard = ev.target.closest(".squiggle-node");

    // 1. Halo connection drag or click
    if (haloBtn && nodeCard) {
      ev.preventDefault();
      ev.stopPropagation();
      stopEditing();
      const fromId = nodeCard.dataset.id;
      selectNode(fromId);

      interaction = {
        type: "connect",
        pointerId: ev.pointerId,
        fromId,
        startX: ev.clientX,
        startY: ev.clientY,
        moved: false,
        hoverTargetId: null
      };
      dom.viewport.setPointerCapture(ev.pointerId);
      return;
    }

    // 2. Node card click / drag (unless actively clicking inside an already-editing text box)
    if (nodeCard && !spacePressed && ev.button === 0) {
      const nodeId = nodeCard.dataset.id;
      if (editingNodeId === nodeId) {
        return; // Allow normal text cursor placement
      }
      ev.preventDefault();
      stopEditing();
      selectNode(nodeId);

      const node = getNode(nodeId);
      if (!node) return;

      // Shift+Drag moves entire branch subtree together
      const movingIds = ev.shiftKey ? [nodeId, ...getDescendants(nodeId)] : [nodeId];
      const initialPositions = new Map();
      for (const id of movingIds) {
        const n = getNode(id);
        if (n) initialPositions.set(id, { x: n.x, y: n.y });
      }

      interaction = {
        type: "drag-node",
        pointerId: ev.pointerId,
        nodeId,
        movingIds,
        initialPositions,
        startX: ev.clientX,
        startY: ev.clientY,
        moved: false
      };
      dom.viewport.setPointerCapture(ev.pointerId);
      return;
    }

    // 3. Empty canvas pan
    stopEditing();
    clearSelection();
    interaction = {
      type: "pan",
      pointerId: ev.pointerId,
      startX: ev.clientX,
      startY: ev.clientY,
      camStartX: currentMap.camera.x,
      camStartY: currentMap.camera.y
    };
    dom.viewport.classList.add("panning");
    dom.viewport.setPointerCapture(ev.pointerId);
  });

  dom.viewport.addEventListener("pointermove", (ev) => {
    if (!interaction || interaction.pointerId !== ev.pointerId) return;

    if (interaction.type === "pan") {
      currentMap.camera.x = interaction.camStartX + (ev.clientX - interaction.startX);
      currentMap.camera.y = interaction.camStartY + (ev.clientY - interaction.startY);
      updateCameraTransform();
      return;
    }

    if (interaction.type === "drag-node") {
      const dxScreen = ev.clientX - interaction.startX;
      const dyScreen = ev.clientY - interaction.startY;
      if (!interaction.moved && Math.hypot(dxScreen, dyScreen) > 3) {
        interaction.moved = true;
        pushHistory();
        for (const id of interaction.movingIds) {
          nodeEls.get(id)?.rootEl.classList.add("dragging");
        }
      }
      if (interaction.moved) {
        const zoom = currentMap.camera.zoom;
        const dx = dxScreen / zoom;
        const dy = dyScreen / zoom;
        for (const id of interaction.movingIds) {
          const n = getNode(id);
          const rec = nodeEls.get(id);
          const init = interaction.initialPositions.get(id);
          if (n && rec && init) {
            n.x = Math.round(init.x + dx);
            n.y = Math.round(init.y + dy);
            positionNodeElement(n, rec);
          }
        }
        renderAllEdges();
      }
      return;
    }

    if (interaction.type === "connect") {
      const dist = Math.hypot(ev.clientX - interaction.startX, ev.clientY - interaction.startY);
      if (dist > 5) interaction.moved = true;

      const fromNode = getNode(interaction.fromId);
      const fromRec = nodeEls.get(interaction.fromId);
      if (!fromNode || !fromRec) return;

      const worldPt = screenToWorld(ev.clientX, ev.clientY);
      const p1 = getCardAnchor(
        fromNode.x,
        fromNode.y,
        fromRec.width,
        fromRec.height,
        worldPt.x,
        worldPt.y,
        3
      );
      dom.draftEdge.setAttribute("d", generateSquiggleBranchPath(p1, worldPt, 777));

      // Hit-test target thought box
      let targetId = null;
      for (const n of currentMap.nodes) {
        if (n.id === interaction.fromId) continue;
        const rec = nodeEls.get(n.id);
        const hw = (rec ? rec.width : 140) / 2 + 8;
        const hh = (rec ? rec.height : 52) / 2 + 8;
        if (Math.abs(worldPt.x - n.x) <= hw && Math.abs(worldPt.y - n.y) <= hh) {
          targetId = n.id;
          break;
        }
      }

      if (interaction.hoverTargetId !== targetId) {
        if (interaction.hoverTargetId) {
          nodeEls.get(interaction.hoverTargetId)?.rootEl.classList.remove("drop-target");
        }
        interaction.hoverTargetId = targetId;
        if (targetId) {
          nodeEls.get(targetId)?.rootEl.classList.add("drop-target");
        }
      }
    }
  });

  function finishPointerInteraction(ev) {
    if (!interaction || interaction.pointerId !== ev.pointerId) return;
    const active = interaction;
    interaction = null;

    if (active.type === "pan") {
      dom.viewport.classList.remove("panning");
      scheduleSave();
      return;
    }

    if (active.type === "drag-node") {
      for (const id of active.movingIds) {
        nodeEls.get(id)?.rootEl.classList.remove("dragging");
      }
      if (active.moved) {
        scheduleSave();
      }
      return;
    }

    if (active.type === "connect") {
      dom.draftEdge.setAttribute("d", "");
      if (active.hoverTargetId) {
        nodeEls.get(active.hoverTargetId)?.rootEl.classList.remove("drop-target");
      }

      if (!active.moved) {
        // Simple click on `+` halo spawns a balanced child branch
        spawnChildThought(active.fromId);
      } else if (active.hoverTargetId) {
        // Connect to existing thought if not already connected
        const exists = currentMap.edges.some(
          (e) =>
            (e.from === active.fromId && e.to === active.hoverTargetId) ||
            (e.from === active.hoverTargetId && e.to === active.fromId)
        );
        if (!exists) {
          pushHistory();
          currentMap.edges.push({
            id: uid("e"),
            from: active.fromId,
            to: active.hoverTargetId,
            seed: randomSeed()
          });
          renderAllEdges();
          scheduleSave();
        }
      } else {
        // Released on open canvas -> create connected thought right there
        const worldPt = screenToWorld(ev.clientX, ev.clientY);
        const parent = getNode(active.fromId);
        addThought({
          x: worldPt.x,
          y: worldPt.y,
          text: "",
          color: parent && !parent.isRoot ? parent.color : "paper",
          connectFromId: active.fromId
        });
      }
    }
  }

  dom.viewport.addEventListener("pointerup", finishPointerInteraction);
  dom.viewport.addEventListener("pointercancel", finishPointerInteraction);

  // Double-click node to edit, or double-click open canvas to float a new thought
  dom.viewport.addEventListener("dblclick", (ev) => {
    if (ev.target.closest(".connect-halo")) return;
    const nodeCard = ev.target.closest(".squiggle-node");
    if (nodeCard) {
      ev.preventDefault();
      startEditing(nodeCard.dataset.id, false);
      return;
    }
    const worldPt = screenToWorld(ev.clientX, ev.clientY);
    addThought({
      x: worldPt.x,
      y: worldPt.y,
      text: "",
      color: "paper",
      isRoot: currentMap.nodes.length === 0
    });
  });

  // Smooth Trackpad Pan & Pinch-to-Zoom / Wheel Zoom
  dom.viewport.addEventListener(
    "wheel",
    (ev) => {
      ev.preventDefault();
      if (ev.ctrlKey || ev.metaKey) {
        const factor = Math.exp(-ev.deltaY * 0.008);
        zoomAtPoint(currentMap.camera.zoom * factor, ev.clientX, ev.clientY);
      } else {
        currentMap.camera.x -= ev.deltaX;
        currentMap.camera.y -= ev.deltaY;
        updateCameraTransform();
        scheduleSave();
      }
    },
    { passive: false }
  );

  /* ========================================================================
     Keyboard Shortcuts (Mindmapping Flow)
     ======================================================================== */

  window.addEventListener("keydown", (ev) => {
    if (ev.code === "Space" && !editingNodeId && document.activeElement === document.body) {
      spacePressed = true;
    }

    const activeTag = document.activeElement?.tagName;
    if (editingNodeId || activeTag === "INPUT" || activeTag === "TEXTAREA") {
      return;
    }

    // Undo / Redo
    if ((ev.metaKey || ev.ctrlKey) && ev.key.toLowerCase() === "z") {
      ev.preventDefault();
      if (ev.shiftKey) {
        redo();
      } else {
        undo();
      }
      return;
    }

    if (selectedNodeId) {
      if (ev.key === "Tab") {
        ev.preventDefault();
        spawnChildThought(selectedNodeId);
        return;
      }
      if (ev.key === "Enter") {
        ev.preventDefault();
        spawnSiblingThought(selectedNodeId);
        return;
      }
      if (ev.key === "F2" || (ev.key === "e" && !ev.metaKey && !ev.ctrlKey)) {
        ev.preventDefault();
        startEditing(selectedNodeId, false);
        return;
      }
    }

    if (ev.key === "Backspace" || ev.key === "Delete") {
      if (selectedNodeId || selectedEdgeId) {
        ev.preventDefault();
        deleteSelection();
      }
      return;
    }

    if (ev.key === "Escape") {
      closePopovers();
      clearSelection();
    }
  });

  window.addEventListener("keyup", (ev) => {
    if (ev.code === "Space") {
      spacePressed = false;
    }
  });

  window.addEventListener("resize", () => {
    updateCameraTransform();
  });

  /* ========================================================================
     HUD Controls, Saved Browser Maps & Theme
     ======================================================================== */

  function applyTheme(theme) {
    store.theme = theme;
    document.documentElement.setAttribute("data-theme", theme);
    scheduleSave();
  }

  dom.themeBtn.addEventListener("click", () => {
    applyTheme(store.theme === "washi" ? "sumi" : "washi");
  });

  dom.undoBtn.addEventListener("click", undo);
  dom.redoBtn.addEventListener("click", redo);

  dom.zoomInBtn.addEventListener("click", () => {
    const rect = dom.viewport.getBoundingClientRect();
    zoomAtPoint(currentMap.camera.zoom * 1.2, rect.width / 2, rect.height / 2);
  });

  dom.zoomOutBtn.addEventListener("click", () => {
    const rect = dom.viewport.getBoundingClientRect();
    zoomAtPoint(currentMap.camera.zoom / 1.2, rect.width / 2, rect.height / 2);
  });

  dom.zoomResetBtn.addEventListener("click", () => {
    centerAndFitMap();
  });

  // Node Context Toolbar
  dom.nodeToolbar.querySelectorAll(".swatch").forEach((swatch) => {
    swatch.addEventListener("click", () => {
      if (!selectedNodeId) return;
      const node = getNode(selectedNodeId);
      const rec = nodeEls.get(selectedNodeId);
      if (!node || !rec) return;
      pushHistory();
      node.color = swatch.dataset.color;
      rec.rootEl.dataset.color = node.color;
      updateSelectionUI();
      scheduleSave();
    });
  });

  dom.addChildBtn.addEventListener("click", () => {
    if (selectedNodeId) spawnChildThought(selectedNodeId);
  });

  dom.deleteNodeBtn.addEventListener("click", () => {
    deleteSelection();
  });

  // Map Title Input
  dom.mapTitleInput.addEventListener("input", () => {
    currentMap.title = dom.mapTitleInput.value.trim() || "Untitled Mind";
    scheduleSave();
  });

  dom.mapTitleInput.addEventListener("keydown", (ev) => {
    if (ev.key === "Enter") {
      dom.mapTitleInput.blur();
    }
  });

  // Popovers Management
  function closePopovers() {
    dom.mapsPopover.classList.add("hidden");
    dom.exportPopover.classList.add("hidden");
    dom.mapsMenuBtn.setAttribute("aria-expanded", "false");
    dom.exportMenuBtn.setAttribute("aria-expanded", "false");
  }

  document.addEventListener("pointerdown", (ev) => {
    if (
      !ev.target.closest("#maps-popover") &&
      !ev.target.closest("#maps-menu-btn") &&
      !ev.target.closest("#export-popover") &&
      !ev.target.closest("#export-menu-btn")
    ) {
      closePopovers();
    }
  });

  dom.mapsMenuBtn.addEventListener("click", (ev) => {
    ev.stopPropagation();
    const willOpen = dom.mapsPopover.classList.contains("hidden");
    closePopovers();
    if (willOpen) {
      renderMapsList();
      dom.mapsPopover.classList.remove("hidden");
      dom.mapsMenuBtn.setAttribute("aria-expanded", "true");
    }
  });

  dom.exportMenuBtn.addEventListener("click", (ev) => {
    ev.stopPropagation();
    const willOpen = dom.exportPopover.classList.contains("hidden");
    closePopovers();
    if (willOpen) {
      dom.exportPopover.classList.remove("hidden");
      dom.exportMenuBtn.setAttribute("aria-expanded", "true");
    }
  });

  function formatRelativeTime(ts) {
    const diffSec = Math.max(0, Math.floor((Date.now() - (ts || Date.now())) / 1000));
    if (diffSec < 45) return "just now";
    if (diffSec < 3600) return `${Math.floor(diffSec / 60)}m ago`;
    if (diffSec < 86400) return `${Math.floor(diffSec / 3600)}h ago`;
    return `${Math.floor(diffSec / 86400)}d ago`;
  }

  function switchMap(mapId) {
    if (!store.maps[mapId]) return;
    stopEditing();
    store.activeMapId = mapId;
    currentMap = store.maps[mapId];
    selectedNodeId = null;
    selectedEdgeId = null;
    undoStack = [];
    redoStack = [];
    updateHistoryButtons();
    dom.mapTitleInput.value = currentMap.title;
    rebuildScene();
    updateSelectionUI();
    scheduleSave();
  }

  function renderMapsList() {
    dom.mapsList.innerHTML = "";
    const sorted = Object.values(store.maps).sort(
      (a, b) => (b.updatedAt || 0) - (a.updatedAt || 0)
    );
    const totalMaps = sorted.length;

    for (const m of sorted) {
      const li = document.createElement("li");
      li.className = "map-item" + (m.id === currentMap.id ? " active" : "");

      const info = document.createElement("div");
      info.className = "map-item-info";

      const titleSpan = document.createElement("span");
      titleSpan.className = "map-item-title";
      titleSpan.textContent = m.title || "Untitled Mind";

      const metaSpan = document.createElement("span");
      metaSpan.className = "map-item-meta";
      metaSpan.textContent = `${m.nodes.length} thought${m.nodes.length === 1 ? "" : "s"} · ${formatRelativeTime(m.updatedAt)}`;

      info.appendChild(titleSpan);
      info.appendChild(metaSpan);
      li.appendChild(info);

      if (totalMaps > 1) {
        const delBtn = document.createElement("button");
        delBtn.className = "map-delete-btn";
        delBtn.title = "Delete map from browser";
        delBtn.textContent = "×";
        delBtn.addEventListener("click", (ev) => {
          ev.stopPropagation();
          delete store.maps[m.id];
          if (currentMap.id === m.id) {
            const nextId = Object.keys(store.maps)[0];
            switchMap(nextId);
          } else {
            scheduleSave();
          }
          renderMapsList();
        });
        li.appendChild(delBtn);
      }

      li.addEventListener("click", () => {
        switchMap(m.id);
        closePopovers();
      });

      dom.mapsList.appendChild(li);
    }
  }

  dom.newMapBtn.addEventListener("click", () => {
    const fresh = createBlankMap("Untitled Mind");
    store.maps[fresh.id] = fresh;
    switchMap(fresh.id);
    closePopovers();
    const root = currentMap.nodes[0];
    if (root) {
      setTimeout(() => startEditing(root.id, true), 40);
    }
  });

  /* ========================================================================
     Export & Import (.canvas JSON Canvas 1.0, .svg Vector, .md Outline)
     ======================================================================== */

  function showToast(message) {
    const existing = document.querySelector(".zen-toast");
    if (existing) existing.remove();
    const el = document.createElement("div");
    el.className = "zen-toast";
    el.textContent = message;
    document.body.appendChild(el);
    setTimeout(() => el.remove(), 2500);
  }

  function slugify(title) {
    return (
      (title || "squigglemap")
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-+|-+$/g, "") || "squigglemap"
    );
  }

  function triggerDownload(filename, content, mimeType) {
    const blob = new Blob([content], { type: mimeType });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  function determineSide(fromNode, toNode) {
    const dx = toNode.x - fromNode.x;
    const dy = toNode.y - fromNode.y;
    if (Math.abs(dx) >= Math.abs(dy) * 0.75) {
      return dx >= 0 ? ["right", "left"] : ["left", "right"];
    }
    return dy >= 0 ? ["bottom", "top"] : ["top", "bottom"];
  }

  /**
   * 1. Ideal Export Format: JSON Canvas 1.0 (.canvas)
   *    Open, human-readable spatial mindmap standard (compatible with Obsidian Canvas & SquiggleMap)
   */
  function exportJSONCanvas() {
    const canvasNodes = currentMap.nodes.map((n) => {
      const rec = nodeEls.get(n.id);
      const w = Math.round(rec ? rec.width : 160);
      const h = Math.round(rec ? rec.height : 60);
      const item = {
        id: n.id,
        type: "text",
        x: Math.round(n.x - w / 2),
        y: Math.round(n.y - h / 2),
        width: w,
        height: h,
        text: n.text || ""
      };
      const mappedColor = COLOR_MAP_TO_CANVAS[n.color || "paper"];
      if (mappedColor) item.color = mappedColor;
      return item;
    });

    const canvasEdges = currentMap.edges
      .map((e) => {
        const fromNode = getNode(e.from);
        const toNode = getNode(e.to);
        if (!fromNode || !toNode) return null;
        const [fromSide, toSide] = determineSide(fromNode, toNode);
        return {
          id: e.id,
          fromNode: e.from,
          fromSide,
          toNode: e.to,
          toSide
        };
      })
      .filter(Boolean);

    const payload = {
      nodes: canvasNodes,
      edges: canvasEdges
    };

    const filename = `${slugify(currentMap.title)}.canvas`;
    triggerDownload(filename, JSON.stringify(payload, null, 2), "application/json");
    showToast(`Exported ${filename}`);
  }

  /**
   * Import JSON Canvas (.canvas) back into SquiggleMap
   */
  dom.importFileInput.addEventListener("change", async (ev) => {
    const file = ev.target.files?.[0];
    ev.target.value = "";
    if (!file) return;

    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      if (!Array.isArray(parsed.nodes)) {
        throw new Error("Invalid .canvas file");
      }

      const incomingTargets = new Set(
        (parsed.edges || []).map((e) => e.toNode).filter(Boolean)
      );

      const importedNodes = parsed.nodes.map((cn, idx) => {
        const w = Number(cn.width) || 160;
        const h = Number(cn.height) || 60;
        const cx = (Number(cn.x) || 0) + w / 2;
        const cy = (Number(cn.y) || 0) + h / 2;
        const id = cn.id || uid("n");
        return {
          id,
          x: Math.round(cx),
          y: Math.round(cy),
          text: String(cn.text ?? cn.file ?? ""),
          color: CANVAS_COLOR_TO_TINT[String(cn.color || "")] || "paper",
          seed: randomSeed(),
          isRoot: idx === 0 && !incomingTargets.has(id)
        };
      });

      const importedEdges = (parsed.edges || [])
        .filter((ce) => ce.fromNode && ce.toNode)
        .map((ce) => ({
          id: ce.id || uid("e"),
          from: ce.fromNode,
          to: ce.toNode,
          seed: randomSeed()
        }));

      const title = file.name.replace(/\.canvas$/i, "") || "Imported Mind";
      const mapObj = {
        id: uid("map"),
        title,
        updatedAt: Date.now(),
        camera: { x: 0, y: 0, zoom: 1 },
        nodes: importedNodes,
        edges: importedEdges
      };

      store.maps[mapObj.id] = mapObj;
      switchMap(mapObj.id);
      closePopovers();
      requestAnimationFrame(() => centerAndFitMap());
      showToast(`Imported "${title}"`);
    } catch (_) {
      showToast("Could not read .canvas file");
    }
  });

  /**
   * 2. Squiggle Vector Export (.svg) — Preserves floating shadows & organic strokes
   */
  function escapeXml(str) {
    return String(str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function exportSVG() {
    const palette = TINT_HEX[store.theme] || TINT_HEX.washi;
    let minX = -220, minY = -140, maxX = 220, maxY = 140;

    if (currentMap.nodes.length > 0) {
      minX = Infinity;
      minY = Infinity;
      maxX = -Infinity;
      maxY = -Infinity;
      for (const n of currentMap.nodes) {
        const rec = nodeEls.get(n.id);
        const hw = (rec ? rec.width : 150) / 2;
        const hh = (rec ? rec.height : 56) / 2;
        minX = Math.min(minX, n.x - hw);
        maxX = Math.max(maxX, n.x + hw);
        minY = Math.min(minY, n.y - hh);
        maxY = Math.max(maxY, n.y + hh);
      }
    }

    const margin = 72;
    const vx = Math.floor(minX - margin);
    const vy = Math.floor(minY - margin);
    const vw = Math.ceil(maxX - minX + margin * 2);
    const vh = Math.ceil(maxY - minY + margin * 2);

    const edgePathsSvg = currentMap.edges
      .map((e) => {
        const fromNode = getNode(e.from);
        const toNode = getNode(e.to);
        if (!fromNode || !toNode) return "";
        const fromRec = nodeEls.get(e.from);
        const toRec = nodeEls.get(e.to);
        const p1 = getCardAnchor(
          fromNode.x,
          fromNode.y,
          fromRec ? fromRec.width : 140,
          fromRec ? fromRec.height : 52,
          toNode.x,
          toNode.y,
          3
        );
        const p2 = getCardAnchor(
          toNode.x,
          toNode.y,
          toRec ? toRec.width : 140,
          toRec ? toRec.height : 52,
          fromNode.x,
          fromNode.y,
          3
        );
        const d = generateSquiggleBranchPath(p1, p2, e.seed || 101);
        return `<path d="${d}" fill="none" stroke="${palette.edge}" stroke-width="1.8" stroke-linecap="round" opacity="0.82" />`;
      })
      .join("\n    ");

    const nodesSvg = currentMap.nodes
      .map((n) => {
        const rec = nodeEls.get(n.id);
        const w = rec ? rec.width : 150;
        const h = rec ? rec.height : 54;
        const left = n.x - w / 2 - 6;
        const top = n.y - h / 2 - 6;
        const wobble = n.isRoot ? 1.65 : 1.38;
        const mainD = generateSquiggleCardPath(w, h, n.seed, wobble, 6);
        const whisperD = generateSquiggleCardPath(w, h, n.seed + 7919, wobble * 1.35, 6);
        const tint = palette[n.color || "paper"] || palette.paper;

        const lines = (n.text || "").split("\n");
        const fontSize = n.isRoot ? 17.5 : 15.5;
        const lineHeight = fontSize * 1.45;
        const startY = (h + 12) / 2 - ((lines.length - 1) * lineHeight) / 2 + fontSize * 0.34;

        const tspans = lines
          .map(
            (line, i) =>
              `<tspan x="${((w + 12) / 2).toFixed(1)}" y="${(startY + i * lineHeight).toFixed(1)}">${escapeXml(line)}</tspan>`
          )
          .join("");

        return `<g transform="translate(${left.toFixed(1)}, ${top.toFixed(1)})" filter="url(#card-float)">
      <path d="${whisperD}" fill="none" stroke="${tint.stroke}" stroke-width="0.85" opacity="0.25" />
      <path d="${mainD}" fill="${tint.fill}" stroke="${tint.stroke}" stroke-width="${n.isRoot ? "1.95" : "1.55"}" stroke-linecap="round" stroke-linejoin="round" />
      <text fill="${palette.ink}" font-family="Georgia, 'Palatino Linotype', serif" font-size="${fontSize}" font-weight="${n.isRoot ? "500" : "400"}" text-anchor="middle">${tspans}</text>
    </g>`;
      })
      .join("\n    ");

    const svgContent = `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" viewBox="${vx} ${vy} ${vw} ${vh}" width="${vw}" height="${vh}">
  <defs>
    <filter id="card-float" x="-20%" y="-20%" width="140%" height="150%">
      <feDropShadow dx="0" dy="10" stdDeviation="10" flood-color="#262017" flood-opacity="${store.theme === "sumi" ? "0.48" : "0.09"}" />
      <feDropShadow dx="0" dy="3" stdDeviation="3" flood-color="#262017" flood-opacity="${store.theme === "sumi" ? "0.32" : "0.06"}" />
    </filter>
    <pattern id="zen-dots" width="28" height="28" patternUnits="userSpaceOnUse">
      <circle cx="14" cy="14" r="1.1" fill="${store.theme === "sumi" ? "rgba(215,207,193,0.11)" : "rgba(92,85,73,0.15)"}" />
    </pattern>
  </defs>
  <rect x="${vx}" y="${vy}" width="${vw}" height="${vh}" fill="${palette.bg}" />
  <rect x="${vx}" y="${vy}" width="${vw}" height="${vh}" fill="url(#zen-dots)" />
  <g id="branches">
    ${edgePathsSvg}
  </g>
  <g id="thoughts">
    ${nodesSvg}
  </g>
</svg>`;

    const filename = `${slugify(currentMap.title)}.svg`;
    triggerDownload(filename, svgContent, "image/svg+xml;charset=utf-8");
    showToast(`Exported ${filename}`);
  }

  /**
   * 3. Markdown Outline Export (.md)
   */
  function exportMarkdown() {
    const incomingCount = new Map(currentMap.nodes.map((n) => [n.id, 0]));
    const childrenMap = new Map(currentMap.nodes.map((n) => [n.id, []]));

    for (const e of currentMap.edges) {
      if (childrenMap.has(e.from) && incomingCount.has(e.to)) {
        childrenMap.get(e.from).push(e.to);
        incomingCount.set(e.to, (incomingCount.get(e.to) || 0) + 1);
      }
    }

    const roots = currentMap.nodes.filter((n) => (incomingCount.get(n.id) || 0) === 0);
    if (roots.length === 0 && currentMap.nodes.length > 0) {
      roots.push(currentMap.nodes[0]);
    }

    const visited = new Set();
    const lines = [`# ${currentMap.title || "Untitled Mind"}`, ""];

    function walk(nodeId, depth) {
      if (visited.has(nodeId)) return;
      visited.add(nodeId);
      const node = getNode(nodeId);
      if (!node) return;

      const indent = "  ".repeat(depth);
      const cleanText = (node.text || "(empty thought)").replace(/\n+/g, " — ");
      lines.push(`${indent}- ${cleanText}`);

      const kids = (childrenMap.get(nodeId) || [])
        .map((id) => getNode(id))
        .filter(Boolean)
        .sort((a, b) => a.y - b.y);
      for (const kid of kids) {
        walk(kid.id, depth + 1);
      }
    }

    for (const r of roots) {
      walk(r.id, 0);
    }
    // Include any disconnected cycle nodes
    for (const n of currentMap.nodes) {
      if (!visited.has(n.id)) walk(n.id, 0);
    }

    const filename = `${slugify(currentMap.title)}.md`;
    triggerDownload(filename, lines.join("\n") + "\n", "text/markdown;charset=utf-8");
    showToast(`Exported ${filename}`);
  }

  dom.exportPopover.querySelectorAll(".export-option").forEach((btn) => {
    btn.addEventListener("click", () => {
      const kind = btn.dataset.export;
      closePopovers();
      if (kind === "canvas") exportJSONCanvas();
      else if (kind === "svg") exportSVG();
      else if (kind === "md") exportMarkdown();
    });
  });

  /* ========================================================================
     Boot
     ======================================================================== */

  function init() {
    document.documentElement.setAttribute("data-theme", store.theme);
    dom.mapTitleInput.value = currentMap.title;
    rebuildScene();
    updateSelectionUI();
    updateHistoryButtons();
  }

  init();
})();
