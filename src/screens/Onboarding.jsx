import { useEffect, useRef, useState } from "react";
import Mascot from "../components/Mascot.jsx";
import { TYPES } from "../lib/data.js";
import ProfileForm from "../components/ProfileForm.jsx";
import { BagIcon, ChevronIcon, DropIcon, PathIcon } from "../components/Icons.jsx";

/* 시작 설정: 처음 온 사람이 3초 안에 "무슨 앱인지" 알게 한다.
   ① 감자가 말을 거는 첫 화면 → ② 이 앱이 해 주는 세 가지 → ③ 안 오면 감자가 화난다 → ④ 세 가지 입력.
   1쪽: 소개(감자·앱이 하는 일·표정 변화) → "시작하기" → 2쪽: 나를 알려줘(이름·학교·계열·직무). */
const HOW = [
  {
    Icon: PathIcon,
    title: "학년별 로드맵",
    desc: "1학년 탐색부터 4학년 지원까지, 지금 학년에 할 일을 골라 줘요. 끝낸 일은 한 줄씩 기록해요.",
  },
  {
    Icon: BagIcon,
    title: "지금 할 수 있는 기회 한 목록",
    desc: "춘천에서 하는 활동에, 춘천에서도 온라인으로 할 수 있는 공모전·기자단까지 모았어요.",
  },
  {
    Icon: DropIcon,
    title: "감자가 챙겨 줘요",
    desc: "마감 임박이나 오래 안 들어오면 감자가 알려줘요.",
  },
];

/* 나를 알려줘: 새 칸이 맨 위에 올라올 때마다 크게 보여 주는 질문 */
const STEP_ASK = {
  school: "어느 학교 다녀?",
  grade: "몇 학년이야?",
  major: "어느 계열이야?",
  track: "어떤 일에 관심 있어?",
  name: "마지막으로 이름 알려줘. 내가 불러 줄게.",
};

/* 로드맵 장 그림: 학년별 단계 이름 (로드맵 화면과 같은 이름) */
const ROAD = [
  ["1학년", "탐색"],
  ["2학년", "첫 경험"],
  ["3학년", "실무"],
  ["4학년", "정리·지원"],
];

const MOOD_STRIP = [
  { mood: "happy", label: "오늘" },
  { mood: "neutral", label: "2일" },
  { mood: "annoyed", label: "4일" },
  { mood: "angry", label: "7일" },
];

