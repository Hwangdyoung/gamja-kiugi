import { useEffect, useLayoutEffect, useRef, useState } from 'react';

/* 종이 한 장이 넘어가는 모습 (감자 기록장).
   장을 세로 띠 STRIPS개로 나눠 서로 이어 붙이고(띠마다 앞 띠의 오른쪽 끝을 축으로 조금씩 더 돈다),
   바깥쪽 끝이 먼저 들리며 둥글게 휘었다가 스프링(왼쪽 끝) 너머로 넘어가 다시 펴진다.
   - 앞면: 넘어가는 장의 내용, 뒷면: 종이 뒷장(줄이 비친 크림색)
   - 띠마다 기울어진 만큼 그늘이 지고, 밑에 깔린 장에도 넘어가는 장의 그림자가 드리운다
   dir='next'면 0→180°로 넘어가고, 'prev'면 180→0°로 되돌아와 덮는다. 끝나면 onDone */
const STRIPS = 10;
const MS = 760;
const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);

/* 진행 p(0~1)에서 띠마다 쌓인 각도. 넘김 각 A는 0→180, 휨 C는 가운데서 가장 크다.
   스프링 쪽(첫 띠)은 늦게, 바깥 끝은 먼저 돈다 */
function anglesAt(p) {
  const A = 180 * p;
  const C = 150 * Math.sin(Math.PI * p) ** 1.2;
  const root = Math.max(0, A - C * 0.55);
  const out = [];
  for (let i = 0; i < STRIPS; i++) {
    const t = i / (STRIPS - 1);
    out.push(Math.min(180, root + C * t * t));
  }
  return out;
}

export default function PageTurn({ dir, children, under, onDone }) {
  const box = useRef(null);
  const strips = useRef([]);
  const cast = useRef(null);
  const [w, setW] = useState(0);
  useLayoutEffect(() => {
    setW(box.current?.getBoundingClientRect().width ?? 0);
  }, []);

  useEffect(() => {
    if (!w) return undefined;
    let raf;
    const start = performance.now();
    const frame = (now) => {
      const t = Math.min(1, (now - start) / MS);
      const p = dir === 'next' ? ease(t) : 1 - ease(t);
      const abs = anglesAt(p);
      abs.forEach((a, i) => {
        const el = strips.current[i];
        if (!el) return;
        const rel = a - (i ? abs[i - 1] : 0);
        el.style.transform = `rotateY(${-rel}deg)`;
        // 앞면은 세울수록(90°에 가까울수록) 어두워지고, 뒷면은 눕힐수록 밝아진다
        el.style.setProperty('--shade', (Math.sin((a * Math.PI) / 180) * 0.32).toFixed(3));
      });
      if (cast.current) cast.current.style.opacity = (Math.sin(Math.PI * p) * 0.9).toFixed(3);
      if (t < 1) raf = requestAnimationFrame(frame);
      else onDone?.();
    };
    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, [w, dir, onDone]);

  const sw = w / STRIPS;
  // 띠는 앞 띠 안에 들어 있다(중첩해야 휜 모양이 이어진다)
  let tree = null;
  for (let i = STRIPS - 1; i >= 0; i--) {
    tree = (
      <div
        key={i}
        className="pt-strip"
        ref={(el) => (strips.current[i] = el)}
        style={{ width: sw + 1, left: i ? sw : 0, transform: dir === 'next' ? 'rotateY(0deg)' : `rotateY(${i ? 0 : -180}deg)` }}
      >
        <div className="pt-face pt-front">
          <div className="pt-content" style={{ width: w, marginLeft: -i * sw }}>
            {children}
          </div>
        </div>
        <div className="pt-face pt-back" />
        {tree}
      </div>
    );
  }
  return (
    <div className="pt" ref={box}>
      {under}
      <div className="pt-cast" ref={cast} aria-hidden="true" />
      {w > 0 && (
        <div className="pt-leaf" aria-hidden="true">
          {tree}
        </div>
      )}
    </div>
  );
}
