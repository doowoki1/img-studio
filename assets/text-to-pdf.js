/* FileFeather — TXT · CSV → PDF 변환 (로컬 Noto Sans KR 글꼴 · CSV 표 · 마크다운 · 여러 파일 정렬/ZIP) */
(function () {
  'use strict';
  const I = window.IMF;
  const $ = I.$;
  const t = I.t;
  const P = I.pdf;

  const A4 = { w: 595.28, h: 841.89 };
  const MARGIN_X = 46;
  const MARGIN_TOP = 50;
  const MARGIN_BOTTOM = 54;
  const CONTENT_W = A4.w - MARGIN_X * 2;

  let fontBytesCache = null;
  let queue = null;

  const tpText = $('#tp-text');
  const tpName = $('#tp-name');
  const tpFormat = $('#tp-format');
  const tpAdd = $('#tp-add');

  function absUrl(path) { return new URL(path, window.location.href).href; }

  async function loadFontBytes() {
    if (fontBytesCache) return fontBytesCache;
    const res = await fetch(absUrl('assets/vendor/fonts/noto-sans-kr-subset.ttf'));
    if (!res.ok) throw new Error('font');
    fontBytesCache = await res.arrayBuffer();
    return fontBytesCache;
  }

  async function makeDoc() {
    const doc = await PDFLib.PDFDocument.create();
    let font;
    try {
      if (!window.fontkit) throw new Error('fontkit');
      doc.registerFontkit(window.fontkit);
      /* 이 글꼴은 pdf-lib 서브셋 임베드{subset:true}가 일부 뷰어에서 글자를 비워 보여 주므로 전체 임베드한다.
         대신 한글 뒤 공백이 넓은 글리프로 치환되지 않도록 drawRuns()로 낱말 단위로 나눠 그린다. */
      font = await doc.embedFont(await loadFontBytes(), { subset: false });
    } catch (e) {
      console.warn('FileFeather text-to-pdf font fallback', e);
      font = await doc.embedFont(PDFLib.StandardFonts.Helvetica);
    }
    return { doc: doc, font: font };
  }

  function cleanText(s) {
    return String(s == null ? '' : s).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '');
  }

  function safeDraw(page, text, opts) {
    const str = cleanText(text);
    if (!str) return;
    try {
      page.drawText(str, opts);
    } catch (e) {
      const ascii = str.replace(/[^\x20-\x7E]/g, '');
      if (!ascii) return;
      try { page.drawText(ascii, opts); } catch (e2) { }
    }
  }

  /* 낱말(공백 제외)은 한 번에, 공백은 한 글자씩 따로 그려
     한글 문맥에서 공백이 넓은 글리프로 바뀌는(fontkit 셰이핑) 문제를 피한다. */
  function drawRuns(page, text, x, y, size, font, color) {
    const parts = String(text == null ? '' : text).replace(/\t/g, '    ').split(/(\s+)/);
    let cx = x;
    for (let i = 0; i < parts.length; i++) {
      const tok = parts[i];
      if (!tok) continue;
      if (tok.trim() === '') {
        for (let k = 0; k < tok.length; k++) {
          safeDraw(page, ' ', { x: cx, y: y, size: size, font: font, color: color });
          cx += charWidth(font, ' ', size);
        }
      } else {
        safeDraw(page, tok, { x: cx, y: y, size: size, font: font, color: color });
        cx += measure(font, tok, size);
      }
    }
  }

  function charWidth(font, ch, size) {
    try {
      if (ch === '\t') return font.widthOfTextAtSize(' ', size) * 4;
      return font.widthOfTextAtSize(ch, size);
    } catch (e) {
      return size * 0.55;
    }
  }

  function measure(font, str, size) {
    let w = 0;
    const chars = Array.from(String(str || ''));
    for (let i = 0; i < chars.length; i++) w += charWidth(font, chars[i], size);
    return w;
  }

  /* 한 줄을 maxWidth 에 맞춰 접는다. 가능하면 공백 경계에서 줄을 바꾼다. */
  function wrapLine(font, text, size, maxWidth) {
    const src = String(text == null ? '' : text).replace(/\t/g, '    ');
    if (!src) return [''];
    const out = [];
    const chars = Array.from(src);
    let cur = '';
    let curW = 0;
    let lastSpace = -1;

    function pushCur() {
      out.push(cur.replace(/\s+$/, ''));
      cur = '';
      curW = 0;
      lastSpace = -1;
    }

    for (let i = 0; i < chars.length; i++) {
      const ch = chars[i];
      const w = charWidth(font, ch, size);
      if (curW + w > maxWidth && cur.length) {
        const isSpace = /\s/.test(ch);
        if (!isSpace && lastSpace > 0) {
          const head = cur.slice(0, lastSpace).replace(/\s+$/, '');
          const tail = cur.slice(lastSpace + 1);
          out.push(head);
          cur = tail;
          curW = measure(font, cur, size);
          lastSpace = -1;
        } else {
          pushCur();
          if (isSpace) continue;
        }
      }
      cur += ch;
      curW += w;
      if (/\s/.test(ch)) lastSpace = cur.length - 1;
    }
    out.push(cur.replace(/\s+$/, ''));
    return out.length ? out : [''];
  }

  function makeWriter(doc, font) {
    let page = null;
    let y = 0;
    const pages = [];
    function newPage() {
      page = doc.addPage([A4.w, A4.h]);
      pages.push(page);
      y = A4.h - MARGIN_TOP;
    }
    newPage();
    return {
      get page() { return page; },
      get y() { return y; },
      set y(v) { y = v; },
      pages: pages,
      newPage: newPage,
      ensure: function (h) { if (y - h < MARGIN_BOTTOM) newPage(); },
      finish: function () {
        const n = pages.length;
        pages.forEach(function (p, i) {
          const label = (i + 1) + ' / ' + n;
          drawRuns(p, label, (A4.w - measure(font, label, 8.5)) / 2, 24, 8.5, font, PDFLib.rgb(0.45, 0.5, 0.58));
        });
      }
    };
  }

  /* ── TXT: 줄바꿈 그대로, 긴 줄은 자동 접기 ─────────────── */
  function drawPlainText(doc, font, text, fontSize) {
    const lh = fontSize * 1.62;
    const w = makeWriter(doc, font);
    const rawLines = text.replace(/\r\n?/g, '\n').split('\n');
    const ink = PDFLib.rgb(0.06, 0.09, 0.16);
    rawLines.forEach(function (line) {
      const segs = line === '' ? [''] : wrapLine(font, line, fontSize, CONTENT_W);
      segs.forEach(function (seg) {
        w.ensure(lh);
        if (seg !== '') drawRuns(w.page, seg, MARGIN_X, w.y - fontSize, fontSize, font, ink);
        w.y -= lh;
      });
    });
    w.finish();
    return { pages: w.pages.length, lines: rawLines.length };
  }

  function stripInline(s) {
    return String(s)
      .replace(/!\[([^\]]*)\]\([^)]*\)/g, '$1')
      .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
      .replace(/\*\*|__|~~/g, '')
      .replace(/`/g, '')
      .replace(/(^|\s)\*([^*]+)\*/g, '$1$2')
      .replace(/(^|\s)_([^_]+)_/g, '$1$2');
  }

  /* ── Markdown: 제목 크기·굵게 표현을 살린 간단 레이아웃 ── */
  function drawMarkdown(doc, font, text, fontSize) {
    const w = makeWriter(doc, font);
    const ink = PDFLib.rgb(0.06, 0.09, 0.16);
    const headInk = PDFLib.rgb(0.06, 0.42, 0.39);
    const muted = PDFLib.rgb(0.42, 0.47, 0.55);
    const rawLines = text.replace(/\r\n?/g, '\n').split('\n');
    let inCode = false;
    let count = 0;
    rawLines.forEach(function (raw) {
      const trimmed = raw.trim();
      if (/^```/.test(trimmed)) { inCode = !inCode; return; }
      count++;
      if (inCode) {
        const size = Math.max(8, fontSize - 1.5);
        const lh = size * 1.55;
        wrapLine(font, raw, size, CONTENT_W - 16).forEach(function (seg) {
          w.ensure(lh + 3);
          drawRuns(w.page, seg, MARGIN_X + 10, w.y - size, size, font, muted);
          w.y -= lh;
        });
        return;
      }
      if (/^(-{3,}|\*{3,}|_{3,})$/.test(trimmed)) {
        w.ensure(14);
        w.page.drawLine({
          start: { x: MARGIN_X, y: w.y - 6 }, end: { x: MARGIN_X + CONTENT_W, y: w.y - 6 },
          thickness: 0.6, color: PDFLib.rgb(0.8, 0.84, 0.89)
        });
        w.y -= 14;
        return;
      }
      const hm = raw.match(/^(#{1,6})\s+(.*)$/);
      if (hm) {
        const lvl = hm[1].length;
        const size = fontSize + [6, 4.5, 3, 1.5, 1, 1][lvl - 1];
        const lh = size * 1.42;
        w.y -= lvl <= 2 ? 8 : 4;
        wrapLine(font, stripInline(hm[2]), size, CONTENT_W).forEach(function (seg) {
          w.ensure(lh);
          drawRuns(w.page, seg, MARGIN_X, w.y - size, size, font, headInk);
          w.y -= lh;
        });
        w.y -= 3;
        return;
      }
      let body = raw;
      const qm = body.match(/^\s*>\s?(.*)$/);
      if (qm) body = qm[1];
      const bm = body.match(/^(\s*)[-*+]\s+(.*)$/);
      if (bm) body = bm[1] + '• ' + bm[2];
      const lh = fontSize * 1.62;
      if (trimmed === '') { w.ensure(lh); w.y -= lh * 0.7; return; }
      wrapLine(font, stripInline(body), fontSize, CONTENT_W).forEach(function (seg) {
        w.ensure(lh);
        drawRuns(w.page, seg, MARGIN_X, w.y - fontSize, fontSize, font, ink);
        w.y -= lh;
      });
    });
    w.finish();
    return { pages: w.pages.length, lines: count };
  }

  /* ── CSV: 머리글·칸 선이 있는 표 ─────────────────────── */
  function detectDelim(text) {
    const first = String(text || '').split(/\r?\n/).filter(function (l) { return l.trim() !== ''; })[0] || '';
    let best = ',', bestN = 0;
    [',', '\t', ';', '|'].forEach(function (d) {
      const n = first.split(d).length - 1;
      if (n > bestN) { bestN = n; best = d; }
    });
    return best;
  }

  function parseCSV(text, delim) {
    const rows = [];
    let row = [];
    let cell = '';
    let inQ = false;
    const s = String(text || '').replace(/^\uFEFF/, '');
    for (let i = 0; i < s.length; i++) {
      const c = s[i];
      if (inQ) {
        if (c === '"') {
          if (s[i + 1] === '"') { cell += '"'; i++; }
          else inQ = false;
        } else cell += c;
      } else if (c === '"' && cell === '') {
        inQ = true;
      } else if (c === delim) {
        row.push(cell); cell = '';
      } else if (c === '\r' || c === '\n') {
        if (c === '\r' && s[i + 1] === '\n') i++;
        row.push(cell); cell = '';
        rows.push(row); row = [];
      } else {
        cell += c;
      }
    }
    if (cell !== '' || row.length) { row.push(cell); rows.push(row); }
    while (rows.length && rows[rows.length - 1].every(function (v) { return String(v).trim() === ''; })) rows.pop();
    return rows;
  }

  function drawTable(doc, font, rows, baseSize) {
    let ncol = 0;
    rows.forEach(function (r) { if (r.length > ncol) ncol = r.length; });
    if (!ncol || !rows.length) return { pages: 0, rows: 0, cols: 0 };
    rows = rows.map(function (r) {
      const a = r.slice(0, ncol).map(function (v) { return String(v == null ? '' : v).replace(/\s+/g, ' ').trim(); });
      while (a.length < ncol) a.push('');
      return a;
    });
    const hasHeader = rows.length > 1;
    const fs = ncol > 7 ? Math.max(6.5, baseSize - 3.5) : (ncol > 5 ? Math.max(7.5, baseSize - 2) : Math.max(8.5, baseSize - 1.5));
    const padX = ncol > 10 ? 3 : 5;
    const padY = 4.5;
    const lineH = fs * 1.36;

    const nat = [];
    for (let c = 0; c < ncol; c++) {
      let mx = measure(font, rows[0][c], fs);
      for (let r = 1; r < rows.length; r++) mx = Math.max(mx, measure(font, rows[r][c], fs));
      nat.push(Math.min(CONTENT_W * 0.5, Math.max(24, mx + padX * 2 + 2)));
    }
    let total = nat.reduce(function (a, b) { return a + b; }, 0);
    let widths;
    if (total <= CONTENT_W) {
      const extra = CONTENT_W - total;
      widths = nat.map(function (w) { return w + extra * (w / total); });
    } else {
      const k = CONTENT_W / total;
      widths = nat.map(function (w) { return w * k; });
    }
    const xs = [];
    let cursor = MARGIN_X;
    widths.forEach(function (w) { xs.push(cursor); cursor += w; });

    const gridColor = PDFLib.rgb(0.8, 0.84, 0.89);
    const headBg = PDFLib.rgb(0.05, 0.46, 0.43);
    const altBg = PDFLib.rgb(0.95, 0.97, 0.98);
    const ink = PDFLib.rgb(0.12, 0.16, 0.23);
    const white = PDFLib.rgb(1, 1, 1);
    const w = makeWriter(doc, font);

    function drawRow(cells, isHeader, isAlt, allowBreak) {
      const wrapped = cells.map(function (txt, c) {
        return wrapLine(font, txt || '', fs, Math.max(8, widths[c] - padX * 2));
      });
      let maxLines = 1;
      wrapped.forEach(function (a) { if (a.length > maxLines) maxLines = a.length; });
      const rowH = maxLines * lineH + padY * 2;
      if (w.y - rowH < MARGIN_BOTTOM) {
        if (allowBreak !== false) {
          w.newPage();
          if (hasHeader && !isHeader) drawRow(rows[0], true, false);
          return;
        }
      }
      const yTop = w.y;
      const yBot = w.y - rowH;
      if (isHeader) {
        w.page.drawRectangle({ x: MARGIN_X, y: yBot, width: CONTENT_W, height: rowH, color: headBg });
      } else if (isAlt) {
        w.page.drawRectangle({ x: MARGIN_X, y: yBot, width: CONTENT_W, height: rowH, color: altBg });
      }
      w.page.drawLine({ start: { x: MARGIN_X, y: yBot }, end: { x: MARGIN_X + CONTENT_W, y: yBot }, thickness: 0.5, color: gridColor });
      w.page.drawLine({ start: { x: MARGIN_X, y: yTop }, end: { x: MARGIN_X + CONTENT_W, y: yTop }, thickness: 0.5, color: gridColor });
      for (let c = 0; c <= ncol; c++) {
        const x = c < ncol ? xs[c] : MARGIN_X + CONTENT_W;
        w.page.drawLine({ start: { x: x, y: yBot }, end: { x: x, y: yTop }, thickness: 0.5, color: gridColor });
      }
      wrapped.forEach(function (arr, c) {
        arr.forEach(function (line, li) {
          if (line === '') return;
          drawRuns(w.page, line, xs[c] + padX, yTop - padY - fs - li * lineH + 1, fs, font, isHeader ? white : ink);
        });
      });
      w.y -= rowH;
    }

    rows.forEach(function (r, ri) {
      drawRow(r, hasHeader && ri === 0, ri % 2 === 0);
    });
    w.finish();
    return { pages: w.pages.length, rows: rows.length, cols: ncol };
  }

  function decodeBytes(buf) {
    try {
      return new TextDecoder('utf-8', { fatal: true }).decode(buf);
    } catch (e) {
      try { return new TextDecoder('euc-kr').decode(buf); } catch (e2) {
        return new TextDecoder('utf-8').decode(buf);
      }
    }
  }

  function kindOf(name) {
    const ext = I.extName(name);
    if (ext === 'csv' || ext === 'tsv') return 'csv';
    if (ext === 'md' || ext === 'markdown') return 'md';
    return 'txt';
  }

  function detectPasteFormat(text) {
    const lines = String(text || '').replace(/\r\n?/g, '\n').split('\n').filter(function (l) { return l.trim() !== ''; });
    if (lines.length >= 2) {
      const counts = [',', '\t', ';'].map(function (d) { return lines[0].split(d).length - 1; });
      if (counts[0] >= 1 || counts[1] >= 1 || counts[2] >= 1) {
        const best = Math.max(counts[0], counts[1], counts[2]);
        const second = lines[1].split([',', '\t', ';'][counts.indexOf(best)]).length - 1;
        if (second >= 1) return 'csv';
      }
    }
    if (/^\s{0,3}#{1,6}\s+\S/m.test(text)) return 'md';
    return 'txt';
  }

  if (tpAdd) {
    tpAdd.addEventListener('click', function () {
      const text = tpText ? tpText.value : '';
      if (!text || !text.trim()) {
        I.toast(t('pdftool.textpdf.needText'), true);
        return;
      }
      let base = (tpName && tpName.value ? tpName.value : '').trim() || t('pdftool.textpdf.defaultName');
      base = base.replace(/[\\/:*?"<>|]+/g, '_');
      if (/\.(txt|csv|md|markdown|tsv)$/i.test(base)) base = I.baseName(base);
      let fmt = tpFormat ? tpFormat.value : 'auto';
      if (fmt === 'auto') fmt = detectPasteFormat(text);
      const mime = fmt === 'csv' ? 'text/csv' : (fmt === 'md' ? 'text/markdown' : 'text/plain');
      const file = new File([text], base + '.' + fmt, { type: mime });
      if (tpText) tpText.value = '';
      queue.addFilesList([file]);
      I.toast(t('pdftool.textpdf.added', { name: file.name }));
    });
  }

  queue = P.createQueue({
    drop: $('#drop'),
    input: $('#file-input'),
    rows: $('#rows'),
    empty: $('#empty'),
    summary: $('#summary'),
    count: $('#sum-count'),
    unit: $('#sum-unit'),
    status: $('#queue-status'),
    progress: $('#progress'),
    runBtn: $('#run'),
    zipBtn: $('#zip-all'),
    resetBtn: $('#reset'),
    acceptPdf: false,
    acceptImages: false,
    acceptText: true,
    sortable: true,
    unitLabel: t('pdftool.unitFile'),
    zipName: 'filefeather-text-to-pdf.zip',
    process: async function (item) {
      if (!P.hasPdfLib()) throw new Error(t('pdftool.error.lib'));
      const buf = await item.file.arrayBuffer();
      if (!buf || !buf.byteLength) throw new Error(t('pdftool.textpdf.empty'));
      const text = decodeBytes(buf).replace(/^\uFEFF/, '');
      if (!text.trim()) throw new Error(t('pdftool.textpdf.empty'));
      const sizeSel = $('#font-size');
      const fontSize = parseInt(sizeSel && sizeSel.value, 10) || 11;
      const kind = kindOf(item.name);
      const made = await makeDoc();
      const doc = made.doc;
      const font = made.font;
      let note;
      if (kind === 'csv') {
        const delim = I.extName(item.name) === 'tsv' ? '\t' : detectDelim(text);
        const rows = parseCSV(text, delim);
        const res = drawTable(doc, font, rows, fontSize);
        if (!res.pages) throw new Error(t('pdftool.textpdf.empty'));
        note = t('pdftool.textpdf.note.csv', { pages: res.pages, rows: res.rows, cols: res.cols });
      } else if (kind === 'md') {
        const res = drawMarkdown(doc, font, text, fontSize);
        note = t('pdftool.textpdf.note.md', { pages: res.pages, lines: res.lines });
      } else {
        const res = drawPlainText(doc, font, text, fontSize);
        note = t('pdftool.textpdf.note.txt', { pages: res.pages, lines: res.lines });
      }
      const blob = await P.saveBlob(doc);
      const outName = P.outName(item.name, 'pdf');
      item.note = note;
      return [{ name: outName, blob: blob, note: note }];
    }
  });
})();
