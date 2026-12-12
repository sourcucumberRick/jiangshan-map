/* ==========================================================================
   Atlas export entry point
   --------------------------------------------------------------------------
   Two jobs:

   1. `?export=1` renders a print-ready figure (no nav bar, no timeline, no
      chronicle pane) and can save it as a PNG. The same URL is what the
      headless CLI (scripts/export_figure.py) screenshots.
   2. On the normal atlas, the "Export" toolbar button opens a small dialog
      for choosing the year, layers and output size, then opens the figure in
      a new window.

   The module is deliberately dependency-free: it only uses the live atlas
   controller (window.atlasApp) and the browser's SVG/canvas APIs.
   ========================================================================== */
(function () {
  'use strict';

  const params = new URLSearchParams(location.search);
  const IS_EXPORT = params.get('export') === '1';
  const ONLY_MAIN = params.get('onlyMain') === '1';
  const HYDRO_LABELS = params.get('hydroLabels') !== '0';
  const CAPITALS = params.get('capitals') !== '0';

  const LAYER_DEFS = [
    { key: 'polities', id: 'chk-polities', en: 'Historical territory', zh: '历史疆域' },
    { key: 'prefectures', id: 'chk-prefectures', en: 'Historical regions', zh: '州道政区' },
    { key: 'settlements', id: 'chk-settlements', en: 'Ancient places', zh: '古地名' },
    { key: 'corridors', id: 'chk-corridors', en: 'Passes & routes', zh: '关河丝路' },
    { key: 'milestones', id: 'chk-milestones', en: 'Event markers', zh: '重大事件' },
    { key: 'terrain', id: 'chk-terrain', en: 'Terrain relief', zh: '山川水系' },
    { key: 'provinces', id: 'chk-provinces', en: 'Modern provinces', zh: '现代省界' },
    { key: 'provinceNames', id: 'chk-prov-names', en: 'Province names', zh: '现代省名' }
  ];
  const DEFAULT_LAYERS = ['polities', 'provinces', 'terrain'];
  const PAPER = '#f3eee4';

  const T = {
    en: {
      kicker: 'JIANGHAN ATLAS · COMPARATIVE MAP',
      titleSuffix: 'and Modern China',
      subtitle: (year) =>
        `Territorial comparison, ${year} · Historical territory over the provincial boundaries of the People's Republic of China`,
      han: (dyn, year) => `${dyn} territory, ${year}`,
      surrounding: 'Surrounding polities',
      province: 'Modern provincial boundary (PRC)',
      nation: 'Modern national boundary (PRC)',
      prefecture: 'Historical regional boundary',
      settlement: 'Ancient place',
      corridor: 'Passes, walls & routes',
      terrain: 'Terrain relief',
      milestone: 'Historical event',
      capitals: 'Capitals',
      onlyMain: 'Main polity only',
      hydroLabels: 'River names',
      annotations: 'Annotations',
      note1: 'Historical territories are schematic approximations, not surveyed borders.',
      note2: 'Base map: Jiangshan Atlas · GPL-3.0 · deanchen.me/jiangshan-map',
      note3: 'Modern provinces: DataV GeoAtlas',
      chgis: 'Historical regions: CHGIS V6 · academic, non-commercial use',
      exportBtn: 'Export',
      dialogTitle: 'Export a map figure',
      dialogSub: 'English labels · no chronicle pane',
      year: 'Year',
      yearHint: 'Negative for BCE, e.g. -108',
      layers: 'Layers',
      size: 'Output',
      title: 'Title',
      preview: 'Preview',
      download: 'Download PNG',
      cancel: 'Cancel',
      hint: 'The figure opens in a new window. Download renders a 2× PNG of that window; for archival sizes use scripts/export_figure.py.',
      save: 'Save PNG',
      back: 'Back to atlas',
      ready: 'Rendering figure…',
      failed: 'Could not render the PNG in this browser.'
    },
    zh: {
      kicker: '江山时序 · 对照图',
      titleSuffix: '与现代中国',
      subtitle: (year) => `疆域对照 · ${year} · 历史疆域叠加中华人民共和国省界`,
      han: (dyn, year) => `${dyn}疆域，${year}`,
      surrounding: '周边政权',
      province: '现代省界（中华人民共和国）',
      nation: '现代国界（中华人民共和国）',
      prefecture: '历史政区界',
      settlement: '古地名',
      corridor: '关隘、长城与丝路',
      terrain: '地形晕渲',
      milestone: '历史事件',
      capitals: '首都',
      onlyMain: '仅主政权',
      hydroLabels: '河流名称',
      annotations: '标注',
      note1: '历史疆域为示意性近似，并非精确测绘边界。',
      note2: '底图：江山时序 · GPL-3.0 · deanchen.me/jiangshan-map',
      note3: '现代省界：DataV GeoAtlas',
      chgis: '历史政区：CHGIS V6 · 仅限学术、非商业使用',
      exportBtn: '出图',
      dialogTitle: '导出地图图片',
      dialogSub: '中文标注 · 不含史志侧栏',
      year: '年份',
      yearHint: '公元前用负数，如 -108',
      layers: '图层',
      size: '输出',
      title: '标题',
      preview: '预览',
      download: '下载 PNG',
      cancel: '取消',
      hint: '图片在新窗口打开。下载为该窗口的 2× PNG；存档级尺寸请用 scripts/export_figure.py。',
      save: '保存 PNG',
      back: '返回地图',
      ready: '正在渲染图片…',
      failed: '当前浏览器无法生成 PNG。'
    }
  };
  T['zh-tw'] = Object.assign({}, T.zh, {
    kicker: '江山時序 · 對照圖',
    titleSuffix: '與現代中國',
    subtitle: (year) => `疆域對照 · ${year} · 歷史疆域疊加中華人民共和國省界`,
    han: (dyn, year) => `${dyn}疆域，${year}`,
    province: '現代省界（中華人民共和國）',
    nation: '現代國界（中華人民共和國）',
    terrain: '地形暈渲',
    capitals: '首都',
    onlyMain: '僅主政權',
    hydroLabels: '河流名稱',
    annotations: '標註',
    note1: '歷史疆域為示意性近似，並非精確測繪邊界。',
    note2: '底圖：江山時序 · GPL-3.0 · deanchen.me/jiangshan-map',
    note3: '現代省界：DataV GeoAtlas',
    chgis: '歷史政區：CHGIS V6 · 僅限學術、非商業使用',
    exportBtn: '出圖',
    dialogTitle: '匯出地圖圖片',
    dialogSub: '中文標註 · 不含史志側欄'
  });

  function localeKey(app) {
    return app && (app.locale === 'en' || app.locale === 'zh-tw') ? app.locale : 'zh';
  }

  function yearLabel(year, locale) {
    if (locale === 'en') return year < 0 ? `${Math.abs(year)} BCE` : `${year} CE`;
    return year < 0 ? `公元前${Math.abs(year)}年` : `公元${year}年`;
  }

  function defaultTitleForYear(app, year, locale) {
    let d = null;
    try {
      d = app.dynasties[app._findDynastyIndex(year)];
    } catch (_) {}
    if (!d) return locale === 'en' ? 'Historical China and Modern China' : '历史中国与现代中国';
    const dyn = app.dynastyName(d);
    if (d.key === 'prc') return locale === 'en' ? 'Modern China' : '现代中国';
    if (d.key === 'roc') {
      return locale === 'en' ? 'Republic of China and Modern China' : '中华民国与现代中国';
    }
    return locale === 'en' ? `${dyn} and Modern China` : `${dyn}与现代中国`;
  }

  function esc(s) {
    return String(s == null ? '' : s);
  }

  function whenApp(cb) {
    let tries = 0;
    (function poll() {
      const app = window.atlasApp;
      if (app && app._bootDone) return cb(app);
      if (++tries > 600) {
        console.warn('[atlas-export] atlasApp did not boot');
        return;
      }
      setTimeout(poll, 50);
    })();
  }

  function waitForSnapshot(app, cb) {
    const targetYear = Number(params.get('year'));
    let tries = 0;
    (function poll() {
      let ok = false;
      try {
        const cur = app.dynasties[app.dynastyIdx];
        const key = cur ? app._resolveSnapKey(cur, app.year) : null;
        ok =
          Boolean(cur) &&
          app.activeSnapKey === key &&
          Boolean(app.lastRenderedSnap) &&
          Boolean(app.grpPolities && app.grpPolities.childElementCount > 0) &&
          (!Number.isFinite(targetYear) || app.year === targetYear);
      } catch (_) {
        ok = false;
      }
      if (ok) return setTimeout(cb, 420);
      if (++tries > 320) {
        console.warn('[atlas-export] snapshot wait timed out', app.year, app.activeSnapKey);
        return cb();
      }
      setTimeout(poll, 80);
    })();
  }

  function activeLayerKeys() {
    const raw = params.get('layers');
    if (!raw) return DEFAULT_LAYERS.slice();
    const known = new Set(LAYER_DEFS.map((d) => d.key));
    const out = raw
      .split(',')
      .map((s) => s.trim())
      .filter((s) => known.has(s));
    return out.length ? out : DEFAULT_LAYERS.slice();
  }

  function applyLayers(app, keys) {
    const wanted = new Set(keys);
    // Turn off event callouts first so no balloon survives into the figure.
    for (const key of ['milestones', 'prefectures', 'settlements', 'corridors', 'provinceNames', 'provinces', 'polities', 'terrain']) {
      const def = LAYER_DEFS.find((d) => d.key === key);
      const el = def && document.getElementById(def.id);
      if (!el) continue;
      const checked = wanted.has(key);
      if (el.checked === checked) continue;
      el.checked = checked;
      el.dispatchEvent(new Event('change', { bubbles: true }));
    }
  }

  // SVG paint order is DOM order: the live atlas keeps the modern province
  // layer under the historical polity fill so it reads as a background
  // reference. A comparison figure needs the modern boundaries readable on top
  // of the Han wash, so promote that group just above the polities.
  function promoteModernBoundaries(app) {
    const prov = app.grpProvinces;
    const pol = app.grpPolities;
    if (!prov || !pol || !prov.parentNode || !pol.parentNode) return;
    pol.parentNode.insertBefore(prov, pol.nextSibling);
  }

  function hideTransientUi(app) {
    try {
      if (typeof app.closeMilestoneBalloon === 'function') app.closeMilestoneBalloon();
    } catch (_) {}
    document.querySelectorAll('#layers-popover, #locale-popover, #more-popover').forEach((el) => {
      el.classList.add('is-hidden');
    });
    document.querySelectorAll('#genealogy-card, #journey-card, #challenge-card, #milestone-balloon').forEach((el) => {
      el.classList.add('is-hidden');
    });
  }

  function parseBBox() {
    const raw = params.get('bbox');
    if (!raw) return null;
    const n = raw.split(',').map(Number);
    if (n.length !== 4 || n.some((v) => !Number.isFinite(v))) return null;
    const [west, south, east, north] = n;
    if (west >= east || south >= north) return null;
    return { west, south, east, north };
  }

  function fitCamera(app) {
    const frame = app.viewportFrame;
    if (!frame || !app.projector) return;
    const rect = frame.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const aspect = rect.width / rect.height;
    // 70°E–138°E / 16°N–54.5°N: all of the PRC plus enough neighbours for
    // context, while keeping Han China large in the plate.
    const bbox = parseBBox() || { west: 70, south: 16, east: 138, north: 54.5 };
    const [x1, y1] = app.projector.toScreen(bbox.west, bbox.north);
    const [x2, y2] = app.projector.toScreen(bbox.east, bbox.south);
    let w = Math.abs(x2 - x1);
    let h = Math.abs(y2 - y1);
    if (!w || !h) return;
    if (w / h < aspect) w = h * aspect;
    else h = w / aspect;
    const cx = (x1 + x2) / 2;
    const cy = (y1 + y2) / 2;
    let x = cx - w / 2;
    let y = cy - h / 2;
    // Keep the terrain raster inside the frame when the requested box hugs an edge.
    x = Math.max(-70, Math.min(1080 - w, x));
    y = Math.max(-30, Math.min(740 - h, y));
    app.camera = { x, y, w, h, zoom: 1000 / w };
    app._applyCamera(true);
    if (typeof app._finishCameraMotion === 'function') app._finishCameraMotion();
    if (typeof app._updateScaleBar === 'function') app._updateScaleBar(app.svg.getBoundingClientRect());
  }

  // A label whose anchor is just outside the plate would otherwise be cut in
  // half at the frame edge (e.g. "…utia (Sutiya) Kingdom"). Remove those
  // rather than print a fragment.
  function cullEdgeLabels(app) {
    const frame = app.svg.getBoundingClientRect();
    const groups = [app.grpPolityLabels];
    for (const group of groups) {
      if (!group) continue;
      group.querySelectorAll('text').forEach((t) => {
        if (t.classList.contains('is-crowded-hidden')) return;
        t.style.display = '';
        const r = t.getBoundingClientRect();
        if (!r.width || !r.height) return;
        const pad = 2;
        if (
          r.left < frame.left + pad ||
          r.right > frame.right - pad ||
          r.top < frame.top + pad ||
          r.bottom > frame.bottom - pad
        ) {
          t.style.display = 'none';
        }
      });
    }
  }

  const SVG_NS = 'http://www.w3.org/2000/svg';

  function svgNode(tag, attrs, parent) {
    const node = document.createElementNS(SVG_NS, tag);
    if (attrs) {
      for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, v);
    }
    if (parent) parent.appendChild(node);
    return node;
  }

  function starPath(rOuter, rInner) {
    const pts = [];
    for (let i = 0; i < 10; i++) {
      const r = i % 2 ? rInner : rOuter;
      const a = -Math.PI / 2 + (i * Math.PI) / 5;
      pts.push(`${(Math.cos(a) * r).toFixed(2)},${(Math.sin(a) * r).toFixed(2)}`);
    }
    return `M${pts.join('L')}Z`;
  }

  function capitalEntries(app, locale) {
    const d = app.dynasties[app.dynastyIdx];
    if (!d) return [];
    const en = locale === 'en';
    const dynName = app.dynastyName(d);
    const beijing = [116.4074, 39.9042];
    const out = [];
    const isPrc = d.key === 'prc';
    let hist = null;
    if (!isPrc) {
      let hit = null;
      try {
        hit =
          app.resolvePlace(d.seat || app.dynastySeat(d), app.year) ||
          app.resolvePlace(app.dynastySeat(d), app.year);
      } catch (_) {}
      if (hit && hit.coord) {
        hist = {
          kind: 'historic',
          name: app.dynastySeat(d),
          role: en ? `${dynName} capital` : `${dynName}首都`,
          coord: hit.coord
        };
      }
    }
    if (hist && Math.hypot(hist.coord[0] - beijing[0], hist.coord[1] - beijing[1]) < 0.25) {
      // Ming/Qing/PRC all seat at Beijing: one marker, both labels.
      hist.kind = 'both';
      hist.role = en ? `${dynName} & PRC capital` : `${dynName}与中华人民共和国首都`;
      out.push(hist);
    } else {
      if (hist) out.push(hist);
      out.push({
        kind: 'modern',
        name: en ? 'Beijing' : '北京',
        role: en ? 'PRC capital' : '中华人民共和国首都',
        coord: beijing
      });
    }
    return out;
  }

  // Capitals are drawn into the map SVG (rather than HTML) so the screenshot
  // and the canvas download share the same markers.
  function buildCapitalMarkers(app) {
    const old = app.svg.querySelector('#grp-export-capitals');
    if (old) old.remove();
    if (!CAPITALS) return;
    const entries = capitalEntries(app, localeKey(app));
    if (!entries.length) return;
    const frame = app.svg.getBoundingClientRect();
    if (!frame.width) return;
    const rig = app.svg.querySelector('#camera-rig') || app.svg;
    const group = svgNode('g', { id: 'grp-export-capitals' }, rig);
    const u = app.camera.w / frame.width; // user units per CSS pixel
    // Scale capital type with the plate, like the masthead and legend, so it
    // stays readable in the 3600 px print file rather than only at 1200 px CSS.
    const capScale = Math.max(1, frame.width / 1200);
    for (const entry of entries) {
      const [sx, sy] = app.projector.toScreen(entry.coord[0], entry.coord[1]);
      const g = svgNode(
        'g',
        {
          class: `export-capital ${entry.kind}`,
          transform: `translate(${sx.toFixed(1)},${sy.toFixed(1)})`
        },
        group
      );
      svgNode(
        'circle',
        { class: 'export-capital-halo', r: (7.4 * capScale * u).toFixed(2) },
        g
      );
      svgNode(
        'path',
        {
          class: 'export-capital-star',
          d: starPath(6.2 * capScale * u, 2.55 * capScale * u)
        },
        g
      );
      const name = svgNode(
        'text',
        {
          class: 'export-capital-label',
          x: (9.8 * capScale * u).toFixed(2),
          y: (0.2 * capScale * u).toFixed(2),
          style: `font-size:${(12 * capScale * u).toFixed(2)}px`
        },
        g
      );
      name.textContent = entry.name;
      const role = svgNode(
        'text',
        {
          class: 'export-capital-role',
          x: (9.8 * capScale * u).toFixed(2),
          y: (11.8 * capScale * u).toFixed(2),
          style: `font-size:${(9.4 * capScale * u).toFixed(2)}px`
        },
        g
      );
      role.textContent = entry.role;
    }
  }

  function buildOverlay(app, keys) {
    document.getElementById('atlas-export-overlay')?.remove();
    const locale = localeKey(app);
    const t = T[locale];
    const year = app.year;
    const yl = yearLabel(year, locale);
    let dyn = '';
    try {
      dyn = app.dynastyName(app.dynasties[app.dynastyIdx]);
    } catch (_) {
      dyn = '';
    }
    const title = params.get('title') || defaultTitleForYear(app, year, locale);
    const subtitle = params.get('subtitle') || t.subtitle(yl);
    const wanted = new Set(keys);
    const items = [];
    if (wanted.has('polities')) {
      items.push({ swatch: 'han', label: t.han(dyn, yl) });
      if (!ONLY_MAIN) items.push({ swatch: 'neighbor', label: t.surrounding });
    }
    if (CAPITALS) items.push({ swatch: 'capital', label: t.capitals });
    if (wanted.has('provinces')) {
      items.push({ swatch: 'province', label: t.province });
      items.push({ swatch: 'nation', label: t.nation });
    }
    if (wanted.has('prefectures')) items.push({ swatch: 'prefecture', label: t.prefecture });
    if (wanted.has('settlements')) items.push({ swatch: 'settlement', label: t.settlement });
    if (wanted.has('corridors')) items.push({ swatch: 'corridor', label: t.corridor });
    if (wanted.has('terrain')) items.push({ swatch: 'terrain', label: t.terrain });
    if (wanted.has('milestones')) items.push({ swatch: 'milestone', label: t.milestone });

    const overlay = document.createElement('div');
    overlay.id = 'atlas-export-overlay';

    const head = document.createElement('header');
    head.className = 'export-masthead';
    const kicker = document.createElement('p');
    kicker.className = 'export-kicker';
    kicker.textContent = params.get('kicker') || t.kicker;
    const h1 = document.createElement('h1');
    h1.className = 'export-title';
    h1.textContent = title;
    const sub = document.createElement('p');
    sub.className = 'export-subtitle';
    sub.textContent = subtitle;
    head.append(kicker, h1, sub);

    const foot = document.createElement('footer');
    foot.className = 'export-footer';
    const legend = document.createElement('div');
    legend.className = 'export-legend';
    for (const item of items) {
      const span = document.createElement('span');
      span.className = 'export-legend-item';
      const sw = document.createElement('i');
      sw.className = `export-legend-swatch is-${item.swatch}`;
      if (item.swatch === 'capital') sw.textContent = '★';
      const label = document.createElement('span');
      label.className = 'export-legend-label';
      label.textContent = item.label;
      span.append(sw, label);
      legend.appendChild(span);
    }
    const meta = document.createElement('div');
    meta.className = 'export-meta';
    const note = document.createElement('p');
    note.className = 'export-note';
    const noteLines = [params.get('note') || t.note1, t.note2];
    if (wanted.has('provinces') && t.note3) noteLines.push(t.note3);
    if (wanted.has('prefectures') && t.chgis) noteLines.push(t.chgis);
    for (const line of noteLines) {
      const ln = document.createElement('span');
      ln.className = 'export-note-line';
      ln.textContent = line;
      note.appendChild(ln);
    }
    meta.appendChild(note);
    foot.append(legend, meta);
    overlay.append(head, foot);
    document.getElementById('atlas-shell').appendChild(overlay);
  }

  function buildToolbar(app) {
    if (document.getElementById('atlas-export-toolbar')) return;
    const t = T[localeKey(app)];
    const bar = document.createElement('div');
    bar.id = 'atlas-export-toolbar';
    const back = document.createElement('a');
    back.href = `./?year=${encodeURIComponent(app.year)}&lang=${encodeURIComponent(app.locale)}`;
    back.textContent = t.back;
    const save = document.createElement('button');
    save.type = 'button';
    save.className = 'primary';
    save.id = 'act-export-save';
    save.textContent = t.save;
    save.addEventListener('click', () => downloadFigure(app));
    bar.append(back, save);
    document.body.appendChild(bar);
  }

  function initExport() {
    document.documentElement.classList.add('export-mode');
    document.documentElement.classList.toggle('only-main-polity', ONLY_MAIN);
    document.documentElement.classList.toggle('no-hydro-labels', !HYDRO_LABELS);
    whenApp((app) => {
      waitForSnapshot(app, () => {
        const keys = activeLayerKeys();
        applyLayers(app, keys);
        promoteModernBoundaries(app);
        hideTransientUi(app);
        requestAnimationFrame(() => {
          fitCamera(app);
          setTimeout(() => {
            // Some late boot work (snapshot hydration, typography) can reset
            // the camera; re-assert the plate frame before freezing labels.
            fitCamera(app);
            buildCapitalMarkers(app);
            cullEdgeLabels(app);
            buildOverlay(app, keys);
            if (params.get('chrome') !== '0') buildToolbar(app);
            document.documentElement.classList.add('is-export-ready');
            window.__atlasExportReady = true;
            if (params.get('download') === '1') {
              Promise.resolve(document.fonts && document.fonts.ready)
                .then(() => new Promise((r) => setTimeout(r, 350)))
                .then(() => downloadFigure(app));
            }
          }, 650);
        });
      });
    });
  }

  /* ------------------------------------------------------------------------
     Canvas export: map SVG -> canvas + figure typography
     ------------------------------------------------------------------------ */

  let _cssPromise = null;
  function getExportCss() {
    if (_cssPromise) return _cssPromise;
    const hrefs = [];
    document.querySelectorAll('link[rel="stylesheet"]').forEach((l) => {
      const href = l.getAttribute('href') || '';
      if (href && !/^https?:/i.test(href)) hrefs.push(href);
    });
    _cssPromise = Promise.all(
      hrefs.map((href) =>
        fetch(href, { cache: 'force-cache' })
          .then((r) => (r.ok ? r.text() : ''))
          .catch(() => '')
      )
    ).then((parts) => {
      let css = parts.join('\n');
      // The clone's root is <svg>. State selectors stay as .export-mode.* (the
      // clone carries the classes); plain plate selectors lose the html prefix
      // so they match the root #atlas-svg itself rather than a descendant.
      css = css.replace(/html\.export-mode\.only-main-polity/g, '.export-mode.only-main-polity');
      css = css.replace(/html\.export-mode\.no-hydro-labels/g, '.export-mode.no-hydro-labels');
      css = css.replace(/html\.export-mode\[lang=/g, '.export-mode[lang=');
      css = css.replace(/html\.export-mode\s+/g, '');
      css = css.replace(/html\.export-mode\b/g, '.export-mode');
      css = css.replace(/html\[lang="en"\]/g, '[lang="en"]');
      css += `
        #atlas-svg .polity-caption,
        #atlas-svg .region-caption,
        #atlas-svg .neighbor-caption,
        #atlas-svg .province-caption { font-family: Georgia, 'Times New Roman', 'Noto Serif SC', 'SimSun', serif; }
      `;
      return css;
    });
    return _cssPromise;
  }

  function blobToDataUrl(blob) {
    return new Promise((resolve, reject) => {
      const fr = new FileReader();
      fr.onload = () => resolve(fr.result);
      fr.onerror = reject;
      fr.readAsDataURL(blob);
    });
  }

  async function inlineSvgImages(root) {
    const images = Array.from(root.querySelectorAll('image'));
    await Promise.all(
      images.map(async (img) => {
        const href = img.getAttribute('href') || img.getAttribute('xlink:href') || '';
        if (!href || href.startsWith('data:')) return;
        try {
          const url = new URL(href, document.baseURI);
          const resp = await fetch(url.href);
          if (!resp.ok) return;
          const data = await blobToDataUrl(await resp.blob());
          img.setAttribute('href', data);
          img.setAttribute('xlink:href', data);
        } catch (_) {}
      })
    );
  }

  // CSS that depends on the document (html[lang], inherited stacks, the
  // controller's per-label typography) does not always survive a standalone
  // SVG image. Freeze each label's computed type so the canvas render matches
  // the on-screen plate instead of falling back to the 19px Chinese defaults.
  function inlineTextStyles(liveRoot, cloneRoot) {
    const src = liveRoot.querySelectorAll('text');
    const dst = cloneRoot.querySelectorAll('text');
    const n = Math.min(src.length, dst.length);
    for (let i = 0; i < n; i++) {
      const cs = getComputedStyle(src[i]);
      const t = dst[i];
      for (const prop of [
        'font-family',
        'font-size',
        'font-weight',
        'font-style',
        'letter-spacing',
        'fill',
        'fill-opacity',
        'stroke',
        'stroke-width',
        'stroke-opacity',
        'text-anchor',
        'dominant-baseline'
      ]) {
        const v = cs.getPropertyValue(prop);
        // Inline CSS with !important beats the stylesheet's Chinese defaults;
        // a presentation attribute would not.
        if (v) t.style.setProperty(prop, v.trim(), 'important');
      }
    }
  }

  async function rasterizeMap(app) {
    const svg = app.svg;
    const rect = svg.getBoundingClientRect();
    const clone = svg.cloneNode(true);
    inlineTextStyles(svg, clone);
    clone.classList.add('export-mode');
    if (ONLY_MAIN) clone.classList.add('only-main-polity');
    if (!HYDRO_LABELS) clone.classList.add('no-hydro-labels');
    clone.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
    clone.setAttribute('xmlns:xlink', 'http://www.w3.org/1999/xlink');
    clone.setAttribute('width', String(rect.width));
    clone.setAttribute('height', String(rect.height));
    clone.setAttribute('lang', app.locale === 'en' ? 'en' : 'zh');
    // Screen-only groups are never part of the plate.
    for (const id of ['grp-challenge', 'grp-genealogy', 'grp-journey', 'grp-milestones']) {
      clone.querySelector('#' + id)?.remove();
    }
    // At the figure's full-China zoom the base relief is enough; the detail
    // tiles are screen-resolution crops and may not be decoded yet.
    clone.querySelector('#grp-terrain-tiles')?.replaceChildren();
    await inlineSvgImages(clone);
    const css = await getExportCss();
    const style = document.createElementNS('http://www.w3.org/2000/svg', 'style');
    style.textContent = css;
    clone.insertBefore(style, clone.firstChild);
    const xml = new XMLSerializer().serializeToString(clone);
    const blob = new Blob([xml], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    try {
      const img = new Image();
      await new Promise((resolve, reject) => {
        img.onload = resolve;
        img.onerror = reject;
        img.src = url;
      });
      return img;
    } finally {
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    }
  }

  function fontString(cs) {
    const style = cs.fontStyle && cs.fontStyle !== 'normal' ? cs.fontStyle + ' ' : '';
    const weight = cs.fontWeight || '400';
    const size = parseFloat(cs.fontSize) || 12;
    return `${style}${weight} ${size}px ${cs.fontFamily}`;
  }

  function drawTextEl(ctx, el, base, opts = {}) {
    if (!el) return;
    const r = el.getBoundingClientRect();
    const cs = getComputedStyle(el);
    const size = parseFloat(cs.fontSize) || 12;
    ctx.save();
    ctx.font = fontString(cs);
    try {
      ctx.letterSpacing = cs.letterSpacing === 'normal' ? '0px' : cs.letterSpacing;
    } catch (_) {}
    ctx.fillStyle = cs.color || '#2b2622';
    ctx.textAlign = opts.align || 'left';
    ctx.textBaseline = 'middle';
    const x =
      opts.x != null
        ? opts.x
        : opts.align === 'right'
          ? r.right - base.left
          : r.left - base.left;
    const y = opts.y != null ? opts.y : r.top - base.top + r.height / 2;
    ctx.fillText(opts.text != null ? opts.text : el.textContent, x, y);
    ctx.restore();
  }

  function drawStar(ctx, cx, cy, r, fill, stroke) {
    ctx.beginPath();
    for (let i = 0; i < 10; i++) {
      const rr = i % 2 ? r * 0.42 : r;
      const a = -Math.PI / 2 + (i * Math.PI) / 5;
      const x = cx + Math.cos(a) * rr;
      const y = cy + Math.sin(a) * rr;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.closePath();
    ctx.fillStyle = fill;
    ctx.fill();
    if (stroke) {
      ctx.strokeStyle = stroke;
      ctx.lineWidth = 1;
      ctx.stroke();
    }
  }

  function drawSwatch(ctx, key, r, base) {
    const x = r.left - base.left;
    const y = r.top - base.top;
    const w = r.width;
    const h = r.height;
    ctx.save();
    if (key === 'han') {
      ctx.fillStyle = 'rgba(181,69,47,0.34)';
      ctx.strokeStyle = 'rgba(181,69,47,0.86)';
      ctx.lineWidth = 1;
      ctx.fillRect(x, y, w, h);
      ctx.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);
    } else if (key === 'neighbor') {
      ctx.fillStyle = 'rgba(168,122,76,0.16)';
      ctx.strokeStyle = 'rgba(168,122,76,0.45)';
      ctx.lineWidth = 1;
      ctx.fillRect(x, y, w, h);
      ctx.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);
    } else if (key === 'province') {
      ctx.strokeStyle = '#4d7d86';
      ctx.lineWidth = 1.4;
      ctx.setLineDash([4.6, 2.4]);
      ctx.beginPath();
      ctx.moveTo(x, y + h / 2);
      ctx.lineTo(x + w, y + h / 2);
      ctx.stroke();
    } else if (key === 'nation') {
      ctx.strokeStyle = '#245b67';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(x, y + h / 2);
      ctx.lineTo(x + w, y + h / 2);
      ctx.stroke();
    } else if (key === 'terrain') {
      const g = ctx.createLinearGradient(x, y, x + w, y);
      g.addColorStop(0, '#e7ddcb');
      g.addColorStop(0.46, '#cdc4b1');
      g.addColorStop(1, '#b9ae9a');
      ctx.fillStyle = g;
      ctx.fillRect(x, y, w, h);
      ctx.strokeStyle = 'rgba(43,38,34,0.18)';
      ctx.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);
    } else if (key === 'settlement') {
      ctx.fillStyle = '#8a3a2b';
      ctx.beginPath();
      ctx.arc(x + w / 2, y + h / 2, Math.min(w, h) * 0.3, 0, Math.PI * 2);
      ctx.fill();
    } else if (key === 'milestone') {
      ctx.fillStyle = '#b5452f';
      ctx.beginPath();
      ctx.arc(x + w / 2, y + h / 2, Math.min(w, h) * 0.34, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.8)';
      ctx.lineWidth = 1;
      ctx.stroke();
    } else if (key === 'capital') {
      drawStar(ctx, x + w / 2, y + h / 2, Math.min(w, h) * 0.52, '#2b2622', '#f6f1e6');
    } else {
      ctx.strokeStyle = '#8a5a3a';
      ctx.lineWidth = 1.2;
      ctx.setLineDash([3, 2]);
      ctx.beginPath();
      ctx.moveTo(x, y + h / 2);
      ctx.lineTo(x + w, y + h / 2);
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawScaleBar(ctx, app, base) {
    const box = document.getElementById('scale-bar-box');
    const ruler = document.getElementById('scale-ruler-bar');
    const label = document.getElementById('scale-label-text');
    if (!box || !ruler) return;
    const br = box.getBoundingClientRect();
    const rr = ruler.getBoundingClientRect();
    const x = rr.left - base.left;
    const y = rr.top - base.top;
    const w = rr.width;
    const h = Math.max(4, rr.height);
    ctx.save();
    ctx.strokeStyle = 'rgba(74,68,60,0.82)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(x, y + h);
    ctx.lineTo(x, y);
    ctx.lineTo(x + w, y);
    ctx.lineTo(x + w, y + h);
    ctx.stroke();
    if (label) {
      const lr = label.getBoundingClientRect();
      const cs = getComputedStyle(label);
      ctx.font = fontString(cs);
      ctx.fillStyle = cs.color || '#4a443c';
      ctx.textAlign = 'right';
      ctx.textBaseline = 'alphabetic';
      ctx.fillText(label.textContent, br.right - base.left, y - 3);
    }
    ctx.restore();
  }

  async function composeFigure(app, scaleOverride) {
      const shell = document.getElementById('atlas-shell');
      const base = shell.getBoundingClientRect();
      const scale = Math.max(
        1,
        Math.min(4, Number(scaleOverride) || Number(params.get('scale')) || 2)
      );
      const canvas = document.createElement('canvas');
      canvas.width = Math.round(base.width * scale);
      canvas.height = Math.round(base.height * scale);
      const ctx = canvas.getContext('2d');
      ctx.scale(scale, scale);

      // Paper
      ctx.fillStyle = PAPER;
      ctx.fillRect(0, 0, base.width, base.height);

      // Map plate
      const frame = document.getElementById('viewport-frame');
      const fr = frame.getBoundingClientRect();
      const mapImg = await rasterizeMap(app);
      ctx.drawImage(mapImg, fr.left - base.left, fr.top - base.top, fr.width, fr.height);
      ctx.strokeStyle = 'rgba(43,38,34,0.28)';
      ctx.lineWidth = 1;
      ctx.strokeRect(fr.left - base.left + 0.5, fr.top - base.top + 0.5, fr.width - 1, fr.height - 1);

      // Masthead
      drawTextEl(ctx, document.querySelector('.export-kicker'), base);
      drawTextEl(ctx, document.querySelector('.export-title'), base);
      drawTextEl(ctx, document.querySelector('.export-subtitle'), base);

      // Footer rule + legend + note
      const foot = document.querySelector('.export-footer');
      if (foot) {
        const fr2 = foot.getBoundingClientRect();
        ctx.strokeStyle = 'rgba(43,38,34,0.16)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(fr2.left - base.left, fr2.top - base.top + 0.5);
        ctx.lineTo(fr2.right - base.left, fr2.top - base.top + 0.5);
        ctx.stroke();
      }
      document.querySelectorAll('.export-legend-item').forEach((item) => {
        const sw = item.querySelector('.export-legend-swatch');
        const label = item.querySelector('.export-legend-label');
        if (sw) {
          const key = Array.from(sw.classList)
            .filter((c) => c.startsWith('is-'))
            .map((c) => c.slice(3))[0];
          drawSwatch(ctx, key, sw.getBoundingClientRect(), base);
        }
        drawTextEl(ctx, label, base);
      });
      document.querySelectorAll('.export-note-line').forEach((line) => {
        drawTextEl(ctx, line, base, { align: 'right' });
      });
      drawScaleBar(ctx, app, base);
      return canvas;
  }

  async function downloadFigure(app) {
    try {
      document.documentElement.classList.add('is-exporting');
      const canvas = await composeFigure(app);
      const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/png'));
      if (!blob) throw new Error('canvas.toBlob returned null');
      const name = `jiangshan-${app.year < 0 ? 'bc' + Math.abs(app.year) : 'ce' + app.year}-${app.locale}.png`;
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = name;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 4000);
      document.documentElement.classList.add('is-export-saved');
    } catch (err) {
      console.error('[atlas-export]', err);
      if (!IS_EXPORT) alert(T[localeKey(app)].failed);
    } finally {
      document.documentElement.classList.remove('is-exporting');
    }
  }

  // Selenium/CLI hook: returns a full-resolution PNG data URL from the same
  // compositor used by the "Save PNG" button.
  window.__atlasExportPng = async function (scale) {
    if (!window.atlasApp) throw new Error('atlas is not ready');
    const canvas = await composeFigure(window.atlasApp, scale);
    return canvas.toDataURL('image/png');
  };

  /* ------------------------------------------------------------------------
     In-app launcher dialog
     ------------------------------------------------------------------------ */

  function buildLauncher(app) {
    const t = T[localeKey(app)];
    const btn = document.getElementById('act-export-map');
    const pop = document.getElementById('export-popover');
    if (!btn || !pop) return;
    const label = document.getElementById('lbl-export-map');
    if (label) label.textContent = t.exportBtn;

    const setText = (id, text) => {
      const el = document.getElementById(id);
      if (el && text) el.textContent = text;
    };
    setText('export-pop-title', t.dialogTitle);
    setText('export-pop-sub', t.dialogSub);
    setText('lbl-export-year', t.year);
    setText('lbl-export-layers', t.layers);
    setText('lbl-export-annotations', t.annotations);
    setText('lbl-export-only-main', t.onlyMain);
    setText('lbl-export-hydro-labels', t.hydroLabels);
    setText('lbl-export-capitals', t.capitals);
    setText('lbl-export-size', t.size);
    setText('lbl-export-title', t.title);
    setText('export-pop-hint', t.hint);
    setText('lbl-export-cancel', t.cancel);
    setText('lbl-export-preview', t.preview);
    setText('lbl-export-download', t.download);

    // Fill the layer grid once, with the atlas's current states.
    const grid = pop.querySelector('.export-layer-grid');
    if (grid && !grid.childElementCount) {
      for (const def of LAYER_DEFS) {
        const src = document.getElementById(def.id);
        const item = document.createElement('label');
        const input = document.createElement('input');
        input.type = 'checkbox';
        input.dataset.layer = def.key;
        input.checked = src ? src.checked : DEFAULT_LAYERS.includes(def.key);
        const span = document.createElement('span');
        span.textContent = app.locale === 'en' ? def.en : def.zh;
        item.append(input, span);
        grid.appendChild(item);
      }
    }

    const yearInput = pop.querySelector('#export-year');
    if (yearInput) yearInput.value = String(app.year);
    const titleInput = pop.querySelector('#export-title-input');
    if (titleInput && !titleInput.value) {
      titleInput.value = defaultTitleForYear(app, app.year, localeKey(app));
      titleInput.dataset.auto = '1';
    }

    if (btn.dataset.bound === '1') return;
    btn.dataset.bound = '1';

    if (yearInput && titleInput) {
      yearInput.addEventListener('input', () => {
        const y = Number(yearInput.value);
        if (titleInput.dataset.auto === '1' && Number.isFinite(y)) {
          titleInput.value = defaultTitleForYear(app, y, localeKey(app));
        }
      });
      titleInput.addEventListener('input', () => {
        titleInput.dataset.auto = '0';
      });
    }

    const close = () => {
      pop.classList.add('is-hidden');
      btn.setAttribute('aria-expanded', 'false');
    };
    const open = () => {
      const r = btn.getBoundingClientRect();
      pop.classList.remove('is-hidden');
      btn.setAttribute('aria-expanded', 'true');
      const width = 356;
      let left = Math.min(window.innerWidth - width - 12, Math.max(12, r.right - width));
      let top = r.bottom + 8;
      if (top + 360 > window.innerHeight) top = Math.max(12, r.top - 368);
      pop.style.left = `${left}px`;
      pop.style.top = `${top}px`;
      // Refresh dynamic values every time.
      if (yearInput) yearInput.value = String(app.year);
      grid?.querySelectorAll('input[data-layer]').forEach((input) => {
        const src = document.getElementById(LAYER_DEFS.find((d) => d.key === input.dataset.layer)?.id);
        if (src) input.checked = src.checked;
      });
    };
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      if (pop.classList.contains('is-hidden')) open();
      else close();
    });
    pop.addEventListener('click', (e) => e.stopPropagation());
    document.addEventListener('click', close);
    pop.querySelector('[data-export-cancel]')?.addEventListener('click', close);

    const buildUrl = (download) => {
      const year = Number(yearInput?.value);
      const layers = Array.from(pop.querySelectorAll('input[data-layer]:checked')).map(
        (i) => i.dataset.layer
      );
      const size = pop.querySelector('#export-size')?.value || '1200x800';
      const [w, h] = size.split('x').map(Number);
      const u = new URL('./', location.href);
      u.searchParams.set('export', '1');
      u.searchParams.set('year', String(Number.isFinite(year) ? year : app.year));
      u.searchParams.set('lang', app.locale);
      u.searchParams.set('layers', layers.join(',') || DEFAULT_LAYERS.join(','));
      if (pop.querySelector('#export-only-main')?.checked) u.searchParams.set('onlyMain', '1');
      if (!pop.querySelector('#export-hydro-labels')?.checked) u.searchParams.set('hydroLabels', '0');
      if (!pop.querySelector('#export-capitals')?.checked) u.searchParams.set('capitals', '0');
      const title = titleInput?.value?.trim();
      if (title) u.searchParams.set('title', title);
      if (download) u.searchParams.set('download', '1');
      return { url: u.href, w, h };
    };

    pop.querySelector('[data-export-preview]')?.addEventListener('click', () => {
      const { url, w, h } = buildUrl(false);
      window.open(url, '_blank', `noopener,width=${w},height=${h}`);
      close();
    });
    pop.querySelector('[data-export-download]')?.addEventListener('click', () => {
      const { url, w, h } = buildUrl(true);
      window.open(url, '_blank', `noopener,width=${w},height=${h}`);
      close();
    });
  }

  function initLauncher() {
    whenApp((app) => buildLauncher(app));
  }

  if (IS_EXPORT) initExport();
  else if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initLauncher, { once: true });
  } else {
    initLauncher();
  }
})();
