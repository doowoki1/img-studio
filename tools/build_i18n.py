#!/usr/bin/env python3
"""FileFeather 다국어 정적 페이지 빌드.

한국어 HTML(원본)을 번역 메모리(i18n/<lang>/*.json)로 en/·ja/ 페이지에 그대로 만들어 낸다.
- 텍스트 단위: 위치 기반 innerHTML 치환({{eN}} 토큰은 원본 마크업으로 복원)
- 속성(aria-label·placeholder·title·alt·meta content), JSON-LD 문자열
- 경로 재작성(assets/, 아이콘, manifest), html lang, canonical, og:locale, 언어 전환 링크
- sitemap.xml(99 URL + hreflang alternate)
"""
import json
import os
import re
import shutil
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import tm_units as U

ROOT = U.ROOT
SITE = 'https://doowoki1.github.io/img-studio'
PAGES = U.KO_PAGES
LANGS = ['en', 'ja']
VER = '21'


def load_tm(lang):
    out = {}
    d = os.path.join(ROOT, 'i18n', lang)
    for name in sorted(os.listdir(d)):
        if name.endswith('.json'):
            with open(os.path.join(d, name), encoding='utf-8') as f:
                out.update(json.load(f))
    return out


def tr_inline(tm, markup):
    """토큰으로 되살린 마크업 안의 한글 텍스트도 번역한다."""
    if not U.HANGUL.search(markup) or not tm:
        return markup

    def rep(m):
        inner = m.group(1)
        key = re.sub(r'\s+', ' ', inner).strip()
        tr = tm.get(key)
        if not tr:
            return m.group(0)
        return '>' + tr + '<'

    return re.sub(r'>([^<>]+)<', rep, markup)


def subst(tokens, text, tm=None):
    if not tokens:
        return text

    def rep(m):
        i = int(m.group(1))
        return tr_inline(tm, tokens[i]) if i < len(tokens) else m.group(0)

    return re.sub(r'\{\{e(\d+)\}\}', rep, text)


def apply_di18n(raw, tm):
    """data-i18n 속성이 붙은 요소의 텍스트를 사전 값으로 바꾼다(자바스크립트 없이도 번역)."""
    def rep(m):
        key = m.group(1)
        tr = tm.get(key)
        if not tr:
            return m.group(0)
        return 'data-i18n="%s"%s>%s<' % (key, m.group(2), tr)

    return re.sub(r'data-i18n="([^"]+)"([^>]*)>([^<]*)<', rep, raw)


def translate_page(raw, tm, lang, page):
    # <title> 은 head 라서 단위 추출에서 빠진다 → 별도 사전(i18n/<lang>/_title.json)
    titles = json.load(open(os.path.join(ROOT, 'i18n', lang, '_title.json'), encoding='utf-8'))
    if page in titles:
        raw = re.sub(r'<title>[\s\S]*?</title>', '<title>%s</title>' % titles[page], raw, count=1)
    units = U.collect_units(raw)
    # 텍스트/HTML 단위: 뒤에서부터 치환해 위치를 보존
    text_units = [u for u in units if u.kind == 'html' and u.orig is not None]
    for u in sorted(text_units, key=lambda x: x.pos, reverse=True):
        tr = tm.get(u.key)
        if not tr:
            continue
        raw = raw[:u.pos] + subst(u.tokens, tr, tm) + raw[u.pos + len(u.orig):]
    # 속성·메타: name="키" 를 직접 치환
    seen = set()
    for u in units:
        if u.kind.startswith('attr:'):
            attr = u.kind.split(':', 1)[1]
            tr = tm.get(u.key)
            if not tr:
                continue
            pat = '%s="%s"' % (attr, u.key)
            if pat in seen:
                continue
            seen.add(pat)
            raw = raw.replace(pat, '%s="%s"' % (attr, tr.replace('"', '&quot;')))
        elif u.kind.startswith('meta:'):
            tr = tm.get(u.key)
            if not tr:
                continue
            pat = 'content="%s"' % u.key
            if pat in seen:
                continue
            seen.add(pat)
            raw = raw.replace(pat, 'content="%s"' % tr.replace('"', '&quot;'))
    # JSON-LD 문자열 (스크립트 블록 안에서만 치환)
    subs = []
    for u in units:
        if u.kind != 'jsonld':
            continue
        tr = tm.get(u.key)
        if tr:
            subs.append((json.dumps(u.key, ensure_ascii=False), json.dumps(tr, ensure_ascii=False)))

    def fix_script(m):
        body = m.group(0)
        for enc, out in subs:
            body = body.replace(enc, out)
        return body

    raw = re.sub(r'<script type="application/ld\+json">[\s\S]*?</script>', fix_script, raw)
    raw = apply_di18n(raw, tm)
    return raw


