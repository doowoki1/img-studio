/* 이미지 자르기 — 여러 장(ZIP 포함)을 한 번에 올리고, 한 장을 저장하면 다음 사진이 바로 열린다. */
(function () {
  'use strict';
  const I = window.IMF;
  const $ = I.$;
  const $$ = I.$$;
  const t = I.t;

  const state = {
    items: [],
    seq: 0,
    currentId: 0,
    base: null,
    width: 0,
    height: 0,
    name: '',
    mime: 'image/png',
    crop: { x: 0.1, y: 0.1, w: 0.8, h: 0.8 },
    ratio: 0,
    drag: null,
    outBlob: null,
    outName: '',
    outUrl: '',
    loadToken: 0
  };

  const els = {
    drop: $('#drop'),
    input: $('#file-input'),
    stage: $('#stage'),
    holder: $('#holder'),
    canvas: $('#work-img'),
    overlay: $('#overlay'),
    box: $('#cropbox'),
    ratioChips: $('#ratio-chips'),
    rotLeft: $('#rot-left'),
    rotRight: $('#rot-right'),
    apply: $('#apply'),
    resetBox: $('#reset-box'),
    cropSize: $('#crop-size'),
    origSize: $('#orig-size'),
    resultPanel: $('#result-panel'),
    resultThumb: $('#result-thumb'),
    resultName: $('#result-name'),
    resultSub: $('#result-sub'),
    resultDl: $('#result-dl'),
    queuePanel: $('#queue-panel'),
    queueList: $('#queue-list'),
    queuePos: $('#queue-pos'),
    queueName: $('#queue-name'),
    queueDone: $('#queue-done'),
    prev: $('#prev-file'),
    next: $('#next-file'),
    skip: $('#skip-file'),
    queueZip: $('#queue-zip')
  };

  /* 파일 목록 정렬 (A → Z / Z → A / 올린 순서) — 다음 사진 순서와 ZIP 순서도 이 배열을 따른다 */
  let sort = null;

  const MIN = 0.03;

  function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }

  function currentItem() {
    let found = null;
    state.items.forEach(function (x) { if (x.id === state.currentId) found = x; });
    return found;
  }

  function currentIndex() {
    for (let i = 0; i < state.items.length; i++) {
      if (state.items[i].id === state.currentId) return i;
    }
    return -1;
  }

  function render() {
    const c = state.crop;
    els.box.style.left = (c.x * 100) + '%';
    els.box.style.top = (c.y * 100) + '%';
    els.box.style.width = (c.w * 100) + '%';
    els.box.style.height = (c.h * 100) + '%';
    if (state.width) {
      const w = Math.max(1, Math.round(c.w * state.width));
      const h = Math.max(1, Math.round(c.h * state.height));
      els.cropSize.textContent = w + ' × ' + h + ' px';
    }
  }

  /* 비율은 픽셀 기준이므로 정규화 좌표로 옮길 때 이미지 비율을 곱해 보정한다 */
  function ratioK() {
    if (!state.ratio || !state.width || !state.height) return 0;
    return (state.width / state.height) / state.ratio;
  }

  function clampInside(rect) {
    let w = Math.min(Math.max(rect.w, MIN), 1);
    let h = Math.min(Math.max(rect.h, MIN), 1);
    let x = clamp(rect.x, 0, 1 - w);
    let y = clamp(rect.y, 0, 1 - h);
    return { x: x, y: y, w: w, h: h };
  }

  function setCrop(rect) {
    state.crop = clampInside(rect);
    render();
  }

  function fitRatioTo(rect) {
    const k = ratioK();
    if (!k) return rect;
    let w = Math.min(rect.w, 1);
    let h = w * k;
    if (h > 1) { h = 1; w = h / k; }
    const cx = rect.x + rect.w / 2;
    const cy = rect.y + rect.h / 2;
    let x = clamp(cx - w / 2, 0, 1 - w);
    let y = clamp(cy - h / 2, 0, 1 - h);
    return { x: x, y: y, w: w, h: h };
  }

  function pointNorm(e) {
    const r = els.overlay.getBoundingClientRect();
    if (!r.width || !r.height) return { x: 0, y: 0 };
    return {
      x: clamp((e.clientX - r.left) / r.width, 0, 1),
      y: clamp((e.clientY - r.top) / r.height, 0, 1)
    };
  }

  function beginDrag(e, mode, handle) {
    e.preventDefault();
    if (mode !== 'new') {
      try { els.box.focus({ preventScroll: true }); } catch (err) { /* 무시 */ }
    }
    const p = pointNorm(e);
    state.drag = {
      mode: mode,
      handle: handle || null,
      start: p,
      rect: Object.assign({}, state.crop),
      pointerId: e.pointerId
    };
    try { els.overlay.setPointerCapture(e.pointerId); } catch (err) { /* 무시 */ }
  }

  function anchorFor(handle, r) {
    switch (handle) {
      case 'se': return { x: r.x, y: r.y };
      case 'nw': return { x: r.x + r.w, y: r.y + r.h };
      case 'ne': return { x: r.x, y: r.y + r.h };
      case 'sw': return { x: r.x + r.w, y: r.y };
      default: return { x: r.x, y: r.y };
    }
  }

  function rectFromAnchor(a, p, k) {
    let dx = Math.abs(p.x - a.x);
    let dy = Math.abs(p.y - a.y);
    let w, h;
    if (k) {
      w = dx;
      h = w * k;
      if (h < dy) { h = dy; w = h / k; }
    } else {
      w = Math.max(dx, MIN);
      h = Math.max(dy, MIN);
    }
    const x = p.x >= a.x ? a.x : a.x - w;
    const y = p.y >= a.y ? a.y : a.y - h;
    return { x: x, y: y, w: w, h: h };
  }

  els.overlay.addEventListener('pointerdown', function (e) {
    if (!state.base) return;
    const handleEl = e.target.closest ? e.target.closest('.handle') : null;
    if (handleEl) { beginDrag(e, 'resize', handleEl.dataset.h); return; }
    if (e.target === els.box || (e.target.closest && e.target.closest('.crop-box'))) {
      beginDrag(e, 'move');
      return;
    }
    beginDrag(e, 'new');
  });

  els.overlay.addEventListener('pointermove', function (e) {
    const d = state.drag;
    if (!d) return;
    e.preventDefault();
    const p = pointNorm(e);

    if (d.mode === 'move') {
      const nx = d.rect.x + (p.x - d.start.x);
      const ny = d.rect.y + (p.y - d.start.y);
      setCrop({
        x: clamp(nx, 0, 1 - d.rect.w),
        y: clamp(ny, 0, 1 - d.rect.h),
        w: d.rect.w,
        h: d.rect.h
      });
      return;
    }

    if (d.mode === 'resize') {
      const a = anchorFor(d.handle, d.rect);
      let r = rectFromAnchor(a, p, ratioK());
      // 반대쪽 모서리는 고정
      const keepX = d.handle === 'nw' || d.handle === 'sw' ? d.rect.x + d.rect.w : d.rect.x;
      const keepY = d.handle === 'nw' || d.handle === 'ne' ? d.rect.y + d.rect.h : d.rect.y;
      if (d.handle === 'nw') { r.x = keepX - r.w; }
      if (d.handle === 'ne') { r.x = keepX; }
      if (d.handle === 'sw') { r.x = keepX - r.w; }
      if (d.handle === 'se') { r.x = keepX; }
      if (d.handle === 'nw' || d.handle === 'ne') { r.y = keepY - r.h; }
      if (d.handle === 'sw' || d.handle === 'se') { r.y = keepY; }
      setCrop(r);
      return;
    }

    // 새로 그리기
    setCrop(rectFromAnchor(d.start, p, ratioK()));
  });

  function endDrag(e) {
    if (!state.drag) return;
    state.drag = null;
    try { els.overlay.releasePointerCapture(e.pointerId); } catch (err) { /* 무시 */ }
  }
  els.overlay.addEventListener('pointerup', endDrag);
  els.overlay.addEventListener('pointercancel', endDrag);

  /* 키보드 미세 조정: 화살표=이동, Shift+화살표=크기(비율 유지) */
  function nudge(dx, dy, resize) {
    const c = state.crop;
    if (!resize) {
      setCrop({ x: c.x + dx, y: c.y + dy, w: c.w, h: c.h });
      return;
    }
    const k = ratioK();
    const w = Math.max(MIN, c.w + dx);
    const h = k ? w * k : Math.max(MIN, c.h + dy);
    setCrop({ x: c.x, y: c.y, w: w, h: h });
  }

  els.box.addEventListener('keydown', function (e) {
    if (!state.base) return;
    const step = 0.01;
    const resize = e.shiftKey;
    switch (e.key) {
      case 'ArrowLeft': nudge(-step, 0, resize); break;
      case 'ArrowRight': nudge(step, 0, resize); break;
      case 'ArrowUp': nudge(0, -step, resize); break;
      case 'ArrowDown': nudge(0, step, resize); break;
      default: return;
    }
    e.preventDefault();
  });

  function paint() {
    if (!state.base) return;
    els.canvas.width = state.base.width;
    els.canvas.height = state.base.height;
    const ctx = els.canvas.getContext('2d');
    ctx.clearRect(0, 0, els.canvas.width, els.canvas.height);
    ctx.drawImage(state.base, 0, 0);
  }

  function showLoaded() {
    els.stage.hidden = false;
    els.apply.disabled = false;
    els.resetBox.disabled = false;
    els.rotLeft.disabled = false;
    els.rotRight.disabled = false;
    els.origSize.textContent = state.width + ' × ' + state.height + ' px';
    setCrop(fitRatioTo({ x: 0, y: 0, w: 1, h: 1 }));
    render();
  }

  function clearLoaded() {
    state.base = null;
    state.width = 0;
    state.height = 0;
    els.stage.hidden = true;
    els.apply.disabled = true;
    els.resetBox.disabled = true;
    els.rotLeft.disabled = true;
    els.rotRight.disabled = true;
    els.origSize.textContent = '-';
    els.cropSize.textContent = '-';
  }

  /* ── 사진 목록 ─────────────────────────────────── */
  function statusText(item) {
    if (item.status === 'done') return t('crop.queue.st.done');
    if (item.status === 'skipped') return t('crop.queue.st.skipped');
    if (item.status === 'error') return t('crop.queue.st.error');
    if (item.id === state.currentId) return t('crop.queue.st.current');
    return t('crop.queue.st.waiting');
  }

  function statusClass(item) {
    if (item.status === 'done') return 'is-done';
    if (item.status === 'skipped') return 'is-skip';
    if (item.status === 'error') return 'is-err';
    if (item.id === state.currentId) return 'is-cur';
    return 'is-wait';
  }

  function renderQueue() {
    if (!els.queueList) return;
    const total = state.items.length;
    if (els.queuePanel) els.queuePanel.hidden = total === 0;
    if (sort) sort.setCount(total);

    els.queueList.textContent = '';
    state.items.forEach(function (item) {
      const row = document.createElement('div');
      row.className = 'row is-pick' + (item.id === state.currentId ? ' is-cur' : '');
      row.dataset.id = String(item.id);

      const thumb = document.createElement('img');
      thumb.className = 'thumb';
      thumb.alt = '';
      if (item.thumbSrc) thumb.src = item.thumbSrc;
      row.appendChild(thumb);

      const meta = document.createElement('div');
      meta.className = 'meta';
      const name = document.createElement('div');
      name.className = 'name';
      name.textContent = item.name;
      name.title = item.name;
      const sub = document.createElement('div');
      sub.className = 'sub';
      const tag = document.createElement('span');
      tag.className = 'tag-st ' + statusClass(item);
      tag.textContent = statusText(item);
      sub.appendChild(tag);
      if (item.w && item.h) {
        const dims = document.createElement('span');
        dims.textContent = item.w + '×' + item.h;
        sub.appendChild(dims);
      }
      const size = document.createElement('span');
      size.textContent = I.formatBytes(item.size);
      sub.appendChild(size);
      if (item.status === 'done' && item.outSize) {
        const out = document.createElement('span');
        out.className = 'save';
        out.textContent = '→ ' + I.formatBytes(item.outSize);
        sub.appendChild(out);
      }
      meta.appendChild(name);
      meta.appendChild(sub);
      row.appendChild(meta);

      const actions = document.createElement('div');
      actions.className = 'actions';
      if (item.blob) {
        const dl = document.createElement('button');
        dl.type = 'button';
        dl.className = 'btn btn-ghost btn-sm';
        dl.textContent = t('common.btn.download');
        dl.addEventListener('click', function (e) {
          e.stopPropagation();
          I.downloadBlob(item.blob, item.outName);
        });
        actions.appendChild(dl);
      }
      const del = document.createElement('button');
      del.type = 'button';
      del.className = 'btn btn-ghost btn-sm';
      del.textContent = '✕';
      del.setAttribute('aria-label', t('common.btn.removeAria', { name: item.name }));
      del.addEventListener('click', function (e) {
        e.stopPropagation();
        removeItem(item);
      });
      actions.appendChild(del);
      row.appendChild(actions);

      row.addEventListener('click', function (e) {
        if (e.target === del) return;
        if (e.target.closest && e.target.closest('.btn')) return;
        if (item.id !== state.currentId) selectItem(item);
      });

      els.queueList.appendChild(row);
      item.el = { row: row, thumb: thumb };
    });

    const idx = currentIndex();
    const cur = currentItem();
    const doneCount = state.items.filter(function (x) { return x.status === 'done' && x.blob; }).length;
    if (els.queuePos) {
      els.queuePos.textContent = idx >= 0 ? t('crop.queue.pos', { i: idx + 1, n: total }) : '-';
    }
    if (els.queueName) els.queueName.textContent = cur ? cur.name : '';
    if (els.queueDone) els.queueDone.textContent = t('crop.queue.done', { done: doneCount, n: total });
    if (els.prev) els.prev.disabled = idx <= 0;
    if (els.next) els.next.disabled = idx < 0 || idx >= total - 1;
    if (els.skip) els.skip.disabled = !cur;
    if (els.queueZip) {
      els.queueZip.disabled = doneCount === 0;
      els.queueZip.textContent = t('crop.btn.zip', { count: doneCount });
    }
  }

  function thumbFromDecoded(img) {
    const size = 88;
    const c = I.makeCanvas(size, size);
    const ctx = c.getContext('2d');
    const s = Math.min(img.width, img.height) || 1;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(img.src, (img.width - s) / 2, (img.height - s) / 2, s, s, 0, 0, size, size);
    return c.toDataURL('image/png');
  }

  async function makeThumb(item) {
    if (item.thumbSrc || !item.file) return;
    try {
      const img = await I.decodeImage(item.file);
      try {
        item.thumbSrc = thumbFromDecoded(img);
      } finally {
        img.release();
      }
      if (item.el && item.el.thumb) item.el.thumb.src = item.thumbSrc;
    } catch (e) { /* 썸네일이 없어도 자르기는 된다 */ }
  }

  async function selectItem(item) {
    const token = ++state.loadToken;
    if (!item) {
      state.currentId = 0;
      clearLoaded();
      renderQueue();
      return;
    }
    state.currentId = item.id;
    state.base = null;
    clearLoaded();
    els.queueName.textContent = item.name;
    renderQueue();
    try {
      const img = await I.decodeImage(item.file);
      if (token !== state.loadToken) { img.release(); return; }
      const base = I.makeCanvas(img.width, img.height);
      base.getContext('2d').drawImage(img.src, 0, 0);
      if (!item.thumbSrc) item.thumbSrc = thumbFromDecoded(img);
      img.release();
      state.base = base;
      state.width = base.width;
      state.height = base.height;
      state.name = item.name;
      state.mime = item.file.type || I.guessImageMime(item.name) || 'image/png';
      item.w = base.width;
      item.h = base.height;
      paint();
      showLoaded();
      renderQueue();
    } catch (err) {
      if (token !== state.loadToken) return;
      if (I.isHeic(item.file)) I.toast(I.HEIC_MSG, true, 8000);
      else I.toast(t('crop.openFail'), true);
      item.status = 'error';
      clearLoaded();
      renderQueue();
    }
  }

  function removeItem(item) {
    const at = state.items.indexOf(item);
    if (at < 0) return;
    state.items.splice(at, 1);
    if (item.id === state.currentId) {
      state.currentId = 0;
      const next = state.items[at] || state.items[at - 1] || null;
      if (next) selectItem(next);
      else { clearLoaded(); renderQueue(); }
      return;
    }
    renderQueue();
  }

  /* 현재 사진 뒤에서 아직 자르지 않은(대기·실패) 사진. 없으면 앞쪽에서 한 번 더 찾는다. */
  function nextTodo() {
    const todo = function (x) { return x.status === 'waiting' || x.status === 'error'; };
    const idx = currentIndex();
    for (let i = idx + 1; i < state.items.length; i++) {
      if (todo(state.items[i])) return state.items[i];
    }
    for (let i = 0; i < state.items.length; i++) {
      if (todo(state.items[i])) return state.items[i];
    }
    return null;
  }

  function goNext(afterSave) {
    const next = nextTodo();
    if (!next) {
      I.toast(afterSave ? t('crop.done.all') : t('crop.noNext'));
      renderQueue();
      return;
    }
    selectItem(next).then(function () {
      if (!afterSave) return;
      const idx = currentIndex();
      I.toast(t('crop.done.next', { i: idx + 1, n: state.items.length }));
    });
  }

  function addFiles(files) {
    if (!files || !files.length) return;
    const added = [];
    files.forEach(function (file) {
      if (!file) return;
      if (I.isHeic(file)) { I.toast(I.HEIC_MSG, true, 8000); return; }
      if (String(file.type || '').indexOf('image/') !== 0 && !I.guessImageMime(file.name)) return;
      const item = {
        id: ++state.seq,
        file: file,
        name: file.name,
        size: file.size,
        zipPath: file.imfZipPath || '',
        status: 'waiting',
        blob: null,
        outName: '',
        outSize: 0,
        w: 0,
        h: 0,
        thumbSrc: '',
        el: null
      };
      state.items.push(item);
      added.push(item);
    });
    if (!added.length) return;
    renderQueue();
    if (sort) sort.apply();
    added.forEach(makeThumb);
    if (!currentItem()) selectItem(state.items[0]);
    else renderQueue();
  }

  I.setupDropzone(els.drop, addFiles);
  I.enablePaste(addFiles);
  I.consumeHandoff(function (files) {
    addFiles(files);
    if (files.length) I.toast(t('crop.handoffOpened'));
  });

  sort = I.setupSortBar(els.queueList, function (mode) {
    state.items = I.sortItems(state.items, mode);
    renderQueue();
  });

  $$('.chip', els.ratioChips).forEach(function (btn) {
    btn.addEventListener('click', function () {
      state.ratio = parseFloat(btn.dataset.ratio) || 0;
      $$('.chip', els.ratioChips).forEach(function (b) {
        b.setAttribute('aria-pressed', String(b === btn));
      });
      if (!state.base) return;
      const c = state.crop;
      setCrop(fitRatioTo({ x: c.x, y: c.y, w: c.w, h: c.h }));
    });
  });

  els.resetBox.addEventListener('click', function () {
    if (!state.base) return;
    setCrop(fitRatioTo({ x: 0, y: 0, w: 1, h: 1 }));
  });

  if (els.prev) els.prev.addEventListener('click', function () {
    const idx = currentIndex();
    if (idx > 0) selectItem(state.items[idx - 1]);
  });
  if (els.next) els.next.addEventListener('click', function () {
    const idx = currentIndex();
    if (idx >= 0 && idx < state.items.length - 1) selectItem(state.items[idx + 1]);
  });
  if (els.skip) els.skip.addEventListener('click', function () {
    const item = currentItem();
    if (!item) return;
    item.status = 'skipped';
    I.toast(t('crop.skipped'));
    goNext(false);
  });

  function rotate(dir) {
    if (!state.base) return;
    const w = state.base.width;
    const h = state.base.height;
    const c = I.makeCanvas(h, w);
    const ctx = c.getContext('2d');
    ctx.translate(c.width / 2, c.height / 2);
    ctx.rotate(dir * Math.PI / 2);
    ctx.drawImage(state.base, -w / 2, -h / 2, w, h);
    state.base = c;
    state.width = c.width;
    state.height = c.height;
    paint();
    els.origSize.textContent = state.width + ' × ' + state.height + ' px';
    setCrop(fitRatioTo({ x: 0, y: 0, w: 1, h: 1 }));
  }

  els.rotLeft.addEventListener('click', function () { rotate(-1); });
  els.rotRight.addEventListener('click', function () { rotate(1); });

  els.apply.addEventListener('click', async function () {
    if (!state.base) return;
    const item = currentItem();
    if (!item) return;
    const W = state.width;
    const H = state.height;
    const c = state.crop;
    let x = Math.round(c.x * W);
    let y = Math.round(c.y * H);
    let w = Math.round(c.w * W);
    let h = Math.round(c.h * H);
    w = Math.max(1, Math.min(w, W - x));
    h = Math.max(1, Math.min(h, H - y));

    const canvas = I.makeCanvas(w, h);
    const ctx = canvas.getContext('2d');
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(state.base, x, y, w, h, 0, 0, w, h);

    let type = state.mime;
    if (!I.supportsType(type)) type = 'image/png';
    if (type === 'image/jpeg') {
      // JPG는 투명 영역이 없도록 흰 배경 합성
      const flat = I.makeCanvas(w, h);
      const fctx = flat.getContext('2d');
      fctx.fillStyle = '#ffffff';
      fctx.fillRect(0, 0, w, h);
      fctx.drawImage(canvas, 0, 0);
      canvas.getContext('2d').clearRect(0, 0, w, h);
      canvas.getContext('2d').drawImage(flat, 0, 0);
    }

    els.apply.disabled = true;
    els.apply.textContent = t('crop.applying');
    try {
      const blob = await I.canvasToBlob(canvas, type, type === 'image/png' ? undefined : 0.95);
      if (state.outUrl) URL.revokeObjectURL(state.outUrl);
      state.outUrl = URL.createObjectURL(blob);
      state.outBlob = blob;
      state.outName = I.fileNameFor(item.name, type);

      item.blob = blob;
      item.outName = state.outName;
      item.outSize = blob.size;
      item.status = 'done';

      els.resultThumb.src = state.outUrl;
      els.resultName.textContent = state.outName;
      els.resultSub.textContent = w + ' × ' + h + ' px · ' + I.formatBytes(blob.size);
      els.resultPanel.hidden = false;

      I.downloadBlob(blob, state.outName);
      I.toast(t('crop.done'));
      renderQueue();
      goNext(true);
    } catch (err) {
      I.toast(t('crop.fail'), true);
      renderQueue();
    } finally {
      els.apply.disabled = false;
      els.apply.textContent = t('crop.apply');
    }
  });

  els.resultDl.addEventListener('click', function () {
    if (state.outBlob) I.downloadBlob(state.outBlob, state.outName);
  });

  if (els.queueZip) {
    els.queueZip.addEventListener('click', async function () {
      const done = state.items.filter(function (x) { return x.status === 'done' && x.blob; });
      if (!done.length) { I.toast(t('crop.zip.none'), true); return; }
      els.queueZip.disabled = true;
      const original = els.queueZip.textContent;
      els.queueZip.textContent = t('common.zip.making');
      try {
        if (done.length === 1) {
          I.downloadBlob(done[0].blob, done[0].outName);
          I.toast(t('crop.done'));
          return;
        }
        const used = {};
        const entries = done.map(function (x) {
          return { name: I.uniqueName(I.zipPath(x, x.outName), used), blob: x.blob };
        });
        const zipBlob = await I.buildZip(entries);
        I.downloadBlob(zipBlob, 'filefeather-cropped.zip');
        I.toast(t('crop.zip.created'));
      } catch (err) {
        I.toast(t('crop.zip.failed'), true);
      } finally {
        els.queueZip.textContent = original;
        renderQueue();
      }
    });
  }

  render();
})();
