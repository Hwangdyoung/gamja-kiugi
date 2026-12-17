import { useEffect, useRef, useState } from "react";
import Mascot from "../components/Mascot.jsx";
import {
  CareScene,
  GreetScene,
  MoodScene,
  OppScene,
  RoadScene,
} from "../components/IntroScenes.jsx";
import ProfileForm from "../components/ProfileForm.jsx";
import { ChevronIcon } from "../components/Icons.jsx";

/* 시작 설정: 처음 온 사람이 3초 안에 "무슨 앱인지" 알게 한다.
   ① 감자가 말을 거는 첫 화면 → ② 이 앱이 해 주는 세 가지 → ③ 안 오면 감자가 화난다 → ④ 세 가지 입력.
   1쪽: 온보딩 5장(장마다 3초짜리 장면 → 3초 뒤 화살표, 왼쪽 아래 뒤로 가기) → "감자 키우기 시작해 보기" → 2쪽: 나를 알려줘. */
const HOW = [
  {
    title: "학년별 로드맵",
    desc: "1학년 탐색부터 4학년 지원까지, 지금 학년에 할 일을 골라 줘요. 끝낸 일은 사진과 함께 기록해 둬요.",
  },
  {
    title: "지금 할 수 있는 기회 한 목록",
    desc: "춘천에서 하는 활동에, 춘천에서도 온라인으로 할 수 있는 공모전·기자단까지 모았어요.",
  },
  {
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

export default function Onboarding({
  nameDraft,
  onNameDraft,
  onSubmit,
  signedIn = false,
}) {
  const [page, setPage] = useState("intro");
  const [step, setStep] = useState("school");
  const [slide, setSlide] = useState(0);
  // 이미 본 장으로 돌아오면 화살표를 기다리지 않고 바로 보여 준다
  const [maxSeen, setMaxSeen] = useState(0);
  const [revisit, setRevisit] = useState(false);
  const go = (n) => {
    setRevisit(n <= maxSeen);
    setMaxSeen((m) => Math.max(m, n));
    setSlide(n);
  };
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
      visual: <GreetScene />,
      title: (
        <h1 className="headline xl">
          춘천이라 할 게 없다며?
          <br />
          전공 경험, 여기서도 쌓여요.
        </h1>
      ),
      desc: "학년과 계열, 관심 직무만 고르면 재학 기간 동안 할 일과 지원할 만한 공모전·대외활동을 골라 드려요. 남긴 기록은 자소서 쓸 때 그대로 꺼내 쓰면 돼요.",
    },
    { visual: <RoadScene />, ...HOW[0] },
    { visual: <OppScene />, ...HOW[1] },
    { visual: <CareScene />, ...HOW[2] },
    {
      visual: <MoodScene />,
      title: "안 들어오면 감자가 화나요.",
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
        <div className="intro-visual">
          {slide > 0 ? (
            <div className="intro-shot">
              <span className="intro-example">예시 화면</span>
              {cur.visual}
            </div>
          ) : (
            cur.visual
          )}
        </div>
        <div className="intro-text">
          {typeof cur.title === "string" ? (
            <h1 className="feature-title">{cur.title}</h1>
          ) : (
            cur.title
          )}
          <p className="feature-desc">{cur.desc}</p>
        </div>
      </div>

      <footer className={`intro-nav${last ? " last" : ""}${revisit ? " seen" : ""}`}>
        {slide > 0 ? (
          <button
            type="button"
            className="intro-back"
            aria-label="이전"
            onClick={() => go(slide - 1)}
          >
            <ChevronIcon size={26} />
          </button>
        ) : (
          <span />
        )}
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
            onClick={() => go(slide + 1)}
          >
            <ChevronIcon size={26} />
          </button>
        )}
      </footer>
    </div>
  );
}
