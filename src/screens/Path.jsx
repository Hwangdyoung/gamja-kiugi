import { useCallback, useState } from 'react';
import { createPortal } from 'react-dom';
import { CheckIcon, ChevronIcon, FlagIcon, XIcon } from '../components/Icons.jsx';
import Mascot, { GROW_LABELS } from '../components/Mascot.jsx';
import PageHead from '../components/PageHead.jsx';
import PageTurn from '../components/PageTurn.jsx';
import { sections } from '../lib/forms.js';
import { ddayLabel } from '../lib/opportunities.js';
import { MAJORS } from '../lib/data.js';
import { recordsOf } from '../lib/resume.js';
import { extrasOf } from '../lib/roadmap.js';
import { getPhoto } from '../lib/photos.js';

// 본문 미리보기: '■ 맡은 일' 같은 칸 이름 줄은 빼고 쓴 글만
const plain = (body) =>
  body
    .split('\n')
    .filter((l) => l.trim() && !l.trim().startsWith('■'))
    .join(' ');

const fmt = (iso) => {
  if (!iso) return '';
  const d = new Date(iso);
  return `${d.getFullYear()}.${d.getMonth() + 1}.${d.getDate()}`;
};

/* 기록에 붙인 사진 줄 (작은 썸네일) */
export function PhotoStrip({ ids = [], size = 'sm' }) {
  if (!ids.length) return null;
  return (
    <span className={`photo-strip ${size}`}>
      {ids.map((id) => {
        const src = getPhoto(id);
        return src ? <img key={id} src={src} alt="" /> : null;
      })}
    </span>
  );
}

/* 할 일 한 줄: 누르면 설명·관련 기회·기록이 펼쳐진다. 끝내면 메모장처럼 따로 펼쳐 기록을 남긴다 */
function Task({ task, entry, extras = [], opps, today, open, onToggle, onWrite, onAdd, onClear, onOpen }) {
  const done = !!entry;
  return (
    <li className={`task${done ? ' done' : ''}${open ? ' open' : ''}`}>
      <button type="button" className="task-row" aria-expanded={open} onClick={onToggle}>
        <span className="step-dot" aria-hidden="true">
          {done ? <CheckIcon /> : null}
        </span>
        <span className="task-title">
          <small>
            {task.tag}
            {task.own && <span className="own"> · 내 직무</span>}
          </small>
          <b>{task.t}</b>
        </span>
        {opps.length > 0 && !open && <span className="task-count">기회 {opps.length}</span>}
        <ChevronIcon size={16} />
      </button>

      {open && (
        <div className="task-body">
          <p className="muted">{task.d}</p>

          {opps.length > 0 && (
            <ul className="step-opps">
              {opps.map((it) => (
                <li key={it.id}>
                  <button type="button" onClick={() => onOpen(it.id)}>
                    <span>{it.title}</span>
                    <span className="dday">{ddayLabel(it, today)}</span>
                    <ChevronIcon size={16} />
                  </button>
                </li>
              ))}
            </ul>
          )}
          {task.own && opps.length === 0 && <p className="step-empty">이 할 일에 맞는 기회를 조사하고 있어요.</p>}

          {done ? (
            <div className="record">
              <button type="button" className="record-open" onClick={() => onWrite(task.id)}>
                <span className="record-head">
                  <b>내 기록</b>
                  {entry.at && <small>{fmt(entry.at)}</small>}
                </span>
                <span className="record-title">{entry.note || '기록 없이 완료했어요.'}</span>
                {entry.body && <span className="record-body">{plain(entry.body)}</span>}
                <PhotoStrip ids={entry.photos} />
              </button>
              <span className="record-actions">
                <button type="button" className="link" onClick={() => onWrite(task.id)}>
                  수정하기
                </button>
                <button type="button" className="link" onClick={() => onClear(task.id)}>
                  기록 삭제
                </button>
              </span>
              {/* 같은 할 일로 한 활동이 여럿이면 기록을 더 붙인다 */}
              {extras.length > 0 && (
                <ul className="record-more">
                  {extras.map((x) => (
                    <li key={x.key}>
                      <button type="button" onClick={() => onWrite(x.key)}>
                        <span>{x.note || '기록 없이 완료'}</span>
                        {x.at && <small>{fmt(x.at)}</small>}
                        <ChevronIcon size={14} />
                      </button>
                    </li>
                  ))}
                </ul>
              )}
              <button type="button" className="btn outline sm record-add" onClick={onAdd}>
                + 기록 추가
              </button>
            </div>
          ) : (
            <button type="button" className="btn outline sm" onClick={() => onWrite(task.id)}>
              완료 · 기록 작성
            </button>
          )}
        </div>
      )}
    </li>
  );
}

