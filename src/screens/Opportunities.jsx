import { useState } from 'react';
import OpportunityCard from '../components/OpportunityCard.jsx';
import { createPortal } from 'react-dom';
import { CheckIcon, FilterIcon, SearchIcon, XIcon } from '../components/Icons.jsx';
import PageHead from '../components/PageHead.jsx';
import { GROUPS, TYPES } from '../lib/data.js';
import { daysLeft, opensIn } from '../lib/opportunities.js';

const MODES = [
  { id: null, label: '전체' },
  { id: 'exp', label: '경험 쌓기' },
  { id: 'job', label: '일 경험·채용' },
];

/* 목록을 상황별로 나눈다: 마감 임박 → 모집 중 → 곧 열려요(정기) → 수시·정기 */
function sections(list, today) {
  const urgent = [];
  const open = [];
  const soon = [];
  const rest = [];
  list.forEach((it) => {
    const left = daysLeft(it, today);
    if (left !== null) (left <= 7 ? urgent : open).push(it);
    else if (opensIn(it, today) !== null) soon.push(it);
    else rest.push(it);
  });
  soon.sort((a, b) => opensIn(a, today) - opensIn(b, today));
  return [
    { id: 'urgent', title: '마감 임박', sub: '7일 안에 마감해요', items: urgent },
    { id: 'open', title: '지금 모집 중', items: open },
    { id: 'soon', title: '곧 열려요', sub: '이번 달·다음 달에 모집이 열리는 정기 프로그램', items: soon },
    { id: 'rest', title: '수시·정기 모집', sub: '공고가 수시로 뜨거나 다음 모집을 기다리는 중', items: rest },
  ].filter((s) => s.items.length);
}

