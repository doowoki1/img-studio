#!/usr/bin/env python3
"""FileFeather 번역 메모리 관리.

- 각 번역 단위(문자열)를 처음 나온 페이지에 배정해 i18n/<lang>/<page>.json 초안을 만든다.
- 한 번 번역한 문자열은 다른 페이지에서도 재사용된다(전역 사전).
- --check: 미번역 개수와 남은 한글 페이지 점검.

사용: python3 tools/tm_extract.py [--check|--todo]
"""
import json
import os
import re
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import tm_units as U  # noqa: E402

ROOT = U.ROOT
PAGES = U.KO_PAGES
LANGS = ['en', 'ja']


def collect_all():
    """{page: [keys...]} (페이지 안 등장 순서, 중복 제거)"""
    per_page = {}
    for page in PAGES:
        raw = open(os.path.join(ROOT, page), encoding='utf-8').read()
        keys = []
        for u in U.collect_units(raw):
            if u.key and u.key not in keys:
                keys.append(u.key)
        per_page[page[:-5]] = keys
    return per_page


def owners(per_page):
    """key -> 첫 등장 페이지"""
    own = {}
    for page, keys in per_page.items():
        for k in keys:
            own.setdefault(k, page)
    return own


def load(lang, page):
    p = os.path.join(ROOT, 'i18n', lang, page + '.json')
    if os.path.exists(p):
        with open(p, encoding='utf-8') as f:
            return json.load(f)
    return {}


def merged(lang):
    out = {}
    d = os.path.join(ROOT, 'i18n', lang)
    if not os.path.isdir(d):
        return out
    for name in sorted(os.listdir(d)):
        if name.endswith('.json'):
            with open(os.path.join(d, name), encoding='utf-8') as f:
                out.update(json.load(f))
    return out


def main():
    per_page = collect_all()
    own = owners(per_page)
    total = len(own)
    print('고유 번역 단위:', total, '/ 페이지', len(PAGES))

    for lang in LANGS:
        have = merged(lang)
        missing = [k for k in own if not (have.get(k) or '').strip()]
        print('%s: 번역 %d / %d (남음 %d)' % (lang, total - len(missing), total, len(missing)))
        # 소유 페이지별 초안 파일 갱신
        for page in per_page:
            keys = [k for k in per_page[page] if own[k] == page]
            if not keys:
                continue
            cur = load(lang, page)
            out = {k: cur.get(k, '') for k in keys}
            # 이미 번역된 다른 페이지 키는 파일에 두지 않는다
            d = os.path.join(ROOT, 'i18n', lang)
            os.makedirs(d, exist_ok=True)
            with open(os.path.join(d, page + '.json'), 'w', encoding='utf-8') as f:
                json.dump(out, f, ensure_ascii=False, indent=1)
        if '--todo' in sys.argv or '--check' in sys.argv:
            print('\n[%s] 남은 항목' % lang)
            for page in per_page:
                keys = [k for k in per_page[page] if own[k] == page and not (have.get(k) or '').strip()]
                if keys:
                    print('  %-22s %3d개' % (page, len(keys)))
            if '--todo' in sys.argv:
                for page in per_page:
                    keys = [k for k in per_page[page] if own[k] == page and not (have.get(k) or '').strip()]
                    for k in keys:
                        print('   ', k)


if __name__ == '__main__':
    main()