/* 내 기록 (11/26 → 12/1): 스프링 공책 한 권. 왼쪽 스프링, 오른쪽 학년 색인 탭.
   한 장에 한 학년만 적혀 있고, 색인 탭을 누르면 그 학년 장으로 넘어간다.
   - 아래 학년 → 윗 학년: 지금 장이 스프링(왼쪽)을 축으로 넘어가며 다음 장이 드러난다
   - 윗 학년 → 아래 학년: 넘겼던 장이 스프링 뒤에서 다시 넘어와 덮는다
   맨 위에는 지금 내 감자 스티커와, 기록을 더 남기면 될 다음 모습이 연필 밑그림으로 붙어 있다.
   아래 버튼으로 이력서 초안 복사 */
const RINGS = 7;
const reduceMotion = () => typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
const SHOW = 3; // 한 장에 보이는 기록 줄 수. 넘치면 두 줄 + '외 N개 · 전체 보기'
function Records({ profile, progress, log, mood, outfit, onCopyResume, onGo, onWrite, onAdd, onClear, onToast }) {
  const recs = recordsOf(progress, log);
  const [view, setView] = useState(null); // 자세히 보는 기록 id
  const [all, setAll] = useState(null); // 전체 목록을 펼친 학년
  const [askDel, setAskDel] = useState(false);
  const [exp, setExp] = useState(false); // 포트폴리오 저장 창
  const [busy, setBusy] = useState(null); // 만드는 중인 형식
  const exportAs = async (kind) => {
    setBusy(kind);
    try {
      const [{ buildPortfolio, fileName }, { saveFile }] = await Promise.all([import('../lib/portfolio.js'), import('../lib/saveFile.js')]);
      const pf = buildPortfolio(profile, progress, log);
      const blob = kind === 'pdf' ? await (await import('../lib/exportPdf.js')).makePdf(pf) : await (await import('../lib/exportDocx.js')).makeDocx(pf);
      await saveFile(blob, fileName(pf, kind));
      setExp(false);
      onToast?.(kind === 'pdf' ? 'PDF 포트폴리오를 만들었어요.' : '워드 포트폴리오를 만들었어요.');
    } catch (e) {
      // 공유 창을 그냥 닫은 경우는 실패가 아니다
      if (!/cancel/i.test(String(e?.message))) onToast?.('포트폴리오를 만들지 못했어요. 다시 시도해 주세요.');
    } finally {
      setBusy(null);
    }
  };
  const viewing = view && recs.find((r) => r.id === view);
  const phone = typeof document !== 'undefined' ? document.querySelector('.phone') : null;
  const { grow, count, records, total, stages } = progress;
  const grad = count >= total; // 할 일을 다 마치면 학사모
  const left = grow < 4 ? (grow + 1) * 3 - records : 0; // 기록 3개마다 싹 한 칸
  const open = (id) => {
    setAskDel(false);
    setView(id);
  };
  const row = (r) => (
    <li key={r.id}>
      <button type="button" className="rec-item" onClick={() => open(r.id)} aria-label={`${r.note || r.t} 자세히 보기`}>
        <span className="rec-title">{r.note || '기록 없이 완료'}</span>
        {r.at && <time>{fmt(r.at)}</time>}
        <ChevronIcon size={14} />
      </button>
    </li>
  );
  const hasAt = (i) => recs.some((r) => r.grade === stages[i].grade);
  // 처음 펼치는 장: 지금 학년에 기록이 있으면 그 장, 없으면 기록이 있는 마지막 학년, 그것도 없으면 지금 학년
  const [page, setPage] = useState(() => {
    if (hasAt(progress.current)) return progress.current;
    const last = stages.map((_, i) => i).filter(hasAt).pop();
    return last ?? progress.current;
  });
  const [flip, setFlip] = useState(null); // { from, to, dir: 'next' | 'prev' }
  const turnTo = (i) => {
    if (i === page || flip) return;
    if (reduceMotion()) return setPage(i);
    setFlip({ from: page, to: i, dir: i > page ? 'next' : 'prev' });
    setPage(i);
  };
  const flipDone = useCallback(() => setFlip(null), []);

  const sheet = (i) => {
    const s = stages[i];
    const mine = recs.filter((r) => r.grade === s.grade);
    return (
      <div className="rec-page">
        <header className="rec-head">
          <h3>
            감자 기록장 <em>{records}개</em>
          </h3>
          <div className="rec-stickers">
            <span className="rec-sticker">
              <Mascot mood={mood} size={88} grow={grow} outfit={outfit} grad={grad} />
            </span>
            {grow < 4 && (
              <span className="rec-ghost" aria-hidden="true">
                <Mascot mood="happy" size={58} grow={grow + 1} />
              </span>
            )}
          </div>
          <p className="rec-hint">
            {grad ? (
              <>
                할 일을 다 마쳐서 <b>학사모</b>를 받았어요. 이제 이력서 초안을 복사해 보세요.
              </>
            ) : grow < 4 ? (
              <>
                {left}개 더 남기면 <b>{GROW_LABELS[grow + 1]}</b>
              </>
            ) : (
              <>
                <b>{GROW_LABELS[4]}</b>까지 다 컸어요
              </>
            )}
          </p>
        </header>

        <div className="rec-lines">
          <section className={`rec-grade g${s.grade}`}>
            <div className="rec-grade-head">
              <h4>
                {s.grade}학년 <span>{s.label}</span>
              </h4>
              {/* 로드맵 할 일 말고 한 활동(동아리·알바·대외활동 등)도 그 학년 장에 적는다 */}
              <button type="button" className="rec-add" onClick={() => onAdd({ grade: s.grade })}>
                + 활동 추가하기
              </button>
            </div>
            {mine.length ? (
              <ul>
                {/* 장 크기는 고정(처음의 아담한 크기): 기록 하나는 한 줄(제목 · 날짜 ›), 누르면 자세히 펼친다 */}
                {(mine.length > SHOW ? mine.slice(0, SHOW - 1) : mine).map(row)}
                {mine.length > SHOW && (
                  <li>
                    <button type="button" className="rec-item rec-all" onClick={() => setAll(s.grade)}>
                      <span className="rec-title">외 {mine.length - (SHOW - 1)}개 · 전체 보기</span>
                      <ChevronIcon size={14} />
                    </button>
                  </li>
                )}
              </ul>
            ) : (
              <div className="rec-empty">
                <p>{records ? '이 학년 장은 아직 비어 있어요.' : '아직 첫 줄을 기다리는 중이에요.'}</p>
                <p className="muted small">할 일을 끝내고 기록을 남기면 여기에 모여요. 4학년 때 이력서 재료가 돼요.</p>
                <button type="button" className="btn outline sm" onClick={() => onGo(i)}>
                  {s.grade}학년 할 일 보기
                </button>
              </div>
            )}
          </section>
        </div>
      </div>
    );
  };

  return (
    <div className="records">
      <div className="rec-book">
        <span className="rec-rings" aria-hidden="true">
          {Array.from({ length: RINGS }, (_, i) => (
            <i key={i} />
          ))}
        </span>
        <nav className="rec-tabs" role="tablist" aria-label="학년 색인">
          {stages.map((s, i) => (
            <button
              key={s.grade}
              type="button"
              role="tab"
              aria-selected={page === i}
              className={`rec-tab g${s.grade}${hasAt(i) ? ' has' : ''}`}
              onClick={() => turnTo(i)}
              aria-label={`${s.grade}학년 장${hasAt(i) ? '' : ' (기록 없음)'}`}
            >
              {s.grade}
            </button>
          ))}
        </nav>
        <div className="rec-sheets">
          {/* 넘기는 동안: 다음 장으로 갈 땐 새 장이 밑에 깔리고 옛 장이 위에서 넘어간다.
              앞 장으로 갈 땐 옛 장이 밑에 남고 앞 장이 스프링 너머에서 넘어와 덮는다 */}
          {flip ? (
            <PageTurn key={`${flip.from}-${flip.to}`} dir={flip.dir} under={sheet(flip.dir === 'next' ? flip.to : flip.from)} onDone={flipDone}>
              {sheet(flip.dir === 'next' ? flip.from : flip.to)}
            </PageTurn>
          ) : (
            sheet(page)
          )}
        </div>
      </div>
      {recs.length > 0 && (
        <>
          <button type="button" className="btn primary block" onClick={onCopyResume}>
            이력서 초안으로 복사
          </button>
          <button type="button" className="btn outline block" onClick={() => setExp(true)}>
            포트폴리오 저장 (PDF · 워드)
          </button>
          <p className="fine">학년·할 일 순서로 정리한 글이 복사돼요. 지원하는 곳에 맞게 다듬어 쓰세요.</p>
        </>
      )}

      {exp &&
        phone &&
        createPortal(
          <div className="f-sheet-wrap">
            <button type="button" className="f-dim" aria-label="저장 창 닫기" onClick={() => !busy && setExp(false)} />
            <div className="f-sheet rec-detail" role="dialog" aria-modal="true" aria-label="포트폴리오 저장">
              <div className="f-head">
                <b>포트폴리오 저장</b>
                <button type="button" className="icon-btn" aria-label="닫기" disabled={!!busy} onClick={() => setExp(false)}>
                  <XIcon size={20} />
                </button>
              </div>
              <p className="pf-lead">
                내 기록 {recs.length}개를 표지 · 프로필 · 활동 한눈에 보기 · 활동별 상세(역할 · 과정 · 성과 · 배운 점 · 사진) 순서로 정리해요.
              </p>
              <div className="pf-opts">
                <button type="button" className="pf-opt" disabled={!!busy} onClick={() => exportAs('pdf')}>
                  <b>PDF</b>
                  <small>{busy === 'pdf' ? '만드는 중…' : '보기 좋게 고정된 파일. 바로 제출할 때'}</small>
                </button>
                <button type="button" className="pf-opt" disabled={!!busy} onClick={() => exportAs('docx')}>
                  <b>워드 (.docx)</b>
                  <small>{busy === 'docx' ? '만드는 중…' : '글자를 고칠 수 있는 파일. 다듬어 쓸 때'}</small>
                </button>
              </div>
            </div>
          </div>,
          phone,
        )}

      {all &&
        !viewing &&
        phone &&
        createPortal(
          <div className="f-sheet-wrap">
            <button type="button" className="f-dim" aria-label="목록 닫기" onClick={() => setAll(null)} />
            <div className="f-sheet rec-detail" role="dialog" aria-modal="true" aria-label={`${all}학년 기록 전체`}>
              <div className="f-head">
                <b>
                  {all}학년 기록 <em className="rec-all-n">{recs.filter((r) => r.grade === all).length}개</em>
                </b>
                <button type="button" className="icon-btn" aria-label="닫기" onClick={() => setAll(null)}>
                  <XIcon size={20} />
                </button>
              </div>
              <ul className="rec-all-list">
                {recs
                  .filter((r) => r.grade === all)
                  .map((r) => (
                    <li key={r.id}>
                      <button type="button" onClick={() => open(r.id)}>
                        <small>
                          {r.tag}
                          {r.task && ` · ${r.t}`}
                        </small>
                        <b>{r.note || '기록 없이 완료'}</b>
                        {r.at && <time>{fmt(r.at)}</time>}
                        <ChevronIcon size={16} />
                      </button>
                    </li>
                  ))}
              </ul>
              <button
                type="button"
                className="btn outline block"
                onClick={() => {
                  setAll(null);
                  onAdd({ grade: all });
                }}
              >
                + 활동 추가하기
              </button>
            </div>
          </div>,
          phone,
        )}

      {viewing &&
        phone &&
        createPortal(
          <div className="f-sheet-wrap">
            <button type="button" className="f-dim" aria-label="기록 닫기" onClick={() => setView(null)} />
            <div className="f-sheet rec-detail" role="dialog" aria-modal="true" aria-label="기록 자세히">
              <div className="f-head">
                <small>
                  {viewing.grade}학년 · {viewing.tag}
                  {viewing.task && ` · ${viewing.t}`}
                </small>
                <button type="button" className="icon-btn" aria-label="닫기" onClick={() => setView(null)}>
                  <XIcon size={20} />
                </button>
              </div>
              <div className="rd-note">
                <b>{viewing.note || '기록 없이 완료'}</b>
                {viewing.at && <time>{fmt(viewing.at)}</time>}
              </div>
              {viewing.body ? (
                <ol className="re-secs">
                  {sections(viewing.body).map((x, i) => (
                    <li key={`${i}-${x.key}`} className="re-box">
                      {x.key && (
                        <span className="rd-label">
                          <span className="re-num">{i + 1}</span>
                          <b>{x.key}</b>
                        </span>
                      )}
                      <p>{x.text}</p>
                    </li>
                  ))}
                </ol>
              ) : (
                <p className="muted">남긴 글이 없어요.</p>
              )}
              <div className="rd-note">
                <PhotoStrip ids={viewing.photos} size="lg" />
              </div>
              <div className="rd-actions">
                {askDel ? (
                  <>
                    <span>이 기록을 삭제할까요?</span>
                    <button
                      type="button"
                      className="link danger-link"
                      onClick={() => {
                        onClear(viewing.id);
                        setView(null);
                      }}
                    >
                      삭제
                    </button>
                    <button type="button" className="link" onClick={() => setAskDel(false)}>
                      취소
                    </button>
                  </>
                ) : (
                  <button type="button" className="link danger-link" onClick={() => setAskDel(true)}>
                    기록 삭제
                  </button>
                )}
              </div>
              <button
                type="button"
                className="btn primary block"
                onClick={() => {
                  setView(null);
                  setAll(null);
                  onWrite(viewing.id);
                }}
              >
                수정하기
              </button>
            </div>
          </div>,
          phone,
        )}
    </div>
  );
}

