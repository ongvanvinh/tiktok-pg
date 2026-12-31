(() => {
'use strict';
const CAO = 1000, THAP = 300;
const $ = (id) => document.getElementById(id);
const num = new Intl.NumberFormat('vi-VN', {maximumFractionDigits: 0});
const pct = new Intl.NumberFormat('vi-VN', {style: 'percent', minimumFractionDigits: 1, maximumFractionDigits: 1});
const fNum = (v) => v === null || v === undefined ? '—' : num.format(v);
const fPct = (v) => v === null || v === undefined ? '—' : pct.format(v);
const fDate = (s) => s ? s.slice(8, 10) + '/' + s.slice(5, 7) + '/' + s.slice(0, 4) : '—';
const fDay = (s) => s ? s.slice(8, 10) + '/' + s.slice(5, 7) : '—';
const mkey = (s) => s.slice(3) + s.slice(0, 2);
const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; };
const link = (href, text) => { const a = el('a', '', text); a.href = href; a.target = '_blank'; a.rel = 'noopener noreferrer'; return a; };
const set = (id, text) => { const e = $(id); if (e) e.textContent = text; };
const row = (cells) => { const tr = el('tr'); for (const [v, cls, lab] of cells) { const td = el('td', cls || ''); if (lab) td.dataset.l = lab; if (v instanceof Node) td.append(v); else td.textContent = v; tr.append(td); } return tr; };

let D = null;                                  // tất cả số đã tính
const S = {month: '', sale: '', sort: 'views', dir: -1, q: ''};
try { localStorage.removeItem('tk_sale'); } catch (e) {}   // luôn mở ở Cả khu vực, không nhớ team đã chọn

/* ---------- tính toán ---------- */
function build(channels, videos, meta) {
  const at = (channels[0] && channels[0].captured_at) || '';
  const today = Date.parse(at.slice(0, 10));
  const months = [...new Set(videos.map((v) => v.month))].sort((a, b) => mkey(a).localeCompare(mkey(b)));
  if (!months.length) months.push(at.slice(5, 7) + '/' + at.slice(0, 4));
  // từng video
  const mid = {};
  for (const m of months) { const s = videos.filter((v) => v.month === m).map((v) => v.views).sort((a, b) => a - b); mid[m] = s.length ? s[Math.floor(s.length / 2)] : 0; }
  const rated = videos.map((v) => {
    const age = Math.round((today - Date.parse(v.date)) / 864e5);
    const inter = v.likes + v.comments + v.shares, er = v.views ? inter / v.views : 0, m = mid[v.month];
    const group = v.views > CAO ? 'cao' : v.views < THAP && age >= 2 ? 'thap' : 'giua';
    const a = [];
    if (v.views > CAO) a.push('Video mẫu: xem câu mở và chủ đề để cả team làm theo');
    else if (v.views >= THAP) a.push('Đạt chuẩn 300 view');
    if (m && v.views >= m * 2 && v.views >= 100 && v.views <= CAO) a.push('gấp ' + Math.round(v.views / m) + ' lần mức chung');
    if (age >= 2 && v.views < 100) a.push('Ít view: 3 giây đầu chưa nêu được vấn đề, thử mở bằng câu khách hay hỏi');
    else if (age < 2 && v.views < THAP) a.push('Mới đăng, đợi thêm 1–2 ngày');
    if (v.views >= 100 && er < 0.02) a.push('Ít tương tác: thêm câu hỏi cuối video');
    else if (v.views >= 100 && er >= 0.05) a.push('Tương tác tốt');
    if (v.comments) a.push(v.comments + ' bình luận: trả lời trong 2 giờ');
    if (!v.oppo_tag) a.push('Chưa gắn hashtag OPPO');
    return {...v, inter, er, group, oppo: !!v.oppo_tag, comment: a.join(' · ') || 'Mức trung bình'};
  });
  // từng kênh theo tháng
  const byCh = [];
  for (const month of months) for (const c of channels) {
    const own = rated.filter((v) => v.month === month && v.handle === c.handle);
    const sum = (k) => own.reduce((n, v) => n + (v[k] || 0), 0);
    const found = c.found === true, n = own.length, views = sum('views'), inter = sum('inter');
    const g = {cao: 0, giua: 0, thap: 0}; for (const v of own) g[v.group] += 1;
    const idle = c.last_post ? Math.round((today - Date.parse(c.last_post)) / 864e5) : null;
    const state = c.no_channel ? 'Chưa có kênh' : !found ? 'Chưa đọc được' : n ? 'Có đăng' : 'Không đăng';
    let status, tone = '';
    if (state === 'Chưa có kênh') { status = 'Chưa khai báo kênh TikTok'; tone = 'bad'; }
    else if (state === 'Chưa đọc được') { status = 'Robot chưa đọc được kênh: chưa có video hoặc TikTok tạm chặn'; tone = 'bad'; }
    else if (!n) { status = 'Chưa đăng video tháng này'; tone = 'bad'; }
    else if (idle !== null && idle >= 5) { status = 'Đã ' + idle + ' ngày chưa đăng'; tone = 'bad'; }
    else if (g.cao) { status = 'Có video trên 1.000 view, giữ cách làm'; tone = 'good'; }
    else if (n >= 3 && g.thap > g.cao + g.giua) status = 'Đa số video dưới 300 view, cần sửa 3 giây đầu';
    else status = 'Đăng đều';
    byCh.push({month, handle: c.handle || '', name: c.name || c.handle, sale: c.sale || 'Chưa gán Sale', state,
      videos: found ? n : null, views: found ? views : null, likes: found ? sum('likes') : null, comments: found ? sum('comments') : null,
      shares: found ? sum('shares') : null, inter: found ? inter : null, er: found && views ? inter / views : null,
      followers: c.followers, last_post: c.last_post, note: c.note, ...g, status, tone});
  }
  return {channels, rated, byCh, months, at, meta};
}

const inMonth = (arr) => arr.filter((r) => r.month === S.month);
const inSale = (arr) => S.sale ? arr.filter((r) => r.sale === S.sale) : arr;

function summary(rows) {          // rows = byCh của tháng (đã lọc team hoặc chưa)
  const live = rows.filter((r) => r.state !== 'Chưa đọc được' && r.state !== 'Chưa có kênh');
  const sum = (k) => live.reduce((n, r) => n + (r[k] || 0), 0);
  const views = sum('views'), videos = sum('videos'), inter = sum('inter');
  return {readable: live.length, active: live.filter((r) => r.videos > 0).length, silent: live.filter((r) => !r.videos).length,
    missing: rows.filter((r) => r.state === 'Chưa đọc được').length, nochan: rows.filter((r) => r.state === 'Chưa có kênh').length,
    videos, views, er: views ? inter / views : null, avg: videos ? views / videos : null, total: rows.filter((r) => r.state !== 'Chưa có kênh').length};
}

/* ---------- vẽ ---------- */
let render = function () {
  const all = inMonth(D.byCh), mine = inSale(all);
  const vids = inMonth(D.rated), vmine = inSale(vids);
  const A = summary(all), T = summary(mine);
  const countG = (arr) => { const g = {cao: 0, giua: 0, thap: 0}; for (const v of arr) g[v.group] += 1; return g; };
  const gAll = countG(vids), gMine = countG(vmine);
  const [mm, yy] = S.month.split('/').map(Number);
  const daysTotal = new Date(Date.UTC(yy, mm, 0)).getUTCDate();
  const capM = Number(D.at.slice(5, 7)), capY = Number(D.at.slice(0, 4)), capD = Number(D.at.slice(8, 10));

  set('s-month', S.month); set('s-active', fNum(A.active)); set('s-readable', fNum(A.readable));
  set('s-videos', fNum(A.videos)); set('s-views', fNum(A.views)); set('s-hot', fNum(gAll.cao));
  set('captured', D.at ? D.at.slice(11, 16) + ' ngày ' + fDate(D.at) : '—');
  $('partial').hidden = !(capY === yy && capM === mm && capD < daysTotal);

  // khung team
  $('ket-qua-team').hidden = !S.sale;
  if (S.sale) {
    set('team-name', S.sale); set('t-active', fNum(T.active)); set('t-total', fNum(T.total)); set('t-videos', fNum(T.videos));
    set('t-views', fNum(T.views)); set('t-hot', fNum(gMine.cao)); set('t-nochan', fNum(T.nochan)); set('t-count', fNum(mine.length));
    const order = {bad: 0, '': 1, good: 2};
    const tb = $('team-table'); tb.replaceChildren();
    for (const r of [...mine].sort((a, b) => (order[a.tone] - order[b.tone]) || ((b.views || 0) - (a.views || 0)))) {
      tb.append(row([[r.name, '', 'PG'], [r.handle ? link('https://www.tiktok.com/' + r.handle, r.handle) : '', '', 'Kênh'], [fNum(r.videos), 'n', 'Video'],
        [fNum(r.views), 'n', 'View'], [fPct(r.er), 'n', 'Tương tác'], [fNum(r.cao), 'n', '🔥'], [fNum(r.giua), 'n', '✅'], [fNum(r.thap), 'n', '🧊'],
        [fDate(r.last_post), '', 'Đăng gần nhất'], [r.status, 'st' + (r.tone ? ' ' + r.tone : ''), 'Tình hình']]));
    }
  }

  // 4 ô số
  set('k-views', fNum(T.views)); set('k-avg', fNum(T.avg)); set('k-videos', fNum(T.videos)); set('k-er', fPct(T.er));
  set('k-active', fNum(T.active)); set('k-total', fNum(T.readable));

  // xếp hạng team
  const teams = {};
  for (const r of all) { const t = teams[r.sale] || (teams[r.sale] = []); t.push(r); }
  const trows = Object.entries(teams).map(([sale, rs]) => {
    const s = summary(rs); const untag = vids.filter((v) => v.sale === sale && !v.oppo).length;
    return {sale, ...s, untag};
  }).sort((a, b) => b.views - a.views);
  const max = trows.length ? Math.max(1, trows[0].views) : 1;
  const sb = $('sale-bars'); sb.replaceChildren();
  for (const t of trows) {
    const r = el('div', 'tk-trow' + (t.sale === S.sale ? ' on' : ''));
    const b = el('button', 'tk-pick', t.sale); b.type = 'button'; b.onclick = () => pickSale(t.sale === S.sale ? '' : t.sale, true);
    const track = el('div', 'tk-track'); const bar = el('div', 'tk-bar'); bar.style.width = Math.max(2, t.views / max * 100) + '%'; track.append(bar);
    const sub = el('div', 'tk-tsub');
    sub.append(el('span', '', t.active + '/' + t.total + ' kênh có đăng'), el('span', '', fNum(t.videos) + ' video'), el('span', '', 'tương tác ' + fPct(t.er)));
    if (t.untag) sub.append(el('span', 'bad', t.untag + ' video chưa tag OPPO'));
    r.append(b, track, el('span', 'tk-tval', fNum(t.views) + ' view'), sub); sb.append(r);
  }

  // top 10 view
  const pr = $('pg-rank'); pr.replaceChildren();
  const top = mine.filter((r) => r.views > 0).sort((a, b) => b.views - a.views).slice(0, 10);
  top.forEach((r, i) => {
    const x = el('div', 'tk-prow'); const pn = el('div', 'tk-pn'); pn.append(el('b', '', r.name));
    const sub = el('span'); sub.append(link('https://www.tiktok.com/' + r.handle, r.handle), document.createTextNode(' · ' + r.sale)); pn.append(sub);
    const pv = el('div', 'tk-pv'); pv.append(el('span', '', fNum(r.views)), el('small', '', r.videos + ' video · ' + fPct(r.er)));
    x.append(el('span', 'tk-no', String(i + 1)), pn, pv); pr.append(x);
  });
  if (!top.length) pr.append(el('p', 'tk-note', 'Chưa có video trong tháng này.'));

  // điểm truyền thông, chỉ video OPPO
  const sc = [];
  for (const r of all.filter((x) => x.videos > 0)) {
    const own = vids.filter((v) => v.handle === r.handle && v.oppo);
    if (own.length < 3) continue;
    const views = own.reduce((n, v) => n + v.views, 0), inter = own.reduce((n, v) => n + v.inter, 0);
    sc.push({r, n: own.length, views, avg: views / own.length, er: views ? inter / views : 0});
  }
  const avgs = sc.map((x) => x.avg).sort((a, b) => a - b), midA = avgs.length ? avgs[Math.floor(avgs.length / 2)] : 0;
  for (const x of sc) x.score = Math.round(Math.min(x.n / 15, 1) * 30 + (midA ? Math.min(x.avg / (2 * midA), 1) * 40 : 0) + Math.min(x.er / 0.08, 1) * 30);
  const srk = $('score-rank'); srk.replaceChildren();
  const best = sc.filter((x) => !S.sale || x.r.sale === S.sale).sort((a, b) => b.score - a.score || b.avg - a.avg).slice(0, 10);
  best.forEach((x, i) => {
    const r = el('div', 'tk-srow'); const pn = el('div', 'tk-pn'); pn.append(el('b', '', x.r.name));
    const sub = el('span'); sub.append(link('https://www.tiktok.com/' + x.r.handle, x.r.handle), document.createTextNode(' · ' + x.r.sale)); pn.append(sub);
    const ch = el('div', 'tk-schips');
    ch.append(el('span', '', x.n + ' video OPPO'), el('span', '', fNum(x.views) + ' view'), el('span', '', 'TB ' + fNum(x.avg) + ' view/video'), el('span', '', 'tương tác ' + fPct(x.er)));
    pn.append(ch);
    const s = el('div', 'tk-score'); const meter = el('div', 'tk-meter'); const fill = el('div'); fill.style.width = x.score + '%'; meter.append(fill);
    s.append(el('b', '', String(x.score)), el('small', '', '/100'), meter);
    r.append(el('span', 'tk-no', String(i + 1)), pn, s); srk.append(r);
  });
  if (!best.length) srk.append(el('p', 'tk-note', 'Chưa có PG nào đủ 3 video OPPO trong tháng này.'));

  // video OPPO
  const op = vmine.filter((v) => v.oppo), ot = vmine.filter((v) => !v.oppo);
  const sumv = (a, k) => a.reduce((n, v) => n + v[k], 0);
  set('o-videos', fNum(op.length)); set('o-share', fPct(vmine.length ? op.length / vmine.length : null));
  set('o-avg', fNum(op.length ? sumv(op, 'views') / op.length : null)); set('o-avg-other', fNum(ot.length ? sumv(ot, 'views') / ot.length : null));
  set('o-er', fPct(sumv(op, 'views') ? sumv(op, 'inter') / sumv(op, 'views') : null));
  const gO = countG(op); set('o-cao', fNum(gO.cao)); set('o-giua', fNum(gO.giua)); set('o-thap', fNum(gO.thap));
  const gName = {cao: '🔥 Trên 1.000', giua: '✅ 300–1.000', thap: '🧊 Dưới 300'};
  const ob = $('oppo-table'); ob.replaceChildren();
  [...op].sort((a, b) => b.views - a.views).forEach((v, i) => {
    ob.append(row([[String(i + 1), 'n', '#'], [fDay(v.date), '', 'Ngày'], [v.name, '', 'PG'], [v.sale, '', 'Team'], [fNum(v.views), 'n', 'View'], [fNum(v.likes), 'n', 'Tim'],
      [fNum(v.comments), 'n', 'Bình luận'], [fPct(v.er), 'n', 'Tương tác'], [gName[v.group], '', 'Nhóm'], [v.tags, 'w', 'Hashtag'],
      [v.comment, 'w', 'Nhận xét'], [link(v.link, 'Xem ▶'), '', '']]));
  });

  // chất lượng tất cả video
  set('g-cao', fNum(gMine.cao)); set('g-giua', fNum(gMine.giua)); set('g-thap', fNum(gMine.thap));
  for (const k of ['cao', 'giua', 'thap']) {
    const tb = $('list-' + k); tb.replaceChildren();
    for (const v of vmine.filter((x) => x.group === k).sort((a, b) => k === 'thap' ? a.views - b.views : b.views - a.views)) {
      tb.append(row([[fDay(v.date), '', 'Ngày'], [v.name, '', 'PG'], [fNum(v.views), 'n', 'View'], [fPct(v.er), 'n', 'Tương tác'], [v.comment, 'w', 'Nhận xét'], [link(v.link, 'Xem ▶'), '', '']]));
    }
  }

  // theo tuần
  const wk = (d) => Math.min(4, Math.ceil(Number(d.slice(8, 10)) / 7));
  const W = [1, 2, 3, 4].map((w) => ({w, v: vmine.filter((v) => wk(v.date) === w)}));
  const wMax = Math.max(1, ...W.map((x) => sumv(x.v, 'views')));
  const nowW = capY === yy && capM === mm ? wk(D.at) : 0;
  const range = ['1–7', '8–14', '15–21', '22–' + daysTotal];
  const wc = $('week-cards'); wc.replaceChildren();
  for (const x of W) {
    const views = sumv(x.v, 'views'), inter = sumv(x.v, 'inter'), op = x.v.filter((v) => v.oppo).length;
    const c = el('div', 'tk-wk' + (x.w === nowW ? ' now' : ''));
    const h3 = el('h3', '', 'Tuần ' + x.w + ' · ' + range[x.w - 1] + '/' + String(mm).padStart(2, '0') + ' ');
    if (x.w === nowW) h3.append(el('span', '', '· đang chạy'));
    else if (nowW && x.w > nowW) h3.append(el('span', '', '· chưa tới'));
    const bar = el('div', 'tk-wbar'); const f = el('div'); f.style.width = (views / wMax * 100) + '%'; bar.append(f);
    c.append(h3, el('span', 'tk-big', fNum(views)), el('small', '', 'view'), bar,
      el('small', '', fNum(x.v.length) + ' video · ' + fNum(op) + ' video OPPO'), el('small', '', 'tương tác ' + fPct(views ? inter / views : null)));
    wc.append(c);
  }
  const wtb = $('week-table'); wtb.replaceChildren();
  const pgW = mine.filter((r) => r.state !== 'Chưa có kênh').map((r) => {
    const own = vmine.filter((v) => v.handle === r.handle);
    return {r, ws: [1, 2, 3, 4].map((w) => { const a = own.filter((v) => wk(v.date) === w); return {n: a.length, views: sumv(a, 'views')}; }), tot: sumv(own, 'views'), n: own.length};
  }).sort((a, b) => b.tot - a.tot);
  const wcell = (o) => { const s = el('span'); s.append(document.createTextNode(fNum(o.views))); s.append(el('small', '', o.n + ' video')); return s; };
  for (const x of pgW) {
    wtb.append(row([[x.r.name, '', 'PG'], [x.r.sale, '', 'Team Sale'], ...x.ws.map((o, i) => [wcell(o), 'n', 'Tuần ' + (i + 1)]), [wcell({views: x.tot, n: x.n}), 'n', 'Cả tháng']]));
  }

  drawDaily(vmine, daysTotal);

  // cần xử lý
  set('n-silent', fNum(T.silent)); set('n-missing', fNum(T.missing)); set('n-nochannel', fNum(T.nochan));
  const chips = (id, state) => {
    const ul = $(id); ul.replaceChildren();
    for (const r of mine.filter((x) => x.state === state)) {
      const li = el('li'); li.append(document.createTextNode(r.name + ' '));
      if (r.handle) li.append(link('https://www.tiktok.com/' + r.handle, r.handle)); else li.append(document.createTextNode('· ' + r.sale));
      ul.append(li);
    }
  };
  chips('list-silent', 'Không đăng'); chips('list-missing', 'Chưa đọc được'); chips('list-nochannel', 'Chưa có kênh');

  renderChannels(mine);

  const vb = $('videos-table'); vb.replaceChildren();
  for (const v of [...vmine].sort((a, b) => b.views - a.views)) {
    vb.append(row([[fDay(v.date), '', 'Ngày'], [v.name, '', 'PG'], [v.kind, '', 'Loại'], [fNum(v.views), 'n', 'View'], [fNum(v.likes), 'n', 'Tim'],
      [fNum(v.comments), 'n', 'Bình luận'], [fNum(v.shares), 'n', 'Chia sẻ'], [fNum(v.saves), 'n', 'Lưu'], [link(v.link, 'Xem ▶'), '', '']]));
  }
}

;
function renderChannels(mine) {
  const q = S.q.trim().toLowerCase();
  const rows = mine.filter((r) => !q || (r.name + ' ' + r.handle).toLowerCase().includes(q));
  rows.sort((a, b) => {
    const x = a[S.sort], y = b[S.sort];
    if (x === null || x === undefined || x === '') return y === null || y === undefined || y === '' ? 0 : 1;
    if (y === null || y === undefined || y === '') return -1;
    return (typeof x === 'number' ? x - y : String(x).localeCompare(String(y), 'vi')) * S.dir;
  });
  const pill = {'Có đăng': 'ok', 'Không đăng': 'warn', 'Chưa đọc được': 'bad', 'Chưa có kênh': 'bad'};
  const tb = $('channels-table'); tb.replaceChildren();
  for (const r of rows) {
    tb.append(row([[r.name, '', 'PG'], [r.handle ? link('https://www.tiktok.com/' + r.handle, r.handle) : '', '', 'Kênh'], [r.sale, '', 'Team Sale'],
      [el('span', 'tk-pill ' + pill[r.state], r.state), '', 'Trạng thái'], [fNum(r.videos), 'n', 'Video'], [fNum(r.views), 'n', 'View'], [fNum(r.likes), 'n', 'Tim'],
      [fNum(r.comments), 'n', 'Bình luận'], [fNum(r.shares), 'n', 'Chia sẻ'], [fPct(r.er), 'n', 'Tương tác'], [fNum(r.followers), 'n', 'Follower'],
      [fDate(r.last_post), '', 'Đăng gần nhất'], [r.note || '', 'w', 'Ghi chú']]));
  }
}

function drawDaily(vmine, total) {
  const box = $('daily-chart'); box.replaceChildren();
  const by = new Map(); for (const v of vmine) { const d = Number(v.date.slice(8, 10)); const o = by.get(d) || {n: 0, views: 0}; o.n += 1; o.views += v.views; by.set(d, o); }
  const W = Math.max(box.clientWidth, 280), H = 220, L = 28, R = 4, T = 14, B = 22;
  const mx = Math.max(1, ...[...by.values()].map((o) => o.n)), step = Math.max(1, Math.ceil(mx / 4));
  const yMax = Math.ceil(mx / step) * step, bw = (W - L - R) / total;
  const y = (v) => H - B - v / yMax * (H - T - B);
  const NS = 'http://www.w3.org/2000/svg', svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('viewBox', `0 0 ${W} ${H}`); svg.setAttribute('width', '100%'); svg.setAttribute('role', 'img'); svg.setAttribute('aria-label', 'Số video đăng mỗi ngày');
  const mk = (tag, attrs, text) => { const e = document.createElementNS(NS, tag); for (const k in attrs) e.setAttribute(k, attrs[k]); if (text !== undefined) e.textContent = text; svg.append(e); return e; };
  for (let v = 0; v <= yMax; v += step) { mk('line', {x1: L, x2: W - R, y1: y(v), y2: y(v), stroke: '#2a2a2a'}); mk('text', {x: L - 6, y: y(v) + 4, 'text-anchor': 'end', fill: '#a1a1aa', 'font-size': 11}, v); }
  const lab = W < 420 ? 7 : W < 700 ? 5 : 2;
  const tip = el('div', 'tk-tip'); tip.hidden = true; const t1 = el('span'), t2 = el('div'); tip.append(t1, t2);
  for (let d = 1; d <= total; d++) {
    const o = by.get(d) || {n: 0, views: 0}, x = L + (d - 1) * bw;
    const r = mk('rect', {x: x + bw * 0.15, width: bw * 0.7, y: y(o.n), height: Math.max(0, H - B - y(o.n)), rx: 3, fill: o.n >= yMax * 0.6 ? '#fe2c55' : '#25f4ee'});
    const hit = mk('rect', {x, width: bw, y: T, height: H - T - B, fill: 'transparent'});
    const show = (ev) => {
      t1.textContent = String(d).padStart(2, '0') + '/' + S.month; t2.textContent = o.n + ' video · ' + fNum(o.views) + ' view'; tip.hidden = false;
      const b = box.getBoundingClientRect(), cx = (ev.touches ? ev.touches[0].clientX : ev.clientX) - b.left;
      tip.style.left = Math.min(Math.max(0, cx + 10), Math.max(0, b.width - tip.offsetWidth)) + 'px'; tip.style.top = '0px';
    };
    hit.addEventListener('pointerenter', show); hit.addEventListener('pointermove', show); hit.addEventListener('pointerdown', show);
    hit.addEventListener('pointerleave', () => { tip.hidden = true; });
    if (d === 1 || (d - 1) % lab === 0) mk('text', {x: x + bw / 2, y: H - 6, 'text-anchor': 'middle', fill: '#a1a1aa', 'font-size': 11}, d);
    void r;
  }
  box.append(svg, tip);
}

/* ---------- điều khiển ---------- */
function pickSale(s, scroll) {
  S.sale = s;
  $('chon-sale').value = s; if (s) TAB = 'tong'; render();
  if (scroll && s) $('ket-qua-team').scrollIntoView({behavior: 'smooth', block: 'start'});
}
function fillControls() {
  const ms = $('chon-thang'); ms.replaceChildren(...D.months.map((m) => new Option('Tháng ' + m, m))); ms.value = S.month;
  const names = [...new Set(D.channels.map((c) => c.sale || 'Chưa gán Sale'))].sort((a, b) => a.localeCompare(b, 'vi'));
  if (S.sale && !names.includes(S.sale)) S.sale = '';
  $('chon-sale').replaceChildren(new Option('Cả khu vực', ''), ...names.map((n) => new Option(n, n))); $('chon-sale').value = S.sale;
}
async function load(again) {
  const t = '?t=' + Date.now();
  const [c, v, m] = await Promise.all(['data/channels.json', 'data/videos.json', 'data/meta.json'].map((p) => fetch(p + t, {cache: 'no-store'}).then((r) => r.ok ? r.json() : null).catch(() => null)));
  if (!c || !v) { set('captured', 'chưa tải được số, thử bấm tải lại'); return; }
  const keep = S.month;
  D = build(c, v, m);
  S.month = keep && D.months.includes(keep) ? keep : D.months[D.months.length - 1];
  fillControls(); render();
  if (m && m.khu_vuc) { for (const e of document.querySelectorAll('.kv')) e.textContent = m.khu_vuc; document.title = 'TikTok PGs ' + m.khu_vuc; }
  const dt = $('do-tin-cay');
  if (m) dt.textContent = 'Độ tin cậy lần đọc ' + fDate(D.at) + ': tính ' + m.tong_kenh + ' kênh của PG đang làm, đọc được ' + m.kenh_doc_duoc + '/' + m.tong_kenh + ' kênh (' + String(m.ti_le_kenh).replace('.', ',') + '%). '
    + (m.video_view_giam ? 'Có ' + m.video_view_giam + ' video bị giảm view so với lần đọc trước.' : 'Không video nào bị giảm view so với lần đọc trước.');
  if (again) { $('reload-msg').hidden = false; setTimeout(() => { $('reload-msg').hidden = true; }, 3000); }
}

$('chon-thang').addEventListener('change', (e) => { S.month = e.target.value; render(); });
$('chon-sale').addEventListener('change', (e) => pickSale(e.target.value, true));
$('nut-tai-lai').addEventListener('click', async (e) => { e.target.disabled = true; await load(true); e.target.disabled = false; });
$('tim-kenh').addEventListener('input', (e) => { S.q = e.target.value; renderChannels(inSale(inMonth(D.byCh))); });
for (const th of document.querySelectorAll('.tk-channels th[data-sort]')) th.querySelector('button').addEventListener('click', () => {
  const k = th.dataset.sort;
  if (S.sort === k) S.dir = -S.dir; else { S.sort = k; S.dir = ['name', 'handle', 'state', 'sale'].includes(k) ? 1 : -1; }
  for (const o of document.querySelectorAll('.tk-channels th[data-sort]')) o.removeAttribute('aria-sort');
  th.setAttribute('aria-sort', S.dir > 0 ? 'ascending' : 'descending');
  renderChannels(inSale(inMonth(D.byCh)));
});
let rt; addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(() => D && drawDaily(inSale(inMonth(D.rated)), new Date(Date.UTC(+S.month.slice(3), +S.month.slice(0, 2), 0)).getUTCDate()), 200); });
/* thẻ (tab): mỗi lần chỉ hiện một phần trang */
let TAB = (location.hash || '').slice(1);
function showTab(t, push) {
  const ok = ['tong', 'top', 'oppo', 'nd', 'kb', 'tech', 'ocs', 'chat', 'ds'];
  if (!ok.includes(t)) t = 'tong';
  TAB = t;
  for (const s of document.querySelectorAll('[data-tab]')) s.hidden = s.dataset.tab !== t || (s.id === 'ket-qua-team' && !S.sale);
  for (const b of document.querySelectorAll('.tk-nav button')) b.classList.toggle('on', b.dataset.go === t);
  if (push) { history.replaceState(null, '', '#' + t); $('the-trang').scrollIntoView({block: 'start'}); }
  if (t === 'chat' && D) drawDaily(inSale(inMonth(D.rated)), new Date(Date.UTC(+S.month.slice(3), +S.month.slice(0, 2), 0)).getUTCDate());
}
for (const b of document.querySelectorAll('.tk-nav button')) b.addEventListener('click', () => showTab(b.dataset.go, true));
/* Nội dung kênh: giữ, dọn nội dung, lộn xộn hay chưa đánh giá, theo team Sale */
let NDD = null;
const ND = [['giu', 'Giữ kênh'], ['don', 'Giữ, dọn nội dung'], ['lon', 'Nội dung lộn xộn'], ['chua', 'Chưa đánh giá']];
const ND_ORDER = {lon: 0, don: 1, chua: 2, giu: 3};
const ND_PILL = {giu: 'ok', don: 'warn', lon: 'bad', chua: 'mute'};
const ND_MIX = [['oppo', 'Nội dung OPPO'], ['canhan', 'Cá nhân, trend'], ['trong', 'Không có chữ'], ['cuahang', 'Cửa hàng chung'], ['doithu', 'Hãng khác']];
const ndCount = (rows) => { const g = {total: rows.length, giu: 0, don: 0, lon: 0, chua: 0}; for (const r of rows) g[r.group] += 1; return g; };
function renderND() {
  const list = $('nd-list'), sales = $('nd-sales');
  if (!list || !sales) return;
  list.replaceChildren(); sales.replaceChildren();
  if (!NDD) { list.append(el('p', 'tk-note', 'Chưa tải được dữ liệu nội dung kênh, thử bấm tải lại.')); return; }
  const all = NDD.kenh, mine = S.sale ? all.filter((r) => r.sale === S.sale) : all;
  const c = ndCount(mine);
  set('nd-scope', S.sale ? 'Team ' + S.sale : 'Cả khu vực');
  for (const k of ['total', 'giu', 'don', 'lon', 'chua']) set('nd-' + k, fNum(c[k]));
  set('nd-tu', fDate(NDD.tu)); set('nd-den', fDate(NDD.den));
  if (!S.sale) {
    const by = new Map();
    for (const r of all) { const a = by.get(r.sale) || []; a.push(r); by.set(r.sale, a); }
    const rows = [...by.entries()].map(([s, a]) => ({sale: s, ...ndCount(a)})).sort((a, b) => b.total - a.total);
    const max = Math.max(1, ...rows.map((r) => r.total));
    for (const r of rows) {
      const line = el('div', 'tk-ndsale');
      const b = el('button', 'tk-pick', r.sale); b.type = 'button'; b.onclick = () => pickSale(r.sale, false);
      const wrap = el('div'); const bar = el('div', 'tk-ndbar'); bar.style.width = (r.total / max * 100) + '%';
      for (const [k, lab] of ND) if (r[k]) { const s = el('span', 'k-' + k, String(r[k])); s.style.flexGrow = r[k]; s.setAttribute('aria-label', lab + ': ' + r[k]); bar.append(s); }
      wrap.append(bar);
      line.append(b, wrap, el('span', 'tk-tval', r.total + ' kênh')); sales.append(line);
    }
  }
  const rows = [...mine].sort((a, b) => ND_ORDER[a.group] - ND_ORDER[b.group] || (a.oppo_share ?? 2) - (b.oppo_share ?? 2));
  for (const r of rows) {
    const line = el('div', 'tk-ndrow');
    const pn = el('div', 'tk-pn'); pn.append(el('b', '', r.name));
    const sub = el('span'); sub.append(link('https://www.tiktok.com/' + r.handle, r.handle), document.createTextNode(' · ' + r.sale + (r.followers ? ' · ' + fNum(r.followers) + ' follower' : '')));
    pn.append(sub);
    const mid = el('div');
    if (r.videos) {
      const mix = el('div', 'tk-ndmix'); mix.setAttribute('role', 'img');
      mix.setAttribute('aria-label', ND_MIX.filter(([k]) => r[k]).map(([k, lab]) => lab + ' ' + r[k]).join(', '));
      for (const [k] of ND_MIX) if (r[k]) { const sp = el('span', 'k-' + k); sp.style.flexGrow = r[k]; mix.append(sp); }
      mid.append(mix, el('div', 'tk-ndcap', r.oppo + '/' + r.captioned + ' video có chữ là OPPO' + (r.oppo_share !== null ? ' (' + Math.round(r.oppo_share * 100) + '%)' : '')
        + (r.canhan ? ', ' + r.canhan + ' cá nhân, trend' : '') + (r.trong ? ', ' + r.trong + ' không có chữ' : '')));
    } else mid.append(el('div', 'tk-ndcap', r.read_error ? 'Robot chưa đọc được kênh này' : 'Chưa có video trong khoảng này'));
    const go = el('div', 'tk-ndgo'); go.append(el('span', 'tk-pill ' + ND_PILL[r.group], r.decision), el('span', '', r.proposal));
    line.append(pn, mid, go); list.append(line);
  }
  if (!rows.length) list.append(el('p', 'tk-note', 'Team này chưa có kênh trong phần đánh giá nội dung.'));
}
async function loadND() {
  NDD = await fetch('data/noi_dung.json?t=' + Date.now(), {cache: 'no-store'}).then((r) => r.ok ? r.json() : null).catch(() => null);
  renderND();
}
/* Chính sách OCS: PG nào đang đạt mốc nào, ai còn thiếu gì */
let OCS = null, OCS_F = 'all';
const OCS_FILTERS = [['all', 'Tất cả'], ['dat', 'Đang đạt'], ['gan', 'Gần đạt'], ['chua', 'Chưa đạt']];
const ocsGan = (r) => !r.moc && r.followers >= 2000;     // đủ follower, còn thiếu video hoặc tương tác
const ocsBar = (lab, val, max, txt) => {
  const b = el('div', 'tk-ocsbar' + (val >= max ? ' ok' : ''));
  const tr = el('div', 'tr'); const i = el('i'); i.style.width = Math.min(100, (val || 0) / max * 100) + '%'; tr.append(i);
  b.append(el('span', '', lab), tr, el('b', '', txt)); return b;
};
function renderOCS() {
  const list = $('ocs-list'); if (!list) return;
  list.replaceChildren(); $('ocs-sales').replaceChildren(); $('ocs-moc').replaceChildren(); $('ocs-tg').replaceChildren(); $('ocs-hash')?.remove(); $('ocs-cnt').replaceChildren(); $('ocs-filter').replaceChildren();
  const T = OCS && S.month ? OCS.thang[mkey(S.month).slice(0, 4) + '-' + mkey(S.month).slice(4)] : null;
  if (!T) { list.append(el('p', 'tk-note', OCS ? 'Chưa có số OCS cho tháng này.' : 'Chưa tải được dữ liệu OCS, thử bấm tải lại.')); return; }
  const all = T.pg, mine = S.sale ? all.filter((r) => r.sale === S.sale) : all;
  const cnt = (a, m) => a.filter((r) => r.moc === m).length;
  const dat = mine.filter((r) => r.moc);
  set('ocs-thang', T.thang.slice(5) + '/' + T.thang.slice(0, 4)); set('ocs-scope', S.sale ? 'Team ' + S.sale : 'Cả khu vực');
  set('ocs-dat', fNum(dat.length)); set('ocs-tong', fNum(mine.length));
  set('ocs-m3', fNum(cnt(mine, 'Mốc 3'))); set('ocs-m2', fNum(cnt(mine, 'Mốc 2'))); set('ocs-m1', fNum(cnt(mine, 'Mốc 1')));
  set('ocs-tien', fNum(dat.reduce((a, r) => a + r.tien, 0)) + 'đ'); set('ocs-con', fNum(T.con_ngay)); set('ocs-tt', T.con_ngay ? 'tạm tính' : 'kết quả'); $('ocs-conwrap').hidden = !T.con_ngay;
  set('ocs-luc', OCS.doc_luc.slice(11, 16) + ' ' + fDate(OCS.doc_luc.slice(0, 10))); set('ocs-flngay', OCS.follower_ngay ? fDate(OCS.follower_ngay) : 'chưa có');
  /* target video về OPPO mỗi tháng */
  const tg = T.target, td = T.tien_do, xong = !T.con_ngay;
  set('ocs-tgso', String(tg));
  const nt = (r) => r.so_tag || 0, tgDat = mine.filter((r) => nt(r) >= tg).length, tgKip = mine.filter((r) => nt(r) < tg && nt(r) >= td).length;
  for (const [n, lab, cls] of [[tg, 'Target video có ' + (OCS.hashtag || 'hashtag') + '/PG/tháng', ''], [tgDat, 'PG đạt target ' + tg + ' video', 'ok'],
    ...(xong ? [] : [[tgKip, 'PG đúng tiến độ (từ ' + td + ' video tới nay)', 'warn']]),
    [mine.length - tgDat - (xong ? 0 : tgKip), xong ? 'PG không đạt target' : 'PG chậm tiến độ', 'bad']]) {
    const d = el('div', cls); d.append(el('b', '', fNum(n)), document.createTextNode(lab)); $('ocs-tg').append(d);
  }
  /* hashtag bắt buộc */
  if (OCS.hashtag) {
    const coTag = mine.reduce((a, r) => a + (r.so_tag || 0), 0), thieuTag = mine.reduce((a, r) => a + (r.thieu_tag || 0), 0);
    const pgTag = mine.filter((r) => r.so_tag).length;
    const d = el('div', 'tk-ocshash');
    d.append(el('b', '', 'Hashtag bắt buộc: ' + OCS.hashtag),
      document.createTextNode(' Từ ' + fDate(OCS.hashtag_tu) + ', video về OPPO thiếu ' + OCS.hashtag + ' không được tính vào target và OCS. Tháng này: '),
      el('b', '', fNum(coTag) + ' video'), document.createTextNode(' có hashtag (' + pgTag + ' PG), '),
      el('b', thieuTag ? 'r' : '', fNum(thieuTag) + ' video OPPO thiếu hashtag'), document.createTextNode('.'));
    $('ocs-tg').after(d); d.id = 'ocs-hash';
  }
  for (const m of OCS.moc) {
    const d = el('div'); d.append(el('b', '', m.ten + ' · ' + fNum(m.tien) + 'đ'), document.createTextNode('Từ ' + fNum(m.follower) + ' follower, từ ' + OCS.video + ' video (80% đúng định hướng), tương tác từ ' + m.er + '%'));
    $('ocs-moc').append(d);
  }
  const c = {fl: 0, vid: 0, er: 0};
  for (const r of mine.filter((x) => !x.moc)) { if (!(r.followers >= 2000)) c.fl++; if (r.them) c.vid++; if (!(r.er >= 10)) c.er++; }
  for (const [n, t] of [[c.fl, 'PG chưa đủ 2.000 follower'], [c.vid, 'PG chưa đủ 8 video đúng định hướng'], [c.er, 'PG tương tác dưới 10%']]) {
    const sp = el('span'); sp.append(el('b', '', fNum(n)), document.createTextNode(' ' + t)); $('ocs-cnt').append(sp);
  }
  if (!S.sale) {
    const by = new Map();
    for (const r of all) { const a = by.get(r.sale) || []; a.push(r); by.set(r.sale, a); }
    const rows = [...by.entries()].sort((a, b) => b[1].length - a[1].length), max = Math.max(1, ...rows.map((r) => r[1].length));
    for (const [sale, a] of rows) {
      const line = el('div', 'tk-ndsale');
      const b = el('button', 'tk-pick', sale); b.type = 'button'; b.onclick = () => pickSale(sale, false);
      const wrap = el('div'), bar = el('div', 'tk-ndbar'); bar.style.width = (a.length / max * 100) + '%';
      for (const [k, m] of [['m3', 'Mốc 3'], ['m2', 'Mốc 2'], ['m1', 'Mốc 1'], ['chuadat', null]]) {
        const n = cnt(a, m); if (!n) continue;
        const s2 = el('span', 'k-' + k, String(n)); s2.style.flexGrow = n; s2.setAttribute('aria-label', (m || 'Chưa đạt') + ': ' + n); bar.append(s2);
      }
      wrap.append(bar); line.append(b, wrap, el('span', 'tk-tval', a.filter((r) => r.moc).length + '/' + a.length + ' PG đạt')); $('ocs-sales').append(line);
    }
  }
  for (const [k, lab] of OCS_FILTERS) {
    const n = k === 'all' ? mine.length : k === 'dat' ? dat.length : k === 'gan' ? mine.filter(ocsGan).length : mine.filter((r) => !r.moc && !ocsGan(r)).length;
    const b = el('button', k === OCS_F ? 'on' : '', lab + ' (' + n + ')'); b.type = 'button'; b.setAttribute('aria-pressed', String(k === OCS_F));
    b.onclick = () => { OCS_F = k; renderOCS(); }; $('ocs-filter').append(b);
  }
  const show = mine.filter((r) => OCS_F === 'all' || (OCS_F === 'dat' ? r.moc : OCS_F === 'gan' ? ocsGan(r) : !r.moc && !ocsGan(r)))
    .sort((a, b) => b.tien - a.tien || (b.followers >= 2000) - (a.followers >= 2000) || b.videos - a.videos || (b.followers || 0) - (a.followers || 0));
  for (const r of show) {
    const line = el('div', 'tk-ndrow');
    const pn = el('div', 'tk-pn'); pn.append(el('b', '', r.name));
    const sub = el('span'); if (r.handle) sub.append(link('https://www.tiktok.com/' + r.handle, r.handle), document.createTextNode(' · '));
    sub.append(document.createTextNode(r.sale)); pn.append(sub);
    const mid = el('div', 'tk-ocsbars');
    mid.append(ocsBar('Follower', r.followers || 0, 2000, r.followers === null ? 'chưa có' : fNum(r.followers)),
      ocsBar('Video', r.them ? Math.max(0, 8 - r.them) : 8, 8, r.dung + '/' + r.videos + ' về OPPO'),
      ocsBar('Tương tác', r.er || 0, 10, r.er === null ? '—' : String(r.er).replace('.', ',') + '%'));
    const tb = ocsBar('Target ' + tg, r.so_tag || 0, tg, (r.so_tag || 0) + '/' + tg + ' video'); tb.classList.add('tg'); mid.append(tb);
    const go = el('div', 'tk-ndgo');
    if (r.moc) { go.append(el('span', 'tk-pill ok', 'Đạt ' + r.moc + ' · ' + fNum(r.tien) + 'đ')); if (r.len_moc) go.append(el('span', '', r.len_moc)); }
    else { go.append(el('span', 'tk-pill ' + (ocsGan(r) ? 'warn' : 'bad'), ocsGan(r) ? 'Gần đạt' : 'Chưa đạt')); go.append(el('span', '', 'Thiếu: ' + r.thieu.join('; '))); }
    const n2 = r.so_tag || 0;
    if (n2 < tg) go.append(el('span', n2 < td || xong ? 'tk-warn' : '', xong ? 'Target: thiếu ' + (tg - n2) + ' video có hashtag'
      : n2 < td ? 'Target: chậm ' + (td - n2) + ' video so với tiến độ, còn ' + (tg - n2) + ' video trong ' + T.con_ngay + ' ngày' : 'Target: đúng tiến độ, còn ' + (tg - n2) + ' video'));
    else go.append(el('span', '', 'Đạt target ' + tg + ' video có hashtag'));
    if (OCS.hashtag && r.handle) go.append(el('span', r.thieu_tag ? 'tk-warn' : '', OCS.hashtag + ': ' + (r.so_tag || 0) + '/' + r.videos + ' video có hashtag'
      + (r.thieu_tag ? ', ' + r.thieu_tag + ' video OPPO bị loại vì thiếu' : '')));
    if (r.trong) go.append(el('span', '', r.trong + ' video không caption, Trainer xem tay'));
    if (r.doithu) go.append(el('span', 'tk-warn', r.doithu + ' video nói về hãng khác'));
    line.append(pn, mid, go); list.append(line);
  }
  if (!show.length) list.append(el('p', 'tk-note', 'Không có PG nào trong nhóm này.'));
}
async function loadOCS() {
  OCS = await fetch('data/ocs.json?t=' + Date.now(), {cache: 'no-store'}).then((r) => r.ok ? r.json() : null).catch(() => null);
  renderOCS();
}
$('nut-tai-lai').addEventListener('click', () => { loadND(); loadOCS(); });
/* Khối #oppodanang ở đầu trang chủ: tiến độ target + PG đã làm / chưa có video */
let HASH_TXT = {done: '', none: ''};
function renderHash() {
  if (!$('hashtag-dn') || !D) return;
  const M = D.meta || {}, tag = M.hashtag || '#oppodanang', tu = M.hashtag_tu, tpg = M.target_pg || 20;
  const vids = inSale(inMonth(D.rated)), co = vids.filter((v) => v.tag_bb);
  // danh sách PG (kể cả chưa có kênh), gộp các kênh của cùng 1 PG
  const pg = new Map(), ofHandle = {};
  for (const c of D.channels) {
    if (S.sale && c.sale !== S.sale) continue;
    const k = c.ma || c.name; const o = pg.get(k) || {name: c.name, sale: c.sale || 'Chưa gán Sale', tag: 0, all: 0, views: 0, nochan: !!c.no_channel, found: false};
    if (c.handle) ofHandle[c.handle] = k; if (c.found) o.found = true; pg.set(k, o);
  }
  for (const v of vids) { const o = pg.get(ofHandle[v.handle]); if (!o) continue; o.all++; if (v.tag_bb) { o.tag++; o.views += v.views; } }
  const pgs = [...pg.values()], done = pgs.filter((p) => p.tag).sort((a, b) => b.tag - a.tag || b.views - a.views),
    none = pgs.filter((p) => !p.tag).sort((a, b) => b.all - a.all || a.sale.localeCompare(b.sale) || a.name.localeCompare(b.name));
  const target = S.sale || !M.target_tong ? pgs.length * tpg : M.target_tong;
  // tiến độ theo ngày
  const [mm, yy] = S.month.split('/').map(Number), dim = new Date(Date.UTC(yy, mm, 0)).getUTCDate();
  const capM = Number(D.at.slice(5, 7)), capY = Number(D.at.slice(0, 4)), capD = Number(D.at.slice(8, 10));
  const day = capY === yy && capM === mm ? capD : dim, pace = Math.ceil(target * day / dim);
  set('h-tag', tag); set('h-month', S.month); set('h-scope', S.sale ? 'Team ' + S.sale : 'Cả khu vực');
  set('h-videos', fNum(co.length)); set('h-target', fNum(target)); for (const e of document.querySelectorAll('.h-tpg')) e.textContent = tpg;
  const p = target ? co.length / target : 0; set('h-pct', Math.round(p * 1000) / 10 + '%');
  $('h-fill').style.width = Math.min(100, p * 100) + '%'; $('h-pace').style.left = Math.min(100, pace / target * 100) + '%';
  $('h-track').setAttribute('aria-label', co.length + ' trên ' + target + ' video, tiến độ cần ' + pace);
  set('h-pacetxt', day < dim ? 'Vạch trắng là tiến độ cần có tới ngày ' + day + '/' + mm + ': ' + fNum(pace) + ' video. ' + (co.length >= pace ? 'Đang đúng tiến độ.' : 'Đang chậm ' + fNum(pace - co.length) + ' video. ') + 'Còn ' + fNum(Math.max(0, target - co.length)) + ' video trong ' + (dim - day) + ' ngày (khoảng ' + fNum(Math.ceil(Math.max(0, target - co.length) / Math.max(1, dim - day))) + ' video/ngày).'
    : day === dim && capY === yy && capM === mm ? 'Hôm nay là ngày cuối tháng: đang có ' + fNum(co.length) + '/' + fNum(target) + ' video' + (co.length >= target ? ', đã đạt target.' : ', còn thiếu ' + fNum(target - co.length) + ' video, phải xong trong hôm nay.')
    : 'Tháng đã hết: đạt ' + fNum(co.length) + '/' + fNum(target) + ' video.');
  set('h-pgdone', fNum(done.length)); set('h-pgall', fNum(pgs.length)); set('h-pgnone', fNum(none.length));
  set('h-pgfull', fNum(done.filter((x) => x.tag >= tpg).length)); set('h-views', fNum(co.reduce((a, v) => a + v.views, 0)));
  set('h-donecnt', fNum(done.length)); set('h-nonecnt', fNum(none.length));
  const box = $('h-done'); box.replaceChildren();
  for (const x of done) {
    const d = el('div'); const n = el('span'); n.append(el('span', '', x.name), el('br'), el('small', '', x.sale));
    const pr = el('div', 'pr'); const i = el('i'); i.style.width = Math.min(100, x.tag / tpg * 100) + '%'; pr.append(i);
    d.append(n, el('b', '', x.tag + '/' + tpg + ' video'), pr); box.append(d);
  }
  if (!done.length) box.append(el('p', 'tk-empty', 'Chưa PG nào có video gắn ' + tag + '.'));
  const why = (x) => x.nochan ? 'chưa có kênh TikTok' : !x.found ? 'kênh chưa có video' : x.all ? 'đăng ' + x.all + ' video nhưng chưa gắn ' + tag : 'chưa đăng video tháng này';
  const nb = $('h-none'); nb.replaceChildren();
  for (const x of none) {
    const d = el('div'); const n = el('span'); n.append(el('span', '', x.name), el('br'), el('small', '', x.sale + ' · ' + why(x)));
    d.append(n, el('b', '', '0/' + tpg)); nb.append(d);
  }
  if (!none.length) nb.append(el('p', 'tk-empty', 'PG nào cũng đã có video gắn ' + tag + '.'));
  const head = tag + ' tháng ' + S.month + (S.sale ? ' - Team ' + S.sale : '') + ' (số lấy ' + D.at.slice(11, 16) + ' ' + fDate(D.at) + ')\n'
    + 'Tổng: ' + co.length + '/' + target + ' video (' + Math.round(p * 1000) / 10 + '%)\n';
  HASH_TXT.done = head + 'PG đã làm video (' + done.length + '/' + pgs.length + '):\n' + done.map((x, i) => (i + 1) + '. ' + x.name + ' (' + x.sale + '): ' + x.tag + '/' + tpg + ' video').join('\n');
  HASH_TXT.none = head + 'PG chưa có video (' + none.length + '/' + pgs.length + '):\n' + none.map((x, i) => (i + 1) + '. ' + x.name + ' (' + x.sale + '): ' + why(x)).join('\n');
  const list = $('h-list'); list.replaceChildren();
  for (const v of co.slice().sort((a, b) => b.date.localeCompare(a.date) || b.views - a.views).slice(0, 15)) {
    const a = link(v.link, ''); const n = el('span'); n.append(el('span', '', v.name), el('br'), el('small', '', fDay(v.date) + ' · ' + (v.tags || tag)));
    a.append(n, el('b', '', fNum(v.views) + ' view')); list.append(a);
  }
  if (!co.length) list.append(el('p', 'tk-empty', 'Chưa có video nào gắn ' + tag + '.'));
  set('h-note', 'Đếm video có ' + tag + ' trong caption (chữ hoa hay thường đều được). Target: mỗi PG ' + tpg + ' video, cả khu vực ' + fNum(M.target_tong || pgs.length * tpg) + ' video/tháng; chọn Team Sale thì target = số PG của team × ' + tpg + '. ' + (tu ? 'Từ ' + fDate(tu) + ', video về OPPO thiếu hashtag không được tính vào OCS. ' : '') + 'Bấm "Sao chép" để dán danh sách vào Zalo.');
}
for (const b of document.querySelectorAll('.tk-copy')) b.addEventListener('click', async () => {
  const t = HASH_TXT[b.dataset.copy] || '';
  try { await navigator.clipboard.writeText(t); } catch (e) { const ta = el('textarea'); ta.value = t; document.body.append(ta); ta.select(); try { document.execCommand('copy'); } catch (e2) {} ta.remove(); }
  $('h-copied').hidden = false; setTimeout(() => { $('h-copied').hidden = true; }, 2500);
});
/* Xếp video có hashtag vào ô 1..20 của PG: video có mã #Vxx vào đúng ô đó, video chỉ có hashtag vào ô trống kế tiếp (theo ngày đăng) */
function kbFill(pg, ofHandle, vids) {
  const tagged = vids.filter((v) => v.tag_bb).sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));
  const rest = new Map();
  for (const v of tagged) {
    const o = pg.get(ofHandle[v.handle]); if (!o) continue;
    if (v.kb && !o.done.has(v.kb)) o.done.set(v.kb, v.link); else { if (!rest.has(o)) rest.set(o, []); rest.get(o).push(v); }
  }
  for (const [o, list] of rest) for (const v of list) { let n = 1; while (n <= 20 && o.done.has(n)) n++; if (n <= 20) o.done.set(n, v.link); }
}
/* Nội dung 20 video: kịch bản + tiến độ 20 video có hashtag của từng PG */
let KB_F = 0;
function renderKB() {
  const KB = window.KICH_BAN; if (!KB || !$('kb-list') || !D) return;
  const tag = (D.meta && D.meta.hashtag) || '#oppodanang';
  set('kb-month', S.month); set('kb-tag', tag); set('kb-scope', S.sale ? 'Team ' + S.sale : 'Cả khu vực');
  const vids = inSale(inMonth(D.rated));
  const pg = new Map(), ofHandle = {};
  for (const c of D.channels) {
    if (S.sale && c.sale !== S.sale) continue;
    const k = c.ma || c.name; const o = pg.get(k) || {name: c.name, sale: c.sale || 'Chưa gán Sale', done: new Map()};
    if (c.handle) ofHandle[c.handle] = k; pg.set(k, o);
  }
  kbFill(pg, ofHandle, vids);
  const rows = [...pg.values()].sort((a, b) => b.done.size - a.done.size || a.name.localeCompare(b.name));
  const tagV = vids.filter((v) => v.tag_bb && pg.has(ofHandle[v.handle]));
  const tgt = S.sale ? pg.size * ((D.meta && D.meta.target_pg) || 20) : ((D.meta && D.meta.target_tong) || pg.size * 20);
  set('kb-tot-v', fNum(tagV.length)); set('kb-tot-t', fNum(tgt));
  set('kb-tot-pg', new Set(tagV.map((v) => ofHandle[v.handle])).size + '/' + pg.size);
  set('kb-tot-du', fNum([...pg.values()].filter((r) => r.done.size >= 20).length));
  set('kb-tot-view', fNum(tagV.reduce((n, v) => n + v.views, 0)));
  const lam = (n) => rows.filter((r) => r.done.has(n)).length;
  // bảng PG × 20 video
  const t = el('table'), hr = el('tr'); hr.append(el('th', '', 'PG'));
  for (let n = 1; n <= 20; n++) { const th = el('th'); const b = el('button', '', String(n)); b.type = 'button'; b.title = KB.video[n - 1].ten; b.onclick = () => openKB(n); th.append(b); hr.append(th); }
  hr.append(el('th', '', 'Xong')); const thead = el('thead'); thead.append(hr); t.append(thead);
  const tb = el('tbody');
  for (const r of rows) {
    const tr = el('tr'), td0 = el('td'); td0.append(document.createTextNode(r.name), el('small', '', r.sale)); tr.append(td0);
    for (let n = 1; n <= 20; n++) {
      const td = el('td'), i = el('i', r.done.has(n) ? 'on' : '');
      i.setAttribute('aria-label', 'Video ' + n + (r.done.has(n) ? ' đã làm' : ' chưa làm'));
      if (r.done.has(n)) { const a = link(r.done.get(n), ''); a.append(i); td.append(a); } else td.append(i);
      tr.append(td);
    }
    { const tn = el('td', r.done.size ? 'n' : 'n zero'); tn.append(el('span', r.done.size ? 'red' : '', String(r.done.size)), document.createTextNode('/20')); tr.append(tn); } tb.append(tr);
  }
  t.append(tb); $('kb-grid').replaceChildren(t);
  // lọc giai đoạn
  const f = $('kb-filter'); f.replaceChildren();
  for (const [i, lab] of [[0, 'Tất cả 20 video'], ...KB.giai_doan.map((g, j) => [j + 1, 'Video ' + g.tu + '–' + g.den])]) {
    const b = el('button', i === KB_F ? 'on' : '', lab); b.type = 'button'; b.setAttribute('aria-pressed', String(i === KB_F));
    b.onclick = () => { KB_F = i; renderKB(); }; f.append(b);
  }
  // thẻ kịch bản
  const list = $('kb-list'); list.replaceChildren();
  KB.giai_doan.forEach((g, j) => {
    if (KB_F && KB_F !== j + 1) return;
    const h = el('h3', 'tk-kbphase', g.ten + ' · Video ' + g.tu + '–' + g.den); h.append(el('small', '', g.y)); list.append(h);
    for (const v of KB.video.filter((x) => x.so >= g.tu && x.so <= g.den)) {
      const d = el('details', 'tk-kbcard'); d.id = 'kb-' + v.so;
      const sm = el('summary'), tt = el('div', 'tk-kbt');
      tt.append(el('b', '', v.ten), el('small', '', 'Tuần ' + v.tuan + ' · ' + v.loai + ' · ' + v.dai));
      sm.append(el('span', 'tk-kbno', String(v.so)), tt, el('span', 'tk-kbdone', lam(v.so) + '/' + rows.length + ' PG đã tới video ' + v.so));
      const dl = el('dl', 'tk-kbbody');
      const add = (k, val) => { dl.append(el('dt', '', k)); const dd = el('dd'); if (val instanceof Node) dd.append(val); else dd.textContent = val; dl.append(dd); };
      add('Mục tiêu', v.muc_tieu); add('Câu mở', v.mo);
      const ul = el('ul'); for (const x of v.dan_y) ul.append(el('li', '', x)); add('Dàn ý', ul);
      add('Cảnh quay', v.canh); add('Lời mời', v.moi); add('Chú ý', v.chu_y);
      add('Khi đăng', el('code', '', tag));
      d.append(sm, dl); list.append(d);
    }
  });
}
/* Ảnh bảng 20 video để gửi nhóm Zalo cho PG xem */
function kbImage(mode) {
  const KB = window.KICH_BAN, tag = (D.meta && D.meta.hashtag) || '#oppodanang';
  const vids = inSale(inMonth(D.rated)), pg = new Map(), ofHandle = {};
  for (const c of D.channels) {
    if (S.sale && c.sale !== S.sale) continue;
    const k = c.ma || c.name; const o = pg.get(k) || {name: c.name, sale: c.sale || 'Chưa gán Sale', done: new Map()};
    if (c.handle) ofHandle[c.handle] = k; pg.set(k, o);
  }
  kbFill(pg, ofHandle, vids);
  const hq = new Date(Date.UTC(+D.at.slice(0, 4), +D.at.slice(5, 7) - 1, +D.at.slice(8, 10) - 1)).toISOString().slice(0, 10);
  const hqLabel = hq.slice(8, 10) + '/' + hq.slice(5, 7), hqLink = new Set();
  for (const v of vids) if (v.tag_bb && v.date === hq) { const o = pg.get(ofHandle[v.handle]); if (o) { hqLink.add(v.link); o.hq = (o.hq || 0) + 1; } }
  let rows = [...pg.values()].sort((a, b) => b.done.size - a.done.size || a.sale.localeCompare(b.sale) || a.name.localeCompare(b.name));
  if (mode === 'hq') rows = [...rows].sort((a, b) => (b.hq || 0) - (a.hq || 0) || b.done.size - a.done.size || a.name.localeCompare(b.name));
  const W = 1080, P = 36, NAME = 330, CELL = 28, GAP = 3, ROW = 34, HEAD = 200, TOPT = 44, FOOT = 96;
  const show = mode === 'co' ? rows.filter((r) => r.done.size) : mode === 'chua' ? rows.filter((r) => !r.done.size) : mode === 'd15' ? rows.filter((r) => r.done.size < 15) : mode === 'hq' ? rows.filter((r) => r.hq) : rows;
  const H = HEAD + TOPT + Math.max(show.length, 1) * ROW + FOOT;
  const cv = document.createElement('canvas'); cv.width = W * 2; cv.height = H * 2;
  const g = cv.getContext('2d'); g.scale(2, 2);
  const F = (w, z) => w + ' ' + z + 'px -apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,Arial,sans-serif';
  g.fillStyle = '#ffffff'; g.fillRect(0, 0, W, H);
  g.fillStyle = '#006b3c'; g.fillRect(0, 0, W, 150);
  g.fillStyle = '#fff'; g.font = F('600', 18); g.fillText(((D.meta && D.meta.khu_vuc) || 'Khu vực').toUpperCase() + (S.sale ? ' · TEAM ' + S.sale.toUpperCase() : '') + ' · TIKTOK PG', P, 46);
  g.font = F('800', 38); g.fillText((mode === 'co' ? 'PG đã có video' : mode === 'chua' ? 'PG chưa có video nào' : mode === 'd15' ? 'PG dưới 15 video' : mode === 'hq' ? 'PG đăng bài ngày ' + hqLabel : 'Nội dung 20 video') + ' · tháng ' + S.month, P, 96);
  g.font = F('400', 18); g.fillText('Số lấy lúc ' + D.at.slice(11, 16) + ' ngày ' + fDate(D.at) + ' · Mỗi video có ' + tag + ' = 1 ô xanh', P, 130);
  // tổng
  const tong = vids.filter((v) => v.tag_bb && pg.has(ofHandle[v.handle])).length, co = rows.filter((r) => r.done.size).length;
  const tgtI = S.sale ? rows.length * ((D.meta && D.meta.target_pg) || 20) : ((D.meta && D.meta.target_tong) || rows.length * 20);
  g.fillStyle = '#1d1d1f'; g.font = F('700', 20);
  g.fillText(mode === 'd10' ? show.length + '/' + T.rows.length + ' PG chưa đạt tối thiểu 10 video có đủ hashtag · Hạn chót ' + dmy(T.den)
    : mode === 'chua' ? (rows.length - co) + '/' + rows.length + ' PG chưa có video nào có ' + tag + ' · Cần đăng ngay video 1' : mode === 'd15' ? show.length + '/' + rows.length + ' PG chưa đạt 15 video có ' + tag + ' · Target 20 video/PG' : mode === 'hq' ? show.length + '/' + rows.length + ' PG có đăng video có ' + tag + ' ngày ' + hqLabel + ' · ' + hqLink.size + ' video' : co + '/' + rows.length + ' PG đã làm ít nhất 1 video · Tổng ' + tong + '/' + tgtI + ' video có ' + tag, P, 184);
  // đầu cột
  const x0 = P + NAME, xEnd = x0 + 20 * (CELL + GAP);
  let y = HEAD + 10;
  g.font = F('700', 14); g.fillStyle = '#6e6e73'; g.textAlign = 'left'; g.fillText('PG', P, y + 18);
  g.textAlign = 'center';
  for (let n = 1; n <= 20; n++) g.fillText(String(n), x0 + (n - 1) * (CELL + GAP) + CELL / 2, y + 18);
  g.fillText('Xong', xEnd + 46, y + 18);
  y = HEAD + TOPT;
  // các hàng
  if (!show.length) { g.textAlign = 'left'; g.fillStyle = '#6e6e73'; g.font = F('600', 16); g.fillText('Không có PG nào trong nhóm này.', P, y + 22); y += ROW; }
  show.forEach((r, i) => {
    if (i % 2) { g.fillStyle = '#f4f6f5'; g.fillRect(P - 10, y, W - 2 * P + 20, ROW); }
    g.textAlign = 'left'; g.fillStyle = '#1d1d1f'; g.font = F('600', 15);
    let nm = r.name; while (g.measureText(nm).width > 176 && nm.length > 3) nm = nm.slice(0, -1);
    g.fillText(nm === r.name ? nm : nm + '…', P, y + 22);
    g.fillStyle = '#8a8a8e'; g.font = F('400', 12);
    { let sl = r.sale; const mx = mode === 'hq' ? 100 : 130; while (g.measureText(sl).width > mx && sl.length > 3) sl = sl.slice(0, -1); g.fillText(sl === r.sale ? sl : sl + '…', P + 190, y + 22); }
    if (mode === 'hq') { g.fillStyle = '#ff9500'; g.font = F('800', 14); g.textAlign = 'right'; g.fillText('+' + r.hq, x0 - 6, y + 22); }
    for (let n = 1; n <= 20; n++) {
      const cx = x0 + (n - 1) * (CELL + GAP), on = r.done.has(n);
      const moi = mode === 'hq' && on && hqLink.has(r.done.get(n));
      g.fillStyle = moi ? '#ff9500' : on ? '#1fb866' : '#e3e6e4';
      g.beginPath(); g.roundRect ? g.roundRect(cx, y + 5, CELL, ROW - 10, 5) : g.rect(cx, y + 5, CELL, ROW - 10); g.fill();
      if (on) { g.fillStyle = '#fff'; g.font = F('700', 13); g.textAlign = 'center'; g.fillText('✓', cx + CELL / 2, y + 22); }
    }
    { g.font = F('800', 16); g.textAlign = 'left'; const sA = String(r.done.size), sB = '/20';
      const wA = g.measureText(sA).width, wB = g.measureText(sB).width, sx = xEnd + 46 - (wA + wB) / 2;
      g.fillStyle = r.done.size ? '#e0271b' : '#a0a0a5'; g.fillText(sA, sx, y + 22);
      g.fillStyle = r.done.size ? '#1d1d1f' : '#a0a0a5'; g.fillText(sB, sx + wA, y + 22); }
    y += ROW;
  });
  // chú thích
  g.textAlign = 'left'; g.fillStyle = '#1fb866'; g.fillRect(P, y + 26, 18, 18);
  g.fillStyle = '#1d1d1f'; g.font = F('400', 15); g.fillText('Đã đăng video có ' + tag, P + 26, y + 41);
  g.fillStyle = '#e3e6e4'; g.fillRect(P + 270, y + 26, 18, 18);
  g.fillStyle = '#1d1d1f'; g.fillText('Chưa làm', P + 296, y + 41);
  if (mode === 'hq') { g.fillStyle = '#ff9500'; g.fillRect(P + 400, y + 26, 18, 18); g.fillStyle = '#1d1d1f'; g.fillText('Đăng ngày ' + hqLabel + ' (+số video)', P + 426, y + 41); }
  g.fillStyle = '#6e6e73'; g.font = F('400', 14);
  g.fillText('Mỗi video đăng có ' + tag + ' trong mô tả được tính 1 video trên target 20. Kịch bản gợi ý xem ở mục "Nội dung 20 video".', P, y + 74);
  return cv;
}
function kbMsg(t) { const m = $('kb-msg'); m.textContent = t; m.hidden = false; setTimeout(() => { m.hidden = true; }, 3500); }
function kbSave(cv, mode) {
  const a = document.createElement('a'); a.download = (mode === 'co' ? 'PG_da_co_video_' : mode === 'chua' ? 'PG_chua_co_video_' : mode === 'd15' ? 'PG_duoi_15_video_' : mode === 'hq' ? 'PG_dang_bai_hom_qua_' : 'Noi_dung_20_video_') + S.month.replace('/', '-') + (S.sale ? '_' + S.sale.replace(/\s+/g, '_') : '') + '.png';
  a.href = cv.toDataURL('image/png'); document.body.append(a); a.click(); a.remove();
}
async function kbCopy(mode) {
  if (!D || !window.KICH_BAN) return;
  const cv = kbImage(mode);
  try {
    const blob = await new Promise((r) => cv.toBlob(r, 'image/png'));
    await navigator.clipboard.write([new ClipboardItem({'image/png': blob})]);
    kbMsg('Đã sao chép ảnh, mở Zalo và dán (Ctrl/⌘ + V) vào nhóm PG.');
  } catch (e) { kbSave(cv, mode); kbMsg('Máy này không cho sao chép ảnh, đã tải ảnh về để gửi Zalo.'); }
}
$('kb-copy-co').addEventListener('click', () => kbCopy('co'));
$('kb-copy-chua').addEventListener('click', () => kbCopy('chua'));
$('kb-copy-d15').addEventListener('click', () => kbCopy('d15'));
$('kb-copy-hq').addEventListener('click', () => kbCopy('hq'));
$('kb-save').addEventListener('click', () => { if (D && window.KICH_BAN) { kbSave(kbImage()); kbMsg('Đã tải ảnh về máy.'); } });
/* Tech content: video có hashtag tech (#VOR17) trong 1 đợt (từ ngày–đến ngày), target mỗi PG N video cả đợt */
function techData() {
  const M = D.meta || {}, tag = M.tech_tag || '#VOR17', N = M.tech_target || 10, nay = D.at.slice(0, 10);
  const tu = M.tech_tu || nay, den = M.tech_den || nay, days = [];
  for (let t = Date.parse(tu + 'T00:00:00Z'); ; t += 864e5) { const d = new Date(t).toISOString().slice(0, 10); if (d > den) break; days.push(d); }
  const pg = new Map(), ofHandle = {};
  for (const c of D.channels) {
    if (S.sale && c.sale !== S.sale) continue;
    const k = c.ma || c.name; const o = pg.get(k) || {name: c.name, sale: c.sale || 'Chưa gán Sale', day: {}, tot: 0, views: 0};
    if (c.handle) ofHandle[c.handle] = k; pg.set(k, o);
  }
  const vids = D.rated.filter((v) => v.tech && v.date >= tu && v.date <= den && pg.has(ofHandle[v.handle]));
  for (const v of vids) { const o = pg.get(ofHandle[v.handle]); o.day[v.date] = (o.day[v.date] || 0) + 1; o.tot++; o.views += v.views; }
  const rows = [...pg.values()].sort((a, b) => b.tot - a.tot || a.sale.localeCompare(b.sale) || a.name.localeCompare(b.name));
  const con = days.filter((d) => d >= nay).length;
  return {tag, N, tu, den, nay, days, rows, vids, con};
}
const dmy = (d) => d.slice(8, 10) + '/' + d.slice(5, 7);
function renderTech() {
  if (!$('tc-grid') || !D) return;
  const T = techData(), {tag, N, days, rows, vids} = T;
  for (const id of ['tc-tag', 'tc-tag2']) set(id, tag);
  set('tc-n1', String(N)); set('tc-tu', dmy(T.tu)); set('tc-den', dmy(T.den) + '/' + T.den.slice(0, 4)); set('tc-scope', S.sale ? 'Team ' + S.sale : 'Cả khu vực');
  set('tc-con', T.nay > T.den ? 'Đợt đã kết thúc.' : 'Còn ' + T.con + ' ngày (tính cả hôm nay).');
  document.querySelectorAll('.tc-n').forEach((e) => { e.textContent = N; });
  set('tc-tot-v', fNum(vids.length)); set('tc-tot-t', fNum(N * rows.length));
  set('tc-tot-du', rows.filter((r) => r.tot >= N).length + '/' + rows.length);
  set('tc-tot-pg', rows.filter((r) => r.tot).length + '/' + rows.length); set('tc-tot-view', fNum(vids.reduce((n, v) => n + v.views, 0)));
  const t = el('table'), hr = el('tr'); hr.append(el('th', '', 'PG'));
  for (const d of days) hr.append(el('th', d === T.nay ? 'nay' : '', d === T.nay ? 'Nay' : dmy(d)));
  hr.append(el('th', '', 'Tổng')); const thead = el('thead'); thead.append(hr); t.append(thead);
  const tb = el('tbody');
  for (const r of rows) {
    const tr = el('tr'), td0 = el('td'); td0.append(document.createTextNode(r.name), el('small', '', r.sale)); tr.append(td0);
    for (const d of days) { const n = r.day[d] || 0, td = el('td', 'd'); td.append(el('span', d > T.nay ? 'sau' : n ? 'l3' : '', d > T.nay ? '·' : String(n))); tr.append(td); }
    const tn = el('td', r.tot ? 'n' : 'n zero'); tn.append(el('span', r.tot >= N ? 'grn' : r.tot ? 'red' : '', String(r.tot)), document.createTextNode('/' + N)); tr.append(tn);
    tb.append(tr);
  }
  t.append(tb); $('tc-grid').replaceChildren(t);
}
function techImage(mode) {
  const T = techData(), {tag, N, days} = T;
  const show = mode === 'thieu' ? T.rows.filter((r) => r.tot < N) : mode === 'chua' ? T.rows.filter((r) => !r.tot) : mode === 'd10' ? T.rows.filter((r) => r.tot < 10) : T.rows;
  const W = 1080, P = 36, x0 = P + 330, CW = Math.min(90, (W - P - x0 - 110) / Math.max(days.length, 1)), ROW = 34, HEAD = 200, TOPT = 44, FOOT = 96;
  const H = HEAD + TOPT + Math.max(show.length, 1) * ROW + FOOT;
  const cv = document.createElement('canvas'); cv.width = W * 2; cv.height = H * 2;
  const g = cv.getContext('2d'); g.scale(2, 2);
  const F = (w, z) => w + ' ' + z + 'px -apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,Arial,sans-serif';
  g.fillStyle = '#fff'; g.fillRect(0, 0, W, H); g.fillStyle = '#1b3a8a'; g.fillRect(0, 0, W, 150);
  g.fillStyle = '#fff'; g.font = F('600', 18); g.fillText(((D.meta && D.meta.khu_vuc) || 'Khu vực').toUpperCase() + (S.sale ? ' · TEAM ' + S.sale.toUpperCase() : '') + ' · TECH CONTENT ' + tag, P, 46);
  g.font = F('800', 38); g.fillText((mode === 'thieu' ? 'PG chưa đủ ' + N + ' video' : mode === 'chua' ? 'PG chưa có bài nào' : mode === 'd10' ? 'PG chưa đạt tối thiểu 10 video' : 'Tech content · target ' + N + ' video') + ' · ' + dmy(T.tu) + '–' + dmy(T.den), P, 96);
  g.font = F('400', 18); g.fillText('Số lấy lúc ' + D.at.slice(11, 16) + ' ngày ' + fDate(D.at) + ' · Video có đủ ' + tag + ' · ' + (T.nay > T.den ? 'Đợt đã kết thúc' : 'Còn ' + T.con + ' ngày'), P, 130);
  g.fillStyle = '#1d1d1f'; g.font = F('700', 20);
  g.fillText(mode === 'd10' ? show.length + '/' + T.rows.length + ' PG chưa đạt tối thiểu 10 video có đủ hashtag · Hạn chót ' + dmy(T.den)
    : mode === 'chua' ? show.length + '/' + T.rows.length + ' PG chưa có video nào có đủ hashtag · Hạn chót ' + dmy(T.den)
    : mode === 'thieu' ? show.length + '/' + T.rows.length + ' PG chưa đủ ' + N + ' video có đủ hashtag · Hạn chót ' + dmy(T.den)
    : 'Tổng ' + T.vids.length + '/' + N * T.rows.length + ' video có ' + tag + ' · ' + T.rows.filter((r) => r.tot >= N).length + '/' + T.rows.length + ' PG đủ ' + N + ' video', P, 184);
  let y = HEAD + 10; g.font = F('700', 14); g.fillStyle = '#6e6e73'; g.textAlign = 'left'; g.fillText('PG', P, y + 18); g.textAlign = 'center';
  days.forEach((d, i) => g.fillText(d === T.nay ? 'Nay' : dmy(d), x0 + i * CW + CW / 2, y + 18));
  g.fillText('Tổng', W - P - 50, y + 18);
  y = HEAD + TOPT;
  if (!show.length) { g.textAlign = 'left'; g.fillStyle = '#6e6e73'; g.font = F('600', 16); g.fillText('Không có PG nào trong nhóm này.', P, y + 22); y += ROW; }
  for (const [i, r] of show.entries()) {
    if (i % 2) { g.fillStyle = '#f4f6f5'; g.fillRect(P - 10, y, W - 2 * P + 20, ROW); }
    g.textAlign = 'left'; g.fillStyle = '#1d1d1f'; g.font = F('600', 15);
    let nm = r.name; while (g.measureText(nm).width > 176 && nm.length > 3) nm = nm.slice(0, -1); g.fillText(nm === r.name ? nm : nm + '…', P, y + 22);
    g.fillStyle = '#8a8a8e'; g.font = F('400', 12); let sl = r.sale; while (g.measureText(sl).width > 120 && sl.length > 3) sl = sl.slice(0, -1); g.fillText(sl === r.sale ? sl : sl + '…', P + 190, y + 22);
    days.forEach((d, j) => {
      const n = r.day[d] || 0, cx = x0 + j * CW + 6, sau = d > T.nay;
      g.fillStyle = sau ? '#f4f4f6' : n ? '#1fb866' : '#e3e6e4';
      g.beginPath(); g.roundRect ? g.roundRect(cx, y + 5, CW - 12, ROW - 10, 6) : g.rect(cx, y + 5, CW - 12, ROW - 10); g.fill();
      if (!sau) { g.fillStyle = n ? '#fff' : '#a0a0a5'; g.font = F('800', 14); g.textAlign = 'center'; g.fillText(String(n), cx + (CW - 12) / 2, y + 22); }
    });
    g.font = F('800', 16); g.textAlign = 'left'; const sA = String(r.tot), sB = '/' + N, wA = g.measureText(sA).width, wB = g.measureText(sB).width, sx = W - P - 50 - (wA + wB) / 2;
    g.fillStyle = r.tot >= N ? '#1fb866' : r.tot ? '#e0271b' : '#a0a0a5'; g.fillText(sA, sx, y + 22); g.fillStyle = r.tot ? '#1d1d1f' : '#a0a0a5'; g.fillText(sB, sx + wA, y + 22);
    y += ROW;
  }
  g.textAlign = 'left'; g.font = F('400', 15);
  [['#1fb866', 'Có đăng (số video)'], ['#e3e6e4', 'Chưa đăng'], ['#f4f4f6', 'Ngày chưa tới']].forEach(([c, s], i) => { g.fillStyle = c; g.fillRect(P + i * 220, y + 26, 18, 18); g.fillStyle = '#1d1d1f'; g.fillText(s, P + i * 220 + 26, y + 41); });
  g.fillStyle = '#6e6e73'; g.font = F('400', 14);
  g.fillText('Mỗi ô là số video có đủ ' + tag + ' đăng trong ngày. Target mỗi PG ' + N + ' video từ ' + dmy(T.tu) + ' đến hết ' + dmy(T.den) + '.', P, y + 74);
  return cv;
}
function tcMsg(t) { const m = $('tc-msg'); m.textContent = t; m.hidden = false; setTimeout(() => { m.hidden = true; }, 3500); }
function tcSave(cv, mode) {
  const a = document.createElement('a'); a.download = (mode === 'thieu' ? 'Tech_PG_chua_du_' + techData().N + '_video_' : mode === 'chua' ? 'Tech_PG_chua_co_bai_' : mode === 'd10' ? 'Tech_PG_chua_dat_10_video_' : 'Tech_content_') + D.at.slice(0, 10) + (S.sale ? '_' + S.sale.replace(/\s+/g, '_') : '') + '.png';
  a.href = cv.toDataURL('image/png'); document.body.append(a); a.click(); a.remove();
}
async function tcCopy(mode) {
  if (!D) return; const cv = techImage(mode);
  try {
    const blob = await new Promise((r) => cv.toBlob(r, 'image/png'));
    await navigator.clipboard.write([new ClipboardItem({'image/png': blob})]);
    tcMsg('Đã sao chép ảnh, mở Zalo và dán (Ctrl/⌘ + V) vào nhóm PG.');
  } catch (e) { tcSave(cv, mode); tcMsg('Máy này không cho sao chép ảnh, đã tải ảnh về để gửi Zalo.'); }
}
$('tc-copy-all').addEventListener('click', () => tcCopy('all'));
$('tc-copy-thieu').addEventListener('click', () => tcCopy('thieu'));
$('tc-copy-chua').addEventListener('click', () => tcCopy('chua'));
$('tc-copy-d10').addEventListener('click', () => tcCopy('d10'));
$('tc-save').addEventListener('click', () => { if (D) { tcSave(techImage('all'), 'all'); tcMsg('Đã tải ảnh về máy.'); } });
function openKB(n) { KB_F = 0; renderKB(); const d = $('kb-' + n); if (d) { d.open = true; d.scrollIntoView({block: 'start', behavior: 'smooth'}); } }
/* Nút "Sao chép ảnh" cho từng mục: chụp mục đó thành ảnh PNG để dán Zalo */
let H2C = null;
function loadH2C() {
  if (window.html2canvas) return Promise.resolve();
  if (!H2C) H2C = new Promise((ok, no) => { const sc = document.createElement('script'); sc.src = 'https://cdn.jsdelivr.net/npm/html2canvas@1.4.1/dist/html2canvas.min.js'; sc.onload = ok; sc.onerror = no; document.head.append(sc); });
  return H2C;
}
async function snapSection(sec, btn) {
  const old = btn.textContent; btn.textContent = 'Đang tạo ảnh…'; btn.disabled = true;
  const stamp = el('div', 'tk-stamp', ((D.meta && D.meta.khu_vuc) || '') + (S.sale ? ' · Team ' + S.sale : ' · Cả khu vực') + ' · Tháng ' + S.month + ' · Số lấy lúc ' + D.at.slice(11, 16) + ' ' + fDate(D.at));
  sec.prepend(stamp);
  const scrolls = [...sec.querySelectorAll('*')].filter((e) => { const c = getComputedStyle(e); return /auto|scroll/.test(c.overflowY) && e.scrollHeight > e.clientHeight; });
  const saved = scrolls.map((e) => [e, e.style.maxHeight, e.style.overflow]); scrolls.forEach((e) => { e.style.maxHeight = 'none'; e.style.overflow = 'visible'; });
  let msg = '';
  try {
    await loadH2C();
    const cv = await window.html2canvas(sec, {backgroundColor: '#000', scale: 2, useCORS: true, logging: false, ignoreElements: (e) => e.classList && (e.classList.contains('tk-snap') || e.classList.contains('tk-copy'))});
    try {
      const blob = await new Promise((r) => cv.toBlob(r, 'image/png'));
      await navigator.clipboard.write([new ClipboardItem({'image/png': blob})]);
      msg = 'Đã sao chép ảnh, dán vào Zalo';
    } catch (e) {
      const a = document.createElement('a'); a.download = (sec.id || 'tiktok') + '_' + S.month.replace('/', '-') + '.png'; a.href = cv.toDataURL('image/png'); document.body.append(a); a.click(); a.remove();
      msg = 'Đã tải ảnh về máy';
    }
  } catch (e) { msg = 'Chưa tạo được ảnh, thử lại'; }
  stamp.remove(); saved.forEach(([e, m, o]) => { e.style.maxHeight = m; e.style.overflow = o; });
  btn.textContent = msg; setTimeout(() => { btn.textContent = old; btn.disabled = false; }, 2500);
}
document.querySelectorAll('.tk-boxsnap').forEach((btn) => {
  btn.onclick = () => { if (D) snapSection(btn.closest('.tk-hashbox'), btn); };
});
document.querySelectorAll('section[data-tab]').forEach((sec) => {
  if (sec.id === 'noi-dung-20' || sec.id === 'tech-content' || sec.id === 'chi-so') return;
  const btn = el('button', 'tk-snap', '📷 Sao chép ảnh'); btn.type = 'button';
  btn.onclick = () => { if (D) snapSection(sec, btn); };
  sec.classList.add('tk-hassnap'); sec.prepend(btn);
});
const _render = render;
render = function () { _render(); renderHash(); renderKB(); renderTech(); renderND(); renderOCS(); showTab(TAB, false); };
loadND(); loadOCS();
showTab(TAB, false);
load(false);
})();