def localize_page(raw, lang, page):
    name = '' if page == 'index.html' else page
    # html lang
    raw = re.sub(r'<html lang="[^"]*">', '<html lang="%s">' % lang, raw, count=1)
    # 언어 전환(헤더)
    def lang_block(m):
        items = []
        labels = {'ko': 'KO', 'en': 'EN'}
        for code, label in (('ko', 'KO'), ('en', 'EN'), ('ja', '日本語')):
            if code == lang:
                href = './' if page == 'index.html' else name
            elif code == 'ko':
                href = ('../' if page == 'index.html' else '../' + name)
            else:
                href = '../' + code + '/' + name
            cur = ' aria-current="true"' if code == lang else ''
            cls = ' lang-link is-on' if code == lang else ' lang-link'
            inner = ('<span class="lg-full">日本語</span><span class="lg-short" aria-hidden="true">日</span>'
                     if code == 'ja' else label)
            items.append('<a class="%s" href="%s" hreflang="%s" lang="%s"%s>%s</a>'
                         % (cls.strip(), href, code, code, cur, inner))
        return ('<div class="lang-switch" role="group" aria-label="%s">%s</div>'
                % ('Language', '\n      '.join(items)))
    raw = re.sub(r'<div class="lang-switch"[\s\S]*?</div>', lang_block, raw, count=1)
    # 언어 전환(푸터)
    def foot_block(m):
        items = []
        for code, label in (('ko', '한국어'), ('en', 'English'), ('ja', '日本語')):
            if code == lang:
                href = './' if page == 'index.html' else name
            elif code == 'ko':
                href = ('../' if page == 'index.html' else '../' + name)
            else:
                href = '../' + code + '/' + name
            cur = ' aria-current="true"' if code == lang else ''
            items.append('<a href="%s" hreflang="%s" lang="%s"%s>%s</a>' % (href, code, code, cur, label))
        return ('<nav class="foot-links foot-lang" aria-label="Language">'
                + '<span aria-hidden="true">·</span>'.join(items) + '</nav>')
    raw = re.sub(r'<nav class="foot-links foot-lang"[\s\S]*?</nav>', foot_block, raw, count=1)
    # canonical · og:url · og:locale
    canon = SITE + '/' + (lang + '/' if lang else '') + name
    raw = re.sub(r'<link rel="canonical" href="[^"]*">', '<link rel="canonical" href="%s">' % canon, raw, count=1)
    raw = re.sub(r'<meta property="og:url" content="[^"]*">', '<meta property="og:url" content="%s">' % canon, raw, count=1)
    raw = raw.replace('content="ko_KR"', 'content="%s"' % ('en_US' if lang == 'en' else 'ja_JP'))
    # JSON-LD 안의 사이트 URL을 언어판으로
    def ld_fix(m):
        body = m.group(0)
        return body.replace(SITE + '/', SITE + '/' + lang + '/').replace(SITE + '/' + lang + '/' + lang + '/', SITE + '/' + lang + '/')
    raw = re.sub(r'<script type="application/ld\+json">[\s\S]*?</script>', ld_fix, raw)
    # 경로 재작성
    raw = raw.replace('href="assets/', 'href="../assets/').replace('src="assets/', 'src="../assets/')
    raw = raw.replace('href="favicon.svg"', 'href="../favicon.svg"')
    raw = raw.replace('href="apple-touch-icon.png"', 'href="../apple-touch-icon.png"')
    raw = raw.replace('href="manifest.webmanifest"', 'href="../manifest.webmanifest"')
    raw = raw.replace('href="./"', 'href="../"')
    return raw


