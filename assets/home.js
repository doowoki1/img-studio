/* 첫 화면: 사진을 올리고 도구를 고르면 IndexedDB로 넘겨 바로 시작 */
(function () {
  'use strict';
  const I = window.IMS;
  const $ = I.$;

  const SHOW_MAX = 8;

  const state = {
    files: []
  };

  const els = {
    drop: $('#home-drop'),
    input: $('#home-input'),
    files: $('#home-files'),
    meta: $('#home-meta'),
    count: $('#home-count'),
    size: $('#home-size'),
    clear: $('#home-clear'),
    choose: $('#home-choose'),
    opts: $('#home-opts')
  };

  function totalSize() {
    let n = 0;
    state.files.forEach(function (f) { n += f.size || 0; });
    return n;
  }

  function revoke(file) {
    if (file && file._url) {
      try { URL.revokeObjectURL(file._url); } catch (e) { }
      file._url = '';
    }
  }

  function chip(file, index) {
    const wrap = document.createElement('span');
    wrap.className = 'qfile';

    const img = document.createElement('img');
    img.alt = '';
    if (!file._url) {
      try { file._url = URL.createObjectURL(file); } catch (e) { file._url = ''; }
    }
    if (file._url) img.src = file._url;

    const label = document.createElement('span');
    label.textContent = file.name || ('사진 ' + (index + 1));

    const x = document.createElement('button');
    x.type = 'button';
    x.textContent = '✕';
    x.setAttribute('aria-label', (file.name || '사진') + ' 빼기');
    x.addEventListener('click', function () {
      const at = state.files.indexOf(file);
      if (at >= 0) state.files.splice(at, 1);
      revoke(file);
      render();
    });

    wrap.appendChild(img);
    wrap.appendChild(label);
    wrap.appendChild(x);
    return wrap;
  }

  function render() {
    if (els.files) {
      els.files.textContent = '';
      els.files.hidden = state.files.length === 0;
      state.files.slice(0, SHOW_MAX).forEach(function (file, i) {
        els.files.appendChild(chip(file, i));
      });
      if (state.files.length > SHOW_MAX) {
        const more = document.createElement('span');
        more.className = 'qfile';
        more.textContent = '외 ' + (state.files.length - SHOW_MAX) + '장';
        els.files.appendChild(more);
      }
    }
    if (els.meta) els.meta.hidden = state.files.length === 0;
    if (els.count) els.count.textContent = String(state.files.length);
    if (els.size) els.size.textContent = I.formatBytes(totalSize());
    if (els.choose) els.choose.hidden = state.files.length === 0;
  }

  function addFiles(files) {
    I.collectFiles(files, function (images) {
      images.forEach(function (f) { state.files.push(f); });
      render();
      I.toast('사진 ' + state.files.length + '장을 올렸습니다. 아래에서 할 작업을 골라 주세요.');
    }, { zipToast: false, allowHeic: true });
  }

  I.setupDropzone(els.drop, addFiles);
  I.enablePaste(addFiles, { silent: true });

  if (els.clear) {
    els.clear.addEventListener('click', function () {
      state.files.forEach(revoke);
      state.files = [];
      render();
      I.toast('올린 사진을 비웠습니다.');
    });
  }

  if (els.opts) {
    Array.prototype.slice.call(els.opts.querySelectorAll('.opt')).forEach(function (btn) {
      btn.addEventListener('click', function () {
        if (!state.files.length) {
          I.toast('먼저 사진을 올려 주세요.', true);
          return;
        }
        const tool = btn.dataset.tool;
        const buttons = Array.prototype.slice.call(els.opts.querySelectorAll('.opt'));
        const html = btn.innerHTML;
        buttons.forEach(function (b) { b.disabled = true; });
        btn.textContent = '넘기는 중…';
        I.handoffPut(state.files).then(function (id) {
          window.location.href = tool + '?h=' + encodeURIComponent(id);
        }).catch(function () {
          buttons.forEach(function (b) { b.disabled = false; });
          btn.innerHTML = html;
          I.toast('사진을 넘기지 못했습니다. 도구 화면에서 직접 올려 주세요.', true);
        });
      });
    });
  }

  render();
})();
