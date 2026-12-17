import { useRef, useState } from 'react';
import { BackIcon } from './Icons.jsx';
import { MAX_PHOTOS, compress, delPhotos, getPhoto, putPhoto } from '../lib/photos.js';

/* 할 일 기록을 메모장처럼 따로 펼쳐 쓰는 화면.
   제목(한 줄 요약) + 길게 쓰는 본문 + 사진 몇 장. 포트폴리오 한 쪽이 되도록 쓸 거리를 같이 보여 준다 */
const PROMPTS = ['맡은 일', '과정', '결과·숫자', '배운 점'];

export default function RecordEditor({ task, stage, entry, onSave, onCancel, onToast }) {
  const [title, setTitle] = useState(entry?.note ?? '');
  const [body, setBody] = useState(entry?.body ?? '');
  const [photos, setPhotos] = useState(entry?.photos ?? []);
  const [busy, setBusy] = useState(false);
  const added = useRef([]); // 이번에 새로 넣은 사진 (취소하면 지운다)
  const removed = useRef([]); // 이번에 뺀 원래 사진 (저장하면 지운다)
  const bodyRef = useRef(null);

  const addPrompt = (p) => {
    const head = `■ ${p}\n`;
    const next = body && !body.endsWith('\n') ? `${body}\n\n${head}` : `${body}${body ? '\n' : ''}${head}`;
    setBody(next);
    requestAnimationFrame(() => {
      const el = bodyRef.current;
      if (!el) return;
      el.focus();
      el.setSelectionRange(next.length, next.length);
    });
  };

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
    onSave({ note: title.trim(), body: body.trim(), photos });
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

        <label className="re-label" htmlFor="re-title">
          제목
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

        <div className="re-prompts" role="group" aria-label="쓸 거리 넣기">
          {PROMPTS.map((p) => (
            <button key={p} type="button" className="chip" onClick={() => addPrompt(p)}>
              + {p}
            </button>
          ))}
        </div>
        <label className="sr-only" htmlFor="re-body">
          내용
        </label>
        <textarea
          id="re-body"
          ref={bodyRef}
          className="re-body"
          placeholder={'어떤 활동이었고 내가 뭘 맡았는지, 어떻게 했고 결과는 어땠는지 편하게 적어 보세요.\n위 버튼을 누르면 쓸 거리가 제목처럼 들어가요.'}
          value={body}
          onChange={(e) => setBody(e.target.value)}
        />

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
