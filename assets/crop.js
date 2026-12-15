/* 이미지 자르기 */
(function () {
  'use strict';
  const I = window.IMS;
  const $ = I.$;
  const $$ = I.$$;

  const state = {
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
    outUrl: ''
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
    resultDl: $('#result-dl')
  };

  const MIN = 0.03;

  function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }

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
    els.resultPanel.hidden = true;
    setCrop(fitRatioTo({ x: 0, y: 0, w: 1, h: 1 }));
    render();
  }

  async function loadFile(file) {
    try {
      const img = await I.decodeImage(file);
      const base = I.makeCanvas(img.width, img.height);
      base.getContext('2d').drawImage(img.src, 0, 0);
      img.release();
      state.base = base;
      state.width = base.width;
      state.height = base.height;
      state.name = file.name;
      state.mime = file.type;
      paint();
      showLoaded();
    } catch (err) {
      if (I.isHeic(file)) I.toast(I.HEIC_MSG, true, 8000);
      else I.toast('이미지를 열 수 없습니다. 다른 파일을 시도해 주세요.', true);
    }
  }

  function addFiles(files) {
    if (!files || !files.length) return;
    const file = files[0];
    if (I.isHeic(file)) { I.toast(I.HEIC_MSG, true, 8000); return; }
    loadFile(file);
    if (files.length > 1) I.toast('자르기는 한 장씩 작업합니다. 첫 번째 사진을 열었습니다.', false, 5200);
  }

  I.setupDropzone(els.drop, addFiles);
  I.enablePaste(addFiles);
  I.consumeHandoff(function (files) {
    addFiles(files);
    if (files.length) I.toast('넘겨받은 사진을 바로 열었습니다.');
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
    els.apply.textContent = '자르는 중…';
    try {
      const blob = await I.canvasToBlob(canvas, type, type === 'image/png' ? undefined : 0.95);
      if (state.outUrl) URL.revokeObjectURL(state.outUrl);
      state.outUrl = URL.createObjectURL(blob);
      state.outBlob = blob;
      state.outName = I.baseName(state.name) + '-cropped.' + I.mimeExt(type);

      els.resultThumb.src = state.outUrl;
      els.resultName.textContent = state.outName;
      els.resultSub.textContent = w + ' × ' + h + ' px · ' + I.formatBytes(blob.size);
      els.resultPanel.hidden = false;

      I.downloadBlob(blob, state.outName);
      I.toast('자른 이미지를 내려받았습니다.');
    } catch (err) {
      I.toast('자른 이미지를 만들지 못했습니다.', true);
    } finally {
      els.apply.disabled = false;
      els.apply.textContent = '잘라내고 내려받기';
    }
  });

  els.resultDl.addEventListener('click', function () {
    if (state.outBlob) I.downloadBlob(state.outBlob, state.outName);
  });

  render();
})();
