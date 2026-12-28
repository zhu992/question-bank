#!/usr/bin/env python3
"""校对：粉笔原始抓取（fenbi_raw.json）与项目里的试卷 JSON 是否一一对应，图片是否都落地。

用法：
  python3 scripts/fenbi-import/verify.py [raw.json] [paper.json]

检查项：
  1. 题数 / 题号是否一致（含材料题分组）
  2. 每题的题干图、选项图、材料图、解析图数量是否与原始一致
  3. JSON 里引用的每个图片文件是否存在、文件头是不是真图片
  4. 解析文字是否被截断（与原始 innerText 长度对比，允许空白差异）
"""
import glob
import json
import os
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
RAW = sys.argv[1] if len(sys.argv) > 1 else '/tmp/fenbi_raw.json'
PAPER = sys.argv[2] if len(sys.argv) > 2 else glob.glob(os.path.join(ROOT, 'web/src/data/papers/*.json'))[-1]
WEB = os.path.join(ROOT, 'web')
PAPER_ID = os.path.basename(PAPER)[:-5]

raw = json.load(open(RAW, encoding='utf-8'))
paper = json.load(open(PAPER, encoding='utf-8'))

def is_image(path):
    head = open(path, 'rb').read(64)
    low = head.lower()
    return (head.startswith(b'\x89PNG') or head.startswith(b'\xff\xd8')
            or head.startswith(b'GIF8') or b'<svg' in low or b'<?xml' in low)
problems = []


def raw_imgs(q):
    """原始里这道题共有多少张图，按类别拆开"""
    return {
        'stem': len(q.get('stemImgs') or []),
        'opt': sum(1 for o in q.get('options') or [] if o.get('imgs')),
        'material': len((q.get('material') or {}).get('imgs') or []),
        'ana': sum(1 for s in q.get('analysisSegs') or [] if s.get('img')),
        'ana_text': ''.join(s.get('text') or '' for s in q.get('analysisSegs') or [])
        if q.get('analysisSegs')
        else (q.get('analysis') or ''),
    }


def json_imgs(q):
    def blocks(bs):
        return sum(1 for b in bs or [] if 'image' in b)

    subs = q.get('subs') or []
    if subs:
        return {
            'stem': sum(len(s.get('stemImages') or []) for s in subs),
            'opt': sum(sum(1 for o in s.get('options') or [] if o.get('image')) for s in subs),
            'material': len(q.get('materialImages') or []),
            'ana': sum(blocks(s.get('analysisBlocks')) for s in subs) + blocks(q.get('analysisBlocks')),
            'ana_text': ''.join(s.get('analysis') or '' for s in subs),
        }
    return {
        'stem': len(q.get('stemImages') or []),
        'opt': sum(1 for o in q.get('options') or [] if o.get('image')),
        'material': len(q.get('materialImages') or []),
        'ana': blocks(q.get('analysisBlocks')),
        'ana_text': q.get('analysis') or '',
    }


# 材料题的原始条目按 material.gi 分组，与 JSON 里的 g1..gn 对齐
raw_single = [q for q in raw if not q.get('material')]
raw_groups = {}
for q in raw:
    if q.get('material'):
        raw_groups.setdefault(q['material']['gi'], []).append(q)

json_single = [q for q in paper['questions'] if not q.get('subs')]
json_groups = [q for q in paper['questions'] if q.get('subs')]

if len(raw_single) != len(json_single):
    problems.append('独立题数量不一致：raw %d / json %d' % (len(raw_single), len(json_single)))
if len(raw_groups) != len(json_groups):
    problems.append('材料题组数不一致：raw %d / json %d' % (len(raw_groups), len(json_groups)))

for rq, jq in zip(raw_single, json_single):
    a, b = raw_imgs(rq), json_imgs(jq)
    for k in ('stem', 'opt', 'material', 'ana'):
        if a[k] != b[k]:
            problems.append('%s 的 %s 图数量 raw=%d / json=%d' % (jq['id'], k, a[k], b[k]))
    if len(a['ana_text'].strip()) > len(b['ana_text'].strip()) + 5:
        problems.append('%s 解析文字疑似变短 raw=%d / json=%d'
                        % (jq['id'], len(a['ana_text'].strip()), len(b['ana_text'].strip())))

for gi, (rq_list, jq) in enumerate(zip(raw_groups.values(), json_groups), 1):
    a = {'stem': 0, 'opt': 0, 'ana': 0}
    a['material'] = len((rq_list[0].get('material') or {}).get('imgs') or [])
    for rq in rq_list:
        x = raw_imgs(rq)
        a['stem'] += x['stem']
        a['opt'] += x['opt']
        a['ana'] += x['ana']
    b = json_imgs(jq)
    for k in ('stem', 'opt', 'material', 'ana'):
        if a[k] != b[k]:
            problems.append('%s 的 %s 图数量 raw=%d / json=%d' % (jq['id'], k, a[k], b[k]))

# 图片落地 + 文件头校验（直接扫 JSON 文本，避免漏掉 stemImages / materialImages 这类纯字符串数组）
import re
refs = sorted(set(re.findall(r'img/%s/[^"\s]+\.\w+' % re.escape(PAPER_ID),
                           json.dumps(paper, ensure_ascii=False))))
missing = [r for r in refs if not os.path.exists(os.path.join(WEB, 'public', r))]
bad = []
for r in refs:
    p = os.path.join(WEB, 'public', r)
    if not os.path.exists(p):
        continue
    if not is_image(p):
        bad.append(r)

print('试卷', PAPER_ID)
print('题块 %d（独立 %d + 材料组 %d）· 图片引用 %d' % (
    len(paper['questions']), len(json_single), len(json_groups), len(refs)))
print('图片文件缺失', len(missing), missing[:5])
print('文件头异常', len(bad), bad[:5])
print('字段/数量不一致', len(problems))
for p in problems[:30]:
    print('  -', p)
sys.exit(1 if (problems or missing or bad) else 0)
