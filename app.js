'use strict';

(() => {
  const el = id => document.getElementById(id);
  const LANG_KEY = 'watermark-shield.language';
  const SETTINGS_KEY = 'watermark-shield.settings';
  const SHARE_URL = 'https://peterkuo.github.io/watermark-shield/';
  const SCHEMA_VERSION = 1;
  const MAX_EXPORT_DIM = 4096;
  const MAX_PREVIEW_DIM = 1400;

  const DEFAULTS = Object.freeze({
    size: 42,
    density: 3,
    angle: -30,
    opacity: 34,
    color: '#1f2933',
    format: 'jpg'
  });

  const DENSITY_FACTORS = {
    1: { x: 1.85, y: 3.8 },
    2: { x: 1.5, y: 3.0 },
    3: { x: 1.25, y: 2.35 },
    4: { x: 1.08, y: 1.85 },
    5: { x: 0.96, y: 1.48 }
  };

  // Safe browser storage wrapper (never throws in private mode / quota errors)
  function safeGet(key) {
    try { return localStorage.getItem(key); } catch { return null; }
  }
  function safeSet(key, value) {
    try { localStorage.setItem(key, value); } catch {}
  }
  function safeRemove(key) {
    try { localStorage.removeItem(key); } catch {}
  }

  function loadSettings() {
    const raw = safeGet(SETTINGS_KEY);
    if (!raw) return { ...DEFAULTS };
    try {
      const parsed = JSON.parse(raw);
      if (!parsed || parsed.schemaVersion !== SCHEMA_VERSION) return { ...DEFAULTS };
      return {
        size: clamp(Number(parsed.size) || DEFAULTS.size, 18, 90),
        density: clamp(Math.round(Number(parsed.density) || DEFAULTS.density), 1, 5),
        angle: clamp(Number(parsed.angle) ?? DEFAULTS.angle, -60, 60),
        opacity: clamp(Number(parsed.opacity) || DEFAULTS.opacity, 10, 85),
        color: /^#[0-9a-f]{6}$/i.test(parsed.color) ? parsed.color.toLowerCase() : DEFAULTS.color,
        format: parsed.format === 'png' ? 'png' : 'jpg'
      };
    } catch {
      return { ...DEFAULTS };
    }
  }

  function saveSettings() {
    safeSet(SETTINGS_KEY, JSON.stringify({ schemaVersion: SCHEMA_VERSION, ...style }));
  }

  function clamp(n, min, max) {
    if (!Number.isFinite(n)) return min;
    return Math.min(max, Math.max(min, n));
  }

  // Global error escape hatch
  const errorBanner = el('errorBanner');
  function showFatalError() {
    if (errorBanner) errorBanner.hidden = false;
  }
  window.addEventListener('error', () => showFatalError());
  window.addEventListener('unhandledrejection', event => {
    const msg = String(event?.reason?.message || event?.reason || '');
    if (/abort|cancel|permission|clipboard/i.test(msg)) return;
    showFatalError();
  });
  el('reloadBtn').onclick = () => {
    window.location.replace(window.location.href);
  };
  el('resetSettingsReload').onclick = () => {
    safeRemove(SETTINGS_KEY);
    safeRemove(LANG_KEY);
    window.location.replace(window.location.href);
  };

  // Language setup
  const languageSelect = el('language');
  const dialog = document.querySelector('dialog');
  let choice = matchLanguage(new URLSearchParams(location.search).get('lang')) ||
    matchLanguage(safeGet(LANG_KEY));

  el('version').textContent = RELEASE;
  languageSelect.add(new Option('', 'auto'));
  for (const [code, text] of Object.entries(messages)) {
    languageSelect.add(new Option(text.name, code));
  }

  function currentLang() {
    return choice || detectLanguage(navigator.languages, navigator.language);
  }
  function tDict() {
    return messages[currentLang()] || messages.en;
  }

  // App state (never persisted: photos & custom watermark text)
  const style = loadSettings();
  let textEdited = false;
  let activePresetKey = 'presetLease';
  let items = [];       // { id, name, width, height, source, thumbUrl, isSample, close() }
  let activeIndex = 0;
  let nextId = 1;
  let undoBuffer = null;
  let undoTimer = null;
  let toastTimer = null;
  let exporting = false;
  let renderPending = false;

  const previewCanvas = el('previewCanvas');
  const wmText = el('wmText');
  const wmSize = el('wmSize');
  const wmDensity = el('wmDensity');
  const wmAngle = el('wmAngle');
  const wmOpacity = el('wmOpacity');
  const customColor = el('customColor');

  window.hasActiveUserWork = () => items.some(item => !item.isSample);

  function hideToast() {
    const toast = el('toast');
    if (typeof toast.hidePopover === 'function') {
      try { toast.hidePopover(); } catch {}
    }
    toast.hidden = true;
  }

  function showToast(msg, withUndo = false) {
    const toast = el('toast');
    el('toastMsg').textContent = msg;
    el('undoBtn').hidden = !withUndo;
    toast.hidden = false;
    if (typeof toast.showPopover === 'function') {
      try { toast.showPopover(); } catch {}
    }
    clearTimeout(toastTimer);
    clearTimeout(undoTimer);
    const delay = withUndo ? 5000 : 1900;
    toastTimer = setTimeout(() => {
      hideToast();
      if (withUndo) discardUndoBuffer();
    }, delay);
  }

  function discardUndoBuffer() {
    if (!undoBuffer) return;
    if (undoBuffer.type === 'items' && Array.isArray(undoBuffer.items)) {
      const liveIds = new Set(items.map(i => i.id));
      for (const item of undoBuffer.items) {
        if (liveIds.has(item.id)) continue;
        if (item.thumbUrl && item.thumbUrl.startsWith('blob:')) URL.revokeObjectURL(item.thumbUrl);
        if (typeof item.close === 'function') {
          try { item.close(); } catch {}
        }
      }
    }
    undoBuffer = null;
  }

  function syncControlsFromState() {
    wmSize.value = String(style.size);
    wmDensity.value = String(style.density);
    wmAngle.value = String(style.angle);
    wmOpacity.value = String(style.opacity);
    el('wmSizeOut').textContent = String(style.size);
    el('wmDensityOut').textContent = String(style.density);
    el('wmAngleOut').textContent = style.angle + '°';
    el('wmOpacityOut').textContent = style.opacity + '%';
    customColor.value = style.color;

    let matchedSwatch = false;
    for (const btn of document.querySelectorAll('.swatch')) {
      const match = btn.dataset.color.toLowerCase() === style.color.toLowerCase();
      if (match) matchedSwatch = true;
      btn.setAttribute('aria-checked', match ? 'true' : 'false');
    }
    customColor.classList.toggle('is-custom-active', !matchedSwatch);
    for (const btn of document.querySelectorAll('.seg-btn')) {
      const match = btn.dataset.format === style.format;
      btn.setAttribute('aria-checked', match ? 'true' : 'false');
    }
    for (const chip of document.querySelectorAll('.preset-chip')) {
      chip.classList.toggle('active', !textEdited && chip.dataset.preset === activePresetKey);
    }
  }

  function hasWatermark(text) {
    return /[^\s\p{Default_Ignorable_Code_Point}\p{Cc}\p{Cf}\u2800]/u.test(text);
  }

  function checkWatermark(focus = false) {
    const valid = hasWatermark(wmText.value);
    const hint = el('wmTextError');
    hint.hidden = valid;
    wmText.setAttribute('aria-invalid', String(!valid));
    if (!valid && focus) wmText.focus();
    return valid;
  }

  function updateDownloadButton() {
    const t = tDict();
    const label = el('downloadBtnLabel');
    const saveOne = el('downloadCurrentBtn');
    const valid = checkWatermark();
    if (exporting) {
      label.textContent = t.processing;
      el('downloadBtn').disabled = true;
      saveOne.disabled = true;
      return;
    }
    el('downloadBtn').disabled = items.length === 0 || !valid;
    saveOne.disabled = items.length === 0 || !valid;
    if (items.length > 1) {
      label.textContent = t.downloadBatch + ' (' + items.length + ')';
      saveOne.hidden = false;
    } else {
      label.textContent = t.downloadOne;
      saveOne.hidden = true;
    }
  }

  function translate() {
    const code = currentLang();
    const t = messages[code] || messages.en;
    document.documentElement.lang = code;
    document.documentElement.dir = code === 'ar' ? 'rtl' : 'ltr';
    document.title = t.title;
    languageSelect.options[0].textContent = t.auto;
    languageSelect.value = choice || 'auto';

    for (const id of ['language', 'help', 'close']) {
      const node = el(id);
      if (node) node.setAttribute('aria-label', t[id]);
    }
    const more = el('moreApps');
    if (more && t.moreAppsLabel) more.setAttribute('aria-label', t.moreAppsLabel);
    if (customColor && t.customColor) customColor.setAttribute('aria-label', t.customColor);

    for (const node of document.querySelectorAll('[data-text]')) {
      const key = node.dataset.text;
      if (t[key] !== undefined) node.textContent = t[key];
    }
    for (const node of document.querySelectorAll('[data-placeholder]')) {
      const key = node.dataset.placeholder;
      if (t[key] !== undefined) node.setAttribute('placeholder', t[key]);
    }

    if (!textEdited && activePresetKey && t[activePresetKey]) {
      wmText.value = t[activePresetKey];
    }

    // Regenerate sample card if present so sample text matches UI language
    const sampleIdx = items.findIndex(item => item.isSample);
    if (sampleIdx >= 0) {
      const old = items[sampleIdx];
      const fresh = createSampleItem(code);
      if (old.thumbUrl && old.thumbUrl.startsWith('blob:')) URL.revokeObjectURL(old.thumbUrl);
      items[sampleIdx] = fresh;
    }

    renderQueue();
    updateDownloadButton();
    syncControlsFromState();
    scheduleRender();
  }

  languageSelect.onchange = () => {
    choice = matchLanguage(languageSelect.value);
    if (choice) safeSet(LANG_KEY, choice);
    else safeRemove(LANG_KEY);
    if (location.protocol !== 'file:') {
      const url = new URL(location.href);
      url.searchParams.delete('lang');
      try { history.replaceState(null, '', url); } catch {}
    }
    translate();
  };
  window.addEventListener('languagechange', () => {
    if (!choice) translate();
  });

  // Help dialog & shortcuts
  el('help').onclick = () => dialog.showModal();
  document.addEventListener('keydown', event => {
    if (event.defaultPrevented || event.ctrlKey || event.metaKey || event.altKey) return;
    const tag = (event.target?.tagName || '').toLowerCase();
    if (tag === 'input' || tag === 'textarea' || tag === 'select' || event.target?.isContentEditable) return;
    if (event.key === '?' || (event.shiftKey && event.key === '/')) {
      event.preventDefault();
      if (dialog.open) dialog.close();
      else dialog.showModal();
    }
  });

  // Share tool link only (R053: personal instant utility -> inside Help)
  el('shareApp').onclick = async () => {
    const t = tDict();
    const shareData = { title: t.title, text: t.privacyBadge, url: SHARE_URL };
    try {
      if (navigator.share) {
        await navigator.share(shareData);
        return;
      }
    } catch (err) {
      if (err?.name === 'AbortError') return;
    }
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(SHARE_URL);
        showToast(t.shareCopied);
        return;
      }
    } catch {}
    try {
      const ta = document.createElement('textarea');
      ta.value = SHARE_URL;
      ta.setAttribute('readonly', '');
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      const ok = document.execCommand('copy');
      ta.remove();
      showToast(ok ? t.shareCopied : t.shareFailed);
    } catch {
      showToast(t.shareFailed);
    }
  };

  // Synthetic demo ID card (clearly fictional sample, zero PII)
  function createSampleItem(lang) {
    const w = 1200;
    const h = 760;
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');

    // Warm ivory security background gradient
    const bg = ctx.createLinearGradient(0, 0, w, h);
    bg.addColorStop(0, '#f3f7f5');
    bg.addColorStop(0.55, '#e7efeb');
    bg.addColorStop(1, '#dce7e2');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    // Subtle guilloché security waves
    ctx.save();
    ctx.strokeStyle = 'rgba(34, 74, 66, 0.08)';
    ctx.lineWidth = 1.6;
    for (let i = 0; i < 18; i++) {
      ctx.beginPath();
      const yBase = 110 + i * 36;
      for (let x = 0; x <= w; x += 24) {
        const y = yBase + Math.sin(x * 0.011 + i * 0.5) * 14;
        if (x === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
    ctx.restore();

    // Header band
    ctx.fillStyle = '#224a42';
    ctx.fillRect(0, 0, w, 120);

    // Outer subtle card border
    ctx.strokeStyle = 'rgba(34, 74, 66, 0.25)';
    ctx.lineWidth = 6;
    ctx.strokeRect(3, 3, w - 6, h - 6);

    const isZh = lang === 'zh-TW' || lang === 'zh-CN';
    const isCN = lang === 'zh-CN';
    ctx.fillStyle = '#f4f2ec';
    ctx.font = '700 40px system-ui, -apple-system, "Noto Sans TC", sans-serif';
    ctx.textBaseline = 'middle';
    ctx.fillText(
      isCN ? '示例证件 · SAMPLE ID CARD' : isZh ? '範例證件 · SAMPLE ID CARD' : 'SAMPLE ID CARD · DEMO ONLY',
      54,
      62
    );

    // Portrait placeholder box
    ctx.fillStyle = '#cfe0da';
    roundRect(ctx, 64, 185, 290, 365, 20);
    ctx.fill();
    ctx.strokeStyle = '#9bbab0';
    ctx.lineWidth = 3;
    ctx.stroke();

    // Stylized silhouette head + shoulders
    ctx.fillStyle = '#7ba195';
    ctx.beginPath();
    ctx.arc(209, 310, 62, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(209, 495, 112, Math.PI, Math.PI * 2);
    ctx.fill();

    // Text fields (fictional placeholder data)
    const rows = isZh
      ? [
          [isCN ? '姓名 / NAME' : '姓名 / NAME', isCN ? '王小明  WANG, XIAO-MING' : '王小明  WANG, XIAO-MING'],
          [isCN ? '证件编号 / ID NO.' : '證件編號 / ID NO.', 'SAMPLE-0000-0000'],
          [isCN ? '出生日期 / DOB' : '出生日期 / DOB', '1990 / 01 / 01'],
          [isCN ? '发证日期 / ISSUED' : '發證日期 / ISSUED', '2026 / 01 / 01']
        ]
      : [
          ['HOLDER NAME', 'ALEX SAMPLE'],
          ['DOCUMENT NO.', 'SAMPLE-0000-0000'],
          ['DATE OF BIRTH', '1990 / 01 / 01'],
          ['ISSUED ON', '2026 / 01 / 01']
        ];

    let y = 215;
    for (const [k, v] of rows) {
      ctx.fillStyle = '#4c5752';
      ctx.font = '600 22px system-ui, -apple-system, sans-serif';
      ctx.fillText(k, 415, y);
      ctx.fillStyle = '#1d2623';
      ctx.font = '700 36px system-ui, -apple-system, "Noto Sans TC", sans-serif';
      ctx.fillText(v, 415, y + 42);
      ctx.fillStyle = 'rgba(34, 74, 66, 0.14)';
      ctx.fillRect(415, y + 72, 700, 2);
      y += 108;
    }

    // Bottom disclaimer strip
    ctx.fillStyle = 'rgba(34, 74, 66, 0.08)';
    ctx.fillRect(0, h - 92, w, 92);
    ctx.fillStyle = '#335249';
    ctx.font = '600 25px system-ui, -apple-system, "Noto Sans TC", sans-serif';
    ctx.fillText(
      isCN
        ? '仅作水印效果实时预览 · 非真实证件信息 · 上传后自动替换'
        : isZh
          ? '僅供浮水印效果即時預覽・非真實證件・上傳照片後自動替換'
          : 'Synthetic demo card for watermark preview only — replaced when you add a photo',
      54,
      h - 46
    );

    // Chip icon decoration
    ctx.fillStyle = '#d4c89b';
    roundRect(ctx, 1020, 32, 112, 56, 10);
    ctx.fill();
    ctx.strokeStyle = '#9c8f5e';
    ctx.lineWidth = 2;
    ctx.stroke();

    return {
      id: nextId++,
      name: 'sample-id.png',
      width: w,
      height: h,
      source: canvas,
      thumbUrl: canvas.toDataURL('image/jpeg', 0.72),
      isSample: true,
      close() {}
    };
  }

  function roundRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  function hexLuminance(hex) {
    const m = /^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(hex || '');
    if (!m) return 0.2;
    const r = parseInt(m[1], 16) / 255;
    const g = parseInt(m[2], 16) / 255;
    const b = parseInt(m[3], 16) / 255;
    return 0.299 * r + 0.587 * g + 0.114 * b;
  }

  function wrapWatermarkLines(ctx, rawText, maxLineWidth) {
    const paragraphs = rawText.split(/\r?\n/).map(s => s.trim()).filter(hasWatermark);
    const result = [];
    for (const para of paragraphs) {
      if (ctx.measureText(para).width <= maxLineWidth) {
        result.push(para);
        if (result.length >= 4) break;
        continue;
      }
      const hasSpaces = /\s/.test(para);
      const tokens = hasSpaces ? para.split(/(\s+)/).filter(Boolean) : Array.from(para);
      let current = '';
      for (const token of tokens) {
        const candidate = current ? current + token : token.trimStart();
        if (!current) {
          current = candidate;
          continue;
        }
        if (ctx.measureText(candidate).width <= maxLineWidth) {
          current = candidate;
        } else {
          if (hasWatermark(current)) result.push(current.trim());
          if (result.length >= 4) break;
          current = token.trimStart();
        }
      }
      if (result.length < 4 && hasWatermark(current)) result.push(current.trim());
      if (result.length >= 4) break;
    }
    return result.slice(0, 4);
  }

  // Core Watermark Canvas Renderer (shared identically between preview and export)
  function drawWatermarked(ctx, source, width, height, opts, fillBackground) {
    if (fillBackground) {
      ctx.fillStyle = fillBackground;
      ctx.fillRect(0, 0, width, height);
    } else {
      ctx.clearRect(0, 0, width, height);
    }
    ctx.drawImage(source, 0, 0, width, height);

    const text = (opts.text || '').trim();
    if (!hasWatermark(text)) return false;

    const diag = Math.hypot(width, height);
    const scale = diag / 1420; // Normalized against 1200x760 reference card
    const fontSize = Math.max(10, Math.round(opts.size * scale));
    const lineHeight = fontSize * 1.32;
    const density = DENSITY_FACTORS[opts.density] || DENSITY_FACTORS[3];

    ctx.save();
    ctx.font = '600 ' + fontSize + 'px system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", "Noto Sans TC", "PingFang TC", "Microsoft JhengHei", sans-serif';

    const maxWrapWidth = Math.max(fontSize * 9, diag * 0.48);
    const lines = wrapWatermarkLines(ctx, text, maxWrapWidth);
    if (!lines.length) {
      ctx.restore();
      return;
    }

    const isLightInk = hexLuminance(opts.color) > 0.62;
    ctx.fillStyle = opts.color;
    ctx.strokeStyle = isLightInk ? 'rgba(20, 26, 24, 0.55)' : 'rgba(255, 255, 255, 0.55)';
    ctx.lineWidth = Math.max(1, fontSize * 0.065);
    ctx.lineJoin = 'round';
    ctx.globalAlpha = clamp(opts.opacity / 100, 0.05, 0.95);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    let maxLineWidth = 0;
    for (const line of lines) {
      maxLineWidth = Math.max(maxLineWidth, ctx.measureText(line).width);
    }
    const blockHeight = lines.length * lineHeight;
    const stepX = Math.max(fontSize * 3.5, maxLineWidth * density.x + fontSize * 1.4);
    const stepY = Math.max(fontSize * 2.2, blockHeight * density.y + fontSize * 1.1);

    // Rotate around image center so diagonal grid covers every corner completely
    ctx.translate(width / 2, height / 2);
    ctx.rotate((opts.angle * Math.PI) / 180);

    const half = diag * 0.72;
    let row = 0;
    for (let y = -half; y <= half + stepY; y += stepY) {
      const xOffset = (row % 2) * (stepX * 0.5);
      for (let x = -half - stepX; x <= half + stepX; x += stepX) {
        const startY = y - ((lines.length - 1) * lineHeight) / 2;
        for (let i = 0; i < lines.length; i++) {
          ctx.strokeText(lines[i], x + xOffset, startY + i * lineHeight);
          ctx.fillText(lines[i], x + xOffset, startY + i * lineHeight);
        }
      }
      row++;
    }
    ctx.restore();
    return true;
  }

  function currentOpts() {
    return {
      text: wmText.value,
      size: style.size,
      density: style.density,
      angle: style.angle,
      opacity: style.opacity,
      color: style.color
    };
  }

  function scheduleRender() {
    if (renderPending) return;
    renderPending = true;
    requestAnimationFrame(() => {
      renderPending = false;
      renderPreview();
    });
  }

  function renderPreview() {
    const active = items[activeIndex];
    if (!active) return;

    const scale = Math.min(1, MAX_PREVIEW_DIM / Math.max(active.width, active.height));
    const pw = Math.max(1, Math.round(active.width * scale));
    const ph = Math.max(1, Math.round(active.height * scale));
    if (previewCanvas.width !== pw || previewCanvas.height !== ph) {
      previewCanvas.width = pw;
      previewCanvas.height = ph;
    }
    const ctx = previewCanvas.getContext('2d');
    drawWatermarked(ctx, active.source, pw, ph, currentOpts(), style.format === 'jpg' ? '#ffffff' : null);

    el('sampleBadge').hidden = !active.isSample;
    el('dimBadge').textContent = active.width + ' × ' + active.height;
  }

  function renderQueue() {
    const section = el('queueSection');
    const strip = el('queueStrip');
    const hasReal = items.some(item => !item.isSample);
    section.hidden = !hasReal && items.length <= 1;
    el('queueCount').textContent = String(items.length);
    strip.replaceChildren();

    const t = tDict();
    items.forEach((item, index) => {
      const wrap = document.createElement('div');
      wrap.className = 'thumb-item' + (index === activeIndex ? ' active' : '');
      wrap.setAttribute('role', 'listitem');
      wrap.tabIndex = 0;
      wrap.setAttribute('aria-label', item.name);
      wrap.onclick = () => {
        activeIndex = index;
        renderQueue();
        scheduleRender();
      };
      wrap.onkeydown = e => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          wrap.onclick();
        }
      };

      const img = document.createElement('img');
      img.setAttribute('src', item.thumbUrl);
      img.alt = '';
      wrap.appendChild(img);

      const remove = document.createElement('button');
      remove.type = 'button';
      remove.className = 'thumb-remove';
      remove.setAttribute('aria-label', t.removePhoto + ' ' + item.name);
      const dot = document.createElement('span');
      dot.className = 'thumb-remove-dot';
      dot.setAttribute('aria-hidden', 'true');
      dot.textContent = '×';
      remove.appendChild(dot);
      remove.onclick = e => {
        e.stopPropagation();
        removeItem(index);
      };
      wrap.appendChild(remove);
      strip.appendChild(wrap);
    });
  }

  function removeItem(index) {
    if (index < 0 || index >= items.length) return;
    discardUndoBuffer();
    undoBuffer = { type: 'items', items: [...items], activeIndex };
    items.splice(index, 1);
    if (!items.length) {
      items = [createSampleItem(currentLang())];
      activeIndex = 0;
    } else if (activeIndex >= items.length) {
      activeIndex = items.length - 1;
    }
    renderQueue();
    updateDownloadButton();
    scheduleRender();
    showToast(tDict().removedToast, true);
  }

  async function decodeImageFile(file) {
    if (typeof createImageBitmap === 'function') {
      try {
        const bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' });
        return {
          source: bitmap,
          width: bitmap.width,
          height: bitmap.height,
          close: () => bitmap.close()
        };
      } catch {
        // Fallback below for older decoders or SVGs
      }
    }
    const url = URL.createObjectURL(file);
    try {
      const img = await new Promise((resolve, reject) => {
        const elImg = new Image();
        elImg.onload = () => resolve(elImg);
        elImg.onerror = () => reject(Error('Image decode failed'));
        elImg.setAttribute('src', url);
      });
      return {
        source: img,
        width: img.naturalWidth || img.width,
        height: img.naturalHeight || img.height,
        close: () => URL.revokeObjectURL(url)
      };
    } catch (err) {
      URL.revokeObjectURL(url);
      throw err;
    }
  }

  function makeThumbUrl(source, w, h) {
    const maxT = 160;
    const s = Math.min(1, maxT / Math.max(w, h));
    const tw = Math.max(1, Math.round(w * s));
    const th = Math.max(1, Math.round(h * s));
    const c = document.createElement('canvas');
    c.width = tw;
    c.height = th;
    c.getContext('2d').drawImage(source, 0, 0, tw, th);
    return c.toDataURL('image/jpeg', 0.7);
  }

  async function addFiles(fileList) {
    const list = Array.from(fileList || []);
    if (!list.length) return;
    const t = tDict();
    let skipped = 0;
    let skippedHeic = 0;
    const added = [];

    for (const file of list) {
      const isHeic = /\.(?:heic|heif)$/i.test(file.name || '') || /heic|heif/i.test(file.type || '');
      const looksImage = (file.type && file.type.startsWith('image/')) ||
        /\.(?:jpe?g|png|webp|gif|bmp|avif|heic|heif)$/i.test(file.name || '');
      if (!looksImage) {
        skipped++;
        continue;
      }
      try {
        const decoded = await decodeImageFile(file);
        added.push({
          id: nextId++,
          name: file.name || ('photo-' + nextId + '.png'),
          width: decoded.width,
          height: decoded.height,
          source: decoded.source,
          thumbUrl: makeThumbUrl(decoded.source, decoded.width, decoded.height),
          isSample: false,
          close: decoded.close
        });
      } catch {
        if (isHeic) skippedHeic++;
        else skipped++;
      }
    }

    if (added.length) {
      // Replace the synthetic demo card on first real upload so it never sneaks into a ZIP batch
      const hadOnlySample = items.length > 0 && items.every(item => item.isSample);
      if (hadOnlySample) {
        items = added;
        activeIndex = 0;
      } else {
        const firstNew = items.length;
        items.push(...added);
        activeIndex = firstNew;
      }
      discardUndoBuffer();
      renderQueue();
      updateDownloadButton();
      scheduleRender();
    }
    if (skippedHeic > 0) showToast(t.heicUnsupported || t.invalidFile);
    else if (skipped > 0) showToast(t.invalidFile);
  }

  // Export helpers
  function safeBaseName(name) {
    return (name || 'image')
      .replace(/\.[^.]+$/, '')
      .replace(/[^\p{L}\p{N}_-]+/gu, '-')
      .replace(/^-+|-+$/g, '') || 'image';
  }

  async function renderToBlob(item, format, opts) {
    const scale = Math.min(1, MAX_EXPORT_DIM / Math.max(item.width, item.height));
    const ew = Math.max(1, Math.round(item.width * scale));
    const eh = Math.max(1, Math.round(item.height * scale));
    const canvas = document.createElement('canvas');
    canvas.width = ew;
    canvas.height = eh;
    const ctx = canvas.getContext('2d');
    const isJpg = format === 'jpg';
    if (!drawWatermarked(ctx, item.source, ew, eh, opts, isJpg ? '#ffffff' : null)) {
      throw Error('Missing watermark');
    }

    const mime = isJpg ? 'image/jpeg' : 'image/png';
    const quality = isJpg ? 0.9 : undefined;
    const blob = await new Promise(resolve => canvas.toBlob(resolve, mime, quality));
    canvas.width = 1;
    canvas.height = 1;
    if (!blob) throw Error('Canvas export returned null');
    return blob;
  }

  function triggerDownload(blob, filename) {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.setAttribute('href', url);
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 4000);
  }

  async function downloadSingle(item) {
    if (exporting || !checkWatermark(true)) return;
    const t = tDict();
    exporting = true;
    updateDownloadButton();
    try {
      const ext = style.format === 'jpg' ? 'jpg' : 'png';
      const opts = currentOpts();
      const blob = await renderToBlob(item, ext, opts);
      triggerDownload(blob, safeBaseName(item.name) + '-watermarked.' + ext);
      showToast(t.exported);
    } catch {
      showToast(t.exportError);
    } finally {
      exporting = false;
      updateDownloadButton();
    }
  }

  async function downloadAll() {
    if (!items.length || exporting || !checkWatermark(true)) return;
    if (items.length === 1) return downloadSingle(items[0]);

    const t = tDict();
    exporting = true;
    updateDownloadButton();
    try {
      const ext = style.format === 'jpg' ? 'jpg' : 'png';
      const opts = currentOpts();
      const entries = [];
      const seen = new Map();
      for (let idx = 0; idx < items.length; idx++) {
        const item = items[idx];
        el('downloadBtnLabel').textContent = t.processing + ' ' + (idx + 1) + '/' + items.length;
        const blob = await renderToBlob(item, ext, opts);
        const bytes = new Uint8Array(await blob.arrayBuffer());
        let base = safeBaseName(item.name) + '-watermarked';
        const n = seen.get(base) || 0;
        seen.set(base, n + 1);
        if (n > 0) base += '-' + (n + 1);
        entries.push({ name: base + '.' + ext, data: bytes });
      }
      const zipBlob = ZipStore.build(entries);
      triggerDownload(zipBlob, 'watermark-shield-batch.zip');
      showToast(t.exported + ' (' + entries.length + ')');
    } catch {
      showToast(t.exportError);
    } finally {
      exporting = false;
      updateDownloadButton();
    }
  }

  // Wire import controls
  el('addPhotosBtn').onclick = () => el('fileInput').click();
  el('takePhotoBtn').onclick = () => el('cameraInput').click();
  el('fileInput').onchange = e => {
    addFiles(e.target.files);
    e.target.value = '';
  };
  el('cameraInput').onchange = e => {
    addFiles(e.target.files);
    e.target.value = '';
  };

  el('clearAllBtn').onclick = () => {
    if (!items.some(item => !item.isSample)) return;
    discardUndoBuffer();
    undoBuffer = { type: 'items', items: [...items], activeIndex };
    items = [createSampleItem(currentLang())];
    activeIndex = 0;
    renderQueue();
    updateDownloadButton();
    scheduleRender();
    showToast(tDict().clearedToast, true);
  };

  el('undoBtn').onclick = () => {
    if (!undoBuffer) return;
    const buf = undoBuffer;
    undoBuffer = null;
    clearTimeout(toastTimer);
    hideToast();
    if (buf.type === 'style') {
      Object.assign(style, buf.style);
      saveSettings();
      syncControlsFromState();
      scheduleRender();
      return;
    }
    items = buf.items;
    activeIndex = clamp(buf.activeIndex, 0, Math.max(0, items.length - 1));
    renderQueue();
    updateDownloadButton();
    scheduleRender();
  };

  // Drag & Drop
  const dropZone = el('dropZone');
  const dropOverlay = el('dropOverlay');
  let dragDepth = 0;
  for (const ev of ['dragenter', 'dragover']) {
    dropZone.addEventListener(ev, e => {
      e.preventDefault();
      if (ev === 'dragenter') dragDepth++;
      dropZone.classList.add('drag-over');
      dropOverlay.hidden = false;
    });
  }
  dropZone.addEventListener('dragleave', e => {
    e.preventDefault();
    dragDepth = Math.max(0, dragDepth - 1);
    if (!dragDepth) {
      dropZone.classList.remove('drag-over');
      dropOverlay.hidden = true;
    }
  });
  dropZone.addEventListener('drop', e => {
    e.preventDefault();
    dragDepth = 0;
    dropZone.classList.remove('drag-over');
    dropOverlay.hidden = true;
    if (e.dataTransfer?.files?.length) addFiles(e.dataTransfer.files);
  });

  // Paste screenshot support (Ctrl+V / ⌘V)
  document.addEventListener('paste', e => {
    const files = [];
    for (const item of e.clipboardData?.items || []) {
      if (item.kind === 'file' && item.type.startsWith('image/')) {
        const f = item.getAsFile();
        if (f) files.push(f);
      }
    }
    if (files.length) addFiles(files);
  });

  // Wire watermark controls
  wmText.addEventListener('input', () => {
    updateDownloadButton();
    textEdited = true;
    activePresetKey = '';
    for (const chip of document.querySelectorAll('.preset-chip')) chip.classList.remove('active');
    scheduleRender();
  });

  el('addDateBtn').onclick = () => {
    const now = new Date();
    const stamp = now.getFullYear() + '/' +
      String(now.getMonth() + 1).padStart(2, '0') + '/' +
      String(now.getDate()).padStart(2, '0');
    const clean = wmText.value.replace(/\s*\d{4}\/\d{2}\/\d{2}\s*$/, '').trim();
    wmText.value = clean ? clean + ' ' + stamp : stamp;
    updateDownloadButton();
    textEdited = true;
    scheduleRender();
  };

  for (const chip of document.querySelectorAll('.preset-chip')) {
    chip.onclick = () => {
      const key = chip.dataset.preset;
      const t = tDict();
      if (!t[key]) return;
      activePresetKey = key;
      textEdited = false;
      wmText.value = t[key];
      updateDownloadButton();
      syncControlsFromState();
      scheduleRender();
    };
  }

  wmSize.oninput = () => {
    style.size = Number(wmSize.value);
    el('wmSizeOut').textContent = String(style.size);
    saveSettings();
    scheduleRender();
  };
  wmDensity.oninput = () => {
    style.density = Number(wmDensity.value);
    el('wmDensityOut').textContent = String(style.density);
    saveSettings();
    scheduleRender();
  };
  wmAngle.oninput = () => {
    style.angle = Number(wmAngle.value);
    el('wmAngleOut').textContent = style.angle + '°';
    saveSettings();
    scheduleRender();
  };
  wmOpacity.oninput = () => {
    style.opacity = Number(wmOpacity.value);
    el('wmOpacityOut').textContent = style.opacity + '%';
    saveSettings();
    scheduleRender();
  };

  for (const btn of document.querySelectorAll('.swatch')) {
    btn.onclick = () => {
      style.color = btn.dataset.color.toLowerCase();
      saveSettings();
      syncControlsFromState();
      scheduleRender();
    };
  }
  customColor.oninput = () => {
    style.color = customColor.value.toLowerCase();
    saveSettings();
    syncControlsFromState();
    scheduleRender();
  };

  for (const btn of document.querySelectorAll('.seg-btn')) {
    btn.onclick = () => {
      style.format = btn.dataset.format === 'jpg' ? 'jpg' : 'png';
      saveSettings();
      syncControlsFromState();
      scheduleRender();
    };
  }

  el('resetStyleBtn').onclick = () => {
    discardUndoBuffer();
    undoBuffer = { type: 'style', style: { ...style } };
    Object.assign(style, DEFAULTS);
    saveSettings();
    syncControlsFromState();
    scheduleRender();
    showToast(tDict().styleResetToast, true);
  };

  el('downloadBtn').onclick = downloadAll;
  el('downloadCurrentBtn').onclick = () => {
    const active = items[activeIndex];
    if (active) downloadSingle(active);
  };

  // Boot with sample card immediately usable
  items = [createSampleItem(currentLang())];
  translate();
})();