export default function Onboarding({
  nameDraft,
  onNameDraft,
  onSubmit,
  signedIn = false,
}) {
  const [page, setPage] = useState("intro");
  const [step, setStep] = useState("school");
  const [slide, setSlide] = useState(0);
  const top = useRef(null);
  // 쪽을 넘기면 맨 위부터 보여준다
  useEffect(() => {
    top.current?.closest(".content")?.scrollTo?.(0, 0);
  }, [page, slide]);

  if (page === "form") {
    return (
      <div className="screen onboarding" ref={top}>
        <button
          type="button"
          className="link back-link"
          onClick={() => setPage("intro")}
        >
          ← 처음으로
        </button>
        {/* 감자를 가운데 크게, 말풍선은 그 위에서 인사 */}
        <section className="hero hero-center">
          <p
            key={nameDraft ? "named" : "ask"}
            className="hero-bubble step-ask"
            aria-live="polite"
          >
            {nameDraft
              ? `${nameDraft}, 춘천에서도 같이 커 보자.`
              : "안녕! 너에 대해 알려줘."}
          </p>
          {/* 반갑게 두 번 뛰며 인사하고, 그다음엔 숨 쉬듯 살짝 오르내린다. 이름을 알려 주면 한 번 더 뛴다 */}
          <span key={nameDraft ? "hop-named" : "hop-ask"} className="greet-potato">
            <span className="greet-body">
              <Mascot mood="happy" size={168} />
            </span>
            <span className="greet-shadow" aria-hidden="true" />
          </span>
        </section>
        <section className="landing-form">
          <h1 key={step} className="headline step-question" aria-live="polite">
            {STEP_ASK[step]}
          </h1>
          <ProfileForm
            submitLabel="감자 키우기 시작"
            stepped
            onStep={setStep}
            onNameDraft={onNameDraft}
            onSubmit={onSubmit}
          />
          <p className="fine">
            {signedIn
              ? "내 계정에 저장되고, 언제든 설정에서 바꿀 수 있어요."
              : "이 기기에 저장되고, 언제든 설정에서 바꿀 수 있어요."}
          </p>
        </section>
      </div>
    );
  }

  // 소개는 한 장에 하나씩: 위는 그림, 아래는 한 줄 제목과 설명. 화살표는 장이 열리고 3초 뒤에 천천히 나온다
  const pages = [
    {
      visual: (
        <div className="iv-greet">
          <p className="hero-bubble iv-bubble">안녕, 나는 감자. 춘천에 있는 동안 같이 클래?</p>
          <span className="greet-potato">
            <span className="greet-body">
              <Mascot mood="happy" size={176} />
            </span>
            <span className="greet-shadow" aria-hidden="true" />
          </span>
        </div>
      ),
      title: (
        <h1 className="headline xl">
          춘천이라 할 게 없다며?
          <br />
          전공 경험, 여기서도 쌓여요.
        </h1>
      ),
      desc: "학년과 계열, 관심 직무만 고르면 학교 다니는 동안 할 일과 지금 열린 기회를 보여드려요. 남긴 기록은 어디에 지원하든 써요.",
    },
    {
      visual: (
        <ol className="iv-road" aria-label="학년별 단계">
          {ROAD.map(([grade, stage], n) => (
            <li key={grade} style={{ "--n": n }}>
              <span className="iv-road-num">{n + 1}</span>
              <span className="iv-road-label">
                <small>{grade}</small>
                <b>{stage}</b>
              </span>
            </li>
          ))}
        </ol>
      ),
      ...HOW[0],
    },
    {
      visual: (
        <div className="iv-types">
          <span className="iv-place">춘천 · 온라인</span>
          <ul aria-label="기회 유형">
            {TYPES.map((t, n) => (
              <li key={t} style={{ "--n": n }}>
                {t}
              </li>
            ))}
          </ul>
        </div>
      ),
      ...HOW[1],
    },
    {
      visual: (
        <div className="iv-care">
          <p className="hero-bubble iv-bubble">마감 다가오는 거 있어! 같이 보자.</p>
          <span className="greet-potato">
            <span className="greet-body">
              <Mascot mood="neutral" size={150} />
            </span>
            <span className="greet-shadow" aria-hidden="true" />
          </span>
          <span className="iv-stamp" aria-hidden="true">D-3</span>
        </div>
      ),
      ...HOW[2],
    },
    {
      visual: (
        <ol className="iv-moods" aria-label="앱을 안 열면 감자 표정이 변해요">
          {MOOD_STRIP.map((m, n) => (
            <li key={m.mood} style={{ "--n": n }}>
              <Mascot mood={m.mood} size={84} />
              <small>{m.label}</small>
            </li>
          ))}
        </ol>
      ),
      title: <h1 className="feature-title">안 들어오면 감자가 화나요.</h1>,
      desc: "홈 화면 위젯과 Apple Watch에서도 표정이 바뀌어요.",
    },
  ];
  const cur = pages[slide];
  const last = slide === pages.length - 1;

  return (
    <div className="screen onboarding intro-pager" ref={top}>
      <p className="brand-lg">
        <span className="nm">감자</span> 키우기
      </p>

      {/* 장이 바뀌면 새로 그려져서 그림과 글이 아래에서 다시 올라온다 */}
      <div key={slide} className="intro-page">
        <div className="intro-visual">{cur.visual}</div>
        <div className="intro-text">
          {typeof cur.title === "string" ? (
            <h1 className="feature-title">{cur.title}</h1>
          ) : (
            cur.title
          )}
          <p className="feature-desc">{cur.desc}</p>
        </div>
      </div>

      <footer className="intro-nav">
        {last ? (
          <button
            key="start"
            type="button"
            className="btn primary block intro-start"
            onClick={() => setPage("form")}
          >
            감자 키우기 시작해 보기
          </button>
        ) : (
          <button
            key={`next-${slide}`}
            type="button"
            className="intro-next"
            aria-label="다음"
            onClick={() => setSlide((n) => n + 1)}
          >
            <ChevronIcon size={26} />
          </button>
        )}
      </footer>
    </div>
  );
}
