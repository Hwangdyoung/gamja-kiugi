import { useRef, useState } from 'react';
import { BackIcon } from './Icons.jsx';
import { MAX_PHOTOS, compress, delPhotos, getPhoto, putPhoto } from '../lib/photos.js';
import { FORMS, fill, formById, formForTag, join } from '../lib/forms.js';

/* 할 일 기록을 따로 펼쳐 쓰는 화면.
   제목(한 줄 요약) + 양식의 네 칸 + 사진 몇 장. 양식은 활동 종류(공모전·서포터즈·인턴…)마다 칸이 다르고,
   할 일 종류로 먼저 골라 두되 바꿀 수 있다. 바꿔도 이미 쓴 글은 같은 순서 칸으로 옮겨 간다 */
// 쓰는 만큼 늘어나는 칸 (스크롤바·크기 조절 손잡이 없이)
const grow = (el) => {
  if (!el) return;
  el.style.height = 'auto';
  el.style.height = `${el.scrollHeight}px`;
};

export default function RecordEditor({ task, stage, entry, onSave, onCancel, onToast }) {
  const [title, setTitle] = useState(entry?.note ?? '');
  // 옛 기록(양식 없음)은 기본 양식으로 열어야 칸이 맞는다
  const [formId, setFormId] = useState(() => entry?.form ?? (entry ? 'basic' : formForTag(task.tag)));
  const form = formById(formId);
  const [parts, setParts] = useState(() => fill(form, entry?.body ?? ''));
  const switchForm = (id) => {
    if (id === formId) return;
    const next = formById(id);
    const texts = form.secs.map((x) => parts[x.key] ?? '');
    setParts(Object.fromEntries(next.secs.map((x, i) => [x.key, texts[i] ?? ''])));
    setFormId(id);
  };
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
    onSave({ note: title.trim(), body: join(form, parts), form: formId, photos });
  };

  return (
    <form className="rec-editor" onSubmit={save} aria-label="기록 쓰기">
      <header className="re-bar">
        <button type="button" className="icon-btn" aria-label="닫기" onClick={cancel}>
          <BackIcon />
        </button>
        <span className="appbar-title">{entry ? '기록 수정' : '기록 작성'}</span>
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

        <div className="re-forms">
          <span className="re-label" id="re-form-label">
            양식
          </span>
          <div
            className="re-form-row"
            role="radiogroup"
            aria-labelledby="re-form-label"
            // 처음 열 때 골라 둔 양식이 보이게 가로로 당겨 둔다
            ref={(el) => {
              const on = el?.querySelector('.on');
              if (el && on && !el.dataset.done) {
                el.scrollLeft = on.offsetLeft - 20;
                el.dataset.done = '1';
              }
            }}
          >
            {FORMS.map((f) => (
              <button key={f.id} type="button" role="radio" aria-checked={f.id === formId} className={`re-form${f.id === formId ? ' on' : ''}`} onClick={() => switchForm(f.id)}>
                {f.label}
              </button>
            ))}
          </div>
        </div>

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
            placeholder={form.title}
            value={title}
            onChange={(e) => setTitle(e.target.value)}
          />
        </div>

        <ol className="re-secs">
          {form.secs.map((x, i) => (
            <li key={`${formId}-${x.key}`} className="re-box">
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
                <button type="button" aria-label="사진 삭제" onClick={() => drop(id)}>
                  ×
                </button>
              </li>
            ))}
            {photos.length < MAX_PHOTOS && (
              <li>
                <label className="re-add">
                  <input type="file" accept="image/*" multiple onChange={pick} disabled={busy} />
                  <span aria-hidden="true">+</span>
                  <small>{busy ? '추가 중' : '사진 추가'}</small>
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
