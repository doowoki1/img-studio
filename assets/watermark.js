/* 워터마크 넣기 */
(function () {
  'use strict';
  const I = window.IMS;
  const $ = I.$;
  const $$ = I.$$;

  const PREVIEW_MAX = 1400;

  const state = {
    base: null,
    width: 0,
    height: 0,
    name: '',
    text: '© IMG Studio',
    size: 6,
    opacity: 0.7,
    color: '#ffffff',
    pos: 'br',
    tile: false,
    format: 'image/png',
    outBlob: null,
    outName: ''
  };

  const els = {
    drop: $('#drop'),
    input: $('#file-input'),
    text: $('#text'),
    size: $('#size'),
    sizeVal: $('#size-val'),
    opacity: $('#opacity'),
    opacityVal: $('#opacity-val'),
    color: $('#color'),
    posGrid: $('#pos-grid'),
    tile: $('#tile'),
    format: $('#format'),
    download: $('#download'),
    previewWrap: $('#preview-wrap'),
    preview: $('#preview'),
    status: $('#status'),
    statusText: $('#status-text')
  };

  function fontFor(px) {
    return '700 ' + px + 'px "Pretendard", -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Noto Sans KR", sans-serif';
  }

  function paintMark(ctx, W, H) {
    const text = (state.text || '').trim();
    if (!text) return;
    const fontSize = Math.max(7, W * (state.size / 100));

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

  function render() {
    if (!state.base) return;
    const scale = Math.min(1, PREVIEW_MAX / state.width);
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

  function updateStatus() {
    if (!state.base) return;
    const parts = [state.width + ' × ' + state.height + ' px'];
    parts.push(state.format === 'image/png' ? 'PNG' : 'JPG');
    if (!(state.text || '').trim()) parts.push('문구를 입력하면 워터마크가 표시됩니다');
    else if (state.tile) parts.push('타일 반복');
    else parts.push('위치 ' + posLabel(state.pos));
    els.status.hidden = false;
    els.statusText.textContent = parts.join(' · ');
  }

  function posLabel(pos) {
    const v = { t: '위', m: '가운데', b: '아래' }[pos.charAt(0)];
    const h = { l: '왼쪽', c: '가운데', r: '오른쪽' }[pos.charAt(1)];
    return h + ' ' + v;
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
      els.previewWrap.hidden = false;
      els.download.disabled = false;
      render();
    } catch (err) {
      I.toast('이미지를 열 수 없습니다. 다른 파일을 시도해 주세요.', true);
    }
  }

  I.setupDropzone(els.drop, function (files) {
    if (files.length) loadFile(files[0]);
  });

  els.text.addEventListener('input', function () {
    state.text = els.text.value;
    render();
  });

  els.size.addEventListener('input', function () {
    state.size = parseInt(els.size.value, 10);
    els.sizeVal.textContent = state.size + '%';
    render();
  });

  els.opacity.addEventListener('input', function () {
    state.opacity = parseInt(els.opacity.value, 10) / 100;
    els.opacityVal.textContent = els.opacity.value + '%';
    render();
  });

  els.color.addEventListener('input', function () {
    state.color = els.color.value;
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

  els.download.addEventListener('click', async function () {
    if (!state.base) return;
    els.download.disabled = true;
    const label = els.download.textContent;
    els.download.textContent = '만드는 중…';
    try {
      const W = state.width;
      const H = state.height;
      const canvas = I.makeCanvas(W, H);
      const ctx = canvas.getContext('2d');
      if (state.format === 'image/jpeg') {
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, W, H);
      }
      ctx.drawImage(state.base, 0, 0, W, H);
      paintMark(ctx, W, H);
      const blob = await I.canvasToBlob(canvas, state.format, state.format === 'image/png' ? undefined : 0.92);
      state.outBlob = blob;
      state.outName = I.baseName(state.name) + '-watermark.' + I.mimeExt(state.format);
      I.downloadBlob(blob, state.outName);
      I.toast('워터마크를 넣은 이미지를 내려받았습니다.');
      els.statusText.textContent = W + ' × ' + H + ' px · ' + I.formatBytes(blob.size) + ' · ' + state.outName;
    } catch (err) {
      I.toast('이미지를 만들지 못했습니다.', true);
    } finally {
      els.download.disabled = false;
      els.download.textContent = label;
    }
  });

  els.sizeVal.textContent = state.size + '%';
  els.opacityVal.textContent = Math.round(state.opacity * 100) + '%';
})();
