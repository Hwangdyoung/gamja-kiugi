/* 포트폴리오 → PDF. 한글 글꼴을 PDF에 따로 넣지 않아도 되게, A4 크기 쪽을 화면 밖에 그려 그림으로 담는다.
   쪽 구성은 워드와 같다: 표지 → 프로필 · 활동 한눈에 보기 → 활동마다 한 쪽.
   한 활동이 A4 한 장을 넘으면 다음 장으로 이어 자른다 */
const W = 794; // A4 너비(96dpi)
const H = 1123; // A4 높이
const INK = '#2b2118';
const SUB = '#7a6553';
const ACCENT = '#0b6a9e';
const LINE = '#d9cbb8';
const SOFT = '#f6efe4';

const esc = (s = '') => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const nl = (s) => esc(s).replace(/\n/g, '<br>');

const page = (inner) =>
  `<div class="pf-page" style="box-sizing:border-box;width:${W}px;min-height:${H}px;padding:72px 72px 64px;background:#fffdf8;color:${INK};font-family:Pretendard,'Apple SD Gothic Neo','Malgun Gothic',sans-serif;font-size:14px;line-height:1.7;">${inner}</div>`;
const h2 = (s) => `<h2 style="margin:0 0 16px;font-size:24px;font-weight:800;letter-spacing:-0.01em;">${esc(s)}</h2>`;
const lab = (s) => `<div style="margin:22px 0 6px;font-size:13px;font-weight:800;color:${ACCENT};">${esc(s)}</div>`;
const th = `padding:8px 12px;border:1px solid ${LINE};background:${SOFT};color:${SUB};font-weight:700;text-align:left;`;
const td = `padding:8px 12px;border:1px solid ${LINE};vertical-align:top;`;
const info = (pairs) =>
  `<table style="width:100%;border-collapse:collapse;font-size:13.5px;">${pairs
    .filter(([, v]) => v)
    .map(([k, v]) => `<tr><th style="${th}width:22%;">${esc(k)}</th><td style="${td}">${esc(v)}</td></tr>`)
    .join('')}</table>`;

export function pagesOf(pf) {
  const out = [];
  out.push(
    page(`<div style="display:flex;flex-direction:column;min-height:${H - 136}px;padding-top:260px;">
      <div style="font-size:14px;font-weight:800;letter-spacing:0.3em;color:${ACCENT};">PORTFOLIO</div>
      <div style="margin:12px 0 20px;font-size:44px;font-weight:800;line-height:1.25;">${esc(pf.name)} 포트폴리오</div>
      <div style="width:56px;height:4px;background:${INK};margin-bottom:24px;"></div>
      <div style="font-size:18px;color:${SUB};">${esc(pf.major)} · ${esc(pf.track)}</div>
      <div style="font-size:16px;color:${SUB};">${esc([pf.school, pf.grade].filter(Boolean).join(' · '))}</div>
      <div style="margin-top:auto;font-size:13px;color:${SUB};">작성일 ${esc(pf.made)} · 활동 ${pf.count}개</div>
    </div>`),
  );
  out.push(
    page(`${h2('프로필')}${info([
      ['이름', pf.name],
      ['학교 · 학년', [pf.school, pf.grade].filter(Boolean).join(' · ')],
      ['계열 · 직무', `${pf.major} · ${pf.track}`],
      ['활동 수', `${pf.count}개`],
    ])}
    ${lab('학년별 활동')}<div style="color:${SUB};">${pf.byGrade.map((g) => `${g.grade}학년 ${esc(g.label)} <b style="color:${INK}">${g.n}</b>`).join(' &nbsp;·&nbsp; ')}</div>
    ${lab('종류별 활동')}<div style="color:${SUB};">${pf.byKind.map(([k, n]) => `${esc(k)} <b style="color:${INK}">${n}</b>`).join(' &nbsp;·&nbsp; ') || '아직 없음'}</div>
    <div style="height:36px"></div>${h2('활동 한눈에 보기')}
    <table style="width:100%;border-collapse:collapse;font-size:13px;">
      <tr><th style="${th}width:9%;">번호</th><th style="${th}width:17%;">날짜</th><th style="${th}width:22%;">구분</th><th style="${th}">활동</th></tr>
      ${pf.items.map((it) => `<tr><td style="${td}">${String(it.no).padStart(2, '0')}</td><td style="${td}">${esc(it.date)}</td><td style="${td}">${esc(it.kind)}</td><td style="${td}font-weight:700;">${esc(it.title)}</td></tr>`).join('')}
    </table>`),
  );
  pf.items.forEach((it) => {
    const secs = it.secs.length
      ? it.secs.map((s) => `${lab(s.key || '내용')}<div>${nl(s.text)}</div>`).join('')
      : `<div style="margin-top:20px;color:${SUB};">남긴 글이 없어요.</div>`;
    const photos = it.photos.length
      ? `${lab('사진')}<div style="display:grid;grid-template-columns:repeat(2,1fr);gap:12px;">${it.photos.map((src) => `<img src="${src}" style="width:100%;height:240px;object-fit:cover;border-radius:8px;border:1px solid ${LINE};" />`).join('')}</div>`
      : '';
    out.push(
      page(`<div style="font-size:13px;font-weight:800;color:${ACCENT};">${String(it.no).padStart(2, '0')} &nbsp;${esc(it.kind)}</div>
      ${h2(it.title)}${info([
        ['날짜', it.date],
        ['학년', it.stage],
        ['구분', it.kind],
        ['관련 할 일', it.task],
      ])}${secs}${photos}`),
    );
  });
  return out;
}

