/* FileFeather — 문의 양식: GitHub 이슈 프리필 · 내용 복사 · 환경 자동 채움 */
(function () {
  'use strict';

  var form = document.getElementById('cf');
  if (!form) return;

  var elKind = form.querySelectorAll('input[name="kind"]');
  var elTitle = document.getElementById('cf-title-in');
  var elBody = document.getElementById('cf-body-in');
  var elTool = document.getElementById('cf-tool');
  var elEnv = document.getElementById('cf-env-in');
  var elFile = document.getElementById('cf-file');
  var elPriv = document.getElementById('cf-priv');
  var elOpen = document.getElementById('cf-open');
  var elCopy = document.getElementById('cf-copy');
  var elStatus = document.getElementById('cf-status');
  var elWarn = document.getElementById('cf-warn');
  var BASE = 'https://github.com/doowoki1/img-studio/issues/new';
  var t = window.t || function (k) { return k; };

  function kind() {
    for (var i = 0; i < elKind.length; i++) {
      if (!elKind[i].checked) continue;
      var label = elKind[i].parentNode && elKind[i].parentNode.querySelector('span');
      return (label && label.textContent.trim()) || t('contact.kindFallback');
    }
    return t('contact.kindFallback');
  }

  function pageUrl() {
    try { return location.origin + location.pathname; } catch (e) { return ''; }
  }

  function bodyText() {
    var lines = [];
    lines.push(t('contact.body.type'));
    lines.push(kind());
    lines.push('');
    lines.push(t('contact.body.content'));
    lines.push((elBody.value || '').trim() || t('contact.body.placeholder'));
    lines.push('');
    lines.push(t('contact.body.env'));
    lines.push('- ' + t('contact.body.tool') + ': ' + (elTool.value || t('contact.body.none')));
    lines.push('- ' + t('contact.body.browser') + ': ' + ((elEnv.value || '').trim() || t('contact.body.unknown')));
    lines.push('- ' + t('contact.body.file') + ': ' + ((elFile.value || '').trim() || t('contact.body.unknown')));
    lines.push('- ' + t('contact.body.page') + ': ' + pageUrl());
    lines.push('');
    lines.push(t('contact.body.footer'));
    return lines.join('\n');
  }

  function title() {
    var t = (elTitle.value || '').trim();
    if (t) return t;
    var first = (elBody.value || '').trim().split('\n')[0] || '';
    if (first) return first.slice(0, 80);
    return '[FileFeather] ' + kind();
  }

  function issueUrl() {
    return BASE + '?title=' + encodeURIComponent('[' + kind() + '] ' + title()) +
      '&body=' + encodeURIComponent(bodyText());
  }

  function refresh() {
    var hasText = !!(elTitle.value.trim() || elBody.value.trim());
    elOpen.href = issueUrl();
    if (elWarn && hasText) elWarn.hidden = true;
    elOpen.classList.toggle('is-muted', !hasText);
  }

  function say(msg) {
    if (!elStatus) return;
    elStatus.textContent = msg;
    clearTimeout(say._t);
    say._t = setTimeout(function () { elStatus.textContent = ''; }, 4000);
  }

  function copy() {
    var text = '## ' + title() + '\n\n' + bodyText();
    function done(ok) {
      if (ok) say(t('contact.status.copied'));
      else say(t('contact.status.copyFail'));
    }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(function () { done(true); }, function () { done(legacy()); });
    } else {
      done(legacy());
    }
  }

  function legacy() {
    try {
      var ta = document.createElement('textarea');
      ta.value = '## ' + title() + '\n\n' + bodyText();
      ta.setAttribute('readonly', '');
      ta.style.position = 'fixed';
      ta.style.top = '-1000px';
      document.body.appendChild(ta);
      ta.select();
      var ok = document.execCommand('copy');
      document.body.removeChild(ta);
      return ok;
    } catch (e) { return false; }
  }

  /* 브라우저 · 기기 자동 채움 (비어 있을 때만) */
  (function detect() {
    if (!elEnv || elEnv.value) return;
    try {
      var ua = navigator.userAgent || '';
      var m = ua.match(/(Chrome|Firefox|Edg|Safari|SamsungBrowser)\/([\d.]+)/);
      var name = m ? (m[1] === 'Edg' ? 'Edge' : m[1]) : '브라우저';
      var ver = m ? m[2].split('.')[0] : '';
      var os = /Android/.test(ua) ? '안드로이드' : /iPhone|iPad|iPod/.test(ua) ? '아이폰 · 아이패드' :
        /Mac OS X/.test(ua) ? 'macOS' : /Windows/.test(ua) ? 'Windows' : /Linux/.test(ua) ? 'Linux' : '';
      var label = name + (ver ? ' ' + ver : '') + (os ? ' · ' + os : '');
      elEnv.placeholder = t('contact.envExample') + label;
      elEnv.setAttribute('data-detected', label);
    } catch (e) { }
  })();

  ['input', 'change'].forEach(function (ev) {
    form.addEventListener(ev, refresh);
    form.addEventListener(ev, function () {
      if (elPriv && elPriv.checked) { /* 동의 체크는 상태 표시에만 쓴다 */ }
    });
  });

  if (elCopy) elCopy.addEventListener('click', copy);

  elOpen.addEventListener('click', function (e) {
    if (!(elTitle.value.trim() || elBody.value.trim())) {
      e.preventDefault();
      refresh();
      if (elWarn) elWarn.hidden = false;
      if (elTitle) elTitle.focus();
      return;
    }
    elOpen.href = issueUrl();
  });

  /* 처음 화면 진입 시: 붙여넣기·복사 안내를 한 번만 */
  refresh();
})();
