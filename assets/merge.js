/* 이미지 합치기 — 가로/세로/그리드 배치를 계산해 미리보기를 그리고, 같은 배치로 원본 크기 결과를 만든다. */
(function () {
  'use strict';
  const I = window.IMF;
  const $ = I.$;
  const $$ = I.$$;
  const t = I.t;

  const MAX_SIDE = 16000;
  const MAX_AREA = 80 * 1000 * 1000;

  const state = {
    items: [],
    seq: 0,
    mode: 'h',
    cols: 2,
    gap: 12,
    bg: '#ffffff',
    type: 'image/jpeg',
    renderToken: 0
  };

  const els = {
    drop: $('#drop'),
    input: $('#file-input'),
    modeChips: $('#mode-chips'),
    gridField: $('#grid-field'),
    cols: $('#cols'),
    gap: $('#gap'),
    gapVal: $('#gap-val'),
    bg: $('#bg'),
    format: $('#format'),
    reset: $('#reset'),
    orderList: $('#order-list'),
    empty: $('#empty'),
    previewWrap: $('#preview-wrap'),
    preview: $('#preview'),
    previewNote: $('#preview-note'),
    summary: $('#summary'),
    sumSize: $('#sum-size'),
    save: $('#save'),
    progress: $('#progress')
  };

  if (!I.supportsType('image/webp')) {
    const opt = els.format.querySelector('option[value="image/webp"]');
    if (opt) opt.disabled = true;
  }

  /* 파일 목록 정렬 (A → Z / Z → A / 올린 순서) — 합치는 순서도 이 배열을 따른다 */
  let sort = null;

  function el(tag, cls, text) {
    const node = document.createElement(tag);
    if (cls) node.className = cls;
    if (text != null) node.textContent = text;
    return node;
  }

  function iconBtn(label, text, onClick, disabled) {
    const b = el('button', 'icon-btn', text);
    b.type = 'button';
    b.setAttribute('aria-label', label);
    b.title = label;
    b.disabled = !!disabled;
    b.addEventListener('click', onClick);
    return b;
  }

  function makeThumb(img) {
    const size = 88;
    const c = I.makeCanvas(size, size);
    const ctx = c.getContext('2d');
    const s = Math.min(img.width, img.height);
    ctx.drawImage(img.src, (img.width - s) / 2, (img.height - s) / 2, s, s, 0, 0, size, size);
    return c.toDataURL('image/png');
  }

  /* 배치 계산: 모든 좌표는 결과 원본 픽셀 기준 */
  function layout() {
    const list = state.items;
    if (!list.length) return null;
    const gap = state.gap;
    if (state.mode === 'h') {
      let h = 0;
      list.forEach(function (x) { h = Math.max(h, x.img.height); });
      const draws = [];
      let x = 0;
      list.forEach(function (item) {
        const w = Math.max(1, Math.round(item.img.width * (h / item.img.height)));
        draws.push({ img: item.img, x: x, y: 0, w: w, h: h });
        x += w + gap;
      });
      return { w: Math.max(1, x - gap), h: h, draws: draws };
    }
    if (state.mode === 'v') {
      let w = 0;
      list.forEach(function (x) { w = Math.max(w, x.img.width); });
      const draws = [];
      let y = 0;
      list.forEach(function (item) {
        const h = Math.max(1, Math.round(item.img.height * (w / item.img.width)));
        draws.push({ img: item.img, x: 0, y: y, w: w, h: h });
        y += h + gap;
      });
      return { w: w, h: Math.max(1, y - gap), draws: draws };
    }
    /* 그리드 */
    const cols = Math.min(state.cols, Math.max(1, list.length));
    let cellW = 0, cellH = 0;
    list.forEach(function (x) {
      cellW = Math.max(cellW, x.img.width);
      cellH = Math.max(cellH, x.img.height);
    });
    const rows = Math.ceil(list.length / cols);
    const draws = list.map(function (item, i) {
      const r = Math.floor(i / cols);
      const c = i % cols;
      const s = Math.min(cellW / item.img.width, cellH / item.img.height);
      const w = Math.max(1, Math.round(item.img.width * s));
      const h = Math.max(1, Math.round(item.img.height * s));
      const cx = c * (cellW + gap) + Math.round((cellW - w) / 2);
      const cy = r * (cellH + gap) + Math.round((cellH - h) / 2);
      return { img: item.img, x: cx, y: cy, w: w, h: h };
    });
    return {
      w: Math.max(1, cols * cellW + (cols - 1) * gap),
      h: Math.max(1, rows * cellH + (rows - 1) * gap),
      draws: draws
    };
  }

  function paint(ctx, plan, scale) {
    ctx.fillStyle = state.bg;
    ctx.fillRect(0, 0, plan.w * scale, plan.h * scale);
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    plan.draws.forEach(function (d) {
      ctx.drawImage(d.img.src, d.x * scale, d.y * scale, d.w * scale, d.h * scale);
    });
  }

  function renderOrder() {
    els.orderList.textContent = '';
    els.empty.hidden = state.items.length > 0;
    els.orderList.hidden = state.items.length === 0;
    if (sort) sort.setCount(state.items.length);
    state.items.forEach(function (item, i) {
      const row = el('div', 'order-item');
      row.appendChild(el('span', 'num', String(i + 1)));
      const img = el('img');
      img.alt = '';
      img.src = item.thumb || '';
      row.appendChild(img);

      const meta = el('div', 'meta');
      const name = el('div', 'name', item.name);
      name.title = item.name;
      meta.appendChild(name);
      meta.appendChild(el('div', 'sub', item.img.width + '×' + item.img.height + ' · ' + I.formatBytes(item.size)));
      row.appendChild(meta);

      const mv = el('div', 'mv');
      mv.appendChild(iconBtn(t('merge.moveUp', { name: item.name }), '↑', function () { move(i, -1); }, i === 0));
      mv.appendChild(iconBtn(t('merge.moveDown', { name: item.name }), '↓', function () { move(i, 1); }, i === state.items.length - 1));
      mv.appendChild(iconBtn(t('common.btn.removeAria', { name: item.name }), '✕', function () { remove(item); }, false));
      row.appendChild(mv);
      els.orderList.appendChild(row);
    });
  }

  function move(index, delta) {
    const to = index + delta;
    if (to < 0 || to >= state.items.length) return;
    const [item] = state.items.splice(index, 1);
    state.items.splice(to, 0, item);
    renderOrder();
    update();
    I.toast(t('merge.moved'));
  }

  function remove(item) {
    state.items = state.items.filter(function (x) { return x !== item; });
    if (item.img && item.img.release) item.img.release();
    renderOrder();
    update();
  }

  async function update() {
    const token = ++state.renderToken;
    const plan = layout();
    if (!plan) {
      els.previewWrap.hidden = true;
      els.summary.hidden = true;
      els.previewNote.textContent = t('merge.preview.none');
      return;
    }
    els.previewWrap.hidden = false;
    els.summary.hidden = false;
    if (!state.items.length) {
      els.save.disabled = true;
      return;
    }
    const tooBig = plan.w > MAX_SIDE || plan.h > MAX_SIDE || plan.w * plan.h > MAX_AREA;
    els.save.disabled = tooBig || state.items.length < 2;
    els.sumSize.textContent = t('merge.size', { w: plan.w, h: plan.h, count: state.items.length });
    if (tooBig) {
      els.previewNote.textContent = t('merge.error.limit', { w: plan.w, h: plan.h });
      els.previewWrap.hidden = true;
      return;
    }
    els.previewNote.textContent = state.items.length < 2 ? t('merge.needTwo') : t('merge.previewNote');

    const scale = Math.min(1, 900 / plan.w, 420 / plan.h);
    const canvas = els.preview;
    canvas.width = Math.max(1, Math.round(plan.w * scale));
    canvas.height = Math.max(1, Math.round(plan.h * scale));
    if (token !== state.renderToken) return;
    paint(canvas.getContext('2d'), plan, scale);
  }

  async function addFiles(files) {
    for (let i = 0; i < files.length; i++) {
      const file = files[i];
      if (I.isHeic(file)) { I.toast(I.HEIC_MSG, true, 9000, I.HEIC_ACTION); continue; }
      try {
        const img = await I.decodeImage(file);
        const item = { id: ++state.seq, file: file, name: file.name, size: file.size, img: img, thumb: makeThumb(img) };
        state.items.push(item);
      } catch (err) {
        I.toast(t('common.row.failed', { error: err && err.message ? err.message : String(err) }), true);
      }
    }
    renderOrder();
    update();
    if (sort) sort.apply();
  }

  sort = I.setupSortBar(els.orderList, function (mode) {
    state.items = I.sortItems(state.items, mode);
    renderOrder();
    update();
  });

  I.setupDropzone(els.drop, addFiles);
  I.enablePaste(addFiles);
  I.consumeHandoff(function (files) {
    addFiles(files);
    I.toast(t('common.handoff.started', { count: files.length }));
  });

  $$('.chip', els.modeChips).forEach(function (btn) {
    btn.addEventListener('click', function () {
      state.mode = btn.dataset.mode;
      $$('.chip', els.modeChips).forEach(function (b) {
        b.setAttribute('aria-pressed', String(b === btn));
      });
      els.gridField.hidden = state.mode !== 'grid';
      update();
    });
  });

  els.cols.addEventListener('change', function () {
    state.cols = parseInt(els.cols.value, 10) || 2;
    update();
  });
  els.gap.addEventListener('input', function () {
    state.gap = Math.max(0, Math.min(120, Math.round(I.readNumber(els.gap, 0))));
    els.gapVal.textContent = state.gap + 'px';
    update();
  });
  els.bg.addEventListener('input', function () {
    state.bg = els.bg.value || '#ffffff';
    update();
  });
  els.format.addEventListener('change', function () {
    state.type = els.format.value;
  });

  els.reset.addEventListener('click', function () {
    state.items.forEach(function (item) { if (item.img && item.img.release) item.img.release(); });
    state.items = [];
    renderOrder();
    update();
    I.toast(t('merge.cleared'));
  });

  els.save.addEventListener('click', async function () {
    const plan = layout();
    if (!plan || state.items.length < 2) { I.toast(t('merge.needTwo'), true); return; }
    const type = I.supportsType(state.type) ? state.type : 'image/jpeg';
    els.save.disabled = true;
    const original = els.save.textContent;
    els.save.textContent = t('common.working.short');
    try {
      const canvas = I.makeCanvas(plan.w, plan.h);
      paint(canvas.getContext('2d'), plan, 1);
      const blob = await I.canvasToBlob(canvas, type, type === 'image/png' ? undefined : 0.92);
      I.downloadBlob(blob, 'filefeather-merged.' + I.mimeExt(type));
      I.toast(t('merge.downloaded'));
    } catch (err) {
      I.toast(t('merge.error.build'), true);
    } finally {
      els.save.textContent = original;
      update();
    }
  });

  els.previewWrap.hidden = true;
  els.summary.hidden = true;
  els.previewNote.textContent = t('merge.preview.none');
  renderOrder();
  update();
})();