/* 로드맵 지도: 감자 밭 사이로 구불구불한 흙길. 1학년 → 4학년 → 지원서 깃발.
   길 구간은 그 학년 할 일을 한 만큼 초록으로 칠해지고, 감자는 지금 학년 정류장에 서 있다.
   좌표는 340×380 그림 기준(위에 OY만큼 여유). 정류장은 누를 수 있는 버튼(HTML)으로 그림 위에 얹는다 */
const MAP_W = 340;
const MAP_H = 404;
const OY = 24; // 맨 위 정류장 위에 감자가 설 자리
const STOPS = [
  [64, 60],
  [276, 140],
  [64, 220],
  [276, 300],
];
const GOAL = [150, 352];
const SEGS = [
  'M64 60 C 190 60, 276 74, 276 140',
  'M276 140 C 276 204, 64 156, 64 220',
  'M64 220 C 64 284, 276 236, 276 300',
  'M276 300 C 276 344, 210 352, 150 352',
];
const pos = ([x, y]) => ({ left: `${(x / MAP_W) * 100}%`, top: `${((y + OY) / MAP_H) * 100}%` });

function RoadMap({ progress, mood, picked, onPick }) {
  return (
    <div className="rmap">
      <svg viewBox={`0 0 ${MAP_W} ${MAP_H}`} aria-hidden="true">
        <g transform={`translate(0 ${OY})`}>
        {/* 밭고랑 */}
        <g className="rmap-rows">
          <path d="M-10 108 C 90 96, 190 104, 350 92" />
          <path d="M-10 186 C 110 178, 230 190, 350 176" />
          <path d="M-10 268 C 100 258, 220 270, 350 258" />
        </g>
        <path className="rmap-road" d={SEGS.join(' ')} />
        <path className="rmap-lane" d={SEGS.join(' ')} />
        {SEGS.map((d, i) => {
          const s = progress.stages[i];
          const frac = s.tasks.filter(progress.isDone).length / s.tasks.length;
          return <path key={i} className="rmap-done" d={d} pathLength="1" strokeDasharray={`${frac} 1`} />;
        })}
        </g>
      </svg>

      {progress.stages.map((s, i) => {
        const n = s.tasks.filter(progress.isDone).length;
        const full = n === s.tasks.length;
        const now = i === progress.current;
        const right = STOPS[i][0] < MAP_W / 2;
        const state = full ? 'done' : now ? 'now' : i < progress.current ? 'past' : 'next';
        return (
          <button
            key={s.grade}
            type="button"
            className={`rmap-stop ${state}${picked === i ? ' picked' : ''} ${right ? 'label-right' : 'label-left'}`}
            style={pos(STOPS[i])}
            aria-pressed={picked === i}
            aria-label={`${s.grade}학년 ${s.label}, ${n}/${s.tasks.length}${now ? ', 지금 학년' : ''}`}
            onClick={() => onPick(i)}
          >
            <span className="rmap-dot">{full ? <CheckIcon size={18} /> : s.grade}</span>
            <span className="rmap-label">
              <small>{s.grade}학년</small>
              <b>{s.label}</b>
              <span className="rm-meter">
                {s.tasks.map((t) => (
                  <i key={t.id} className={progress.isDone(t) ? 'on' : ''} />
                ))}
              </span>
            </span>
          </button>
        );
      })}

      <span className="rmap-potato" style={pos(STOPS[progress.current])} aria-hidden="true">
        <Mascot mood={mood} size={48} grow={progress.grow} grad={progress.count >= progress.total} />
      </span>

      <span className={`rmap-goal${progress.count >= progress.total ? ' done' : ''}`} style={pos(GOAL)}>
        <span className="rmap-flag">
          <FlagIcon size={16} />
        </span>
        <b>지원서 쓰기</b>
      </span>
    </div>
  );
}

