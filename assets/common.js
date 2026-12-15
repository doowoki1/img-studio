/* IMG Studio — 공통 유틸리티 (외부 라이브러리 없음) */
(function () {
  'use strict';

  const $ = (sel, root) => (root || document).querySelector(sel);
  const $$ = (sel, root) => Array.prototype.slice.call((root || document).querySelectorAll(sel));

  /* ── 표시 도우미 ─────────────────────────────── */
  function formatBytes(bytes) {
    if (!isFinite(bytes) || bytes < 0) return '-';
    if (bytes < 1024) return bytes + ' B';
    const units = ['KB', 'MB', 'GB'];
    let v = bytes / 1024;
    let i = 0;
    while (v >= 1024 && i < units.length - 1) { v /= 1024; i++; }
    return (v >= 100 ? v.toFixed(0) : v >= 10 ? v.toFixed(1) : v.toFixed(2)) + ' ' + units[i];
  }

  function baseName(name) {
    const dot = name.lastIndexOf('.');
    return dot > 0 ? name.slice(0, dot) : name;
  }

  function extName(name) {
    const dot = name.lastIndexOf('.');
    return dot > 0 ? name.slice(dot + 1).toLowerCase() : '';
  }

  function mimeExt(mime) {
    if (mime === 'image/jpeg') return 'jpg';
    if (mime === 'image/png') return 'png';
    if (mime === 'image/webp') return 'webp';
    if (mime === 'image/gif') return 'gif';
    return 'img';
  }

  function formatPercent(from, to) {
    if (!from) return '-';
    return Math.round((1 - to / from) * 100);
  }

  function toast(message, isError) {
    let el = document.getElementById('ims-toast');
    if (!el) {
      el = document.createElement('div');
      el.id = 'ims-toast';
      el.style.cssText = [
        'position:fixed', 'left:50%', 'bottom:26px', 'transform:translateX(-50%)',
        'z-index:9999', 'max-width:calc(100vw - 32px)', 'padding:11px 16px',
        'border-radius:12px', 'font-size:13.5px', 'font-weight:600', 'line-height:1.45',
        'color:#fff', 'background:#0f172a', 'box-shadow:0 12px 30px -12px rgba(0,0,0,.6)',
        'opacity:0', 'transition:opacity .18s ease', 'pointer-events:none', 'text-align:center'
      ].join(';');
      document.body.appendChild(el);
    }
    el.textContent = message;
    el.style.background = isError ? '#b91c1c' : '#0f172a';
    el.style.opacity = '1';
    clearTimeout(el._t);
    el._t = setTimeout(function () { el.style.opacity = '0'; }, isError ? 4200 : 2400);
  }

  /* ── 이미지 디코딩 ────────────────────────────── */
  async function decodeImage(file) {
    if (typeof createImageBitmap === 'function') {
      try {
        const bmp = await createImageBitmap(file, { imageOrientation: 'from-image' });
        return { src: bmp, width: bmp.width, height: bmp.height, release: () => bmp.close && bmp.close() };
      } catch (e) { /* 아래로 폴백 */ }
      try {
        const bmp = await createImageBitmap(file);
        return { src: bmp, width: bmp.width, height: bmp.height, release: () => bmp.close && bmp.close() };
      } catch (e) { /* 아래로 폴백 */ }
    }
    const url = URL.createObjectURL(file);
    try {
      const img = await new Promise(function (resolve, reject) {
        const i = new Image();
        i.onload = function () { resolve(i); };
        i.onerror = function () { reject(new Error('이미지를 열 수 없습니다.')); };
        i.src = url;
      });
      return {
        src: img,
        width: img.naturalWidth,
        height: img.naturalHeight,
        release: function () { URL.revokeObjectURL(url); }
      };
    } catch (err) {
      URL.revokeObjectURL(url);
      throw err;
    }
  }

  function makeCanvas(w, h) {
    const c = document.createElement('canvas');
    c.width = Math.max(1, Math.round(w));
    c.height = Math.max(1, Math.round(h));
    return c;
  }

  function hasAlpha(mime) {
    return mime === 'image/png' || mime === 'image/webp' || mime === 'image/gif' ||
      mime === 'image/svg+xml' || mime === 'image/avif';
  }

  function drawImageToCanvas(img, w, h, opts) {
    opts = opts || {};
    const canvas = makeCanvas(w, h);
    const ctx = canvas.getContext('2d');
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    if (opts.background) {
      ctx.fillStyle = opts.background;
      ctx.fillRect(0, 0, canvas.width, canvas.height);
    }
    if (opts.sourceRect) {
      const r = opts.sourceRect;
      ctx.drawImage(img.src, r.x, r.y, r.w, r.h, 0, 0, canvas.width, canvas.height);
    } else {
      ctx.drawImage(img.src, 0, 0, canvas.width, canvas.height);
    }
    return canvas;
  }

  function canvasToBlob(canvas, type, quality) {
    return new Promise(function (resolve, reject) {
      if (canvas.toBlob) {
        canvas.toBlob(function (blob) {
          if (blob) resolve(blob);
          else reject(new Error('결과 파일을 만들지 못했습니다.'));
        }, type, quality);
      } else {
        try {
          const dataURL = canvas.toDataURL(type, quality);
          const bin = atob(dataURL.split(',')[1]);
          const arr = new Uint8Array(bin.length);
          for (let i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
          resolve(new Blob([arr], { type: type }));
        } catch (e) { reject(e); }
      }
    });
  }

  /* 브라우저가 해당 포맷 인코딩을 지원하는지 확인 */
  const supportCache = {};
  function supportsType(mime) {
    if (mime in supportCache) return supportCache[mime];
    const c = document.createElement('canvas');
    c.width = 2; c.height = 2;
    const uri = c.toDataURL(mime);
    const ok = uri.indexOf('data:' + mime) === 0;
    supportCache[mime] = ok;
    return ok;
  }

  function downloadBlob(blob, filename) {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.rel = 'noopener';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(function () { URL.revokeObjectURL(url); }, 60000);
  }

  /* ── ZIP (Store 방식, 의존성 없음) ────────────── */
  const CRC_TABLE = (function () {
    const table = new Uint32Array(256);
    for (let n = 0; n < 256; n++) {
      let c = n;
      for (let k = 0; k < 8; k++) c = (c & 1) ? (0xEDB88320 ^ (c >>> 1)) : (c >>> 1);
      table[n] = c >>> 0;
    }
    return table;
  })();

  function crc32(bytes) {
    let c = 0xFFFFFFFF;
    for (let i = 0; i < bytes.length; i++) c = CRC_TABLE[(c ^ bytes[i]) & 0xFF] ^ (c >>> 8);
    return (c ^ 0xFFFFFFFF) >>> 0;
  }

  async function buildZip(entries) {
    const enc = new TextEncoder();
    const chunks = [];
    const central = [];
    let offset = 0;

    for (let i = 0; i < entries.length; i++) {
      const entry = entries[i];
      const data = new Uint8Array(await entry.blob.arrayBuffer());
      const nameBytes = enc.encode(entry.name);
      const crc = crc32(data);

      const local = new Uint8Array(30 + nameBytes.length);
      const lv = new DataView(local.buffer);
      lv.setUint32(0, 0x04034b50, true);
      lv.setUint16(4, 20, true);
      lv.setUint16(6, 0x0800, true);
      lv.setUint16(8, 0, true);
      lv.setUint16(10, 0, true);
      lv.setUint16(12, 0, true);
      lv.setUint32(14, crc, true);
      lv.setUint32(18, data.length, true);
      lv.setUint32(22, data.length, true);
      lv.setUint16(26, nameBytes.length, true);
      lv.setUint16(28, 0, true);
      local.set(nameBytes, 30);

      const cd = new Uint8Array(46 + nameBytes.length);
      const cv = new DataView(cd.buffer);
      cv.setUint32(0, 0x02014b50, true);
      cv.setUint16(4, 20, true);
      cv.setUint16(6, 20, true);
      cv.setUint16(8, 0x0800, true);
      cv.setUint16(10, 0, true);
      cv.setUint16(12, 0, true);
      cv.setUint16(14, 0, true);
      cv.setUint32(16, crc, true);
      cv.setUint32(20, data.length, true);
      cv.setUint32(24, data.length, true);
      cv.setUint16(28, nameBytes.length, true);
      cv.setUint16(30, 0, true);
      cv.setUint16(32, 0, true);
      cv.setUint16(34, 0, true);
      cv.setUint16(36, 0, true);
      cv.setUint32(38, 0, true);
      cv.setUint32(42, offset, true);
      cd.set(nameBytes, 46);

      chunks.push(local, data);
      central.push(cd);
      offset += local.length + data.length;
    }

    let cdSize = 0;
    for (let i = 0; i < central.length; i++) cdSize += central[i].length;

    const end = new Uint8Array(22);
    const ev = new DataView(end.buffer);
    ev.setUint32(0, 0x06054b50, true);
    ev.setUint16(4, 0, true);
    ev.setUint16(6, 0, true);
    ev.setUint16(8, entries.length, true);
    ev.setUint16(10, entries.length, true);
    ev.setUint32(12, cdSize, true);
    ev.setUint32(16, offset, true);
    ev.setUint16(20, 0, true);

    return new Blob(chunks.concat(central, [end]), { type: 'application/zip' });
  }

  function uniqueName(name, used) {
    if (!used[name]) { used[name] = 1; return name; }
    const base = baseName(name);
    const ext = extName(name);
    let n = used[name] + 1;
    let candidate;
    do {
      candidate = base + '-' + n + (ext ? '.' + ext : '');
      n++;
    } while (used[candidate]);
    used[name] = n;
    used[candidate] = 1;
    return candidate;
  }

  /* ── 드롭존 ───────────────────────────────────── */
  function setupDropzone(zone, onFiles) {
    if (!zone) return;
    const input = zone.querySelector('input[type="file"]');

    function accept(fileList) {
      const files = Array.prototype.slice.call(fileList || []).filter(function (f) {
        return f.type.indexOf('image/') === 0;
      });
      const rejected = (fileList ? fileList.length : 0) - files.length;
      if (rejected > 0) toast('이미지 파일만 사용할 수 있어요.', true);
      if (files.length) onFiles(files);
    }

    zone.addEventListener('click', function (e) {
      if (e.target === input) return;
      if (input) input.click();
    });
    zone.addEventListener('keydown', function (e) {
      if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); if (input) input.click(); }
    });
    if (input) {
      input.addEventListener('change', function () {
        accept(input.files);
        input.value = '';
      });
    }
    ['dragenter', 'dragover'].forEach(function (type) {
      zone.addEventListener(type, function (e) {
        e.preventDefault();
        e.stopPropagation();
        zone.classList.add('is-drag');
      });
    });
    ['dragleave', 'dragend'].forEach(function (type) {
      zone.addEventListener(type, function (e) {
        e.preventDefault();
        zone.classList.remove('is-drag');
      });
    });
    zone.addEventListener('drop', function (e) {
      e.preventDefault();
      e.stopPropagation();
      zone.classList.remove('is-drag');
      if (e.dataTransfer && e.dataTransfer.files) accept(e.dataTransfer.files);
    });
    // 페이지 어디에 떨어뜨려도 브라우저가 이미지를 열지 않도록
    window.addEventListener('dragover', function (e) { e.preventDefault(); });
    window.addEventListener('drop', function (e) { e.preventDefault(); });
  }

  function readNumber(el, fallback) {
    const v = parseFloat(String(el.value).replace(/[^0-9.\-]/g, ''));
    return isFinite(v) && v > 0 ? v : fallback;
  }

  window.IMS = {
    $: $,
    $$: $$,
    formatBytes: formatBytes,
    baseName: baseName,
    extName: extName,
    mimeExt: mimeExt,
    formatPercent: formatPercent,
    toast: toast,
    decodeImage: decodeImage,
    makeCanvas: makeCanvas,
    hasAlpha: hasAlpha,
    drawImageToCanvas: drawImageToCanvas,
    canvasToBlob: canvasToBlob,
    supportsType: supportsType,
    downloadBlob: downloadBlob,
    buildZip: buildZip,
    uniqueName: uniqueName,
    setupDropzone: setupDropzone,
    readNumber: readNumber
  };
})();
