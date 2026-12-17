#!/usr/bin/env python3
"""tools/tr/<lang>/<page>.txt 를 i18n/<lang>/<page>.json 으로 합친다.

tr 파일 형식: '번호<TAB>번역' (번호는 tools/todo/<page>.ko.txt 의 번호)
"""
import json
import os
import re
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
LANGS = ['en', 'ja']


def main():
    only = sys.argv[1:] or None
    problems = 0
    for lang in LANGS:
        d = os.path.join(ROOT, 'tools', 'tr', lang)
        if not os.path.isdir(d):
            continue
        for name in sorted(os.listdir(d)):
            if not name.endswith('.txt'):
                continue
            page = name[:-4]
            if only and page not in only:
                continue
            todo = os.path.join(ROOT, 'tools', 'todo', page + '.ko.txt')
            keys = []
            for line in open(todo, encoding='utf-8'):
                if not line.strip():
                    continue
                n, k = line.rstrip('\n').split('\t', 1)
                keys.append((int(n), k))
            tr = {}
            for line in open(os.path.join(d, name), encoding='utf-8'):
                if not line.strip():
                    continue
                m = re.match(r'^(\d+)\t(.*)$', line.rstrip('\n'))
                if not m:
                    print('BAD LINE %s/%s: %r' % (lang, page, line[:60]))
                    problems += 1
                    continue
                tr[int(m.group(1))] = m.group(2)
            out = {}
            missing = []
            for n, k in keys:
                v = tr.get(n, '')
                if not v.strip():
                    missing.append(n)
                out[k] = v
            with open(os.path.join(ROOT, 'i18n', lang, page + '.json'), 'w', encoding='utf-8') as f:
                json.dump(out, f, ensure_ascii=False, indent=1)
            extra = [n for n in tr if n > len(keys)]
            print('%-14s %-12s keys=%3d missing=%s%s' % (lang, page, len(keys),
                  (str(len(missing)) + ' ' + str(missing[:8])) if missing else '0',
                  (' extra=' + str(extra)) if extra else ''))
            if missing:
                problems += 1
    print('problems:', problems)


if __name__ == '__main__':
    main()
