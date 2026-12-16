import { Fragment, useEffect, useRef, useState } from 'react';
import { MAJORS } from '../lib/data.js';
import { GRADES } from '../lib/roadmap.js';

/* 시작 설정: 이름 · 학교 · 학년 · 계열 · 관심 직무 (기획안 5장)
   - 학교: 재학생 전용 프로그램(현장실습학기제, 학부연구생 등)을 내 학교 것만 보여 주려고 묻는다
   - 학년: 로드맵에서 "지금 할 일"을 고르려고 묻는다
   - 학교마다 학과 이름이 달라서 학과 대신 계열(12개)을 고른다.
   시작 화면과 설정 시트가 같이 쓴다. 계열·직무를 바꿔도 남긴 기록은 지우지 않는다.
   stepped(시작 화면): 학교 → 학년 → 계열 → 관심 직무 → 이름 순으로 하나씩 묻는다.
   앞 칸을 채우면 새 질문이 맨 위에 천천히 올라오고, 답한 칸은 아래로 밀려 내려간다.
   답한 칸은 그대로 남아 있어서 고칠 수 있다. */
export const SCHOOLS = ['강원대학교', '한림대학교', '춘천교육대학교', '한림성심대학교', '송곡대학교', '기타'];

const STEP_ORDER = ['school', 'grade', 'major', 'track', 'name'];
const SETTINGS_ORDER = ['name', 'school', 'grade', 'major', 'track'];

