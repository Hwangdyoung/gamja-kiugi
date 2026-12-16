import { useEffect, useState } from "react";
import Mascot from "./Mascot.jsx";
import { CheckIcon, BookmarkIcon } from "./Icons.jsx";
import { nagLine } from "../lib/apply.js";

/* 온보딩 장마다 3초 동안 이어지는 짧은 장면. 화살표 버튼이 3초 뒤에 나오니까,
   그 3초 동안 앱이 실제로 하는 일을 작은 화면으로 보여 준다.
   내용은 앱의 로드맵 할 일과 감자 대사를 쓰고, 기회 카드는 짧은 예시 제목이다. */

/** 정해진 시각(ms)마다 단계를 하나씩 올린다: [300, 1200] → 0, 1, 2 */
function useBeats(times) {
  const [beat, setBeat] = useState(0);
  useEffect(() => {
    const reduce = window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches;
    if (reduce) {
      setBeat(times.length);
      return undefined;
    }
    const ts = times.map((t, i) => setTimeout(() => setBeat(i + 1), t));
    return () => ts.forEach(clearTimeout);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return beat;
}

/* 1장: 말풍선 → 두 번 뛰며 인사 → 숨쉬기 */
export function GreetScene() {
  return (
    <div className="iv-greet">
      <p className="hero-bubble iv-bubble iv-pop">안녕, 나는 감자. 춘천에 있는 동안 같이 클래?</p>
      <span className="greet-potato">
        <span className="greet-body">
          <Mascot mood="happy" size={176} />
        </span>
        <span className="greet-shadow" aria-hidden="true" />
      </span>
    </div>
  );
}

/* 2장: 로드맵. 감자가 1학년에서 2학년 칸으로 걸어가고, 2학년 할 일이 하나씩 놓인 뒤
   첫 할 일에 체크하고 한 줄 기록을 남긴다 (예시: 미디어·콘텐츠 마케팅형 2학년) */
const ROAD = ["탐색", "첫 경험", "실무", "정리·지원"];
const TASKS = [
  { tag: "공모전", t: "춘천 홍보 콘텐츠 공모전" },
  { tag: "결과물", t: "보여줄 결과물 하나 만들기" },
  { tag: "비교과", t: "학교 비교과 프로그램 하나 참여" },
];
export function RoadScene() {
  const beat = useBeats([500, 1100, 1400, 1700, 2200, 2600]);
  return (
    <div className="iv-phone iv-road" aria-hidden="true">
      <div className="iv-road-head">
        <b>2학년 · 첫 경험</b>
        <small>미디어·콘텐츠 마케팅형</small>
      </div>
      <ol className="iv-road-track">
        {ROAD.map((label, n) => (
          <li key={label} className={n < 2 && beat >= 1 ? "done" : n === 0 ? "done" : ""}>
            <span>{n + 1}</span>
            <small>{label}</small>
          </li>
        ))}
        <i className="iv-road-fill" style={{ width: beat >= 1 ? "33.3%" : "0%" }} />
        <span className={`iv-road-walker${beat >= 1 ? " at2" : ""}`}>
          <Mascot mood="happy" size={40} />
        </span>
      </ol>
      <ul className="iv-tasks">
        {TASKS.map((k, n) => (
          <li key={k.t} className={beat >= n + 2 ? "in" : ""}>
            <span className={`iv-check${n === 0 && beat >= 5 ? " on" : ""}`}>
              <CheckIcon size={14} />
            </span>
            <span className="iv-task-text">
              <small>{k.tag}</small>
              {k.t}
            </span>
          </li>
        ))}
      </ul>
      <p className={`iv-record${beat >= 6 ? " in" : ""}`}>
        <small>한 줄 기록</small>
        춘천 홍보 영상 한 편 만들어 냄
      </p>
    </div>
  );
}

/* 3장: 기회 목록. 유형 칩이 깔리고, 예시 기회 카드가 하나씩 들어온 뒤 하나를 스크랩한다.
   소개 화면이라 실제 공고 이름 대신 짧은 예시 제목을 쓴다 */
const CHIPS = ["전체", "서포터즈", "공모전", "인턴", "현장실습"];
const OPPS = [
  { type: "공모전", title: "우리 동네 홍보 영상 공모전", org: "영상 한 편이면 지원" },
  { type: "서포터즈", title: "대학생 지역 서포터즈", org: "한 달 동안 활동" },
  { type: "인턴", title: "방학 프로젝트 인턴", org: "방학 4주" },
];
export function OppScene() {
  const beat = useBeats([900, 1300, 1700, 2400]);
  return (
    <div className="iv-phone iv-opps" aria-hidden="true">
      <div className="iv-opps-head">
        <b>춘천 · 온라인 기회</b>
        <small>유형별로 한곳에</small>
      </div>
      <ul className="iv-chips">
        {CHIPS.map((c, n) => (
          <li key={c} className={n === 0 ? "on" : ""} style={{ "--n": n }}>
            {c}
          </li>
        ))}
      </ul>
      <ul className="iv-cards">
        {OPPS.map((o, n) => (
          <li key={o.title} className={beat >= n + 1 ? "in" : ""}>
            <span className="iv-card-text">
              <small>{o.type}</small>
              <b>{o.title}</b>
              <em>{o.org}</em>
            </span>
            <span className={`iv-scrap${n === 0 && beat >= 4 ? " on" : ""}`}>
              <BookmarkIcon size={18} />
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

/* 4장: 감자가 챙겨 줌. 알림이 내려오고, 감자가 스크랩한 기회 이름을 대며 조르고,
   '지원했어요'를 누르면 다시 웃는다 (대사는 앱의 조르기 말투 그대로) */
const NAG = nagLine({ item: { title: "우리 동네 홍보 영상 공모전" }, left: 3 });
export function CareScene() {
  const beat = useBeats([300, 1100, 2100, 2400]);
  const happy = beat >= 4;
  return (
    <div className="iv-care" aria-hidden="true">
      <div className={`iv-noti${beat >= 1 ? " in" : ""}`}>
        <Mascot mood="neutral" size={30} />
        <span>
          <small>감자 키우기 · 지금</small>
          <b>스크랩한 기회 마감 D-3</b>
        </span>
      </div>
      <p key={happy ? "yay" : "nag"} className={`hero-bubble iv-bubble${beat >= 2 ? " iv-pop" : " iv-hide"}`}>
        {happy ? "잘했어! 다음 것도 같이 보자." : NAG}
      </p>
      <span className="greet-potato">
        <span className="greet-body">
          <Mascot mood={happy ? "happy" : "neutral"} size={150} />
        </span>
        <span className="greet-shadow" />
      </span>
      <span className={`iv-applied${beat >= 3 ? " pressed" : ""}`}>
        <CheckIcon size={16} /> 지원했어요
      </span>
    </div>
  );
}

/* 5장: 안 들어온 날이 0일 → 7일로 늘면서 감자 표정이 변하고, 위젯과 워치에도 그 얼굴이 뜬다 */
const DAYS = [
  { d: 0, mood: "happy", say: "나 잘 크고 있지?" },
  { d: 2, mood: "neutral", say: "음… 왔어?" },
  { d: 4, mood: "annoyed", say: "흥, 이제 왔어?" },
  { d: 7, mood: "angry", say: "화났다고!" },
];
export function MoodScene() {
  const beat = useBeats([700, 1300, 1900, 2500]);
  const step = Math.min(beat, DAYS.length - 1);
  const now = DAYS[step];
  return (
    <div className="iv-moodscene" aria-hidden="true">
      <p className="iv-days">
        안 들어온 지 <b key={now.d}>{now.d}일</b>
      </p>
      <p key={now.mood} className="hero-bubble iv-bubble iv-pop">{now.say}</p>
      <span key={`p-${now.mood}`} className="iv-mood-big">
        <Mascot mood={now.mood} size={150} />
      </span>
      <div className={`iv-devices${beat >= 4 ? " in" : ""}`}>
        <span className="iv-widget">
          <Mascot mood={now.mood} size={54} />
          <small>홈 화면 위젯</small>
        </span>
        <span className="iv-watch">
          <Mascot mood={now.mood} size={44} />
          <small>Apple Watch</small>
        </span>
      </div>
    </div>
  );
}
