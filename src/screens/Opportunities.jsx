import { useEffect, useRef, useState } from 'react';
import OpportunityCard from '../components/OpportunityCard.jsx';
import { CheckIcon, ChevronIcon, SearchIcon } from '../components/Icons.jsx';
import PageHead from '../components/PageHead.jsx';
import { GROUPS, TYPES } from '../lib/data.js';
import { daysLeft, opensIn } from '../lib/opportunities.js';

const MODES = [
  { id: null, label: '전체' },
  { id: 'exp', label: '경험 쌓기' },
  { id: 'job', label: '일 경험·채용' },
  { id: 'saved', label: '스크랩' },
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
  const [menu, setMenu] = useState(null); // 열린 고르는 칸: 'mode' | 'type'
  const [multi, setMulti] = useState(type.length > 1); // 유형 여러 개 같이 고르기
  const barRef = useRef(null);
  // 고르는 칸 밖을 누르면 닫는다
  useEffect(() => {
    if (!menu) return undefined;
    const close = (e) => !barRef.current?.contains(e.target) && setMenu(null);
    document.addEventListener('pointerdown', close);
    return () => document.removeEventListener('pointerdown', close);
  }, [menu]);
  const query = q.trim().toLowerCase();
  const types = mode === 'exp' || mode === 'job' ? GROUPS[mode] : TYPES;
  const hasOurs = items.some((it) => it.ours);
  const savedCount = items.filter((it) => saved[it.id]).length;

  const keep = (it) => {
    if (mode === 'saved' && !saved[it.id]) return false;
    if ((mode === 'exp' || mode === 'job') && !GROUPS[mode].includes(it.type)) return false;
    if (type.length && !type.includes(it.type)) return false;
    if (online && !it.online) return false;
    if (ours && !it.ours) return false;
    if (query && !`${it.title} ${it.org} ${it.type} ${it.target}${it.online ? ' 온라인' : ''}`.toLowerCase().includes(query)) return false;
    return true;
  };
  const list = items.filter(keep);
  const past = pastItems.filter(keep);
  const groups = sections(list, today);
  const filtered = query || type.length || mode || online || ours;

  return (
    <div className="screen">
      <PageHead title="할 게 없다며? 여기 있는데." lead="내 로드맵에 맞는 춘천·온라인 기회예요. 마감한 기회는 1년 동안 '지난 공고'로 남겨 둬요." />

      <div className="searchbar">
        <SearchIcon size={18} />
        <input type="search" placeholder="기회 이름, 기관 검색" aria-label="기회 검색" value={q} onChange={(e) => onQuery(e.target.value)} />
      </div>

      {/* 필터: 한 줄에 버튼만. 분류·유형은 누르면 아래로 고르는 칸이 열리고, 하나 고르면 그걸로 바뀐다 (같이 눌리지 않음) */}
      <div className="opp-filter" ref={barRef}>
        <div className="f-bar" role="group" aria-label="기회 필터">
          <button
            type="button"
            className={`f-btn f-mode${mode && mode !== 'saved' ? ' on' : ''}`}
            aria-expanded={menu === 'mode'}
            onClick={() => setMenu((m) => (m === 'mode' ? null : 'mode'))}
          >
            {mode && mode !== 'saved' ? MODES.find((m) => m.id === mode).label : '분류'}
            <ChevronIcon size={14} />
          </button>
          <button
            type="button"
            className={`f-btn f-type${type.length ? ' on' : ''}`}
            aria-expanded={menu === 'type'}
            onClick={() => setMenu((m) => (m === 'type' ? null : 'type'))}
          >
            {type.length === 1 ? type[0] : type.length ? `${type[0]} 외 ${type.length - 1}` : '유형'}
            <ChevronIcon size={14} />
          </button>
          <button type="button" className={`f-btn${online ? ' on' : ''}`} aria-pressed={online} onClick={() => setOnline((v) => !v)}>
            온라인
          </button>
          {hasOurs && (
            <button type="button" className={`f-btn${ours ? ' on' : ''}`} aria-pressed={ours} onClick={() => setOurs((v) => !v)}>
              우리 학교
            </button>
          )}
          <button
            type="button"
            className={`f-btn${mode === 'saved' ? ' on' : ''}`}
            aria-pressed={mode === 'saved'}
            onClick={() => {
              onMode(mode === 'saved' ? null : 'saved');
              setMenu(null);
            }}
          >
            스크랩 <small>{savedCount}</small>
          </button>
        </div>

        {menu && (
          <div className="f-menu" role="radiogroup" aria-label={menu === 'mode' ? '기회 분류' : '기회 유형'}>
            {(menu === 'mode' ? MODES.filter((m) => m.id !== 'saved') : [{ id: null, label: '전체' }, ...types.map((t) => ({ id: t, label: t }))]).map((o) => {
              const on = menu === 'mode' ? (mode === 'saved' ? null : mode) === o.id : o.id === null ? !type.length : multi ? type.includes(o.id) : type.length === 1 && type[0] === o.id;
              return (
                <button
                  key={o.label}
                  type="button"
                  role="radio"
                  aria-checked={on}
                  className={`f-opt${on ? ' on' : ''}`}
                  onClick={() => {
                    if (menu === 'mode') {
                      onMode(o.id);
                      onType([]);
                    } else if (multi && o.id) {
                      // 여러 개 모드: 눌러서 더하고 빼고, 칸은 열어 둔다
                      onType(type.includes(o.id) ? type.filter((x) => x !== o.id) : [...type, o.id]);
                      return;
                    } else onType(o.id ? [o.id] : []);
                    setMenu(null);
                  }}
                >
                  {o.label}
                  {on && <CheckIcon size={14} />}
                </button>
              );
            })}
            {menu === 'type' && (
              <div className="f-multi">
                <label>
                  <input
                    type="checkbox"
                    checked={multi}
                    onChange={(e) => {
                      setMulti(e.target.checked);
                      // 하나만 보기로 돌아가면 처음 고른 하나만 남긴다
                      if (!e.target.checked && type.length > 1) onType(type.slice(0, 1));
                    }}
                  />
                  여러 개 같이 고르기
                </label>
                {multi && (
                  <button type="button" className="btn primary sm" onClick={() => setMenu(null)}>
                    {list.length}건 보기
                  </button>
                )}
              </div>
            )}
          </div>
        )}
      </div>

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
              setMenu(null);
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
          <p>{mode === 'saved' ? '스크랩한 기회가 없어요. 카드 오른쪽 책갈피를 눌러 모아 보세요.' : '조건에 맞는 기회가 없어요.'}</p>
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