/* 기회: 검색 · 분류(경험/일) · 유형 칩 · 온라인/우리 학교 · 상황별 묶음 */
export default function Opportunities({ items, pastItems = [], hiddenCount, today, q, onQuery, type, onType, mode, onMode, saved, onOpen, onSave }) {
  const [online, setOnline] = useState(false);
  const [ours, setOurs] = useState(false);
  const [savedOnly, setSavedOnly] = useState(false);
  const [draft, setDraft] = useState(null); // 필터 창이 열려 있으면 그 안에서 고르는 중인 값
  const query = q.trim().toLowerCase();
  const hasOurs = items.some((it) => it.ours);
  const savedCount = items.filter((it) => saved[it.id]).length;

  const keepBy = (f) => (it) => {
    if (f.savedOnly && !saved[it.id]) return false;
    if ((f.mode === 'exp' || f.mode === 'job') && !GROUPS[f.mode].includes(it.type)) return false;
    if (f.type.length && !f.type.includes(it.type)) return false;
    if (f.online && !it.online) return false;
    if (f.ours && !it.ours) return false;
    if (query && !`${it.title} ${it.org} ${it.type} ${it.target}${it.online ? ' 온라인' : ''}`.toLowerCase().includes(query)) return false;
    return true;
  };
  const now = { mode, type, online, ours, savedOnly };
  const keep = keepBy(now);
  const list = items.filter(keep);
  const past = pastItems.filter(keep);
  const groups = sections(list, today);
  const filtered = query || type.length || mode || online || ours || savedOnly;
  // 지금 걸린 조건들 (필터 버튼 옆 태그, × 누르면 하나씩 뺀다)
  const tags = [
    mode && { k: 'mode', label: MODES.find((m) => m.id === mode)?.label, off: () => onMode(null) },
    ...type.map((t) => ({ k: `t-${t}`, label: t, off: () => onType(type.filter((x) => x !== t)) })),
    online && { k: 'online', label: '온라인', off: () => setOnline(false) },
    ours && { k: 'ours', label: '우리 학교', off: () => setOurs(false) },
    savedOnly && { k: 'saved', label: '스크랩한 것', off: () => setSavedOnly(false) },
  ].filter(Boolean);
  const dTypes = draft && (draft.mode ? GROUPS[draft.mode] : TYPES);
  const apply = () => {
    onMode(draft.mode);
    onType(draft.type);
    setOnline(draft.online);
    setOurs(draft.ours);
    setSavedOnly(draft.savedOnly);
    setDraft(null);
  };
  const phone = typeof document !== 'undefined' ? document.querySelector('.phone') : null;

  return (
    <div className="screen">
      <PageHead title="할 게 없다며? 여기 있는데." lead="내 로드맵에 맞는 춘천·온라인 기회예요. 마감한 기회는 1년 동안 '지난 공고'로 남겨 둬요." />

      <div className="searchbar">
        <SearchIcon size={18} />
        <input type="search" placeholder="기회 이름, 기관 검색" aria-label="기회 검색" value={q} onChange={(e) => onQuery(e.target.value)} />
      </div>

      {/* 필터: 버튼 하나 + 지금 걸린 조건 태그. 고르는 건 아래에서 올라오는 창에서 (여러 개도 체크로) */}
      <div className="f-bar" role="group" aria-label="기회 필터">
        <button type="button" className={`f-btn f-open${tags.length ? ' on' : ''}`} onClick={() => setDraft({ ...now, type: [...type] })}>
          <FilterIcon size={16} />
          필터{tags.length > 0 && <small>{tags.length}</small>}
        </button>
        {tags.map((t) => (
          <button key={t.k} type="button" className="f-tag" aria-label={`${t.label} 해제`} onClick={t.off}>
            {t.label}
            <XIcon size={13} />
          </button>
        ))}
      </div>

      {draft &&
        phone &&
        createPortal(
          <div className="f-sheet-wrap">
            <button type="button" className="f-dim" aria-label="필터 닫기" onClick={() => setDraft(null)} />
            <div className="f-sheet" role="dialog" aria-modal="true" aria-label="필터">
              <div className="f-head">
                <b>필터</b>
                <button type="button" className="icon-btn" aria-label="닫기" onClick={() => setDraft(null)}>
                  <XIcon size={20} />
                </button>
              </div>

              <fieldset className="f-sec">
                <legend>분류</legend>
                <div className="f-opts">
                  {MODES.map((m) => (
                    <button
                      key={m.label}
                      type="button"
                      role="radio"
                      aria-checked={draft.mode === m.id}
                      className={`f-opt${draft.mode === m.id ? ' on' : ''}`}
                      // 분류를 바꾸면 그 분류에 없는 유형은 뺀다
                      onClick={() => setDraft((d) => ({ ...d, mode: m.id, type: m.id ? d.type.filter((t) => GROUPS[m.id].includes(t)) : d.type }))}
                    >
                      {m.label}
                    </button>
                  ))}
                </div>
              </fieldset>

              <fieldset className="f-sec">
                <legend>
                  유형 <small>여러 개 골라도 돼요</small>
                </legend>
                <div className="f-opts">
                  {dTypes.map((t) => {
                    const on = draft.type.includes(t);
                    return (
                      <button
                        key={t}
                        type="button"
                        role="checkbox"
                        aria-checked={on}
                        className={`f-opt${on ? ' on' : ''}`}
                        onClick={() => setDraft((d) => ({ ...d, type: on ? d.type.filter((x) => x !== t) : [...d.type, t] }))}
                      >
                        {on && <CheckIcon size={14} />}
                        {t}
                      </button>
                    );
                  })}
                </div>
              </fieldset>

              <fieldset className="f-sec">
                <legend>조건</legend>
                <div className="f-opts">
                  {[
                    ['online', '온라인'],
                    ...(hasOurs ? [['ours', '우리 학교']] : []),
                    ['savedOnly', `스크랩한 것 ${savedCount}`],
                  ].map(([k, label]) => (
                    <button
                      key={k}
                      type="button"
                      role="checkbox"
                      aria-checked={draft[k]}
                      className={`f-opt${draft[k] ? ' on' : ''}`}
                      onClick={() => setDraft((d) => ({ ...d, [k]: !d[k] }))}
                    >
                      {draft[k] && <CheckIcon size={14} />}
                      {label}
                    </button>
                  ))}
                </div>
              </fieldset>

              <div className="f-foot">
                <button type="button" className="btn outline" onClick={() => setDraft({ mode: null, type: [], online: false, ours: false, savedOnly: false })}>
                  초기화
                </button>
                <button type="button" className="btn primary" onClick={apply}>
                  {items.filter(keepBy(draft)).length}건 보기
                </button>
              </div>
            </div>
          </div>,
          phone,
        )}

      <p className="count">
        <b>{list.length}건</b>
        {query && ` · "${q.trim()}" 검색`}
        {hiddenCount > 0 && ` · 마감 1년 지난 ${hiddenCount}건은 숨겼어요`}
        {filtered && (
          <button
            type="button"
            className="link f-reset"
            onClick={() => {
              onQuery('');
              onMode(null);
              onType([]);
              setOnline(false);
              setOurs(false);
              setSavedOnly(false);
            }}
          >
            필터 초기화
          </button>
        )}
      </p>

      {groups.length ? (
        groups.map((g) => (
          <section key={g.id} className="opp-group" aria-label={g.title}>
            <div className="section-head">
              <h2>
                {g.title} <span className="muted">{g.items.length}</span>
              </h2>
            </div>
            {g.sub && <p className="muted small group-sub">{g.sub}</p>}
            {/* 마감 임박은 공고 사이트처럼 가로로 넘겨 보는 줄 */}
            <div className={g.id === 'urgent' ? 'opp-rail' : 'opp-grid'}>
              {g.items.map((it) => (
                <OpportunityCard
                  key={it.id}
                  item={it}
                  today={today}
                  saved={!!saved[it.id]}
                  onOpen={onOpen}
                  onSave={onSave}
                  rail={g.id === 'urgent'}
                />
              ))}
            </div>
          </section>
        ))
      ) : past.length ? null : (
        <div className="empty">
          <p>{savedOnly ? '스크랩한 기회가 없어요. 카드 오른쪽 책갈피를 눌러 모아 보세요.' : '조건에 맞는 기회가 없어요.'}</p>
          {filtered && (
            <button
              type="button"
              className="btn ghost sm"
              onClick={() => {
                onQuery('');
                onType([]);
                onMode(null);
                setOnline(false);
                setOurs(false);
              }}
            >
              조건 초기화
            </button>
          )}
        </div>
      )}
      {past.length > 0 && (
        <section className="opp-group opp-past" aria-label="지난 공고">
          <div className="section-head">
            <h2>
              지난 공고 <span className="muted">{past.length}</span>
            </h2>
          </div>
          <p className="muted small group-sub">지난 1년 동안 있었던 공고예요. 이런 게 있었다는 걸 알아 두고, 스크랩해 두면 다음 모집 때 놓치지 않아요.</p>
          <div className="opp-grid">
            {past.map((it) => (
              <OpportunityCard key={it.id} item={it} today={today} saved={!!saved[it.id]} onOpen={onOpen} onSave={onSave} />
            ))}
          </div>
        </section>
      )}
      <p className="disclaimer">조사한 시점 기준이에요. 지원 전에 원문 공고를 꼭 확인해 주세요.</p>
    </div>
  );
}