export default function ProfileForm({ profile, submitLabel, onNameDraft, onSubmit, stepped = false, onStep }) {
  const [name, setName] = useState(profile?.name ?? '');
  const [school, setSchool] = useState(profile?.school ?? '');
  const [grade, setGrade] = useState(profile?.grade ?? 0);
  const [major, setMajor] = useState(profile?.major ?? '');
  const [track, setTrack] = useState(profile?.track ?? null);
  const [err, setErr] = useState('');

  // 몇 번째 칸까지 열렸는지 (한 번 열린 칸은 계열을 바꿔 직무가 비어도 닫지 않는다)
  const filled = { school: !!school, grade: !!grade, major: !!major, track: !!track, name: !!name.trim() };
  const firstEmpty = STEP_ORDER.findIndex((k) => !filled[k]);
  const want = firstEmpty === -1 ? STEP_ORDER.length - 1 : firstEmpty;
  const [reached, setReached] = useState(0);
  const [entering, setEntering] = useState(null);
  const shown = stepped ? Math.max(reached, want) : STEP_ORDER.length - 1;
  const fieldRefs = useRef({});
  const lastShown = useRef(0);
  useEffect(() => {
    if (!stepped || shown <= lastShown.current) return;
    lastShown.current = shown;
    setReached(shown);
    setEntering(STEP_ORDER[shown]);
    onStep?.(STEP_ORDER[shown]);
    // 새 질문(맨 위)으로 눈과 커서를 옮긴다
    const el = fieldRefs.current[STEP_ORDER[shown]];
    const t = setTimeout(() => {
      el?.closest?.('.form')?.scrollIntoView?.({ behavior: 'smooth', block: 'start' });
      el?.querySelector?.('input[type="text"], select')?.focus?.({ preventScroll: true });
    }, 350);
    return () => clearTimeout(t);
  }, [stepped, shown, onStep]);
  useEffect(() => {
    if (stepped) onStep?.(STEP_ORDER[0]);
    // 처음 한 번만
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const isOpen = (k) => !stepped || STEP_ORDER.indexOf(k) <= shown;
  const fieldProps = (k) => ({
    ref: (el) => {
      fieldRefs.current[k] = el;
    },
    className: 'field',
  });

  const submit = (e) => {
    e.preventDefault();
    const v = name.trim();
    const missing = {
      name: '이름을 입력해 주세요.',
      school: '학교를 선택해 주세요.',
      grade: '학년을 선택해 주세요.',
      major: '계열을 선택해 주세요.',
      track: '관심 직무를 선택해 주세요.',
    };
    const empty = (stepped ? STEP_ORDER : SETTINGS_ORDER).find((k) => !filled[k]);
    if (empty) return setErr(missing[empty]);
    onSubmit({ name: v, school, grade, major, track });
  };

  const FIELDS = {
    name: (
      <div {...fieldProps('name')}>
        <label htmlFor="name">이름</label>
        <input
          id="name"
          className="input"
          type="text"
          maxLength={8}
          placeholder="감자가 부를 이름"
          value={name}
          onChange={(e) => {
            setName(e.target.value);
            setErr('');
            onNameDraft?.(e.target.value.trim());
          }}
        />
      </div>
    ),
    school: (
      <div {...fieldProps('school')}>
        <label htmlFor="school">학교</label>
        <select
          id="school"
          className="input"
          value={school}
          onChange={(e) => {
            setSchool(e.target.value);
            setErr('');
          }}
        >
          <option value="">학교 선택</option>
          {SCHOOLS.map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </select>
        <p className="field-hint">학교마다 재학생만 할 수 있는 프로그램이 있어서, 우리 학교 것만 골라 보여 드려요.</p>
      </div>
    ),
    grade: (
      <div {...fieldProps('grade')}>
        <label htmlFor="grade">학년</label>
        <select
          id="grade"
          className="input"
          value={grade}
          onChange={(e) => {
            setGrade(+e.target.value);
            setErr('');
          }}
        >
          <option value={0}>학년 선택</option>
          {GRADES.map((g) => (
            <option key={g.value} value={g.value}>
              {g.label}
            </option>
          ))}
        </select>
        <p className="field-hint">지금 학년에 맞는 할 일부터 보여 드려요.</p>
      </div>
    ),
    major: (
      <div {...fieldProps('major')}>
        <label htmlFor="major">계열</label>
        <select
          id="major"
          className="input"
          value={major}
          onChange={(e) => {
            setMajor(e.target.value);
            setTrack(null);
            setErr('');
          }}
        >
          <option value="">계열 선택</option>
          {Object.entries(MAJORS).map(([k, m]) => (
            <option key={k} value={k}>
              {m.label}
            </option>
          ))}
        </select>
        {major && <p className="field-hint">{MAJORS[major].sub}</p>}
      </div>
    ),
    track: (
      <fieldset {...fieldProps('track')}>
        <legend>관심 직무</legend>
        {major ? (
          <div className="choices two">
            {Object.entries(MAJORS[major].tracks).map(([k, t]) => (
              <label key={k} className="choice">
                <input
                  type="radio"
                  name="track"
                  value={k}
                  checked={track === k}
                  onChange={() => {
                    setTrack(k);
                    setErr('');
                  }}
                />
                <span>
                  <b>{t.label}</b>
                </span>
              </label>
            ))}
          </div>
        ) : (
          <p className="hint">계열을 먼저 골라 주세요.</p>
        )}
      </fieldset>
    ),
  };

  return (
    <form className={stepped ? 'form stepped' : 'form'} autoComplete="off" noValidate onSubmit={submit}>
      {stepped
        ? STEP_ORDER.slice(0, shown + 1)
            .reverse()
            .map((k) => (
              <div
                key={k}
                className={[
                  'step-slot',
                  k === STEP_ORDER[shown] ? 'current' : 'answered',
                  k === entering && STEP_ORDER.indexOf(k) > 0 ? 'enter' : '',
                ].join(' ')}
                onAnimationEnd={(e) => {
                  // 안쪽 칸이 다 떠오른 뒤에 펼침 표시를 지운다 (중간에 지우면 툭 튄다)
                  if (e.target.classList?.contains('step-inner')) setEntering(null);
                }}
              >
                <div className="step-inner">{FIELDS[k]}</div>
              </div>
            ))
        : SETTINGS_ORDER.map((k) => <Fragment key={k}>{FIELDS[k]}</Fragment>)}

      {err && (
        <p className="error" role="alert">
          {err}
        </p>
      )}
      {isOpen('name') && (
        <button className={stepped ? 'btn primary block step-cta' : 'btn primary block'} type="submit">
          {submitLabel}
        </button>
      )}
    </form>
  );
}