export async function makePdf(pf) {
  const [{ default: html2canvas }, { jsPDF }] = await Promise.all([import('html2canvas'), import('jspdf')]);
  // 앱 스타일(oklch 색 등)을 html2canvas가 못 읽으니, 앱 CSS가 없는 빈 iframe 안에 쪽을 그린다
  const frame = document.createElement('iframe');
  frame.setAttribute('aria-hidden', 'true');
  frame.tabIndex = -1;
  frame.style.cssText = `position:fixed;left:-${W * 3}px;top:0;width:${W}px;height:${H}px;border:0;pointer-events:none;`;
  document.body.appendChild(frame);
  try {
    const doc = frame.contentDocument;
    doc.open();
    doc.write(`<!doctype html><html lang="ko"><head><meta charset="utf-8"><style>html,body{margin:0;background:#fffdf8}*{box-sizing:border-box}</style></head><body>${pagesOf(pf).join('')}</body></html>`);
    doc.close();
    const box = doc.body;
    await doc.fonts?.ready;
    await Promise.all([...box.querySelectorAll('img')].map((im) => (im.complete ? null : new Promise((r) => ((im.onload = r), (im.onerror = r))))));
    const pdf = new jsPDF({ unit: 'px', format: [W, H], hotfixes: ['px_scaling'] });
    let first = true;
    for (const el of box.querySelectorAll('.pf-page')) {
      const canvas = await html2canvas(el, { scale: 2, backgroundColor: '#fffdf8', useCORS: true, logging: false });
      const per = H * 2; // 캔버스에서 A4 한 장 높이
      for (let y = 0; y < canvas.height; y += per) {
        const h = Math.min(per, canvas.height - y);
        if (h < 40 && y > 0) break; // 남는 몇 줄 여백은 새 장을 만들지 않는다
        const part = document.createElement('canvas');
        part.width = canvas.width;
        part.height = per;
        const ctx = part.getContext('2d');
        ctx.fillStyle = '#fffdf8';
        ctx.fillRect(0, 0, part.width, part.height);
        ctx.drawImage(canvas, 0, y, canvas.width, h, 0, 0, canvas.width, h);
        if (!first) pdf.addPage([W, H]);
        first = false;
        pdf.addImage(part.toDataURL('image/jpeg', 0.9), 'JPEG', 0, 0, W, H);
      }
    }
    return pdf.output('blob');
  } finally {
    frame.remove();
  }
}
