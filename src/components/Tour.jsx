import { useEffect, useLayoutEffect, useRef, useState } from 'react';

/* 처음 홈에 오면 하나씩 알려 주는 안내 (설정 → 감자 사용법 다시 보기로 다시 볼 수 있다)
   알려 줄 곳만 밝게 뚫어 두고 나머지는 어둡게 덮는다. 뚫린 곳은 실제로 눌러 볼 수 있고,
   'tap' 단계는 눌러 보면 다음으로 넘어간다(감자 반응을 볼 수 있게 2초쯤 기다렸다가). */
export const TOUR_STEPS = [
  {
    sel: '.live-potato',
    title: '나를 눌러 봐!',
    body: '한 번 누르면 폴짝 뛰고, 빠르게 세 번 누르면 간지러워해. 밤 11시가 넘으면 잠들어.',
    tap: true,
  },
  {
    sel: '.care-side',
    title: '물 · 햇빛 · 거름',
    body: '이렇게 하면 하나씩 생겨.\n· 물: 하루 한 번 출석하면 (최대 3개)\n· 햇빛: 기회 원문을 열거나 스크랩하면\n· 거름: 로드맵 할 일에 기록을 남기면\n아이콘을 눌러 나한테 줘 봐!',
    tap: true,
  },
  {
    sel: '.home-stats',
    title: '개수랑 기운',
    body: '위 숫자는 모아 둔 개수야. 기운은 나한테 아무것도 안 준 날마다 줄어서, 바닥나면 내가 시들시들해져. 기록 3개마다 머리 위 싹이 한 칸씩 자라.',
  },
  {
    sel: '.home-float',
    title: '다음 할 일',
    must: true, // '다음' 버튼 없이 "하러 가기"를 누르게 한다
    body: '지금 학년에 할 일을 하나씩 알려 줄게. 하고 나서 로드맵에 기록을 남기면 거름이 생겨. "하러 가기"를 누르면 로드맵에서 더 자세히 알려 줄게.',
  },
  {
    sel: '.tabbar',
    title: '아래 탭',
    body: '기회 · 로드맵 · 홈 · 커뮤니티 · 나. 탭을 처음 열면 거기서 쓰는 법을 하나씩 알려 줄게.',
  },
];

/* 탭마다 처음 열었을 때 한 번 나오는 자세한 안내 (홈 안내를 마친 뒤) */
export const GUIDES = {
  opps: [
    { sel: '.searchbar', title: '기회 찾기', body: '춘천과 온라인에서 할 수 있는 공모전 · 서포터즈 · 인턴 · 채용을 모았어. 이름이나 기관으로 바로 찾아봐도 돼.' },
    { sel: '.f-bar', title: '필터로 거르기', body: '"필터"를 누르면 분류 · 유형 · 온라인 같은 조건을 고를 수 있어. 유형은 여러 개 같이 골라도 되고, 걸린 조건은 옆에 태그로 보여서 ×로 하나씩 뺄 수 있어.' },
    { sel: '.opp-group', title: '열어 보고 스크랩', body: '기회를 눌러 원문을 열거나 스크랩하면 햇빛이 생겨. 스크랩한 건 마감이 다가오면 내가 챙겨 줄게.' },
  ],
  path: [
    { sel: '.rmap', title: '학년별 로드맵', body: '1학년 탐색부터 4학년 지원까지 네 단계야. 학년 동그라미를 누르면 그 학년 할 일이 아래에 나와.' },
    { sel: '.rm-panel', title: '할 일과 기록', body: '학년마다 할 일이 세 개씩 있어. 하나 끝내면 "완료 · 기록 작성"을 눌러 메모장처럼 길게 쓰고 사진도 붙여 줘. 그러면 거름이 생겨.' },
    { sel: '.path .seg', title: '내 기록', body: '남긴 한 줄은 "내 기록"에 모여. 자소서나 이력서 쓸 때 그대로 꺼내 쓰면 돼.' },
  ],
  community: [
    { sel: '.cm-cats', title: '게시판', body: '선배 조언 · 질문 · 후기 · 자유 게시판이 있어. 해 본 사람 이야기를 먼저 읽어 봐.' },
    { sel: '.cm-list', title: '쪽지 읽기', body: '글을 누르면 자세히 볼 수 있어. 도장을 찍어 공감하거나 댓글로 물어봐도 돼.' },
    { sel: '.fab', title: '글쓰기', body: '궁금한 게 있으면 여기서 물어봐. 글을 쓰려면 로그인이 필요해.' },
  ],
  me: [
    { sel: '.me-tools', title: '스크랩 · 일정 · 설정', body: '스크랩한 기회, 마감 일정, 알림과 화면 설정이 여기 있어.' },
    { sel: '.me-next', title: '다음 할 일', body: '지금 학년에 남은 할 일을 다시 보여 줘.' },
    { sel: '.me-quiz', title: '감자 유형 테스트', body: '8문항으로 나한테 잘 맞는 기회 유형을 찾아 줘.' },
  ],
};

