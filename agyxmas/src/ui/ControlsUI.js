import { LIGHT_THEMES, LIGHT_PATTERNS } from '../scene/LightSystem.js';
import { ORNAMENT_CATALOG } from '../scene/OrnamentFactory.js';
import { TOPPER_OPTIONS } from '../scene/TopperFactory.js';
import { SKIRT_OPTIONS } from '../scene/SkirtAndGifts.js';

export function initControlsUI({
  lightSystem,
  ornamentManager,
  topperController,
  skirtAndGifts,
  cameraController,
}) {
  const tabContent = document.getElementById('tab-content');
  const tabBtns = Array.from(document.querySelectorAll('.tab-btn'));
  const counterEl = document.getElementById('ornament-counter');
  const bannerEl = document.getElementById('placement-banner');
  const bannerTextEl = document.getElementById('placement-banner-text');
  const exitPlacementBtn = document.getElementById('exit-placement-btn');
  const drawerEl = document.getElementById('control-drawer');
  const drawerToggleBtn = document.getElementById('drawer-toggle');

  let activeTab = 'lights';
  let ornamentCategoryFilter = 'all';

  function updateCounter(count) {
    counterEl.textContent = `${count} Ornament${count === 1 ? '' : 's'}`;
  }

  function syncPlacementBanner() {
    const mode = ornamentManager.getInteractionMode();
    if (mode === 'place') {
      const selected = ORNAMENT_CATALOG.find(
        (o) => o.id === ornamentManager.getSelectedType()
      );
      bannerEl.classList.remove('hidden', 'remove-mode');
      bannerTextEl.textContent = `Click any branch to hang ${
        selected ? selected.icon + ' ' + selected.name : 'ornament'
      } (drag to rotate)`;
    } else if (mode === 'remove') {
      bannerEl.classList.remove('hidden');
      bannerEl.classList.add('remove-mode');
      bannerTextEl.textContent =
        'Pluck mode: click any ornament on the tree to remove it';
    } else {
      bannerEl.classList.add('hidden');
    }
  }

  exitPlacementBtn.addEventListener('click', () => {
    ornamentManager.setInteractionMode('none');
    syncPlacementBanner();
    if (activeTab === 'ornaments') renderOrnamentsTab();
  });

  drawerToggleBtn.addEventListener('click', () => {
    drawerEl.classList.toggle('collapsed');
  });

  tabBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      activeTab = btn.dataset.tab;
      tabBtns.forEach((b) => b.classList.toggle('active', b === btn));
      // When leaving Ornaments tab, exit active pluck/place cursor mode cleanly
      if (activeTab !== 'ornaments' && ornamentManager.getInteractionMode() !== 'none') {
        ornamentManager.setInteractionMode('none');
        syncPlacementBanner();
      }
      renderActiveTab();
    });
  });

  // =========================================================================
  // TAB 1: LIGHTS
  // =========================================================================
  function renderLightsTab() {
    const state = lightSystem.getState();
    tabContent.innerHTML = `
      <div>
        <div class="section-label">Light Strand Color</div>
        <div class="swatch-grid">
          ${LIGHT_THEMES.map(
            (t) => `
            <button class="swatch-card ${state.theme === t.id ? 'active' : ''}" data-theme="${t.id}">
              <span class="swatch-dot" style="background: ${t.swatch}"></span>
              <span>${t.name}</span>
            </button>
          `
          ).join('')}
        </div>
      </div>

      <div>
        <div class="section-label">Flash &amp; Twinkle Pattern</div>
        <div class="chip-grid">
          ${LIGHT_PATTERNS.map(
            (p) => `
            <button class="chip-btn ${state.pattern === p.id ? 'active' : ''}" data-pattern="${p.id}">
              ${p.name}
            </button>
          `
          ).join('')}
        </div>
      </div>

      <div class="slider-row">
        <div class="section-label">
          <span>Pattern Speed</span>
          <span id="speed-val" class="section-value">${state.speed.toFixed(1)}x</span>
        </div>
        <input id="light-speed" class="range-input" type="range" min="0.3" max="2.5" step="0.1" value="${state.speed}" />
      </div>

      <div class="slider-row">
        <div class="section-label">
          <span>Bulb Brightness &amp; Bloom</span>
          <span id="glow-val" class="section-value">${Math.round(state.glowIntensity * 100)}%</span>
        </div>
        <input id="light-glow" class="range-input" type="range" min="0.35" max="1.65" step="0.05" value="${state.glowIntensity}" />
      </div>
    `;

    tabContent.querySelectorAll('[data-theme]').forEach((btn) => {
      btn.addEventListener('click', () => {
        lightSystem.setTheme(btn.dataset.theme);
        if (lightSystem.getState().pattern === 'off') {
          lightSystem.setPattern('twinkle');
        }
        renderLightsTab();
      });
    });

    tabContent.querySelectorAll('[data-pattern]').forEach((btn) => {
      btn.addEventListener('click', () => {
        lightSystem.setPattern(btn.dataset.pattern);
        renderLightsTab();
      });
    });

    const speedInput = tabContent.querySelector('#light-speed');
    const speedVal = tabContent.querySelector('#speed-val');
    speedInput.addEventListener('input', () => {
      const v = parseFloat(speedInput.value);
      lightSystem.setSpeed(v);
      speedVal.textContent = `${v.toFixed(1)}x`;
    });

    const glowInput = tabContent.querySelector('#light-glow');
    const glowVal = tabContent.querySelector('#glow-val');
    glowInput.addEventListener('input', () => {
      const v = parseFloat(glowInput.value);
      lightSystem.setGlowIntensity(v);
      glowVal.textContent = `${Math.round(v * 100)}%`;
    });
  }

  // =========================================================================
  // TAB 2: ORNAMENTS (Traditional + Funny Souvenir, 1-by-1 + Random Scatter)
  // =========================================================================
  function renderOrnamentsTab() {
    const selectedId = ornamentManager.getSelectedType();
    const mode = ornamentManager.getInteractionMode();

    const filtered = ORNAMENT_CATALOG.filter(
      (o) =>
        ornamentCategoryFilter === 'all' ||
        o.category === ornamentCategoryFilter
    );

    tabContent.innerHTML = `
      <div>
        <div class="section-label">Select Ornament Style</div>
        <div class="filter-pills">
          <button class="filter-pill ${ornamentCategoryFilter === 'all' ? 'active' : ''}" data-cat="all">All (16)</button>
          <button class="filter-pill ${ornamentCategoryFilter === 'traditional' ? 'active' : ''}" data-cat="traditional">Traditional</button>
          <button class="filter-pill ${ornamentCategoryFilter === 'souvenir' ? 'active' : ''}" data-cat="souvenir">Funny Souvenirs</button>
        </div>
        <div class="ornament-grid">
          ${filtered
            .map(
              (o) => `
            <button class="ornament-card ${selectedId === o.id ? 'active' : ''}" data-ornament="${o.id}" title="${o.desc}">
              <span class="ornament-emoji">${o.icon}</span>
              <div class="ornament-meta">
                <div class="ornament-name">${o.name}</div>
                <div class="ornament-tag">${o.category === 'souvenir' ? 'Souvenir' : 'Classic'}</div>
              </div>
            </button>
          `
            )
            .join('')}
        </div>
      </div>

      <div class="action-stack">
        <div class="section-label">Hang One-by-One or Scatter</div>
        <button id="btn-place-mode" class="primary-action-btn ${mode === 'place' ? 'active' : ''}">
          ${
            mode === 'place'
              ? '✓ Placing on Branches (Click Tree!)'
              : '👆 Place One-by-One on Tree Branches'
          }
        </button>

        <div class="scatter-grid">
          <button id="btn-add-one" class="secondary-btn">+1 Selected Random</button>
          <button id="btn-add-five" class="secondary-btn">+5 Selected Random</button>
          <button id="btn-mix-trad" class="secondary-btn">+8 Traditional Mix</button>
          <button id="btn-mix-funny" class="secondary-btn">+8 Funny Souvenir Mix</button>
        </div>

        <div class="utility-row">
          <button id="btn-remove-mode" class="util-btn ${mode === 'remove' ? 'danger-active' : ''}">
            ${mode === 'remove' ? '✓ Plucking...' : '✂️ Pluck One'}
          </button>
          <button id="btn-undo" class="util-btn">↩ Undo</button>
          <button id="btn-clear" class="util-btn">🗑 Clear All</button>
        </div>
      </div>
    `;

    tabContent.querySelectorAll('[data-cat]').forEach((btn) => {
      btn.addEventListener('click', () => {
        ornamentCategoryFilter = btn.dataset.cat;
        renderOrnamentsTab();
      });
    });

    tabContent.querySelectorAll('[data-ornament]').forEach((card) => {
      card.addEventListener('click', () => {
        ornamentManager.setSelectedType(card.dataset.ornament);
        // Automatically enter 1-by-1 branch placement when picking an ornament so clicking the tree works right away!
        ornamentManager.setInteractionMode('place');
        syncPlacementBanner();
        renderOrnamentsTab();
      });
    });

    tabContent.querySelector('#btn-place-mode').addEventListener('click', () => {
      const next = ornamentManager.getInteractionMode() === 'place' ? 'none' : 'place';
      ornamentManager.setInteractionMode(next);
      syncPlacementBanner();
      renderOrnamentsTab();
    });

    tabContent.querySelector('#btn-add-one').addEventListener('click', () => {
      ornamentManager.addRandomOrnaments(1, null, ornamentManager.getSelectedType());
    });

    tabContent.querySelector('#btn-add-five').addEventListener('click', () => {
      ornamentManager.addRandomOrnaments(5, null, ornamentManager.getSelectedType());
    });

    tabContent.querySelector('#btn-mix-trad').addEventListener('click', () => {
      ornamentManager.addRandomOrnaments(8, 'traditional', null);
    });

    tabContent.querySelector('#btn-mix-funny').addEventListener('click', () => {
      ornamentManager.addRandomOrnaments(8, 'souvenir', null);
    });

    tabContent.querySelector('#btn-remove-mode').addEventListener('click', () => {
      const next = ornamentManager.getInteractionMode() === 'remove' ? 'none' : 'remove';
      ornamentManager.setInteractionMode(next);
      syncPlacementBanner();
      renderOrnamentsTab();
    });

    tabContent.querySelector('#btn-undo').addEventListener('click', () => {
      ornamentManager.undoLast();
    });

    tabContent.querySelector('#btn-clear').addEventListener('click', () => {
      ornamentManager.clearAll();
    });
  }

  // =========================================================================
  // TAB 3: TOPPER
  // =========================================================================
  function renderTopperTab() {
    const activeTopper = topperController.getTopper();
    tabContent.innerHTML = `
      <div>
        <div class="section-label">
          <span>Traditional Tree Toppers</span>
          <button id="focus-topper-btn" class="preset-btn" style="padding:2px 8px;border:1px solid rgba(255,255,255,0.18);">Zoom to Crown</button>
        </div>
        <div class="list-stack">
          ${TOPPER_OPTIONS.map(
            (t) => `
            <button class="wide-card ${activeTopper === t.id ? 'active' : ''}" data-topper="${t.id}">
              <span class="wide-card-icon">${t.icon}</span>
              <div>
                <div class="wide-card-title">${t.name}</div>
                <div class="wide-card-desc">${t.desc}</div>
              </div>
            </button>
          `
          ).join('')}
        </div>
      </div>
    `;

    tabContent.querySelector('#focus-topper-btn').addEventListener('click', () => {
      cameraController.applyPreset('topper');
    });

    tabContent.querySelectorAll('[data-topper]').forEach((card) => {
      card.addEventListener('click', () => {
        topperController.setTopper(card.dataset.topper);
        renderTopperTab();
      });
    });
  }

  // =========================================================================
  // TAB 4: SKIRT & GIFTS
  // =========================================================================
  function renderBaseTab() {
    const state = skirtAndGifts.getState();
    const approxInches = Math.round(state.skirtSize * 0.56);

    tabContent.innerHTML = `
      <div>
        <div class="section-label">Gifts Under the Tree</div>
        <div id="gift-toggle-card" class="toggle-card" role="switch" aria-checked="${state.showGifts}">
          <div>
            <div class="wide-card-title">🎁 Show Wrapped Gifts</div>
            <div class="wide-card-desc">Festive boxes, ribbons &amp; hatboxes around base</div>
          </div>
          <div class="toggle-switch ${state.showGifts ? 'on' : ''}">
            <div class="toggle-knob"></div>
          </div>
        </div>
      </div>

      <div class="slider-row">
        <div class="section-label">
          <span>Tree Skirt Size</span>
          <span id="skirt-size-val" class="section-value">${state.skirtSize}% (~${approxInches}&Prime;)</span>
        </div>
        <input id="skirt-size-slider" class="range-input" type="range" min="55" max="160" step="1" value="${state.skirtSize}" ${state.skirtStyle === 'none' ? 'disabled' : ''} />
      </div>

      <div>
        <div class="section-label">
          <span>Tree Skirt Style</span>
          <button id="focus-base-btn" class="preset-btn" style="padding:2px 8px;border:1px solid rgba(255,255,255,0.18);">View Base</button>
        </div>
        <div class="list-stack">
          ${SKIRT_OPTIONS.map(
            (s) => `
            <button class="wide-card ${state.skirtStyle === s.id ? 'active' : ''}" data-skirt="${s.id}">
              <span class="wide-card-swatch" style="background: ${s.swatch}"></span>
              <div>
                <div class="wide-card-title">${s.name}</div>
                <div class="wide-card-desc">${s.desc}</div>
              </div>
            </button>
          `
          ).join('')}
        </div>
      </div>
    `;

    tabContent.querySelector('#gift-toggle-card').addEventListener('click', () => {
      skirtAndGifts.setGiftsVisible(!state.showGifts);
      renderBaseTab();
    });

    const sizeSlider = tabContent.querySelector('#skirt-size-slider');
    const sizeVal = tabContent.querySelector('#skirt-size-val');
    sizeSlider.addEventListener('input', () => {
      const val = parseInt(sizeSlider.value, 10);
      skirtAndGifts.setSkirtSize(val);
      sizeVal.textContent = `${val}% (~${Math.round(val * 0.56)}")`;
    });

    tabContent.querySelector('#focus-base-btn').addEventListener('click', () => {
      cameraController.applyPreset('base');
    });

    tabContent.querySelectorAll('[data-skirt]').forEach((card) => {
      card.addEventListener('click', () => {
        skirtAndGifts.setSkirtStyle(card.dataset.skirt);
        renderBaseTab();
      });
    });
  }

  function renderActiveTab() {
    if (activeTab === 'lights') renderLightsTab();
    else if (activeTab === 'ornaments') renderOrnamentsTab();
    else if (activeTab === 'topper') renderTopperTab();
    else if (activeTab === 'base') renderBaseTab();
  }

  // Initial render
  updateCounter(ornamentManager.getCount());
  renderActiveTab();

  return {
    updateCounter,
    syncPlacementBanner,
  };
}
