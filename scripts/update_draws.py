#!/usr/bin/env python3
"""data.js에 빠진 회차의 당첨번호를 덧붙인다. 새 회차가 없으면 아무것도 바꾸지 않는다."""
import json, re, sys, urllib.request

DATA = 'data.js'
UA = {'User-Agent': 'Mozilla/5.0 (lotto-app updater)'}

def get_json(url):
    req = urllib.request.Request(url, headers=UA)
    with urllib.request.urlopen(req, timeout=20) as r:
        raw = r.read().decode('utf-8', 'replace')
    try:
        return json.loads(raw)
    except ValueError:
        head = ' '.join(raw.split())[:160]
        raise ValueError(f'JSON이 아닌 응답: {head}')

def from_dhlottery(n):
    j = get_json(f'https://www.dhlottery.co.kr/common.do?method=getLottoNumber&drwNo={n}')
    if j.get('returnValue') != 'success':
        return None
    return [j[f'drwtNo{i}'] for i in range(1, 7)], j['bnusNo']

def from_mirror(n):
    # 동행복권 결과를 매주 모아 두는 공개 저장소 (예비용)
    j = get_json(f'https://smok95.github.io/lotto/results/{n}.json')
    if int(j.get('draw_no', -1)) != n:
        return None
    return list(j['numbers']), j['bonus_no']

def fetch(n):
    for src in (from_dhlottery, from_mirror):
        try:
            r = src(n)
        except Exception as e:
            print(f'  {n}회 {src.__name__} 실패: {e}', file=sys.stderr)
            continue
        if r:
            nums, b = sorted(int(x) for x in r[0]), int(r[1])
            s = set(nums)
            if len(nums) == 6 and len(s) == 6 and all(1 <= x <= 45 for x in nums) and 1 <= b <= 45 and b not in s:
                print(f'  {n}회 {src.__name__}: {nums} + {b}')
                return nums, b
    return None

def main():
    text = open(DATA, encoding='utf-8').read()
    m = re.search(r'window\.BASE_DRAWS="([^"]*)"', text)
    body = m.group(1).strip().strip(';')
    count = len([s for s in body.split(';') if s])
    added = []
    n = count + 1
    while len(added) < 200:
        r = fetch(n)
        if not r:
            break
        added.append(','.join(map(str, r[0] + [r[1]])))
        n += 1
    if not added:
        print(f'새 회차 없음 (현재 {count}회까지)')
        return
    new = body + ';' + ';'.join(added)
    text = text[:m.start(1)] + new + text[m.end(1):]
    open(DATA, 'w', encoding='utf-8').write(text)
    print(f'{count + 1}~{n - 1}회 추가')

if len(sys.argv) > 2 and sys.argv[1] == '--check':
    # 저장은 하지 않고 특정 회차를 각 출처에서 가져와 본다
    print(fetch(int(sys.argv[2])))
else:
    main()