def add_data_i18n(raw, tm_static):
    """공용 크롬 요소에 data-i18n 속성을 붙인다(순수 텍스트 요소만)."""
    selectors = [
        (r'<p class="dd-title">([^<]+)</p>', 'p'),
        (r'<span class="dd-label">([^<]+)</span>', 'span'),
        (r'<p class="foot-title">([^<]+)</p>', 'p'),
        (r'<a class="skip-link" href="#main">([^<]+)</a>', 'a'),
        (r'<span class="drop-pill" aria-hidden="true">([^<]+)</span>', 'span'),
        (r'<small>([^<]+)</small>', 'small'),
    ]
    for pat, tag in selectors:
        def rep(m):
            text = m.group(1)
            if 'data-i18n' in m.group(0) or not U.HANGUL.search(text):
                return m.group(0)
            return m.group(0).replace('>%s<' % text, ' data-i18n="%s">%s<' % (text.replace('"', '&quot;'), text), 1)
        raw = re.sub(pat, rep, raw)
    # 푸터 정책 링크
    def legal(m):
        text = m.group(1)
        if not U.HANGUL.search(text):
            return m.group(0)
        return '<a href="%s" data-i18n="%s">%s</a>' % (m.group(2), text, text)
    raw = re.sub(r'<a href="((?:privacy|terms|contact)\.html)">([^<]+)</a>', legal, raw)
    raw = re.sub(r'<a href="(?:\.\./)?(privacy|terms|contact)\.html">([^<]+)</a>', legal, raw)
    return raw


def static_dictionary(tm):
    """data-i18n 에 쓰는 문자열만 모아 i18n-static.js 를 만든다."""
    need = set()
    for page in PAGES:
        raw = open(os.path.join(ROOT, page), encoding='utf-8').read()
        for u in U.collect_units(raw):
            pass
    return need


def write_i18n_static(strings, tms):
    lines = ['/* FileFeather — 공용 UI 문구 번역(data-i18n). tools/build_i18n.py 가 만든다. */',
             '(function () {', '  window.IMF_STATIC = {', ]
    for lang in ['ko', 'en', 'ja']:
        lines.append("    %s: {" % lang)
        for s in strings:
            val = s if lang == 'ko' else tms[lang].get(s, s)
            lines.append('      %s: %s,' % (json.dumps(s, ensure_ascii=False), json.dumps(val, ensure_ascii=False)))
        lines.append('    },')
    lines += ['  };', '})();', '']
    with open(os.path.join(ROOT, 'assets', 'i18n-static.js'), 'w', encoding='utf-8') as f:
        f.write('\n'.join(lines))


def chrome_strings(raw):
    return [m for m in re.findall(r'data-i18n="([^"]+)"', raw) if U.HANGUL.search(m)]


def build_sitemap():
    rows = []
    urls = []
    names = ['' if p == 'index.html' else p for p in PAGES]
    for name in names:
        for lang in ['ko', 'en', 'ja']:
            urls.append((lang, name, SITE + '/' + (lang + '/' if lang != 'ko' else '') + name))
    body = ['<?xml version="1.0" encoding="UTF-8"?>',
            '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">']
    for lang, name, loc in urls:
        pri = '1.0' if name == '' else '0.8'
        body.append('  <url>')
        body.append('    <loc>%s</loc>' % loc)
        body.append('    <lastmod>2026-12-17</lastmod>')
        body.append('    <changefreq>weekly</changefreq>')
        body.append('    <priority>%s</priority>' % pri)
        for code in ['ko', 'en', 'ja']:
            body.append('    <xhtml:link rel="alternate" hreflang="%s" href="%s"/>'
                        % (code, SITE + '/' + (code + '/' if code != 'ko' else '') + name))
        body.append('    <xhtml:link rel="alternate" hreflang="x-default" href="%s"/>' % (SITE + '/' + name))
        body.append('  </url>')
    body.append('</urlset>')
    with open(os.path.join(ROOT, 'sitemap.xml'), 'w', encoding='utf-8') as f:
        f.write('\n'.join(body) + '\n')


def main():
    tms = {lang: load_tm(lang) for lang in LANGS}
    # 공용 UI 문구 수집
    strings = []
    for page in PAGES:
        raw = open(os.path.join(ROOT, page), encoding='utf-8').read()
        for s in chrome_strings(raw):
            if s not in strings:
                strings.append(s)
    missing = [(s, l) for s in strings for l in LANGS if not tms[l].get(s)]
    if missing:
        print('! 공용 UI 문구 번역 누락:', missing[:10])
    write_i18n_static(strings, tms)
    print('i18n-static.js:', len(strings), 'strings')

    for lang in LANGS:
        d = os.path.join(ROOT, lang)
        os.makedirs(d, exist_ok=True)
        for page in PAGES:
            raw = open(os.path.join(ROOT, page), encoding='utf-8').read()
            out = translate_page(raw, tms[lang], lang, page)
            out = localize_page(out, lang, page)
            with open(os.path.join(d, page), 'w', encoding='utf-8') as f:
                f.write(out)
        print('built', lang, len(PAGES), 'pages')
    build_sitemap()
    print('sitemap ok')


if __name__ == '__main__':
    main()