const PAD = 8;

/* steps: 보여 줄 단계들, step/onStep: 지금 단계 (홈을 떠났다 와도 이어지게 바깥에서 들고 있다) */
export default function Tour({ steps = TOUR_STEPS, step: stepAt, onStep, onDone, label = '감자 사용법', doneLabel = '시작!', firstDelay = '2s' }) {
  const [own, setOwn] = useState(0);
  const i = stepAt ?? own;
  const setI = (f) => {
    const n = typeof f === 'function' ? f(i) : f;
    if (n >= steps.length) return onDone();
    if (onStep) onStep(n);
    else setOwn(n);
  };
  const [box, setBox] = useState(null); // 뚫을 곳 (폰 화면 기준 좌표)
  const [size, setSize] = useState({ w: 0, h: 0 });
  const [safeTop, setSafeTop] = useState(8); // 설명 카드가 올라갈 수 있는 맨 위 (아이폰 상태 막대·앱 머리 아래)
  const ref = useRef(null);
  const cardRef = useRef(null);
  const [cardH, setCardH] = useState(190); // 설명 카드 높이 (글이 길면 커진다)
  const step = steps[i] ?? steps[0];
  const last = i === steps.length - 1;
  const next = () => (last ? onDone() : setI((n) => n + 1));

  // 알려 줄 곳의 위치를 잰다 (화면 크기가 바뀌거나 감자가 움직여도 다시)
  useLayoutEffect(() => {
    const phone = ref.current?.parentElement;
    const scroller = phone?.querySelector('.content');
    const measure = () => {
      const el = phone?.querySelector(step.sel);
      if (!phone || !el) return setBox(null);
      const p = phone.getBoundingClientRect();
      const r = el.getBoundingClientRect();
      // 보이는 칸(위 막대 아래 ~ 아래 탭 위) 안으로만 뚫는다. 너무 길면 위쪽 일부만 비춰 설명 카드 자리를 남긴다
      const c = scroller?.getBoundingClientRect() ?? p;
      const bar = phone.querySelector('.tabbar')?.getBoundingClientRect();
      const top = Math.max(r.top, c.top + PAD);
      const limit = Math.min(c.bottom, bar && el.closest('.tabbar') == null ? bar.top : c.bottom);
      const bottom = Math.min(r.bottom, limit - PAD, top + p.height * 0.42);
      setSize({ w: p.width, h: p.height });
      setSafeTop(Math.round(Math.max(8, c.top - p.top + PAD)));
      // 폰 가장자리에 붙은 곳은 테두리가 잘리지 않게 좌우를 화면 안으로 당긴다
      const x0 = Math.max(6, r.left - p.left - PAD);
      const x1 = Math.min(p.width - 6, r.right - p.left + PAD);
      setBox({ x: Math.round(x0), y: Math.round(top - p.top - PAD), w: Math.round(x1 - x0), h: Math.round(Math.max(bottom, top + 24) - top + PAD * 2) });
    };
    // 알려 줄 곳이 화면 밖이면 그 자리로 부드럽게 스크롤한다 (짧으면 가운데, 길면 맨 위에 맞춤)
    const el = phone?.querySelector(step.sel);
    if (scroller && el && scroller.contains(el)) {
      const c = scroller.getBoundingClientRect();
      const r = el.getBoundingClientRect();
      const fits = r.height < c.height * 0.4;
      const off = fits ? c.height * 0.3 - r.height / 2 : 24;
      const to = Math.max(0, scroller.scrollTop + (r.top - c.top) - off);
      if (Math.abs(to - scroller.scrollTop) > 4) scroller.scrollTo({ top: to, behavior: 'smooth' });
    }
    measure();
    const t = setTimeout(measure, 350);
    // 홈 내용이 아래에서 올라오는 연출(약 1.1초)·스크롤이 끝난 뒤 자리를 한 번 더 잰다
    const t2 = setTimeout(measure, 1200);
    window.addEventListener('resize', measure);
    scroller?.addEventListener('scroll', measure, { passive: true });
    return () => {
      clearTimeout(t);
      clearTimeout(t2);
      window.removeEventListener('resize', measure);
      scroller?.removeEventListener('scroll', measure);
    };
  }, [step.sel]);

  // 안내가 떠 있는 동안은 사용자가 화면을 못 굴리게 (안내가 알아서 스크롤한다)
  useEffect(() => {
    const scroller = ref.current?.parentElement?.querySelector('.content');
    scroller?.classList.add('tour-lock');
    return () => scroller?.classList.remove('tour-lock');
  }, []);

  // 눌러 보는 단계: 그 곳을 누르면 반응을 잠깐 보여 주고 다음으로
  useEffect(() => {
    if (!step.tap) return undefined;
    const el = ref.current?.parentElement?.querySelector(step.sel);
    let t;
    const onTap = () => {
      clearTimeout(t);
      t = setTimeout(() => setI((n) => n + 1), 2200);
    };
    el?.addEventListener('click', onTap);
    return () => {
      clearTimeout(t);
      el?.removeEventListener('click', onTap);
    };
  }, [i]); // eslint-disable-line react-hooks/exhaustive-deps

  useLayoutEffect(() => {
    if (cardRef.current) setCardH(cardRef.current.offsetHeight);
  }, [i, size.w, step.sel]);

  // 설명 카드는 뚫린 곳 아래 공간이 넉넉하면 아래, 아니면 위에
  // 위에 둘 때도 아이폰 상태 막대(시계·배터리)와 앱 머리에 가리지 않게 safeTop 아래로만 올린다
  const below = box && box.y + box.h + 12 + cardH + 12 < size.h;
  const cardStyle = !box ? { top: '30%' } : below ? { top: box.y + box.h + 12 } : { top: Math.max(safeTop, box.y - 12 - cardH) };
  const hole = box ?? { x: 0, y: 0, w: 0, h: 0 };

  return (
    <div className="tour" ref={ref} role="dialog" aria-modal="true" aria-label={label}>
      {/* 뚫린 곳을 뺀 네 조각만 덮어서, 뚫린 곳은 그대로 누를 수 있게 */}
      <i className="tour-dim" style={{ left: 0, top: 0, right: 0, height: Math.max(0, hole.y) }} />
      <i className="tour-dim" style={{ left: 0, top: hole.y + hole.h, right: 0, bottom: 0 }} />
      <i className="tour-dim" style={{ left: 0, top: hole.y, width: Math.max(0, hole.x), height: hole.h }} />
      <i className="tour-dim" style={{ left: hole.x + hole.w, top: hole.y, right: 0, height: hole.h }} />
      {/* 어둡게 덮는 건 둥근 구멍 하나의 그림자로 (네 조각은 누르는 것만 막고 투명) */}
      <i className="tour-shade" style={{ left: hole.x, top: hole.y, width: hole.w, height: hole.h }} />
      {box && <i key={`ring-${i}`} className="tour-ring" style={{ left: box.x, top: box.y, width: box.w, height: box.h }} />}

      <div ref={cardRef} className="tour-card" style={{ ...cardStyle, '--card-delay': i === 0 ? firstDelay : '1.2s' }} key={i}>
        <span className="tour-count">
          {i + 1} / {steps.length}
        </span>
        <b>{step.title}</b>
        <p>{step.body}</p>
        <div className="tour-actions">
          <button type="button" className="link" onClick={onDone}>
            건너뛰기
          </button>
          {step.must ? (
            <span className="tour-hint">"하러 가기"를 눌러 봐</span>
          ) : (
            <button type="button" className="pill tour-next" onClick={next}>
              {last ? doneLabel : step.tap ? '넘어가기' : '다음'}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
