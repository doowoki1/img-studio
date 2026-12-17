/* ImgFeather — 공통 유틸리티 (외부 라이브러리 없음) */
(function () {
  'use strict';

  /* i18n.js 를 먼저 읽으므로 그 헬퍼를 쓴다. 없을 때를 대비해 키를 그대로 돌려주는 함수로 대체한다. */
  const t = (window.IMF_I18N && typeof window.IMF_I18N.t === 'function')
    ? window.IMF_I18N.t
    : function (key) { return key; };
  function uiLang() { return (window.IMF_I18N && window.IMF_I18N.lang) || 'ko'; }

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

  /* 결과 파일 이름: 형식이 그대로면 원본 파일명 그대로, 형식이 바뀌었을 때만 확장자를 교체한다.
     photo.png -> photo.png(압축·리사이즈), photo.png -> photo.webp(변환), photo.jpeg -> photo.jpeg */
  function fileNameFor(name, mime) {
    const src = String(name || 'image');
    const ext = mimeExt(mime);
    const srcExt = extName(src);
    const norm = function (v) { return v === 'jpeg' ? 'jpg' : v; };
    if (srcExt && norm(srcExt) === norm(ext)) return src;
    return baseName(src) + '.' + ext;
  }

  function formatPercent(from, to) {
    if (!from) return '-';
    return Math.round((1 - to / from) * 100);
  }

  /* ── 파일명 정렬 ──────────────────────────────────
     img2.jpg 가 img10.jpg 보다 앞에 오도록 숫자를 자연 순서로 비교한다. */
  function naturalCompare(a, b) {
    return String(a == null ? '' : a).localeCompare(String(b == null ? '' : b), undefined, {
      numeric: true,
      sensitivity: 'base'
    });
  }

  /* mode: 'asc' | 'desc' | 'original'(= 올린 순서, id 오름차순) */
  function sortItems(items, mode) {
    const list = (items || []).slice();
    if (mode === 'asc' || mode === 'desc') {
      const sign = mode === 'desc' ? -1 : 1;
      list.sort(function (a, b) {
        const r = naturalCompare(a && a.name, b && b.name);
        if (r) return sign * r;
        return ((a && a.id) || 0) - ((b && b.id) || 0);
      });
      return list;
    }
    list.sort(function (a, b) { return ((a && a.id) || 0) - ((b && b.id) || 0); });
    return list;
  }

  /* item.el.row 를 가진 목록 도구에서 화면 순서를 배열 순서에 맞춘다 */
  function reorderRows(items) {
    if (!items || !items.length) return;
    const first = items[0];
    const parent = first && first.el && first.el.row && first.el.row.parentNode;
    if (!parent) return;
    items.forEach(function (x) {
      if (x && x.el && x.el.row && x.el.row.parentNode === parent) parent.appendChild(x.el.row);
    });
  }

  /* 파일 목록 위에 A → Z / Z → A / 올린 순서 버튼을 만든다.
     목록의 실제 처리·출력 순서는 도구가 onChange(mode) 에서 배열을 바꿔 맞춘다. */
  function setupSortBar(anchor, onChange) {
    if (!anchor || !anchor.parentNode) return null;
    const wrap = document.createElement('div');
    wrap.className = 'sortbar';
    wrap.hidden = true;

    const label = document.createElement('span');
    label.className = 'sortbar-label';
    label.textContent = t('common.sort.label');

    const chipsEl = document.createElement('div');
    chipsEl.className = 'chips';
    const MODES = [
      ['asc', 'common.sort.az'],
      ['desc', 'common.sort.za'],
      ['original', 'common.sort.original']
    ];
    let mode = 'original';
    const btns = [];

    function sync() {
      btns.forEach(function (b) {
        b.setAttribute('aria-pressed', b.dataset.sort === mode ? 'true' : 'false');
      });
    }

    MODES.forEach(function (pair) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'chip chip-sm';
      b.dataset.sort = pair[0];
      b.textContent = t(pair[1]);
      b.setAttribute('aria-pressed', pair[0] === mode ? 'true' : 'false');
      b.addEventListener('click', function () {
        mode = pair[0];
        sync();
        if (onChange) onChange(mode);
      });
      chipsEl.appendChild(b);
      btns.push(b);
    });

    wrap.appendChild(label);
    wrap.appendChild(chipsEl);
    anchor.parentNode.insertBefore(wrap, anchor);

    return {
      el: wrap,
      mode: function () { return mode; },
      setCount: function (n) { wrap.hidden = !(n > 1); },
      /* 파일을 더 올렸을 때 이미 고른 정렬을 다시 적용 */
      apply: function () { if (mode !== 'original' && onChange) onChange(mode); }
    };
  }

  /* 여러 개가 겹쳐도 서로 덮어쓰지 않도록 토스트를 쌓는다 */
  function toast(message, isError, ms, action) {
    let wrap = document.getElementById('imf-toasts');
    if (!wrap) {
      wrap = document.createElement('div');
      wrap.id = 'imf-toasts';
      wrap.setAttribute('role', 'status');
      wrap.setAttribute('aria-live', 'polite');
      wrap.style.cssText = [
        'position:fixed', 'left:50%', 'bottom:22px', 'transform:translateX(-50%)',
        'z-index:9999', 'display:flex', 'flex-direction:column', 'gap:8px',
        'align-items:center', 'width:calc(100vw - 32px)', 'max-width:460px',
        'pointer-events:none'
      ].join(';');
      document.body.appendChild(wrap);
    }
    const el = document.createElement('div');
    el.style.cssText = [
      'padding:11px 16px', 'border-radius:12px', 'font-size:13.5px', 'font-weight:600',
      'line-height:1.45', 'color:#fff', 'background:' + (isError ? '#b91c1c' : '#0f172a'),
      'box-shadow:0 12px 30px -12px rgba(0,0,0,.6)', 'opacity:0',
      'transform:translateY(8px)', 'transition:opacity .18s ease, transform .18s ease',
      'text-align:center', 'max-width:100%'
    ].join(';');
    el.appendChild(document.createTextNode(message));
    if (action && action.href) {
      const link = document.createElement('a');
      link.href = action.href;
      link.textContent = action.label || t('common.action.goto');
      link.style.cssText = 'display:inline-block;margin-left:6px;padding:2px 8px;border-radius:999px;' +
        'background:rgba(255,255,255,.22);color:#fff;font-weight:700;text-decoration:underline;pointer-events:auto';
      el.appendChild(link);
    }
    wrap.appendChild(el);
    requestAnimationFrame(function () { el.style.opacity = '1'; el.style.transform = 'translateY(0)'; });
    setTimeout(function () {
      el.style.opacity = '0';
      el.style.transform = 'translateY(8px)';
      setTimeout(function () { if (el.parentNode) el.parentNode.removeChild(el); }, 260);
    }, typeof ms === 'number' ? ms : (isError ? 4600 : 2600));
  }

  /* ── HEIC 안내 ────────────────────────────────── */
  function isHeic(file) {
    const type = String((file && file.type) || '').toLowerCase();
    if (type === 'image/heic' || type === 'image/heif' ||
        type === 'image/heic-sequence' || type === 'image/heif-sequence') return true;
    return /\.(heic|heif)$/i.test(String((file && file.name) || ''));
  }

  function heicMessage() { return t('common.heic.msg'); }
  function heicAction() { return { label: t('common.heic.action'), href: 'heic.html' }; }

  /* 너무 많거나 큰 업로드는 기기 메모리를 크게 쓴다 — 부드럽게 한 번만 권한다 */
  const MEM_COUNT = 20;
  const MEM_BYTES = 80 * 1024 * 1024;
  function adviseMemory(files) {
    if (!files || !files.length) return;
    if (files.length > MEM_COUNT) {
      toast(t('common.memory.count', { count: files.length }), false, 7000);
      return;
    }
    let bytes = 0;
    for (let i = 0; i < files.length; i++) bytes += files[i].size || 0;
    if (bytes > MEM_BYTES) {
      toast(t('common.memory.bytes', { size: formatBytes(bytes) }), false, 7000);
    }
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
        i.onerror = function () { reject(new Error(t('common.error.decode'))); };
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
          else reject(new Error(t('common.error.encode')));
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

  /* ── ZIP 입력 (fflate 로 풀기, Deflate/Store 지원) ── */
  const IMAGE_EXT_RE = /\.(jpe?g|png|webp|gif|bmp|avif|heic|heif)$/i;
  /* 해제 상한 — 압축 폭탄(ZIP bomb)·과도한 항목 수로 탭이 멈추는 것을 막는다 */
  const ZIP_MAX_COUNT = 500;                        /* 항목 수 */
  const ZIP_MAX_ENTRY = 100 * 1024 * 1024;          /* 항목 하나의 해제 후 크기 100MB */
  const ZIP_MAX_TOTAL = 512 * 1024 * 1024;         /* 해제 총량 512MB */

  /* Zip Slip 방지: `..` 세그먼트·절대경로·드라이브 문자·백슬래시를 걷어낸 상대 경로로 만든다 */
  function safeZipPath(path) {
    const raw = String(path == null ? '' : path).replace(/\\/g, '/');
    const parts = raw.split('/');
    const out = [];
    for (let i = 0; i < parts.length; i++) {
      let p = parts[i];
      if (!p || p === '.' || p === '..') continue;
      p = p.replace(/^[A-Za-z]:/, '');               /* C:foo / C: 같은 드라이브 문자 제거 */
      if (!p) continue;
      out.push(p);
    }
    return out.join('/');
  }

  /* unzipSync 를 상한과 함께 호출한다 (fflate 0.8.4+ 의 filter 이용) */
  function unzipLimited(lib, buf) {
    let count = 0;
    let total = 0;
    let skipped = 0;
    const entries = lib.unzipSync(buf, {
      filter: function (f) {
        const orig = (f && typeof f.originalSize === 'number' && f.originalSize > 0) ? f.originalSize : 0;
        count++;
        if (count > ZIP_MAX_COUNT || orig > ZIP_MAX_ENTRY || total + orig > ZIP_MAX_TOTAL) {
          skipped++;
          return false;
        }
        total += orig;
        return true;
      }
    });
    if (skipped) toast(t('common.zip.limited', { count: skipped }), true, 8000);
    return entries;
  }
  const ZIP_MIME = { 'application/zip': 1, 'application/x-zip-compressed': 1, 'application/x-zip': 1, 'multipart/x-zip': 1 };

  function isZip(file) {
    const type = String((file && file.type) || '').toLowerCase();
    if (ZIP_MIME[type]) return true;
    return /\.zip$/i.test(String((file && file.name) || ''));
  }

  function guessImageMime(name) {
    const ext = extName(String(name || ''));
    if (ext === 'jpg' || ext === 'jpeg') return 'image/jpeg';
    if (ext === 'png') return 'image/png';
    if (ext === 'webp') return 'image/webp';
    if (ext === 'gif') return 'image/gif';
    if (ext === 'bmp') return 'image/bmp';
    if (ext === 'avif') return 'image/avif';
    if (ext === 'heic') return 'image/heic';
    if (ext === 'heif') return 'image/heif';
    return '';
  }

  /* ZIP 안에서 건너뛸 항목: 폴더, 숨김 파일, __MACOSX, 맥 메타 파일 */
  function zipEntryIgnored(path) {
    if (!path || path.charAt(path.length - 1) === '/') return true;
    const parts = path.split('/');
    if (parts[0] === '__MACOSX') return true;
    for (let i = 0; i < parts.length; i++) {
      const p = parts[i];
      if (!p) continue;
      if (p.charAt(0) === '.') return true;
      if (p.slice(0, 2) === '._') return true;
      if (/^(thumbs\.db|desktop\.ini)$/i.test(p)) return true;
    }
    return false;
  }

  /* ZIP 파일 → 안쪽 이미지 File 목록 (하위 폴더 경로는 imfZipPath 로 보존) */
  async function unzipImages(file) {
    const lib = window.fflate;
    if (!lib || typeof lib.unzipSync !== 'function') {
      throw new Error(t('common.error.zipLib'));
    }
    let buf;
    try {
      buf = new Uint8Array(await file.arrayBuffer());
    } catch (e) {
      throw new Error(t('common.error.zipRead'));
    }
    let entries;
    try {
      entries = unzipLimited(lib, buf);
    } catch (e) {
      throw new Error(t('common.error.zipUnzip'));
    }
    const out = [];
    Object.keys(entries).forEach(function (path) {
      if (zipEntryIgnored(path)) return;
      if (!IMAGE_EXT_RE.test(path)) return;
      const data = entries[path];
      if (!data || !data.length) return;
      const name = path.split('/').pop();
      const type = guessImageMime(name) || 'image/png';
      try {
        const f = new File([data], name, { type: type });
        try { f.imfZipPath = path; } catch (e) { }
        out.push(f);
      } catch (e) { }
    });
    out.sort(function (a, b) {
      return String(a.imfZipPath || a.name).localeCompare(String(b.imfZipPath || b.name), uiLang(), { numeric: true });
    });
    return out;
  }

  /* 결과 ZIP 안에서 쓸 이름: ZIP으로 들어온 사진은 원래 폴더 경로를 유지하되 안전한 상대 경로로 정규화 */
  function zipPath(item, outName) {
    const name = safeZipPath(outName) || 'image';
    const src = (item && (item.zipPath || (item.file && item.file.imfZipPath))) || '';
    if (!src) return name;
    const slash = src.lastIndexOf('/');
    const dir = slash >= 0 ? safeZipPath(src.slice(0, slash)) : '';
    return dir ? dir + '/' + name : name;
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
      /* 마지막 방어선: 결과 ZIP 항목 이름도 안전한 상대 경로로 정규화한다 */
      const nameBytes = enc.encode(safeZipPath(entry.name) || 'file');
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
  function withType(file) {
    if (!file || file.type) return file;
    const guess = guessImageMime(file.name);
    if (!guess) return file;
    try { return new File([file], file.name, { type: guess }); } catch (e) { return file; }
  }

  function partitionFiles(fileList) {
    const all = Array.prototype.slice.call(fileList || []);
    const out = { images: [], heic: [], zips: [], others: [] };
    all.forEach(function (f) {
      if (!f) return;
      if (isZip(f)) out.zips.push(f);
      else if (isHeic(f)) out.heic.push(f);
      else if (String(f.type || '').indexOf('image/') === 0) out.images.push(f);
      else if (IMAGE_EXT_RE.test(String(f.name || ''))) out.images.push(f);
      else out.others.push(f);
    });
    return out;
  }

  /* 올린 것(이미지 + ZIP)을 실제 이미지 목록으로 펼친다 */
  async function collectFiles(fileList, onFiles, opts) {
    opts = opts || {};
    const parts = partitionFiles(fileList);
    const images = [];
    let heicRejected = parts.heic.length;

    parts.images.forEach(function (f) { images.push(withType(f)); });
    if (opts.allowHeic) {
      parts.heic.forEach(function (f) { images.push(withType(f)); });
      heicRejected = 0;
    }

    let extracted = 0;
    if (parts.zips.length) {
      let emptyZips = 0;
      let lastErr = '';
      for (let i = 0; i < parts.zips.length; i++) {
        try {
          const found = await unzipImages(parts.zips[i]);
          if (!found.length) { emptyZips++; continue; }
          found.forEach(function (f) {
            if (isHeic(f) && !opts.allowHeic) { heicRejected++; return; }
            images.push(f);
          });
          extracted += found.length;
        } catch (err) {
          lastErr = (err && err.message) ? err.message : String(err);
        }
      }
      if (emptyZips) toast(t('common.zip.empty'), true);
      if (lastErr) toast(lastErr, true, 7000);
      if (extracted && opts.zipToast !== false) {
        toast(t('common.zip.extracted', { count: extracted }));
      }
    }

    if (heicRejected) toast(heicMessage(), true, 9000, heicAction());
    if (parts.others.length) toast(t('common.files.onlyImages'), true);

    if (images.length) {
      adviseMemory(images);
      onFiles(images);
    }
    return images;
  }

  function acceptFiles(fileList, onFiles, opts) {
    return collectFiles(fileList, onFiles, opts).catch(function (err) {
      toast(t('common.files.readFail', { error: (err && err.message) ? err.message : err }), true);
      return [];
    });
  }

  function setupDropzone(zone, onFiles, opts) {
    if (!zone) return;
    const input = zone.querySelector('input[type="file"]');

    function accept(fileList) {
      acceptFiles(fileList, onFiles, opts);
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
    if (!window.__imfDropGuard) {
      window.__imfDropGuard = true;
      window.addEventListener('dragover', function (e) { e.preventDefault(); });
      window.addEventListener('drop', function (e) { e.preventDefault(); });
    }
  }

  /* ── Ctrl+V 클립보드 붙여넣기 ─────────────────── */
  function clipboardImages(e) {
    const dt = e.clipboardData;
    if (!dt) return [];
    const out = [];
    const seen = {};
    const items = dt.items ? Array.prototype.slice.call(dt.items) : [];
    items.forEach(function (item) {
      if (!item || item.kind !== 'file') return;
      if (String(item.type || '').indexOf('image/') !== 0) return;
      const f = item.getAsFile ? item.getAsFile() : null;
      if (f && !seen[f]) { seen[f] = 1; out.push(f); }
    });
    if (!out.length && dt.files) {
      Array.prototype.slice.call(dt.files).forEach(function (f) {
        if (f && String(f.type || '').indexOf('image/') === 0 && !seen[f]) { seen[f] = 1; out.push(f); }
      });
    }
    return out;
  }

  function enablePaste(onFiles, opts) {
    const silent = opts && opts.silent;
    document.addEventListener('paste', function (e) {
      const files = clipboardImages(e);
      if (!files.length) return;
      e.preventDefault();
      const named = files.map(function (f, i) {
        if (f.name) return f;
        try {
          return new File([f], 'clipboard-' + (i + 1) + '.' + mimeExt(f.type), { type: f.type || 'image/png' });
        } catch (err) { return f; }
      });
      adviseMemory(named);
      onFiles(named);
      if (!silent) toast(t('common.paste.added', { count: named.length }));
    });
  }

  /* ── 홈 → 도구 파일 전달 (IndexedDB) ──────────── */
  const HANDOFF_DB = 'imgfeather-handoff';
  const HANDOFF_STORE = 'files';
  const HANDOFF_TTL = 60 * 60 * 1000;

  function openHandoffDb() {
    return new Promise(function (resolve, reject) {
      if (!window.indexedDB) { reject(new Error(t('common.idb.unsupported'))); return; }
      let req;
      try { req = window.indexedDB.open(HANDOFF_DB, 1); }
      catch (err) { reject(err); return; }
      req.onupgradeneeded = function () {
        const db = req.result;
        if (!db.objectStoreNames.contains(HANDOFF_STORE)) db.createObjectStore(HANDOFF_STORE, { keyPath: 'id' });
      };
      req.onsuccess = function () { resolve(req.result); };
      req.onerror = function () { reject(req.error || new Error(t('common.idb.openFail'))); };
    });
  }

  function idbRequest(mode, run) {
    return openHandoffDb().then(function (db) {
      return new Promise(function (resolve, reject) {
        let tx;
        try { tx = db.transaction(HANDOFF_STORE, mode); }
        catch (err) { db.close(); reject(err); return; }
        const store = tx.objectStore(HANDOFF_STORE);
        let out;
        try { out = run(store); } catch (err) { db.close(); reject(err); return; }
        tx.oncomplete = function () { db.close(); resolve(out && out.result); };
        tx.onerror = function () { db.close(); reject(tx.error || new Error(t('common.idb.error'))); };
        tx.onabort = function () { db.close(); reject(tx.error || new Error(t('common.idb.error'))); };
      });
    });
  }

  function handoffPut(files) {
    const id = Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 8);
    const record = {
      id: id,
      at: Date.now(),
      files: files.map(function (f) { return { name: f.name, type: f.type, size: f.size, blob: f, path: f.imfZipPath || '' }; })
    };
    return idbRequest('readwrite', function (store) { return store.put(record); })
      .then(function () { return handoffPurge(); })
      .then(function () { return id; });
  }

  function handoffGet(id) {
    if (!id) return Promise.resolve(null);
    return idbRequest('readonly', function (store) { return store.get(id); })
      .then(function (rec) { return rec && rec.files ? rec.files : null; });
  }

  function handoffDelete(id) {
    if (!id) return Promise.resolve();
    return idbRequest('readwrite', function (store) { return store.delete(id); }).catch(function () { });
  }

  function handoffPurge() {
    const limit = Date.now() - HANDOFF_TTL;
    return idbRequest('readwrite', function (store) {
      const req = store.openCursor();
      req.onsuccess = function () {
        const cur = req.result;
        if (!cur) return;
        if (!cur.value || (cur.value.at || 0) < limit) cur.delete();
        cur.continue();
      };
      return req;
    }).catch(function () { });
  }

  /* 페이지를 열 때마다 만료된 임시 기록을 스스로 정리한다.
     privacy.html 고지("1시간이 지난 기록은 자동으로 정리됩니다")와 동작을 맞춘다.
     handoffPut 시점에도 호출되지만, 홈에서 넘기고 탭을 닫는 등 소비되지 않은 기록은
     다음 전달까지 남아 있었으므로 로드 시 정리가 필요하다. */
  function handoffAutoPurge() {
    try {
      const run = handoffPurge();
      if (run && typeof run.catch === 'function') run.catch(function () { });
    } catch (e) { /* IndexedDB 미지원·사생활 보호 모드 등 */ }
  }
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', handoffAutoPurge, { once: true });
  } else {
    setTimeout(handoffAutoPurge, 0);
  }

  function entryToFile(entry) {
    const blob = entry && entry.blob;
    if (!blob) return null;
    const name = entry.name || 'image';
    const type = entry.type || blob.type || 'image/png';
    try {
      if (typeof File === 'function' && blob instanceof File && blob.name === name) return blob;
      return new File([blob], name, { type: type, lastModified: entry.at || Date.now() });
    } catch (err) {
      try { Object.defineProperty(blob, 'name', { value: name, configurable: true }); } catch (e2) { }
      return blob;
    }
  }

  /* 도구 페이지가 열리자마자 홈에서 넘긴 파일을 받는다 */
  function consumeHandoff(onFiles) {
    const restorePath = function (f, entry) {
      if (f && entry && entry.path) { try { f.imfZipPath = entry.path; } catch (e) { } }
      return f;
    };
    let id = '';
    let url = null;
    try {
      url = new URL(window.location.href);
      id = url.searchParams.get('h') || '';
    } catch (err) { return Promise.resolve(false); }
    if (!id) return Promise.resolve(false);
    try {
      url.searchParams.delete('h');
      window.history.replaceState(null, '', url.pathname + (url.search || '') + (url.hash || ''));
    } catch (err) { }
    return handoffGet(id).then(function (entries) {
      if (!entries || !entries.length) {
        toast(t('common.handoff.notFound'), true);
        return false;
      }
      const files = entries.map(function (entry) { return restorePath(entryToFile(entry), entry); }).filter(Boolean);
      if (!files.length) {
        toast(t('common.handoff.openFail'), true);
        return false;
      }
      adviseMemory(files);
      onFiles(files);
      handoffDelete(id);
      return true;
    }).catch(function () {
      toast(t('common.handoff.loadFail'), true);
      return false;
    });
  }

  function readNumber(el, fallback) {
    const v = parseFloat(String(el.value).replace(/[^0-9.\-]/g, ''));
    return isFinite(v) && v > 0 ? v : fallback;
  }

  /* ── 메타데이터(EXIF·XMP·IPTC) 읽기 ────────────────
     제출용 파이프라인이 "처리 전 무엇이 들어 있었는지"와 "결과에 남았는지"를
     같은 함수로 확인한다. 파일 전체를 읽지 않고 앞부분만 본다. */
  const META_SCAN_BYTES = 1024 * 256;
  const JPEG_TAGS = {
    0x010F: 'make', 0x0110: 'model', 0x0131: 'software', 0x0132: 'datetime',
    0x0112: 'orientation', 0x8769: 'exififd', 0x8825: 'gpsifd',
    0x9003: 'datetime', 0x9004: 'datetime', 0x9286: 'comment',
    0xA430: 'camera', 0xA431: 'camera', 0xA434: 'camera'
  };

  function emptyMeta() {
    return {
      kind: '', exif: false, gps: false, camera: false, datetime: false,
      orientation: false, xmp: false, iptc: false, comment: false, tagCount: 0
    };
  }

  /* TIFF 헤더부터 IFD0 → Exif/GPS 하위 IFD 순서로 태그 번호만 훑는다 */
  function scanTiff(bytes, res) {
    if (bytes.length < 8) return;
    const dv = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    let le;
    const bo = dv.getUint16(0);
    if (bo === 0x4949) le = true;
    else if (bo === 0x4D4D) le = false;
    else return;
    if (dv.getUint16(2, le) !== 42) return;

    const seen = {};
    function readIfd(offset, depth) {
      if (depth > 3 || offset < 8 || offset + 2 > bytes.length) return;
      let count;
      try { count = dv.getUint16(offset, le); } catch (e) { return; }
      if (count > 4096) return;
      for (let i = 0; i < count; i++) {
        const e = offset + 2 + i * 12;
        if (e + 12 > bytes.length) break;
        let tag;
        try { tag = dv.getUint16(e, le); } catch (err) { break; }
        if (tag === 0x0000) continue;
        seen[tag] = 1;
        const name = JPEG_TAGS[tag];
        if (name === 'make' || name === 'model' || name === 'camera') res.camera = true;
        else if (name === 'datetime') res.datetime = true;
        else if (name === 'orientation') res.orientation = true;
        else if (name === 'gpsifd') res.gps = true;
        if (tag === 0x8769 || tag === 0x8825) {
          let sub = 0;
          try { sub = dv.getUint32(e + 8, le); } catch (err) { sub = 0; }
          if (sub) readIfd(sub, depth + 1);
        }
      }
      const nextPos = offset + 2 + count * 12;
      if (nextPos + 4 <= bytes.length) {
        let next = 0;
        try { next = dv.getUint32(nextPos, le); } catch (err) { next = 0; }
        if (next) readIfd(next, depth + 1);
      }
    }
    readIfd(dv.getUint32(4, le), 0);
    res.tagCount = Object.keys(seen).length;
    if (res.gps) res.tagCount += 1;
  }

  function scanJpeg(bytes, res) {
    let o = 2; /* SOI 다음 */
    const n = bytes.length;
    while (o + 4 <= n) {
      if (bytes[o] !== 0xFF) { o++; continue; }
      let m = bytes[o + 1];
      if (m === 0xFF) { o++; continue; }
      if (m === 0x00) { o += 2; continue; }
      if (m === 0xD8 || m === 0xD9) { o += 2; continue; }
      if (m === 0xDA) break; /* SOS — 이후는 픽셀 데이터 */
      const len = (bytes[o + 2] << 8) | bytes[o + 3];
      if (len < 2) break;
      const start = o + 4;
      const end = Math.min(o + 2 + len, n);
      if (m === 0xE1 && end - start >= 6) {
        const sig = String.fromCharCode(bytes[start], bytes[start + 1], bytes[start + 2], bytes[start + 3]);
        if (sig === 'Exif' && bytes[start + 4] === 0 && bytes[start + 5] === 0) {
          res.exif = true;
          scanTiff(bytes.subarray(start + 6, end), res);
        } else if (end - start > 28) {
          const head = String.fromCharCode.apply(null, Array.prototype.slice.call(bytes.subarray(start, start + 8)));
          if (head === 'http://n') res.xmp = true;
        }
      } else if (m === 0xED) {
        res.iptc = true;
      } else if (m === 0xFE) {
        res.comment = true;
      }
      o = end;
    }
  }

  function scanPng(bytes, res) {
    let o = 8;
    while (o + 8 <= bytes.length) {
      const len = ((bytes[o] << 24) | (bytes[o + 1] << 16) | (bytes[o + 2] << 8) | bytes[o + 3]) >>> 0;
      const type = String.fromCharCode(bytes[o + 4], bytes[o + 5], bytes[o + 6], bytes[o + 7]);
      if (type === 'eXIf') { res.exif = true; }
      else if (type === 'tEXt' || type === 'iTXt' || type === 'zTXt') { res.comment = true; }
      else if (type === 'IEND') break;
      if (len > bytes.length) break;
      o += 12 + len;
    }
  }

  function scanWebp(bytes, res) {
    let o = 12;
    while (o + 8 <= bytes.length) {
      const type = String.fromCharCode(bytes[o], bytes[o + 1], bytes[o + 2], bytes[o + 3]);
      const len = (bytes[o + 4] | (bytes[o + 5] << 8) | (bytes[o + 6] << 16) | (bytes[o + 7] << 24)) >>> 0;
      if (type === 'EXIF') res.exif = true;
      else if (type === 'XMP ') res.xmp = true;
      o += 8 + len + (len % 2);
    }
  }

  /* 파일(Blob)에서 메타데이터 흔적을 읽는다 */
  async function readMeta(blob) {
    const res = emptyMeta();
    if (!blob || !blob.size) return res;
    let bytes;
    try {
      bytes = new Uint8Array(await blob.slice(0, Math.min(blob.size, META_SCAN_BYTES)).arrayBuffer());
    } catch (e) { return res; }
    if (bytes.length < 8) return res;
    try {
      if (bytes[0] === 0xFF && bytes[1] === 0xD8) { res.kind = 'jpeg'; scanJpeg(bytes, res); }
      else if (bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4E && bytes[3] === 0x47) { res.kind = 'png'; scanPng(bytes, res); }
      else if (bytes[0] === 0x52 && bytes[1] === 0x49 && bytes[8] === 0x57 && bytes[9] === 0x45) { res.kind = 'webp'; scanWebp(bytes, res); }
      else res.kind = 'other';
    } catch (e) { /* 잘린 파일 등은 읽은 만큼만 반영 */ }
    return res;
  }

  /* 이 파일에 남아 있는 개인정보성 흔적이 있는지 */
  function metaLeaks(meta) {
    if (!meta) return false;
    return !!(meta.exif || meta.gps || meta.xmp || meta.iptc || meta.comment || meta.camera || meta.datetime);
  }

  window.IMF = {
    $: $,
    $$: $$,
    t: t,
    get lang() { return uiLang(); },
    formatBytes: formatBytes,
    baseName: baseName,
    extName: extName,
    mimeExt: mimeExt,
    fileNameFor: fileNameFor,
    formatPercent: formatPercent,
    naturalCompare: naturalCompare,
    sortItems: sortItems,
    reorderRows: reorderRows,
    setupSortBar: setupSortBar,
    toast: toast,
    isHeic: isHeic,
    heicMessage: heicMessage,
    heicAction: heicAction,
    /* 기존 도구들이 I.HEIC_MSG / I.HEIC_ACTION 으로 읽던 값을 현재 언어로 돌려준다 */
    get HEIC_MSG() { return heicMessage(); },
    get HEIC_ACTION() { return heicAction(); },
    isZip: isZip,
    guessImageMime: guessImageMime,
    safeZipPath: safeZipPath,
    unzipLimited: unzipLimited,
    unzipImages: unzipImages,
    collectFiles: collectFiles,
    partitionFiles: partitionFiles,
    zipPath: zipPath,
    adviseMemory: adviseMemory,
    decodeImage: decodeImage,
    makeCanvas: makeCanvas,
    hasAlpha: hasAlpha,
    drawImageToCanvas: drawImageToCanvas,
    canvasToBlob: canvasToBlob,
    supportsType: supportsType,
    downloadBlob: downloadBlob,
    buildZip: buildZip,
    uniqueName: uniqueName,
    acceptFiles: acceptFiles,
    setupDropzone: setupDropzone,
    enablePaste: enablePaste,
    handoffPut: handoffPut,
    handoffGet: handoffGet,
    handoffDelete: handoffDelete,
    consumeHandoff: consumeHandoff,
    readNumber: readNumber,
    readMeta: readMeta,
    metaLeaks: metaLeaks
  };
})();
