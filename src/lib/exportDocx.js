/* 포트폴리오 → 워드(.docx). 글자를 그대로 고칠 수 있는 버전.
   표지 → 프로필 → 활동 한눈에 보기(표) → 활동마다 한 쪽(정보 표 · 칸별 글 · 사진) */
const INK = '2B2118';
const SUB = '7A6553';
const ACCENT = '0B6A9E';
const LINE = 'D9CBB8';
const SOFT = 'F6EFE4';
const FONT = '맑은 고딕';

const b64 = (dataUrl) => {
  const bin = atob(dataUrl.split(',')[1]);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
};
const size = (src) =>
  new Promise((res) => {
    const img = new Image();
    img.onload = () => res({ w: img.naturalWidth || 1, h: img.naturalHeight || 1 });
    img.onerror = () => res({ w: 4, h: 3 });
    img.src = src;
  });

export async function makeDocx(pf) {
  const d = await import('docx');
  const { Document, Packer, Paragraph, TextRun, Table, TableRow, TableCell, WidthType, ImageRun, AlignmentType, BorderStyle, ShadingType, PageBreak } = d;

  const t = (text, o = {}) => new TextRun({ text, font: FONT, color: INK, size: 21, ...o });
  const p = (runs, o = {}) => new Paragraph({ children: Array.isArray(runs) ? runs : [runs], spacing: { after: 120, line: 320 }, ...o });
  const h = (text, o = {}) => p(t(text, { bold: true, size: 32 }), { spacing: { before: 120, after: 200 }, ...o });
  const label = (text) => p(t(text, { bold: true, size: 20, color: ACCENT }), { spacing: { before: 200, after: 80 } });
  const thin = { style: BorderStyle.SINGLE, size: 4, color: LINE };
  const cell = (text, o = {}) =>
    new TableCell({
      children: [p(t(text, { size: 19, ...(o.run ?? {}) }), { spacing: { after: 0 } })],
      margins: { top: 80, bottom: 80, left: 120, right: 120 },
      borders: { top: thin, bottom: thin, left: thin, right: thin },
      shading: o.fill ? { type: ShadingType.CLEAR, color: 'auto', fill: o.fill } : undefined,
      width: o.w ? { size: o.w, type: WidthType.PERCENTAGE } : undefined,
    });
  const table = (rows) => new Table({ rows, width: { size: 100, type: WidthType.PERCENTAGE } });
  const info = (pairs) => table(pairs.filter(([, v]) => v).map(([k, v]) => new TableRow({ children: [cell(k, { w: 22, fill: SOFT, run: { bold: true, color: SUB } }), cell(v, { w: 78 })] })));
  const brk = () => new Paragraph({ children: [new PageBreak()] });

  const kids = [];
  // 1) 표지
  kids.push(
    p(t(' '), { spacing: { before: 2400 } }),
    p(t('PORTFOLIO', { size: 22, color: ACCENT, bold: true, characterSpacing: 60 })),
    p(t(`${pf.name} 포트폴리오`, { size: 56, bold: true }), { spacing: { after: 240 } }),
    p(t(`${pf.major} · ${pf.track}`, { size: 26, color: SUB })),
    p(t([pf.school, pf.grade].filter(Boolean).join(' · '), { size: 24, color: SUB })),
    p(t(`작성일 ${pf.made}`, { size: 20, color: SUB }), { spacing: { before: 1600 } }),
    brk(),
  );
  // 2) 프로필
  kids.push(
    h('프로필'),
    info([
      ['이름', pf.name],
      ['학교 · 학년', [pf.school, pf.grade].filter(Boolean).join(' · ')],
      ['계열 · 직무', `${pf.major} · ${pf.track}`],
      ['활동 수', `${pf.count}개`],
    ]),
    label('학년별 활동'),
    p(t(pf.byGrade.map((g) => `${g.grade}학년 ${g.label} ${g.n}개`).join('   ·   '), { color: SUB })),
    label('종류별 활동'),
    p(t(pf.byKind.map(([k, n]) => `${k} ${n}`).join('   ·   ') || '아직 없음', { color: SUB })),
  );
  // 3) 활동 한눈에 보기
  kids.push(
    h('활동 한눈에 보기', { spacing: { before: 480, after: 200 } }),
    table([
      new TableRow({ tableHeader: true, children: ['번호', '날짜', '구분', '활동'].map((x, i) => cell(x, { w: [10, 18, 22, 50][i], fill: SOFT, run: { bold: true, color: SUB } })) }),
      ...pf.items.map((it) => new TableRow({ children: [cell(String(it.no).padStart(2, '0'), { w: 10 }), cell(it.date, { w: 18 }), cell(it.kind, { w: 22 }), cell(it.title, { w: 50, run: { bold: true } })] })),
    ]),
  );
  // 4) 활동별 상세 (한 활동 한 쪽)
  for (const it of pf.items) {
    kids.push(
      brk(),
      p(t(`${String(it.no).padStart(2, '0')}  ${it.kind}`, { size: 20, bold: true, color: ACCENT })),
      h(it.title, { spacing: { before: 40, after: 200 } }),
      info([
        ['날짜', it.date],
        ['학년', it.stage],
        ['구분', it.kind],
        ['관련 할 일', it.task],
      ]),
    );
    if (it.secs.length) it.secs.forEach((s) => kids.push(label(s.key || '내용'), ...s.text.split('\n').map((l) => p(t(l)))));
    else kids.push(p(t('남긴 글이 없어요.', { color: SUB }), { spacing: { before: 200 } }));
    if (it.photos.length) {
      kids.push(label('사진'));
      for (const src of it.photos) {
        const { w, h: hh } = await size(src);
        const W = Math.min(420, w);
        kids.push(p(new ImageRun({ type: 'jpg', data: b64(src), transformation: { width: W, height: Math.round((W * hh) / w) } }), { spacing: { after: 160 } }));
      }
    }
  }

  const doc = new Document({
    creator: '감자 키우기',
    title: `${pf.name} 포트폴리오`,
    styles: { default: { document: { run: { font: FONT } } } },
    sections: [{ properties: { page: { margin: { top: 1134, bottom: 1134, left: 1134, right: 1134 } } }, children: kids }],
  });
  return Packer.toBlob(doc);
}

export const DOCX_MIME = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
