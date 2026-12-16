/* 이미지 크기 조절 */
(function () {
  'use strict';
  const I = window.IMF;
  const $ = I.$;
  const $$ = I.$$;
  const t = I.t;

  const state = {
    items: [],
    seq: 0,
    mode: 'px',
    width: null,
    height: null,
    lock: true,
    pct: 50,
    type: 'keep',
    runToken: 0
  };

  const els = {
    drop: $('#drop'),
    input: $('#file-input'),
    modeChips: $('#mode-chips'),
    pxFields: $('#px-fields'),
    pctFields: $('#pct-fields'),
    width: $('#width'),
    height: $('#height'),
    lock: $('#lock'),
    pxHint: $('#px-hint'),
    ratioNote: $('#ratio-note'),
    pctChips: $('#pct-chips'),
    pctVal: $('#pct-val'),
    format: $('#format'),
    reset: $('#reset'),
    rows: $('#rows'),
    empty: $('#empty'),
    summary: $('#summary'),
    sumCount: $('#sum-count'),
    sumBefore: $('#sum-before'),
    sumAfter: $('#sum-after'),
    zip: $('#zip'),
    progress: $('#progress')
  };

  if (!I.supportsType('image/webp')) {
    const opt = els.format.querySelector('option[value="image/webp"]');
    if (opt) opt.disabled = true;
  }

  /* 파일 목록 정렬 (A → Z / Z → A / 올린 순서) — 결과·ZIP 순서도 이 배열을 따른다 */
  let sort = null;

  /* 버튼에는 "실제 크기"가 아니라 "실제로 줄어드는 비율"을 적는다.
     25% 크기 = 75% 축소, 75% 크기 = 25% 축소. */
  function pctLabel(pct) {
    const p = Math.round(pct);
    if (p === 100) return t('resize.pctOrig');
    return t('resize.pctSmaller', { pct: 100 - p });
  }

  function el(tag, cls, text) {
    const node = document.createElement(tag);
    if (cls) node.className = cls;
    if (text != null) node.textContent = text;
    return node;
  }

  function makeThumb(img) {
    const size = 96;
    const c = I.makeCanvas(size, size);
    const ctx = c.getContext('2d');
    const s = Math.min(img.width, img.height);
    ctx.drawImage(img.src, (img.width - s) / 2, (img.height - s) / 2, s, s, 0, 0, size, size);
    return c.toDataURL('image/png');
  }

  function targetSize(ow, oh) {
    if (state.mode === 'pct') {
      const r = state.pct / 100;
      return { w: Math.max(1, Math.round(ow * r)), h: Math.max(1, Math.round(oh * r)) };
    }
    const w = state.width;
    const h = state.lock ? null : state.height;
    if (w && h) return { w: w, h: h };
    if (w && !h) return { w: w, h: Math.max(1, Math.round(oh * (w / ow))) };
    if (!w && h) return { w: Math.max(1, Math.round(ow * (h / oh))), h: h };
    return { w: ow, h: oh };
  }

  function mountRow(item) {
    const row = el('div', 'row');
    row.dataset.id = String(item.id);

    const thumb = el('img', 'thumb');
    thumb.alt = '';
    const meta = el('div', 'meta');
    const name = el('div', 'name', item.name);
    name.title = item.name;
    const sub = el('div', 'sub', t('common.row.preparing'));
    meta.appendChild(name);
    meta.appendChild(sub);

    const actions = el('div', 'actions');
    const dl = el('button', 'btn btn-ghost btn-sm', t('common.btn.download'));
    dl.type = 'button';
    dl.disabled = true;
    const del = el('button', 'btn btn-ghost btn-sm', '✕');
    del.type = 'button';
    del.setAttribute('aria-label', t('common.btn.removeAria', { name: item.name }));
    actions.appendChild(dl);
    actions.appendChild(del);

    row.appendChild(thumb);
    row.appendChild(meta);
    row.appendChild(actions);
    els.rows.appendChild(row);
    item.el = { row: row, thumb: thumb, sub: sub, dl: dl };

    del.addEventListener('click', function () {
      state.items = state.items.filter(function (x) { return x !== item; });
      row.remove();
      refresh();
    });
    dl.addEventListener('click', function () {
      if (item.blob) I.downloadBlob(item.blob, item.outName);
    });

    if (els.empty) els.empty.hidden = true;
  }

  function updateRow(item) {
    if (!item.el) return;
    if (item.thumbSrc) item.el.thumb.src = item.thumbSrc;
    const sub = item.el.sub;
    sub.textContent = '';

    if (item.status === 'error') {
      sub.appendChild(el('span', null, t('common.row.failed', { error: item.error || t('common.error.unknown') })));
      item.el.dl.disabled = true;
      return;
    }
    if (!item.blob || item.status === 'working') {
      sub.appendChild(el('span', null, t('common.working.short')));
      item.el.dl.disabled = true;
      return;
    }
    sub.appendChild(el('span', null,
      item.origW + '×' + item.origH + ' → ' + item.w + '×' + item.h));
    sub.appendChild(el('span', null,
      I.formatBytes(item.origSize) + ' → ' + I.formatBytes(item.outSize)));
    if (item.outName && item.outName !== item.name) sub.appendChild(el('span', null, '· ' + item.outName));
    item.el.dl.disabled = false;
  }

  function refresh() {
    const done = state.items.filter(function (x) { return x.status === 'done'; });
    if (!state.items.length) {
      els.summary.hidden = true;
      if (els.empty) els.empty.hidden = false;
      if (sort) sort.setCount(0);
      return;
    }
    if (els.empty) els.empty.hidden = true;
    els.summary.hidden = false;
    let before = 0, after = 0;
    done.forEach(function (x) { before += x.origSize; after += x.outSize; });
    els.sumCount.textContent = String(done.length);
    els.sumBefore.textContent = I.formatBytes(before);
    els.sumAfter.textContent = I.formatBytes(after);
    els.zip.disabled = done.length === 0;
    els.zip.textContent = done.length > 1 ? t('common.zipAll', { count: done.length }) : t('common.zipOne');
    if (sort) sort.setCount(state.items.length);
  }

  function showProgress(show, ratio) {
    if (!els.progress) return;
    els.progress.hidden = !show;
    const bar = els.progress.querySelector('i');
    if (bar) bar.style.width = Math.round((ratio || 0) * 100) + '%';
  }

  async function resizeOne(item) {
    const type = state.type === 'keep'
      ? (I.supportsType(item.file.type) ? item.file.type : 'image/png')
      : state.type;
    const outType = I.supportsType(type) ? type : 'image/jpeg';

    const img = await I.decodeImage(item.file);
    try {
      if (!item.thumbSrc) item.thumbSrc = makeThumb(img);
      item.origW = img.width;
      item.origH = img.height;
      const t = targetSize(img.width, img.height);
      item.w = t.w;
      item.h = t.h;

      const canvas = I.drawImageToCanvas(img, t.w, t.h, {
        background: outType === 'image/jpeg' ? '#ffffff' : null
      });
      const blob = await I.canvasToBlob(canvas, outType, outType === 'image/png' ? undefined : 0.92);
      return {
        blob: blob,
        name: I.fileNameFor(item.name, outType)
      };
    } finally {
      img.release();
    }
  }

  async function run() {
    const token = ++state.runToken;
    const list = state.items.slice();
    if (!list.length) { showProgress(false); refresh(); return; }
    showProgress(true, 0);
    let done = 0;
    for (let i = 0; i < list.length; i++) {
      const item = list[i];
      item.status = 'working';
      updateRow(item);
      try {
        const out = await resizeOne(item);
        if (token !== state.runToken) return;
        item.blob = out.blob;
        item.outName = out.name;
        item.outSize = out.blob.size;
        item.status = 'done';
      } catch (err) {
        if (token !== state.runToken) return;
        item.status = 'error';
        item.error = err && err.message ? err.message : String(err);
      }
      done++;
      updateRow(item);
      showProgress(true, done / list.length);
      refresh();
      if (done === 1 && item.origW) {
        els.pxHint.textContent = t('resize.pxHint', { w: item.origW, h: item.origH });
      }
    }
    if (token === state.runToken) { showProgress(false); refresh(); }
  }

  let timer = null;
  function scheduleRun() {
    clearTimeout(timer);
    timer = setTimeout(run, 300);
  }

  function addFiles(files) {
    files.forEach(function (file) {
      if (I.isHeic(file)) { I.toast(I.HEIC_MSG, true, 9000, I.HEIC_ACTION); return; }
      const item = { id: ++state.seq, file: file, name: file.name, origSize: file.size, status: 'waiting', thumbSrc: null };
      state.items.push(item);
      mountRow(item);
    });
    refresh();
    if (sort) sort.apply();
    scheduleRun();
  }

  sort = I.setupSortBar(els.rows, function (mode) {
    state.items = I.sortItems(state.items, mode);
    I.reorderRows(state.items);
    refresh();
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
      els.pxFields.hidden = state.mode !== 'px';
      els.pctFields.hidden = state.mode !== 'pct';
      scheduleRun();
    });
  });

  $$('.chip', els.pctChips).forEach(function (btn) {
    btn.addEventListener('click', function () {
      state.pct = parseInt(btn.dataset.pct, 10);
      $$('.chip', els.pctChips).forEach(function (b) {
        b.setAttribute('aria-pressed', String(b === btn));
      });
      els.pctVal.textContent = pctLabel(state.pct);
      scheduleRun();
    });
  });

  /* 칩 문구를 현재 언어·실제 축소 비율에 맞춰 다시 적는다 */
  $$('.chip', els.pctChips).forEach(function (b) {
    const pct = parseInt(b.dataset.pct, 10);
    b.textContent = pctLabel(pct);
    b.setAttribute('aria-label', pctLabel(pct));
  });
  els.pctVal.textContent = pctLabel(state.pct);

  els.width.addEventListener('input', function () {
    state.width = Math.round(I.readNumber(els.width, 0)) || null;
    scheduleRun();
  });
  els.height.addEventListener('input', function () {
    state.height = Math.round(I.readNumber(els.height, 0)) || null;
    scheduleRun();
  });
  els.lock.addEventListener('change', function () {
    state.lock = els.lock.checked;
    els.height.disabled = state.lock;
    if (state.lock) {
      els.height.value = '';
      state.height = null;
      els.ratioNote.textContent = t('resize.ratioLocked');
    } else {
      els.ratioNote.textContent = t('resize.ratioFree');
    }
    scheduleRun();
  });
  els.format.addEventListener('change', function () {
    state.type = els.format.value;
    scheduleRun();
  });
  els.reset.addEventListener('click', function () {
    state.runToken++;
    state.items.forEach(function (item) { if (item.el) item.el.row.remove(); });
    state.items = [];
    refresh();
  });

  els.zip.addEventListener('click', async function () {
    const done = state.items.filter(function (x) { return x.status === 'done' && x.blob; });
    if (!done.length) return;
    if (done.length === 1) { I.downloadBlob(done[0].blob, done[0].outName); return; }
    els.zip.disabled = true;
    const original = els.zip.textContent;
    els.zip.textContent = t('common.zip.making');
    try {
      const used = {};
      const entries = done.map(function (x) { return { name: I.uniqueName(I.zipPath(x, x.outName), used), blob: x.blob }; });
      const zipBlob = await I.buildZip(entries);
      I.downloadBlob(zipBlob, 'filefeather-resized.zip');
      I.toast(t('common.zip.created'));
    } catch (err) {
      I.toast(t('common.zip.failed'), true);
    } finally {
      els.zip.textContent = original;
      els.zip.disabled = false;
    }
  });

  refresh();
})();