/* 내 로드맵: 위는 길 지도(어디까지 왔는지 한눈에), 아래는 고른 학년의 할 일. 탭으로 로드맵 / 내 기록 */
export default function Path({ profile, mood = 'happy', progress, log, items, today, onWrite, onAddRecord, onClear, onToast, onOpen, onCopyResume, startView = null, outfit = null }) {
  const track = MAJORS[profile.major].tracks[profile.track];
  const [view, setView] = useState(startView === 'rec' ? 'rec' : 'map');
  const [picked, setPicked] = useState(typeof startView === 'number' ? startView : progress.current);
  const [openId, setOpenId] = useState(progress.next?.task.id ?? null);
  const go = (i) => {
    setView('map');
    setPicked(i);
  };
  const s = progress.stages[picked];
  const n = s.tasks.filter(progress.isDone).length;
  const extras = extrasOf(log, progress.stages);

  return (
    <div className="screen path">
      <PageHead
        title="학년마다 할 일, 하나씩."
        lead={`${MAJORS[profile.major].label} · ${track.label}. 끝낸 일을 기록해 두면 이력서·포트폴리오 재료가 돼요.`}
      />

      <div className="seg" role="tablist" aria-label="로드맵 보기">
        <button type="button" role="tab" aria-selected={view === 'map'} onClick={() => setView('map')}>
          로드맵
          <small>
            {progress.count}/{progress.total}
          </small>
        </button>
        <button type="button" role="tab" aria-selected={view === 'rec'} onClick={() => setView('rec')}>
          내 기록
          <small>{progress.records}</small>
        </button>
      </div>

      {view === 'rec' ? (
        <Records profile={profile} onToast={onToast} progress={progress} log={log} mood={mood} outfit={outfit} onCopyResume={onCopyResume} onGo={go} onWrite={onWrite} onAdd={onAddRecord} onClear={onClear} />
      ) : (
        <>
          <RoadMap progress={progress} mood={mood} picked={picked} onPick={setPicked} />

          <section className={`rm-panel card${picked === progress.current ? ' now' : ''}`} aria-label={`${s.grade}학년 ${s.label} 할 일`}>
            <div className="rm-panel-head">
              <h2>
                <small>{s.grade}학년</small> {s.label}
              </h2>
              {picked === progress.current && <span className="badge">지금</span>}
              <span className="rm-meter">
                {s.tasks.map((t) => (
                  <i key={t.id} className={progress.isDone(t) ? 'on' : ''} />
                ))}
                <em>
                  {n}/{s.tasks.length}
                </em>
              </span>
            </div>
            <p className="rm-goal">{picked < progress.current && n < s.tasks.length ? '지나간 학년이지만 지금 해도 늦지 않아요.' : s.goal}</p>
            <ol className="tasks">
              {s.tasks.map((t) => (
                <Task
                  key={t.id}
                  task={t}
                  entry={log[t.id]}
                  extras={extras.filter((x) => x.task === t.id)}
                  onAdd={() => onAddRecord({ task: t.id, grade: s.grade })}
                  opps={t.own ? items.filter((it) => it.step === picked) : []}
                  today={today}
                  open={openId === t.id}
                  onToggle={() => setOpenId((o) => (o === t.id ? null : t.id))}
                  onWrite={onWrite}
                  onClear={onClear}
                  onOpen={onOpen}
                />
              ))}
            </ol>
            {s.grade === 4 && <p className="fine">4학년 할 일까지 다 해도 합격이 정해지는 건 아니에요. 대신 지원서에 쓸 이야기가 {progress.total}줄 생겨요.</p>}
          </section>
        </>
      )}
    </div>
  );
}
