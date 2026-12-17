import { useRef, useState } from 'react';
import { BackIcon } from './Icons.jsx';
import { MAX_PHOTOS, compress, delPhotos, getPhoto, putPhoto } from '../lib/photos.js';

/* 할 일 기록을 따로 펼쳐 쓰는 화면.
   제목(한 줄 요약) + 정해진 네 칸(맡은 일 · 과정 · 결과·숫자 · 배운 점) + 사진 몇 장.
   칸마다 따로 쓰고, 저장할 땐 '■ 칸 이름' 아래 글로 합쳐 본문 하나로 남긴다(이력서 초안·기록장이 그대로 읽는다) */
export const SECTIONS = [
  { key: '맡은 일', hint: '어떤 역할을 맡았나요?', ex: '예) 팀 4명 중 SNS 홍보 담당' },
  { key: '과정', hint: '어떻게 했나요? 어려웠던 점은?', ex: '예) 축제 현장 사진을 찍어 카드뉴스로 정리' },
  { key: '결과·숫자', hint: '무엇이 남았나요? 숫자로 말할 수 있으면 좋아요', ex: '예) 카드뉴스 3편, 조회수 1,200' },
  { key: '배운 점', hint: '다음에 써먹을 점', ex: '예) 짧은 문장이 더 많이 읽힌다는 걸 알게 됨' },
];

// 저장된 본문 → 칸별 글. 칸 제목 없이 쓴 옛 기록은 첫 칸(맡은 일)에 넣는다
export function split(body = '') {
  const out = Object.fromEntries(SECTIONS.map((x) => [x.key, '']));
  let cur = SECTIONS[0].key;
  for (const line of body.split('\n')) {
    const h = line.match(/^■\s*(.+?)\s*$/);
    // '■ 결과'처럼 칸 이름 앞부분만 쓴 것도 그 칸으로
    const key = h && SECTIONS.find((x) => x.key === h[1] || x.key.split('·')[0] === h[1])?.key;
    if (key) {
      cur = key;
      continue;
    }
    out[cur] += `${out[cur] ? '\n' : ''}${line}`;
  }
  for (const k in out) out[k] = out[k].trim();
  return out;
}
const join = (parts) =>
  SECTIONS.filter((x) => parts[x.key].trim())
    .map((x) => `■ ${x.key}\n${parts[x.key].trim()}`)
    .join('\n\n');

// 쓰는 만큼 늘어나는 칸 (스크롤바·크기 조절 손잡이 없이)
const grow = (el) => {
  if (!el) return;
  el.style.height = 'auto';
  el.style.height = `${el.scrollHeight}px`;
};

export default function RecordEditor({ task, stage, entry, onSave, onCancel, onToast }) {
  const [title, setTitle] = useState(entry?.note ?? '');
  const [parts, setParts] = useState(() => split(entry?.body ?? ''));
  const [photos, setPhotos] = useState(entry?.photos ?? []);
  const [busy, setBusy] = useState(false);
  const added = useRef([]); // 이번에 새로 넣은 사진 (취소하면 지운다)
  const removed = useRef([]); // 이번에 뺀 원래 사진 (저장하면 지운다)

  const pick = async (e) => {
    const files = [...(e.target.files ?? [])].slice(0, MAX_PHOTOS - photos.length);
    e.target.value = '';
    if (!files.length) return;
    setBusy(true);
    const ids = [];
    for (const f of files) {
      try {
        const id = putPhoto(await compress(f));
        if (!id) {
          onToast?.('저장 공간이 모자라서 사진을 더 넣지 못했어요.');
          break;
        }
        ids.push(id);
      } catch {
        onToast?.('사진을 읽지 못했어요.');
      }
    }
    added.current.push(...ids);
    setPhotos((p) => [...p, ...ids]);
    setBusy(false);
  };

  const drop = (id) => {
    setPhotos((p) => p.filter((x) => x !== id));
    if (added.current.includes(id)) {
      delPhotos([id]);
      added.current = added.current.filter((x) => x !== id);
    } else removed.current.push(id);
  };

  const cancel = () => {
    delPhotos(added.current);
    onCancel();
  };
  const save = (e) => {
    e.preventDefault();
    if (!title.trim()) return;
    delPhotos(removed.current);
    onSave({ note: title.trim(), body: join(parts), photos });
  };

  return (
    <form className="rec-editor" onSubmit={save} aria-label="기록 쓰기">
      <header className="re-bar">
        <button type="button" className="icon-btn" aria-label="닫기" onClick={cancel}>
          <BackIcon />
        </button>
        <span className="appbar-title">{entry ? '기록 고치기' : '기록 남기기'}</span>
        <button type="submit" className="btn primary sm" disabled={!title.trim() || busy}>
          저장
        </button>
      </header>

      <div className="re-scroll">
        <p className="re-task">
          <small>
            {stage} · {task.tag}
          </small>
          <b>{task.t}</b>
        </p>

        <div className="re-box">
          <label htmlFor="re-title">
            <b>제목</b>
            <small>한 줄로 무엇을 했는지</small>
          </label>
          <input
            id="re-title"
            className="re-title"
            maxLength={60}
            autoFocus={!entry}
            placeholder="예) 춘천마임축제 SNS 카드뉴스 3편 제작"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
          />
        </div>

        <ol className="re-secs">
          {SECTIONS.map((x, i) => (
            <li key={x.key} className="re-box">
              <label htmlFor={`re-sec-${i}`}>
                <span className="re-num">{i + 1}</span>
                <b>{x.key}</b>
                <small>{x.hint}</small>
              </label>
              <textarea
                id={`re-sec-${i}`}
                rows={2}
                ref={grow}
                placeholder={x.ex}
                value={parts[x.key]}
                onChange={(e) => {
                  grow(e.target);
                  setParts((p) => ({ ...p, [x.key]: e.target.value }));
                }}
              />
            </li>
          ))}
        </ol>

        <div className="re-photos">
          <span className="re-label">
            사진 <small>{photos.length}/{MAX_PHOTOS}</small>
          </span>
          <ul>
            {photos.map((id) => (
              <li key={id}>
                <img src={getPhoto(id) ?? ''} alt="" />
                <button type="button" aria-label="사진 빼기" onClick={() => drop(id)}>
                  ×
                </button>
              </li>
            ))}
            {photos.length < MAX_PHOTOS && (
              <li>
                <label className="re-add">
                  <input type="file" accept="image/*" multiple onChange={pick} disabled={busy} />
                  <span aria-hidden="true">+</span>
                  <small>{busy ? '넣는 중' : '사진 넣기'}</small>
                </label>
              </li>
            )}
          </ul>
          <p className="muted small">결과물, 현장 사진, 수료증처럼 나중에 보여 줄 수 있는 걸 넣어 두세요. 사진은 이 기기에만 저장돼요.</p>
        </div>
      </div>
    </form>
  );
}
