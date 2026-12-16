/* FileFeather — PDF 메타데이터 제거 */
(function () {
  'use strict';
  const I = window.IMF;
  const $ = I.$;
  const t = I.t;
  const P = I.pdf;
  const INFO_KEYS = ['Title', 'Author', 'Subject', 'Keywords', 'Producer', 'Creator', 'CreationDate', 'ModDate', 'Trapped'];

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
    zipName: 'filefeather-pdf-clean.zip',
    process: async function (item) {
      if (!P.hasPdfLib()) throw new Error(t('pdftool.error.lib'));
      const doc = await P.loadDoc(item.file);
      let count = 0;
      const infoRef = doc.context.trailerInfo.Info;
      const info = infoRef ? doc.context.lookup(infoRef) : null;
      if (info) {
        INFO_KEYS.forEach(function (k) {
          const key = PDFLib.PDFName.of(k);
          let has = false;
          try { has = !!(info.get && info.get(key)); } catch (e) { has = false; }
          if (has) count++;
          try { if (info.delete) info.delete(key); } catch (e) { }
        });
      }
      try {
        const metaKey = PDFLib.PDFName.of('Metadata');
        if (doc.catalog && doc.catalog.get && doc.catalog.get(metaKey)) count++;
        if (doc.catalog && doc.catalog.delete) doc.catalog.delete(metaKey);
      } catch (e) { }
      const blob = await P.saveBlob(doc);

      /* 결과를 같은 판독기(pdf-lib)로 다시 열어 메타데이터가 남지 않았는지 확인 */
      let remain = 0;
      try {
        const check = await PDFLib.PDFDocument.load(new Uint8Array(await blob.arrayBuffer()), { ignoreEncryption: true, updateMetadata: false });
        const getters = ['getTitle', 'getAuthor', 'getSubject', 'getKeywords', 'getProducer', 'getCreator', 'getCreationDate', 'getModificationDate'];
        getters.forEach(function (fn) {
          try { if (check[fn] && check[fn]()) remain++; } catch (e) { }
        });
        try { if (check.catalog && check.catalog.get && check.catalog.get(PDFLib.PDFName.of('Metadata'))) remain++; } catch (e) { }
      } catch (e) { }
      let note = count ? t('pdftool.metadata.note', { count: count }) : t('pdftool.metadata.none');
      note += ' · ' + (remain ? t('pdftool.metadata.remain', { count: remain }) : t('pdftool.metadata.zero'));
      item.note = note;
      return [{ name: item.name, blob: blob, note: note }];
    }
  });
})();
