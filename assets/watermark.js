/* 워터마크 넣기 — 텍스트/로고 이미지, 여러 장 일괄(ZIP) */
(function () {
  'use strict';
  const I = window.IMF;
  const $ = I.$;
  const $$ = I.$$;
  const t = I.t;

  const PREVIEW_MAX = 1400;

  const state = {
    items: [],
    seq: 0,
    selected: null,
    base: null,
    width: 0,
    height: 0,
    mode: 'text',
    text: '',
    sizeText: 6,
    sizeLogo: 18,
    opacity: 0.7,
    color: '#ffffff',
    pos: 'br',
    tile: false,
    format: 'image/png',
    logo: null,
    busy: false
  };

  const SIZE = {
    text: { min: 2, max: 20, def: 6, label: 'watermark.sizeTextLabel', note: 'watermark.sizeTextNote' },
    logo: { min: 5, max: 60, def: 18, label: 'watermark.sizeLogoLabel', note: 'watermark.sizeLogoNote' }
  };

  const els = {
    drop: $('#drop'),
    input: $('#file-input'),
    modeChips: $('#mode-chips'),
    textFields: $('#text-fields'),
    logoFields: $('#logo-fields'),
    text: $('#text'),
    textNote: $('#text-note'),
    swatches: $('#swatches'),
    color: $('#color'),
    logoPick: $('#logo-pick'),
    logoInput: $('#logo-input'),
    logoThumbBox: $('#logo-thumb-box'),
    logoName: $('#logo-name'),
    logoSub: $('#logo-sub'),
    size: $('#size'),
    sizeLabel: $('#size-label'),
    sizeVal: $('#size-val'),
    sizeNote: $('#size-note'),
    opacity: $('#opacity'),
    opacityVal: $('#opacity-val'),
    posGrid: $('#pos-grid'),
    tile: $('#tile'),
    format: $('#format'),
    download: $('#download'),
    dlNote: $('#dl-note'),
    previewWrap: $('#preview-wrap'),
    preview: $('#preview'),
    listPanel: $('#list-panel'),
    listCount: $('#list-count'),
    wmList: $('#wm-list'),
    status: $('#status'),
    statusText: $('#status-text'),
    progress: $('#progress')
  };

  /* 파일 목록 정렬 (A → Z / Z → A / 올린 순서) — ZIP 순서도 이 배열을 따른다 */
  let sort = null;

  function fontFor(px) {    return '700 ' + px + 'px "Pretendard", -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Noto Sans KR", sans-serif';
  }

  function sizeValue() {
    return state.mode === 'text' ? state.sizeText : state.sizeLogo;
  }

  /* ── 그리기 ─────────────────────────────────────── */
  function paintText(ctx, W, H) {
    const text = (state.text || '').trim();
    if (!text) return;
    const fontSize = Math.max(7, W * (state.sizeText / 100));

    ctx.save();
    ctx.font = fontFor(fontSize);
    ctx.globalAlpha = state.opacity;
    ctx.fillStyle = state.color;
    ctx.textBaseline = 'middle';
    ctx.shadowColor = 'rgba(0,0,0,0.35)';
    ctx.shadowBlur = Math.max(1, fontSize * 0.12);
    ctx.shadowOffsetX = 0;
    ctx.shadowOffsetY = Math.max(0.5, fontSize * 0.03);

    if (state.tile) {
      ctx.textAlign = 'center';
      const gapX = ctx.measureText(text).width + fontSize * 2.2;
      const gapY = fontSize * 3.6;
      const span = Math.hypot(W, H) / 2 + fontSize;
      ctx.translate(W / 2, H / 2);
      ctx.rotate(-Math.PI / 9);
      for (let y = -span; y <= span; y += gapY) {
        for (let x = -span; x <= span; x += gapX) {
          ctx.fillText(text, x, y);
        }
      }
      ctx.restore();
      return;
    }

    const pad = Math.round(W * 0.035);
    const v = state.pos.charAt(0);
    const h = state.pos.charAt(1);
    const x = h === 'l' ? pad : h === 'r' ? W - pad : W / 2;
    const y = v === 't' ? pad + fontSize / 2 : v === 'b' ? H - pad - fontSize / 2 : H / 2;
    ctx.textAlign = h === 'l' ? 'left' : h === 'r' ? 'right' : 'center';
    ctx.fillText(text, x, y);
    ctx.restore();
  }

  function paintLogo(ctx, W, H) {
    const logo = state.logo;
    if (!logo || !logo.canvas) return;
    const lw = Math.max(8, W * (state.sizeLogo / 100));
    const lh = Math.max(1, lw * (logo.canvas.height / logo.canvas.width));

    ctx.save();
    ctx.globalAlpha = state.opacity;

    if (state.tile) {
      const gapX = lw * 1.7;
      const gapY = lh * 1.9;
      const span = Math.hypot(W, H) / 2 + Math.max(lw, lh);
      ctx.translate(W / 2, H / 2);
      ctx.rotate(-Math.PI / 9);
      for (let y = -span; y <= span; y += gapY) {
        for (let x = -span; x <= span; x += gapX) {
          ctx.drawImage(logo.canvas, x - lw / 2, y - lh / 2, lw, lh);
        }
      }
      ctx.restore();
      return;
    }

    const pad = Math.round(W * 0.035);
    const v = state.pos.charAt(0);
    const h = state.pos.charAt(1);
    const x = h === 'l' ? pad : h === 'r' ? W - pad - lw : (W - lw) / 2;
    const y = v === 't' ? pad : v === 'b' ? H - pad - lh : (H - lh) / 2;
    ctx.drawImage(logo.canvas, x, y, lw, lh);
    ctx.restore();
  }

  function paintMark(ctx, W, H) {
    if (state.mode === 'logo') paintLogo(ctx, W, H);
    else paintText(ctx, W, H);
  }

  /* ── 미리보기 ───────────────────────────────────── */
  function render() {
    if (!state.base) return;
    const scale = Math.min(1, PREVIEW_MAX / state.width, PREVIEW_MAX / state.height);
    const w = Math.max(1, Math.round(state.width * scale));
    const h = Math.max(1, Math.round(state.height * scale));
    if (els.preview.width !== w) els.preview.width = w;
    if (els.preview.height !== h) els.preview.height = h;
    const ctx = els.preview.getContext('2d');
    ctx.clearRect(0, 0, w, h);
    ctx.drawImage(state.base, 0, 0, w, h);
    paintMark(ctx, w, h);
    updateStatus();
  }

  function posLabel(pos) {
    return t('watermark.pos.' + pos);
  }

  function updateStatus() {
    if (!state.base) return;
    const idx = state.items.indexOf(state.selected);
    const parts = [state.width + ' × ' + state.height + ' px'];
    parts.push(state.format === 'image/png' ? 'PNG' : 'JPG');
    if (state.items.length > 1 && idx >= 0) parts.push(t('watermark.status.photoIndex', { i: idx + 1, n: state.items.length }));
    if (state.mode === 'text') {
      if (!(state.text || '').trim()) parts.push(t('watermark.status.enterText'));
      else parts.push(state.tile ? t('watermark.status.textTile') : t('watermark.status.textPos', { pos: posLabel(state.pos) }));
    } else if (!state.logo) {
      parts.push(t('watermark.status.pickLogo'));
    } else {
      parts.push(state.tile ? t('watermark.status.logoTile') : t('watermark.status.logoPos', { pos: posLabel(state.pos) }));
    }
    els.status.hidden = false;
    els.statusText.textContent = parts.join(' · ');
  }

  function markReady() {
    if (!state.items.length) return { ok: false, why: t('watermark.why.noItems') };
    if (state.mode === 'text' && !(state.text || '').trim()) {
      return { ok: false, why: t('watermark.why.noText') };
    }
    if (state.mode === 'logo' && !state.logo) {
      return { ok: false, why: t('watermark.why.noLogo') };
    }
    return { ok: true, why: '' };
  }

  function updateDownload() {
    const r = markReady();
    const n = state.items.length;
    els.download.disabled = !r.ok || state.busy;
    if (!state.busy) {
      els.download.textContent = n > 1
        ? t('watermark.dl.all', { n: n })
        : t('watermark.dl.one');
    }
    if (!r.ok) els.dlNote.textContent = r.why;
    else if (n > 1) els.dlNote.textContent = t('watermark.dlNote.multi', { n: n });
    else els.dlNote.textContent = t('watermark.dlNote.one');
  }

  /* ── 목록 ───────────────────────────────────────── */
  function thumbOf(img) {
    const size = 96;
    const s = Math.min(img.width, img.height);
    const c = I.makeCanvas(size, size);
    const ctx = c.getContext('2d');
    ctx.drawImage(img.src, (img.width - s) / 2, (img.height - s) / 2, s, s, 0, 0, size, size);
    return c.toDataURL('image/png');
  }

  function thumbOfCanvas(canvas) {
    const box = 96;
    const r = Math.min(box / canvas.width, box / canvas.height);
    const w = Math.max(1, Math.round(canvas.width * r));
    const h = Math.max(1, Math.round(canvas.height * r));
    const c = I.makeCanvas(w, h);
    c.getContext('2d').drawImage(canvas, 0, 0, w, h);
    return c.toDataURL('image/png');
  }

  function renderList() {
    if (!els.listPanel) return;
    els.listPanel.hidden = state.items.length === 0;
    if (sort) sort.setCount(state.items.length);
    els.wmList.textContent = '';
    els.listCount.textContent = state.items.length ? t('watermark.listCount', { n: state.items.length }) : '';
    state.items.forEach(function (item) {
      const wrap = document.createElement('div');
      wrap.className = 'wm-item';
      wrap.setAttribute('aria-pressed', String(item === state.selected));

      const pick = document.createElement('button');
      pick.type = 'button';
      pick.className = 'pick';
      pick.title = item.name;
      pick.setAttribute('aria-label', t('watermark.aria.preview', { name: item.name }));
      const img = document.createElement('img');
      img.alt = '';
      if (item.thumbSrc) img.src = item.thumbSrc;
      pick.appendChild(img);
      pick.addEventListener('click', function () {
        if (item !== state.selected) selectItem(item);
      });

      const x = document.createElement('button');
      x.type = 'button';
      x.className = 'x';
      x.textContent = '✕';
      x.setAttribute('aria-label', t('watermark.aria.remove', { name: item.name }));
      x.addEventListener('click', function (e) {
        e.stopPropagation();
        removeItem(item);
      });

      wrap.appendChild(pick);
      wrap.appendChild(x);
      els.wmList.appendChild(wrap);
    });
  }

  async function selectItem(item) {
    state.selected = item;
    state.base = null;
    renderList();
    if (!item) {
      els.previewWrap.hidden = true;
      els.status.hidden = true;
      updateDownload();
      return;
    }
    els.previewWrap.hidden = false;
    try {
      const img = await I.decodeImage(item.file);
      if (state.selected !== item) { img.release(); return; }
      const c = I.makeCanvas(img.width, img.height);
      c.getContext('2d').drawImage(img.src, 0, 0);
      img.release();
      state.base = c;
      state.width = c.width;
      state.height = c.height;
      render();
      updateDownload();
    } catch (err) {
      if (state.selected !== item) return;
      state.base = null;
      els.status.hidden = true;
      els.previewWrap.hidden = true;
      if (I.isHeic(item.file)) I.toast(I.HEIC_MSG, true, 9000, I.HEIC_ACTION);
      else I.toast(t('watermark.openFail'), true);
      updateDownload();
    }
  }

  function removeItem(item) {
    const at = state.items.indexOf(item);
    if (at < 0) return;
    state.items.splice(at, 1);
    if (state.selected === item) {
      state.selected = null;
      state.base = null;
      const next = state.items[Math.min(at, state.items.length - 1)] || null;
      selectItem(next);
    } else {
      renderList();
    }
    if (!state.items.length) {
      els.previewWrap.hidden = true;
      els.status.hidden = true;
    }
    updateDownload();
  }

  function makeItem(file) {
    return { id: ++state.seq, file: file, name: file.name || t('watermark.photo'), thumbSrc: '' };
  }

  async function addFiles(files) {
    const list = Array.prototype.slice.call(files || []);
    if (!list.length) return;
    let added = 0;
    for (let i = 0; i < list.length; i++) {
      const file = list[i];
      if (I.isHeic(file)) { I.toast(I.HEIC_MSG, true, 9000, I.HEIC_ACTION); continue; }
      const item = makeItem(file);
      state.items.push(item);
      added++;
      try {
        const img = await I.decodeImage(file);
        item.thumbSrc = thumbOf(img);
        img.release();
      } catch (err) { /* 썸네일이 없어도 목록에는 남긴다 */ }
    }
    renderList();
    updateDownload();
    if (added) {
      if (!state.selected) selectItem(state.items[0]);
      else render();
      if (sort) sort.apply();
      I.toast(t('watermark.uploaded', { n: added }));
    }
  }

  sort = I.setupSortBar(els.wmList, function (mode) {
    state.items = I.sortItems(state.items, mode);
    renderList();
    updateStatus();
  });

  /* ── 모드·옵션 ─────────────────────────────────── */
  function applyMode(mode) {
    state.mode = mode;
    $$('.chip', els.modeChips).forEach(function (b) {
      b.setAttribute('aria-pressed', String(b.dataset.mode === mode));
    });
    els.textFields.hidden = mode !== 'text';
    els.logoFields.hidden = mode !== 'logo';
    const cfg = SIZE[mode];
    els.sizeLabel.textContent = t(cfg.label);
    els.size.min = String(cfg.min);
    els.size.max = String(cfg.max);
    const v = sizeValue();
    els.size.value = String(v);
    els.sizeVal.textContent = v + '%';
    els.sizeNote.textContent = t(cfg.note);
    render();
    updateDownload();
  }

  function setColor(hex, fromSwatch) {
    state.color = hex;
    if (els.color.value.toLowerCase() !== String(hex).toLowerCase()) els.color.value = hex;
    $$('.swatch', els.swatches).forEach(function (b) {
      b.setAttribute('aria-pressed', String(!!fromSwatch && b.dataset.color === hex));
    });
    render();
  }

  async function loadLogo(file) {
    if (!file) return;
    if (I.isHeic(file)) { I.toast(I.HEIC_MSG, true, 9000, I.HEIC_ACTION); return; }
    try {
      const img = await I.decodeImage(file);
      const c = I.makeCanvas(img.width, img.height);
      c.getContext('2d').drawImage(img.src, 0, 0);
      img.release();
      state.logo = { canvas: c, name: file.name, width: c.width, height: c.height };
      els.logoThumbBox.textContent = '';
      const th = document.createElement('img');
      th.alt = '';
      th.src = thumbOfCanvas(c);
      els.logoThumbBox.appendChild(th);
      els.logoName.textContent = file.name;
      els.logoSub.textContent = c.width + ' × ' + c.height + ' px';
      render();
      updateDownload();
      I.toast(t('watermark.logoLoaded'));
    } catch (err) {
      I.toast(t('watermark.logoFail'), true);
    }
  }

  function setProgress(ratio) {
    if (!els.progress) return;
    els.progress.hidden = ratio <= 0;
    const bar = els.progress.querySelector('i');
    if (bar) bar.style.width = Math.round(Math.max(0, Math.min(1, ratio)) * 100) + '%';
  }

  /* ── 저장 ───────────────────────────────────────── */
  async function downloadAll() {
    const ready = markReady();
    if (!ready.ok || state.busy || !state.items.length) return;

    state.busy = true;
    updateDownload();
    els.download.textContent = t('watermark.making');
    setProgress(0.01);

    const quality = state.format === 'image/png' ? undefined : 0.92;
    const used = {};
    const entries = [];

    try {
      for (let i = 0; i < state.items.length; i++) {
        const item = state.items[i];
        const img = await I.decodeImage(item.file);
        let canvas;
        try {
          canvas = I.makeCanvas(img.width, img.height);
          const ctx = canvas.getContext('2d');
          if (state.format === 'image/jpeg') {
            ctx.fillStyle = '#ffffff';
            ctx.fillRect(0, 0, canvas.width, canvas.height);
          }
          ctx.drawImage(img.src, 0, 0, canvas.width, canvas.height);
          paintMark(ctx, canvas.width, canvas.height);
        } finally {
          img.release();
        }
        const blob = await I.canvasToBlob(canvas, state.format, quality);
        entries.push({
          name: I.uniqueName(I.zipPath(item, I.fileNameFor(item.name, state.format)), used),
          blob: blob
        });
        setProgress((i + 1) / state.items.length);
      }

      if (!entries.length) throw new Error(t('watermark.noResult'));
      if (entries.length === 1) {
        I.downloadBlob(entries[0].blob, entries[0].name);
        I.toast(t('watermark.oneDone'));
      } else {
        const zipBlob = await I.buildZip(entries);
        I.downloadBlob(zipBlob, 'filefeather-watermark.zip');
        I.toast(t('watermark.manyDone', { n: entries.length }));
      }
    } catch (err) {
      I.toast(t('watermark.fail', { error: err && err.message ? err.message : err }), true);
    } finally {
      state.busy = false;
      setProgress(0);
      updateDownload();
      updateStatus();
    }
  }

  /* ── 이벤트 ─────────────────────────────────────── */
  I.setupDropzone(els.drop, addFiles);
  I.enablePaste(addFiles);
  I.consumeHandoff(function (files) {
    addFiles(files);
  });

  $$('.chip', els.modeChips).forEach(function (btn) {
    btn.addEventListener('click', function () { applyMode(btn.dataset.mode); });
  });

  els.text.addEventListener('input', function () {
    state.text = els.text.value;
    els.textNote.textContent = (state.text || '').trim()
      ? t('watermark.textNote.filled')
      : t('watermark.textNote.empty');
    render();
    updateDownload();
  });

  $$('.swatch', els.swatches).forEach(function (btn) {
    btn.addEventListener('click', function () { setColor(btn.dataset.color, true); });
  });
  els.color.addEventListener('input', function () { setColor(els.color.value, false); });

  els.size.addEventListener('input', function () {
    const v = parseInt(els.size.value, 10);
    if (state.mode === 'text') state.sizeText = v;
    else state.sizeLogo = v;
    els.sizeVal.textContent = v + '%';
    render();
  });

  els.opacity.addEventListener('input', function () {
    state.opacity = parseInt(els.opacity.value, 10) / 100;
    els.opacityVal.textContent = els.opacity.value + '%';
    render();
  });

  $$('button', els.posGrid).forEach(function (btn) {
    btn.addEventListener('click', function () {
      state.pos = btn.dataset.pos;
      state.tile = false;
      els.tile.setAttribute('aria-pressed', 'false');
      $$('button', els.posGrid).forEach(function (b) {
        b.setAttribute('aria-pressed', String(b === btn));
      });
      render();
    });
  });

  els.tile.addEventListener('click', function () {
    state.tile = !state.tile;
    els.tile.setAttribute('aria-pressed', String(state.tile));
    if (state.tile) {
      $$('button', els.posGrid).forEach(function (b) { b.setAttribute('aria-pressed', 'false'); });
    } else {
      const current = els.posGrid.querySelector('[data-pos="' + state.pos + '"]');
      if (current) current.setAttribute('aria-pressed', 'true');
    }
    render();
  });

  els.format.addEventListener('change', function () {
    state.format = els.format.value;
    render();
  });

  els.logoPick.addEventListener('click', function () { els.logoInput.click(); });
  els.logoInput.addEventListener('change', function () {
    if (els.logoInput.files && els.logoInput.files.length) loadLogo(els.logoInput.files[0]);
    els.logoInput.value = '';
  });

  els.download.addEventListener('click', downloadAll);

  els.opacityVal.textContent = Math.round(state.opacity * 100) + '%';
  applyMode('text');
  updateDownload();
})();
