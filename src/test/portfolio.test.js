import { describe, expect, it } from 'vitest';
import { strFromU8, unzipSync } from 'fflate';
import { buildPortfolio, fileName } from '../lib/portfolio.js';
import { makeDocx } from '../lib/exportDocx.js';
import { progressOf } from '../lib/roadmap.js';

const profile = { name: '하늘', school: '강원대학교', grade: 2, major: 'dmc', track: 'mkt' };
const log = {
  'dmc.mkt.g1': { note: '지역 기관 SNS 서포터즈 3기', body: '■ 기관·기간\n춘천문화재단, 5개월\n\n■ 맡은 일\n기사 8편', form: 'supporters', at: '2026-05-01T00:00:00Z' },
  'x.a1': { task: null, grade: 2, note: '영상 동아리 편집 팀장', body: '■ 단체·역할\n편집팀 팀장', form: 'club', at: '2026-09-01T00:00:00Z' },
};

describe('포트폴리오 내보내기', () => {
  it('표지·프로필·활동 표·활동별 상세에 쓸 내용을 기록에서 모은다', () => {
    const pf = buildPortfolio(profile, progressOf(profile, log), log, new Date('2026-12-17T09:00:00'));
    expect(pf).toMatchObject({ name: '하늘', school: '강원대학교', grade: '2학년', count: 2 });
    expect(pf.items.map((it) => [it.title, it.kind, it.date])).toEqual([
      ['지역 기관 SNS 서포터즈 3기', '서포터즈·기자단', '2026.05.01'],
      ['영상 동아리 편집 팀장', '동아리·학생회', '2026.09.01'],
    ]);
    expect(pf.items[0].secs).toEqual([
      { key: '기관·기간', text: '춘천문화재단, 5개월' },
      { key: '맡은 일', text: '기사 8편' },
    ]);
    expect(fileName(pf, 'pdf')).toBe('하늘_포트폴리오_20261217.pdf');
  });

  it('워드 파일: 열 수 있는 .docx에 활동 표와 칸별 글이 들어간다', async () => {
    const pf = buildPortfolio(profile, progressOf(profile, log), log);
    const blob = await makeDocx(pf);
    const buf = await new Promise((res) => {
      const r = new FileReader();
      r.onload = () => res(r.result);
      r.readAsArrayBuffer(blob);
    });
    const files = unzipSync(new Uint8Array(buf));
    const xml = strFromU8(files['word/document.xml']);
    ['하늘 포트폴리오', '활동 한눈에 보기', '지역 기관 SNS 서포터즈 3기', '기관·기간', '춘천문화재단, 5개월', '영상 동아리 편집 팀장'].forEach((s) => expect(xml).toContain(s));
  });
});
