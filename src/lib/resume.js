import { extrasOf } from './roadmap.js';
import { MAJORS } from './data.js';

const ym = (iso) => {
  if (!iso) return '';
  const d = new Date(iso);
  return `${d.getFullYear()}.${d.getMonth() + 1}`;
};

/* 남긴 기록 목록 (학년 순서). [{ grade, label, tag, t, note, at }] */
export function recordsOf(progress, log) {
  const extras = extrasOf(log, progress.stages);
  const pick = (key, r, s, t) => ({ id: key, task: t?.id ?? null, grade: s.grade, label: s.label, tag: t ? t.tag : '다른 활동', t: t ? t.t : '로드맵 밖 활동', own: !!t?.own, note: r.note, body: r.body, form: r.form, photos: r.photos, at: r.at });
  // 학년마다: 할 일 순서대로 (할 일 기록 → 그 할 일에 더 남긴 기록), 맨 뒤에 다른 활동
  return progress.stages.flatMap((s) => [
    ...s.tasks.filter((t) => log[t.id]).flatMap((t) => [pick(t.id, log[t.id], s, t), ...extras.filter((x) => x.task === t.id).map((x) => pick(x.key, x, s, t))]),
    ...extras.filter((x) => !x.task && x.grade === s.grade).map((x) => pick(x.key, x, s, null)),
  ]);
}

/* 이력서·자기소개서에 붙일 초안. 기록이 재료라 기록에 없는 말은 지어내지 않는다 */
export function resumeText(profile, progress, log) {
  const recs = recordsOf(progress, log);
  const major = MAJORS[profile.major];
  const head = `[경험 정리] ${profile.name} · ${profile.school ?? ''} · ${major.label} / ${major.tracks[profile.track].label}`;
  if (!recs.length) return `${head}\n\n아직 남긴 기록이 없어요.`;
  const lines = [head, ''];
  progress.stages.forEach((s) => {
    const mine = recs.filter((r) => r.grade === s.grade);
    if (!mine.length) return;
    lines.push(`■ ${s.grade}학년 · ${s.label}`);
    mine.forEach((r) => {
      lines.push(`- (${r.tag}) ${r.t}: ${r.note || '완료'}${r.at ? ` (${ym(r.at)})` : ''}`);
      if (r.body) r.body.split('\n').forEach((l) => l.trim() && lines.push(`    ${l.trim()}`));
    });
    lines.push('');
  });
  lines.push('※ 감자 키우기에서 남긴 기록이에요. 지원하는 곳에 맞게 문장을 다듬어 쓰세요.');
  return lines.join('\n');
}
