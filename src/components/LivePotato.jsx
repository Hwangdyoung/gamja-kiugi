import { useEffect, useRef, useState } from 'react';
import Mascot from './Mascot.jsx';

/* 살아 있는 감자 (홈 가운데)
   - 가만히 있어도 숨 쉬듯 들썩이고, 가끔 눈을 깜빡인다
   - 누르면 폴짝 뛰고 한마디, 빠르게 세 번 넘게 누르면 간지러워 몸을 비튼다
   - 기운이 40 아래면 지친 감자: 축 처져 느리게 숨 쉬고, 눈이 반쯤 감기고, 땀을 흘린다. 밤(11시~7시)에는 잔다
   - 기운을 꽉 채운 순간(cheer가 바뀌면) 신나서 두 번 폴짝 뛰고 반짝이가 튄다
   - 물·햇빛·거름을 주면 그 효과(fx)가 감자 위에 잠깐 보인다
   onPoke('poke' | 'tickle')로 홈이 말풍선을 바꾼다 */
/* 비 오는 날 감자 머리 위 우산.
   우산 천(canopy)은 감자·모자 앞에, 손잡이(shaft)는 감자 몸 뒤에 그려서
   모자가 우산 위로 튀어나와 보이지 않고, 손잡이는 감자가 등 뒤로 쥔 것처럼 보인다.
   두 조각은 같은 자리·같은 흔들림이라 하나로 보인다 */
function Umbrella({ size, part }) {
  const w = Math.round(size * 1.1);
  const style = { top: Math.round(size * 0.385 - w * 0.4 - 10 - size * 0.06) };
  return (
    <svg className={`umbrella ${part}`} viewBox="0 0 200 170" width={w} height={Math.round((w * 170) / 200)} style={style} aria-hidden="true">
      {part === 'shaft' ? (
        <path d="M100 76 V150" fill="none" stroke="#3a2a20" strokeWidth="5" strokeLinecap="round" />
      ) : (
        <>
          <g stroke="#3a2a20" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round">
            <path d="M100 30 V18" fill="none" />
            <path d="M10 80 Q 18 30 100 30 Q 182 30 190 80 Q 172 66 155 80 Q 138 66 122 80 Q 100 64 78 80 Q 62 66 45 80 Q 28 66 10 80 Z" fill="#ff8f7d" />
            <path d="M100 30 Q 70 50 78 80 M100 30 Q 130 50 122 80" fill="none" strokeWidth="3.5" />
          </g>
          <path d="M100 32 Q 72 50 78 78 Q 100 66 122 78 Q 128 50 100 32 Z" fill="#ffd9a8" />
        </>
      )}
    </svg>
  );
}

export default function LivePotato({ mood, size = 168, grow = 0, vital = 60, fx = null, sleeping = false, umbrella = false, outfit = null, grad = false, cheer = 0, onPoke }) {
  const [anim, setAnim] = useState(null);
  const taps = useRef([]);
  const timer = useRef(null);
  useEffect(() => () => clearTimeout(timer.current), []);
  useEffect(() => {
    if (!cheer) return;
    setAnim(null);
    requestAnimationFrame(() => setAnim('cheer'));
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setAnim(null), 1500);
  }, [cheer]);

  const poke = () => {
    const now = Date.now();
    taps.current = [...taps.current.filter((t) => now - t < 1200), now];
    const kind = taps.current.length >= 3 ? 'tickle' : 'poke';
    if (kind === 'tickle') taps.current = [];
    setAnim(null);
    // 같은 동작을 연달아 해도 처음부터 다시 움직이게 한 프레임 비웠다가 넣는다
    requestAnimationFrame(() => setAnim(sleeping ? 'stir' : kind === 'tickle' ? 'tickle' : 'jump'));
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setAnim(null), 900);
    onPoke?.(kind);
  };

  const tired = vital < 40 && !sleeping;
  const cls = ['live-potato', anim, tired ? 'droop' : '', sleeping ? 'sleep' : ''].filter(Boolean).join(' ');
  return (
    <button type="button" className={cls} data-mood={mood} aria-label="감자 쓰다듬기" onClick={poke}>
      {umbrella && <Umbrella size={size} part="shaft" />}
      <span className="live-body">
        <Mascot mood={tired && anim !== 'cheer' && mood === 'happy' ? 'neutral' : mood} size={size} grow={grow} blink={!sleeping} sleeping={sleeping} tired={tired && anim !== 'cheer'} outfit={outfit} grad={grad} />
      </span>
      {umbrella && <Umbrella size={size} part="canopy" />}
      {sleeping && (
        <span className="zzz" aria-hidden="true">
          <i>z</i>
          <i>z</i>
          <i>Z</i>
        </span>
      )}
      {anim === 'cheer' && (
        <span className="cheer-fx" aria-hidden="true">
          {[0, 1, 2, 3, 4, 5, 6, 7].map((i) => (
            <i key={i} style={{ '--i': i }} />
          ))}
        </span>
      )}
      {fx && (
        <span className={`care-fx fx-${fx}`} aria-hidden="true">
          {fx === 'water' && [0, 1, 2, 3, 4].map((i) => <i key={i} style={{ '--i': i }} />)}
          {fx === 'sun' && <i />}
          {fx === 'compost' && [0, 1, 2, 3, 4, 5].map((i) => <i key={i} style={{ '--i': i }} />)}
        </span>
      )}
    </button>
  );
}
