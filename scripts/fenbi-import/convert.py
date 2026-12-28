#!/usr/bin/env python3
# 把粉笔解析页导出的 /tmp/fenbi_raw.json 转成本项目的试卷 JSON，并把题目里的图片抓到 web/public/img/<paperId>/
import json, os, re, sys, urllib.request, urllib.parse

RAW = os.environ.get('FENBI_RAW', '/tmp/fenbi_raw.json')
PROJECT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))) + '/web'
PAPER_ID = os.environ.get('PAPER_ID', 'xingce-mock-gk2027-43-xzzf')
OUT_JSON = os.path.join(PROJECT, 'src/data/papers', PAPER_ID + '.json')
IMG_DIR = os.path.join(PROJECT, 'public/img', PAPER_ID)

raw = json.load(open(RAW, encoding='utf-8'))

def norm_url(u):
    if u.startswith('//'):
        return 'https:' + u
    return u

def fetch(url, path):
    if os.path.exists(path):
        return True
    req = urllib.request.Request(norm_url(url), headers={'User-Agent': 'Mozilla/5.0', 'Referer': 'https://spa.fenbi.com/'})
    try:
        with urllib.request.urlopen(req, timeout=30) as r:
            data = r.read()
            ctype = r.headers.get('Content-Type', '')
    except Exception as e:
        print('  ! fail', url, e)
        return False
    # 粉笔的行内公式图只有一二百字节，不能按体积判废，得看文件头
    head = data[:16]
    if data.startswith(b'\x89PNG'):
        ext = '.png'
    elif data.startswith(b'\xff\xd8'):
        ext = '.jpg'
    elif data.startswith(b'GIF8'):
        ext = '.gif'
    elif b'<svg' in head.lower() or b'<?xml' in head.lower():
        ext = '.svg'
    else:
        print('  ! not image', url, len(data))
        return False
    with open(path + ext, 'wb') as f:
        f.write(data)
    return ext

os.makedirs(IMG_DIR, exist_ok=True)

def save_one(url, name):
    if not url or url.startswith('data:'):
        return None
    ext = fetch(url, os.path.join(IMG_DIR, name))
    return 'img/%s/%s%s' % (PAPER_ID, name, ext) if ext else None


def blocks_of(segs, prefix):
    """把解析片段转成 [{text}] / [{image}]，图片顺序命名后下载"""
    out = []
    i = 0
    for seg in segs or []:
        if seg.get('img'):
            i += 1
            path = save_one(seg['img'], '%s-%d' % (prefix, i))
            if path:
                # 公式（→ ∧ 等）在粉笔是 LaTeX 小图，要跟着文字走，不能当块级插图
                formula = 'accessories/formulas' in seg['img']
                out.append({'image': path, 'inline': True} if formula else {'image': path})
        elif seg.get('text'):
            out.append({'text': seg['text']})
    return out


def localize(urls, prefix):
    """下载图片，返回相对 public 的路径列表（img/<paperId>/xxx.png）"""
    out = []
    for i, u in enumerate(urls, 1):
        if not u or u.startswith('data:'):
            continue
        ext = fetch(u, os.path.join(IMG_DIR, '%s-%d' % (prefix, i)))
        if ext:
            out.append('img/%s/%s-%d%s' % (PAPER_ID, prefix, i, ext))
        else:
            out.append(None)
    return [p for p in out if p]

def doubt(rate):
    try:
        v = float(rate.replace('%', '').strip())
    except Exception:
        return None
    if v >= 70:
        return 1
    if v >= 45:
        return 2
    return 3

def kp_str(kp):
    return ' · '.join(kp) if kp else None

def answer_arr(a):
    a = (a or '').replace('\n', '').replace(' ', '')
    return list(a) if a else []

def opt_list(opts, prefix):
    out = []
    for o in opts:
        item = {'key': o['key'], 'text': o['text']}
        if o['imgs']:
            imgs = localize(o['imgs'], '%s-opt-%s' % (prefix, o['key']))
            if imgs:
                item['image'] = imgs[0]
        if not item['text'] and 'image' not in item:
            continue
        out.append(item)
    return out

questions = []
groups = {}
order = []
for q in raw:
    gi = q['material']['gi'] if q['material'] else None
    if gi is None:
        qid = '%s-q%s' % (PAPER_ID, q['no'])
        item = {'id': qid, 'type': 'single'}
        if q['kp']:
            item['knowledgePoint'] = kp_str(q['kp'])
        d = doubt(q['rate'])
        if d:
            item['difficulty'] = d
        item['stem'] = q['stem']
        imgs = localize(q['stemImgs'], 'q%s' % q['no'])
        if imgs:
            item['stemImages'] = imgs
        item['options'] = opt_list(q['options'], 'q%s' % q['no'])
        item['answer'] = answer_arr(q['answer'])
        if q['analysis']:
            item['analysis'] = q['analysis']
        ablocks = blocks_of(q.get('analysisSegs'), 'q%s-ana' % q['no'])
        if any('image' in b for b in ablocks):
            item['analysisBlocks'] = ablocks
        if q['source']:
            item['source'] = q['source']
        questions.append(item)
        order.append(('q', len(questions) - 1))
    else:
        groups.setdefault(gi, []).append(q)
        if ('g', gi) not in order:
            order.append(('g', gi))

for (kind, ref) in order:
    if kind == 'g':
        qs = groups[ref]
        first = qs[0]
        gid = '%s-g%s' % (PAPER_ID, ref + 1)
        item = {'id': gid, 'type': 'single'}
        mat = first['material']
        item['material'] = mat['text']
        mimgs = localize(mat['imgs'], 'mat%s' % (ref + 1))
        if mimgs:
            item['materialImages'] = mimgs
        subs = []
        for sq in qs:
            sid = '%s-q%s' % (PAPER_ID, sq['no'])
            sub = {'id': sid, 'stem': sq['stem'], 'options': opt_list(sq['options'], 'q%s' % sq['no']), 'answer': answer_arr(sq['answer'])}
            imgs = localize(sq['stemImgs'], 'q%s' % sq['no'])
            if imgs:
                sub['stemImages'] = imgs
            if sq['analysis']:
                sub['analysis'] = sq['analysis']
            ablocks = blocks_of(sq.get('analysisSegs'), 'q%s-ana' % sq['no'])
            if any('image' in b for b in ablocks):
                sub['analysisBlocks'] = ablocks
            if sq['kp']:
                sub['knowledgePoint'] = kp_str(sq['kp'])
            d = doubt(sq['rate'])
            if d:
                sub['difficulty'] = d
            subs.append(sub)
        item['subs'] = subs
        if first['source']:
            item['source'] = first['source']
        questions.append(item)

paper = {
    'id': PAPER_ID,
    'title': os.environ.get('PAPER_TITLE', '2027年国考第四十三季行测模考大赛（行政执法类）'),
    'subject': 'xingce',
    'kind': 'mock',
    'region': '国考 · 模考',
    'description': '粉笔第四十三季行测模考大赛（行政执法类）全卷，共 %d 题；第 106–130 题为资料分析（材料 + 每材料 5 小问）。' % len(raw),
    'questions': questions,
}

os.makedirs(os.path.dirname(OUT_JSON), exist_ok=True)
json.dump(paper, open(OUT_JSON, 'w', encoding='utf-8'), ensure_ascii=False, indent=2)
print('paper ->', OUT_JSON)
print('题块数', len(questions), '其中材料题组', sum(1 for k, _ in order if k == 'g'))
print('图片目录', IMG_DIR, len(os.listdir(IMG_DIR)), 'files')
