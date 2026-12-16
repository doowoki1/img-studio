/* FileFeather — PDF 워터마크 (한글 문구도 캔버스로 그려 넣는다) */
(function () {
  'use strict';
  const I = window.IMF;
  const $ = I.$;
  const t = I.t;
  const P = I.pdf;
  const SS = 3;

  function makeMarkBlob(text, size) {
    const meas = document.createElement('canvas').getContext('2d');
    const font = '700 ' + (size * SS) + 'px "Pretendard","Noto Sans KR","Malgun Gothic",sans-serif';
    meas.font = font;
    const tw = Math.ceil(meas.measureText(text).width);
    const th = Math.ceil(size * SS * 1.4);
    const c = document.createElement('canvas');
    c.width = Math.max(1, tw + 20);
    c.height = Math.max(1, th);
    const cx = c.getContext('2d');
    cx.font = font;
    cx.fillStyle = 'rgb(140,140,140)';
    cx.textBaseline = 'middle';
    cx.fillText(text, 10, th / 2);
    return P.canvasBlob(c, 'image/png');
  }

  P.createQueue({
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
    acceptPdf: true,
    acceptImages: false,
    sortable: true,
    zipName: 'filefeather-pdf-watermarked.zip',
    process: async function (item) {
      if (!P.hasPdfLib()) throw new Error(t('pdftool.error.lib'));
      const text = String($('#text').value || '').trim() || 'CONFIDENTIAL';
      const size = parseFloat($('#fs').value) || 54;
      const opacity = parseFloat($('#op').value) || 0.3;
      const pngBlob = await makeMarkBlob(text, size);
      const pngBytes = await pngBlob.arrayBuffer();
      const doc = await P.loadDoc(item.file);
      const img = await doc.embedPng(pngBytes);
      const w = img.width / SS;
      const h = img.height / SS;
      const rad = 35 * Math.PI / 180;
      const cs = Math.cos(rad), sn = Math.sin(rad);
      const pages = doc.getPages();
      pages.forEach(function (p) {
        const sz = p.getSize();
        const width = sz.width, height = sz.height;
        const bw = w * cs + h * sn;
        const bh = w * sn + h * cs;
        const fit = Math.min(1, (width * 0.9) / bw, (height * 0.9) / bh);
        p.drawImage(img, {
          x: (width - w * fit) / 2,
          y: (height - h * fit) / 2,
          width: w * fit,
          height: h * fit,
          opacity: opacity,
          rotate: PDFLib.degrees(35)
        });
      });
      const blob = await P.saveBlob(doc);
      const note = t('pdftool.watermark.note', { pages: pages.length });
      item.note = note;
      return [{ name: item.name, blob: blob, note: note }];
    }
  });
})();
