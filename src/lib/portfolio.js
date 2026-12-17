import { MAJORS } from './data.js';
import { formById, sections } from './forms.js';
import { getPhoto } from './photos.js';
import { recordsOf } from './resume.js';
import { GRADES } from './roadmap.js';

/* 내 기록 → 포트폴리오 내용. PDF·워드가 같은 내용을 같은 순서로 쓴다.
   취업 자료에서 흔히 권하는 구성:
   1) 표지  2) 프로필(학교·계열·직무, 활동 요약)  3) 활동 한눈에 보기(날짜·구분·활동명 표)
   4) 활동별 상세: 활동명 · 날짜 · 구분 · 관련 할 일, 그 아래 역할 → 과정 → 성과 → 배운 점, 사진 */

export const ymd = (iso) => {
  if (!iso) return '';
  const d = new Date(iso);
  return `${d.getFullYear()}.${String(d.getMonth() + 1).padStart(2, '0')}.${String(d.getDate()).padStart(2, '0')}`;
};

export function buildPortfolio(profile, progress, log, today = new Date()) {
  const major = MAJORS[profile.major];
  const recs = recordsOf(progress, log);
  const items = recs.map((r, i) => ({
    no: i + 1,
    title: r.note || r.t,
    date: ymd(r.at),
    grade: r.grade,
    stage: `${r.grade}학년 ${r.label}`,
    kind: r.form ? formById(r.form).label : r.tag,
    task: r.task ? r.t : '',
    secs: sections(r.body ?? ''),
    photos: (r.photos ?? []).map(getPhoto).filter(Boolean),
  }));
  const byKind = {};
  items.forEach((it) => (byKind[it.kind] = (byKind[it.kind] ?? 0) + 1));
  return {
    name: profile.name,
    school: profile.school ?? '',
    grade: GRADES.find((g) => g.value === profile.grade)?.label ?? '',
    major: major.label,
    track: major.tracks[profile.track].label,
    made: ymd(today.toISOString()),
    count: items.length,
    byGrade: progress.stages.map((s) => ({ grade: s.grade, label: s.label, n: items.filter((it) => it.grade === s.grade).length })),
    byKind: Object.entries(byKind).sort((a, b) => b[1] - a[1]),
    items,
  };
}

export const fileName = (pf, ext) => `${pf.name || '감자'}_포트폴리오_${pf.made.replaceAll('.', '')}.${ext}`;
