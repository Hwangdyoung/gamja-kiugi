import { friendlyError } from '../lib/net.js';
import { useCallback, useEffect, useRef, useState } from 'react';
import PageHead from '../components/PageHead.jsx';
import { BackIcon, PencilIcon } from '../components/Icons.jsx';
import { SeniorDetail, SeniorRow, collect } from '../components/SeniorStories.jsx';
import {
  BOARDS,
  BOARD_LABEL,
  BODY_MAX,
  COMMENT_MAX,
  IMAGE_MAX_MB,
  TITLE_MAX,
  addComment,
  authorLine,
  authorOf,
  communityEnabled,
  createPost,
  deleteComment,
  deletePost,
  getPost,
  listPosts,
  removePostImage,
  report,
  timeAgo,
  toggleLike,
  uploadPostImage,
} from '../lib/community.js';
import {
  EXAMPLE_UNDER,
  addExampleComment,
  deleteExampleComment,
  exampleById,
  examplesFor,
  toggleExampleLike,
  withActs,
} from '../lib/communityExamples.js';

const HOT_MIN = 3; // 공감이 이만큼은 돼야 인기 글

/* 커뮤니티 (11/20 → 12/2 공책 쪽지 면)
   맨 위 게시판 탭(전체·선배 조언·질문·후기·자유)을 누르면 바로 아래 글 목록이 바뀐다. 최신/도장 순 · 우리 계열만.
   전체·최신에선 도장 많이 받은 쪽지 하나를 테이프 메모로 맨 위에 붙인다. 선배 조언 탭 위에는 선배 이야기(가상 사례).
   글 목록·댓글은 상자 없이 줄로만 나눈다. 미리보기는 본문 첫 줄만.
   읽기는 누구나, 쓰기·공감(도장)·댓글·신고는 로그인한 사람. 글쓴이는 학년 감자 얼굴 + 학교·학년만.
   글이 적으면 "예시" 표시를 단 앱 안 예시 글을 섞어 보여 준다(lib/communityExamples.js). */
export default function Community({ profile, signedIn, onLogin, onToast, onTrack }) {
  const [view, setView] = useState({ kind: 'list' }); // list | post | write | senior | example
  const [board, setBoard] = useState('all'); // all | 게시판 id
  const [sort, setSort] = useState('new');
  const [ours, setOurs] = useState(false);
  const [posts, setPosts] = useState(null); // null = 불러오는 중
  const [err, setErr] = useState('');
  const [moreSeniors, setMoreSeniors] = useState(false);
  const enabled = communityEnabled();
  // 탭을 빨리 바꾸면 앞 탭 목록이 늦게 도착해 덮어쓸 수 있다 → 마지막으로 부른 것만 받는다
  const ask = useRef(0);

  const load = useCallback(() => {
    if (!enabled) return setPosts([]);
    const n = ++ask.current;
    setPosts(null);
    setErr('');
    listPosts({ board, sort, major: ours ? profile.major : null })
      .then((list) => n === ask.current && setPosts(list))
      .catch((e) => {
        if (n !== ask.current) return;
        setErr(friendlyError(e, '글'));
        setPosts([]);
      });
  }, [enabled, board, sort, ours, profile.major]);
  useEffect(() => {
    if (view.kind === 'list') load();
  }, [load, view.kind]);

  const needLogin = () => {
    onToast('로그인하면 글쓰기·댓글·공감을 할 수 있어요.');
    onLogin();
  };

  if (view.kind === 'example') return <ExampleView id={view.id} profile={profile} onToast={onToast} onBack={() => setView({ kind: 'list' })} />;
  if (view.kind === 'senior') return <SeniorDetail s={view.s} onBack={() => setView({ kind: 'list' })} />;
  if (view.kind === 'write')
    return (
      <Write
        profile={profile}
        board={board === 'all' ? 'question' : board}
        onCancel={() => setView({ kind: 'list' })}
        onDone={(id, b) => {
          onTrack?.('post_create', { board: b });
          onToast('글을 올렸어요.');
          setBoard(b);
          setView({ kind: 'post', id });
        }}
      />
    );
  if (view.kind === 'post')
    return <PostView id={view.id} profile={profile} signedIn={signedIn} onNeedLogin={needLogin} onToast={onToast} onBack={() => setView({ kind: 'list' })} />;

  // 실제 글이 적을 때만 예시 글을 섞는다 (불러오는 중이거나 오류면 안 섞음)
  const real = posts ?? [];
  const fewPosts = !enabled || (posts !== null && !err && real.length < EXAMPLE_UNDER);
  const examples = fewPosts ? examplesFor({ board, major: ours ? profile.major : null }) : [];
  const rows = [...real, ...examples.map((e) => ({ ...withActs(e), example: true }))];
  if (sort === 'hot') rows.sort((a, b) => b.like_count - a.like_count);
  const open = (p) => setView(p.example ? { kind: 'example', id: p.id } : { kind: 'post', id: p.id });

  const writeBtn = enabled && (
    <button type="button" className="fab" onClick={() => (signedIn ? setView({ kind: 'write' }) : needLogin())}>
      <PencilIcon size={18} />
      글쓰기
    </button>
  );
  const status =
    enabled && posts === null ? (
      <ul className="cm-list cm-skel" aria-label="글을 불러오는 중" aria-busy="true">
        {[0, 1, 2].map((i) => (
          <li key={i}>
            <span />
            <span />
          </li>
        ))}
      </ul>
    ) : err ? (
      <div className="card empty state-error" role="alert">
        <p className="state-title">글을 못 불러왔어요</p>
        <p>{err}</p>
        <button type="button" className="btn outline sm" onClick={load}>
          글 다시 불러오기
        </button>
      </div>
    ) : null;

  const seniors = board === 'advice' ? collect(profile, 'all') : [];
  const shownSeniors = moreSeniors ? seniors : seniors.slice(0, 2);
  // 전체 · 최신에서만 도장 많이 받은 쪽지를 맨 위에 하나 붙인다
  const hot = board === 'all' && sort === 'new' ? rows.filter((p) => p.like_count >= HOT_MIN).sort((a, b) => b.like_count - a.like_count)[0] : null;
  const list = hot ? rows.filter((p) => p !== hot) : rows;
  const cats = [{ id: 'all', label: '전체' }, ...BOARDS];
  return (
    <div className="screen community">
      <header className="cm-top">
        <h1 className="cm-label">커뮤니티</h1>
        <p>선배도 처음엔 다 물어봤어요. 이름 없이 편하게.</p>
      </header>
      {!enabled && <p className="notice-soft">커뮤니티 글쓰기는 로그인 기능을 켠 앱에서 열려요. 지금은 예시 글만 보여요.</p>}

      <div className="cm-cats" role="tablist" aria-label="게시판">
        {cats.map((c) => (
          <button
            key={c.id}
            type="button"
            role="tab"
            aria-selected={board === c.id}
            onClick={() => {
              setBoard(c.id);
              setMoreSeniors(false);
            }}
          >
            {c.label}
          </button>
        ))}
      </div>
      <div className="cm-tools">
        <span className="cm-hint">{board === 'all' ? '모든 게시판의 쪽지' : BOARDS.find((b) => b.id === board).hint}</span>
        <button type="button" className="cm-sort" aria-pressed={sort === 'hot'} onClick={() => setSort((v) => (v === 'hot' ? 'new' : 'hot'))}>
          {sort === 'hot' ? '도장 순' : '최신 순'}
        </button>
        <button type="button" className="chip" aria-pressed={ours} onClick={() => setOurs((v) => !v)}>
          우리 계열만
        </button>
      </div>

      {seniors.length > 0 && (
        <section className="cm-seniors" aria-label="선배 이야기">
          <h2 className="cm-sub">
            선배 이야기 <small>가상 사례</small>
          </h2>
          <div className="list">
            {shownSeniors.map((s) => (
              <SeniorRow key={s.who} s={s} onOpen={(x) => setView({ kind: 'senior', s: x })} />
            ))}
          </div>
          {seniors.length > 2 && (
            <button type="button" className="link more-link" onClick={() => setMoreSeniors((v) => !v)}>
              {moreSeniors ? '접기' : `선배 이야기 ${seniors.length - 2}개 더 보기`}
            </button>
          )}
        </section>
      )}

      {status}
      {hot && <HotNote p={hot} onOpen={() => open(hot)} />}
      {list.length > 0 ? (
        <section aria-label="최신 글">
          <ul className="cm-list">
            {list.map((p) => (
              <PostRow key={p.id} p={p} showBoard={board === 'all'} onOpen={() => open(p)} />
            ))}
          </ul>
          {examples.length > 0 && <p className="cm-note">예시 글은 앱이 만든 본보기예요. 진짜 글이 쌓이면 사라져요.</p>}
        </section>
      ) : (
        !status && !hot && <p className="cm-empty">{ours ? '우리 계열 쪽지는 아직 없어요.' : '아직 붙은 쪽지가 없어요.'}</p>
      )}
      {writeBtn}
    </div>
  );
}


/* 글쓴이: "한림대 2학년"(짧게) / "한림대 미디어 2학년"(길게). 이름은 늘 익명 감자 */
function whoOf(a = {}) {
  const [, ...parts] = authorLine(a).split(' · ');
  const grade = a.grade ? `${a.grade}학년` : null;
  const school = parts[0] && parts[0] !== grade ? parts[0] : null;
  const rest = parts.filter((x) => x !== school && x !== grade);
  return { grade: a.grade || 0, short: [school, grade].filter(Boolean).join(' '), long: [school, ...rest, grade].filter(Boolean).join(' ') };
}

/* 학년마다 다른 감자: 1 씨감자 · 2 새싹 · 3 잎 두 장 · 4 이상 꽃 */
function Ava({ grade, size = 30 }) {
  const g = Math.min(4, grade || 1);
  return (
    <svg className="cm-ava" width={size} height={size} viewBox="0 0 30 30" role="img" aria-label={`${g}학년 감자`}>
      {g >= 2 && <path d="M15 9 C15 6 13 4.5 10.5 4.5 C11 7 12.5 8.5 15 9" fill="var(--m-leaf)" stroke="var(--m-line)" strokeWidth="1" />}
      {g >= 3 && <path d="M15 9 C15 6 17 4.5 19.5 4.5 C19 7 17.5 8.5 15 9" fill="var(--m-leaf)" stroke="var(--m-line)" strokeWidth="1" />}
      {g >= 4 && <circle cx="15" cy="4.2" r="2.4" fill="var(--stamp-red)" stroke="var(--m-line)" strokeWidth="0.9" />}
      <path d="M6 18 C6 11.5 10 9 15 9 C21 9 24.5 12 24.5 18 C24.5 24 20.5 27 15 27 C9.5 27 6 24 6 18 Z" fill="#d9b27c" stroke="var(--m-line)" strokeWidth="1.3" />
      <circle cx="12" cy="17.5" r="1.25" fill="var(--m-line)" />
      <circle cx="18.5" cy="17.5" r="1.25" fill="var(--m-line)" />
      <path d="M13.3 21 q2 1.5 4 0" stroke="var(--m-line)" strokeWidth="1.1" fill="none" strokeLinecap="round" />
    </svg>
  );
}

/* 도장(공감)·댓글 수. 0은 안 보여 준다 */
function Counts({ p }) {
  const comments = p.example ? p.comments.length : p.comment_count;
  if (!p.like_count && !comments) return null;
  return (
    <span className="cm-counts">
      {p.like_count > 0 && (
        <span className={`cm-like${p.liked ? ' on' : ''}`} aria-label={`공감 ${p.like_count}`}>
          <span className="cm-dot" aria-hidden="true" />
          도장 {p.like_count}
        </span>
      )}
      {comments > 0 && (
        <span className="cm-cmt" aria-label={`댓글 ${comments}`}>
          댓글 {comments}
        </span>
      )}
    </span>
  );
}

/* 도장 많이 받은 쪽지: 테이프로 붙인 메모 + 빨간 도장 */
function HotNote({ p, onOpen }) {
  const w = whoOf(p.author);
  return (
    <button type="button" className="cm-note-card" onClick={onOpen}>
      <span className="cm-who">
        <Ava grade={w.grade} size={26} />
        <span>{w.short}</span>
        {p.example && <span className="cm-ex">예시</span>}
      </span>
      <b className="cm-note-title">{p.title}</b>
      <span className="cm-row-body">{p.body}</span>
      <span className="cm-row-meta">
        <span>{BOARD_LABEL[p.board]}</span>
        {(p.example ? p.comments.length : p.comment_count) > 0 && <span className="cm-cmt">댓글 {p.example ? p.comments.length : p.comment_count}</span>}
      </span>
      <span className="cm-stamp" aria-label={`공감 ${p.like_count}`}>
        <small>쾅</small>
        <b>{p.like_count}</b>
      </span>
    </button>
  );
}

/* 게시판 안 쪽지 한 줄: 제목 → 본문 → 감자·학교 학년 · 시간 … 도장·댓글 */
function PostRow({ p, showBoard, onOpen }) {
  const w = whoOf(p.author);
  return (
    <li>
      <button type="button" className={`cm-row${p.image ? ' has-img' : ''}`} onClick={onOpen}>
        {p.image && <img className="cm-thumb" src={p.image} alt="" loading="lazy" />}
        <span className="cm-row-title">
          <b>{p.title}</b>
          {p.example && <span className="cm-ex">예시</span>}
        </span>
        <span className="cm-row-body">{p.body}</span>
        <span className="cm-row-meta">
          {showBoard && <span className="cm-row-board">{BOARD_LABEL[p.board]}</span>}
          <Ava grade={w.grade} size={18} />
          <span className="cm-row-author">{w.short}</span>
          {!p.example && <span>{timeAgo(p.created_at)}</span>}
          <Counts p={p} />
        </span>
      </button>
    </li>
  );
}

/* 글쓰기: 커뮤니티 글 보기와 같은 위 막대(뒤로 · 글쓰기) → 게시판 탭 → 제목 · 내용(줄로만 나눈 공책) → 사진 → 올리기 */
function Write({ profile, board: start, onCancel, onDone }) {
  const [board, setBoard] = useState(start);
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [photo, setPhoto] = useState(null); // { file, url }
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const hint = BOARDS.find((b) => b.id === board).hint;
  const w = whoOf(authorOf(profile));

  useEffect(() => () => photo && URL.revokeObjectURL(photo.url), [photo]);

  const pick = (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!file.type.startsWith('image/')) return setErr('사진 파일만 올릴 수 있어요.');
    if (file.size > IMAGE_MAX_MB * 1024 * 1024) return setErr(`사진은 ${IMAGE_MAX_MB}MB까지 올릴 수 있어요.`);
    setErr('');
    setPhoto({ file, url: URL.createObjectURL(file) });
  };

  const submit = async (e) => {
    e.preventDefault();
    if (!title.trim()) return setErr('제목을 적어 주세요.');
    if (!body.trim()) return setErr('내용을 적어 주세요.');
    setBusy(true);
    setErr('');
    let image = null;
    try {
      image = photo ? await uploadPostImage(photo.file) : null;
      const id = await createPost({ board, title: title.trim(), body: body.trim(), author: authorOf(profile), image });
      onDone(id, board);
    } catch (x) {
      removePostImage(image); // 사진만 올라가고 글이 실패하면 사진도 치운다
      setErr(navigator.onLine === false ? '인터넷 연결이 끊겨서 글을 못 올렸어요. 쓴 내용은 그대로 있으니 연결되면 다시 올려 주세요.' : x.message);
      setBusy(false);
    }
  };

  return (
    <form className="screen community cm-write" onSubmit={submit} noValidate>
      <header className="cm-nav">
        <button type="button" className="icon-btn" aria-label="취소" onClick={onCancel}>
          <BackIcon size={20} />
        </button>
        <h1>글쓰기</h1>
        <span />
      </header>
      <div className="cm-cats" role="radiogroup" aria-label="게시판 고르기">
        {BOARDS.map((b) => (
          <button key={b.id} type="button" role="radio" aria-checked={board === b.id} aria-selected={board === b.id} onClick={() => setBoard(b.id)}>
            {b.label}
          </button>
        ))}
      </div>
      <p className="cm-hint">{hint}</p>

      <div className="cm-sheet-write">
        <input className="cm-title-input" aria-label="제목" maxLength={TITLE_MAX} value={title} onChange={(e) => setTitle(e.target.value)} placeholder="제목" />
        <textarea className="cm-body-input" aria-label="내용" rows={6} maxLength={BODY_MAX} value={body} onChange={(e) => setBody(e.target.value)} placeholder="편하게 적어 주세요. 개인 연락처는 적지 말아 주세요." />
        {photo && (
          <div className="cm-photo-preview">
            <img src={photo.url} alt="첨부한 사진 미리보기" />
            <button type="button" className="cm-photo-x" aria-label="사진 삭제" onClick={() => setPhoto(null)}>
              ×
            </button>
          </div>
        )}
        <div className="cm-write-bar">
          <label className="cm-photo-btn">
            <input type="file" accept="image/*" onChange={pick} />
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <rect x="3" y="5" width="18" height="14" rx="2.5" />
              <circle cx="9" cy="10" r="1.6" />
              <path d="M21 16l-5-5-8 8" />
            </svg>
            {photo ? '사진 바꾸기' : '사진'}
          </label>
          <small className="count">
            {body.length} / {BODY_MAX}
          </small>
        </div>
      </div>

      <p className="cm-as">
        <Ava grade={w.grade} size={22} />
        <span>
          <b>익명 감자</b> {w.long}(으)로 올라가요. 이름·이메일은 보이지 않아요.
        </span>
      </p>
      {err && (
        <p className="error" role="alert">
          {err}
        </p>
      )}
      <button type="submit" className="btn primary block" disabled={busy}>
        {busy ? (photo ? '사진 올리는 중…' : '올리는 중…') : '올리기'}
      </button>
    </form>
  );
}

function PostView({ id, profile, signedIn, onNeedLogin, onToast, onBack }) {
  const [data, setData] = useState(null);
  const [err, setErr] = useState('');
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [confirmDel, setConfirmDel] = useState(false);

  const load = useCallback(
    () =>
      getPost(id)
        .then((d) => (d ? setData(d) : setErr('삭제됐거나 숨겨진 글이에요.')))
        .catch((e) => setErr(friendlyError(e, '글'))),
    [id]
  );
  useEffect(() => {
    load();
  }, [load]);

  const act = async (fn, done) => {
    if (!signedIn) return onNeedLogin();
    try {
      await fn();
      if (done) onToast(done);
      await load();
    } catch (e) {
      onToast(e.message);
    }
  };

  if (err)
    return (
      <div className="screen">
        <button type="button" className="link back-link" onClick={onBack}>
          ← 커뮤니티
        </button>
        <div className="card empty">
          <p>{err}</p>
        </div>
      </div>
    );
  if (!data) return <p className="fine screen">불러오는 중…</p>;
  const { post: p, comments } = data;

  const send = async (e) => {
    e.preventDefault();
    if (!text.trim()) return;
    setBusy(true);
    await act(() => addComment(p.id, text.trim(), authorOf(profile)));
    setText('');
    setBusy(false);
  };

  const w = whoOf(p.author);
  return (
    <div className="screen post-view cm-feed">
      <PostNav board={p.board} onBack={onBack} />
      <article className="cm-post">
        <div className="cm-who lg">
          <Ava grade={w.grade} size={38} />
          <div>
            <b>익명 감자</b>
            <span>
              {w.long} {timeAgo(p.created_at)}
            </span>
          </div>
        </div>
        <h1>{p.title}</h1>
        <p className="post-text">{p.body}</p>
        {p.image && <img className="cm-post-img" src={p.image} alt="글에 붙인 사진" loading="lazy" />}
        <div className="cm-post-actions">
          <button type="button" className={`cm-stamp-btn${p.liked ? ' on' : ''}`} aria-pressed={p.liked} aria-label={`공감 ${p.like_count}`} onClick={() => act(() => toggleLike(p.id))}>
            <small>{p.liked ? '쾅!' : '도장'}</small>
            <b>{p.like_count}</b>
          </button>
          <span className="cm-stamp-hint">{p.liked ? '도장 찍었어요' : '도움이 됐다면 도장 쾅'}</span>
          <span className="spacer" />
          {p.mine ? (
            confirmDel ? (
              <span className="record-actions">
                <button type="button" className="btn danger sm" onClick={() =>
                    deletePost(p.id, p.image)
                      .then(() => {
                        onToast('글을 삭제했어요.');
                        onBack();
                      })
                      .catch((e) => onToast(e.message))
                  }>
                  삭제
                </button>
                <button type="button" className="link" onClick={() => setConfirmDel(false)}>
                  취소
                </button>
              </span>
            ) : (
              <button type="button" className="link danger-link" onClick={() => setConfirmDel(true)}>
                내 글 삭제
              </button>
            )
          ) : (
            <button type="button" className="link muted-link" onClick={() => act(() => report(p.id), '신고했어요. 신고가 쌓이면 글이 숨겨져요.')}>
              신고
            </button>
          )}
        </div>
      </article>

      <section className="cm-comments" aria-label="댓글 목록">
        <h2 className="cm-sub">댓글 {comments.length}</h2>
        {comments.length ? (
          <ul>
            {comments.map((c) => (
              <Comment key={c.id} c={c}>
                {c.mine ? (
                  <button type="button" className="link danger-link" onClick={() => act(() => deleteComment(c.id), '댓글을 삭제했어요.')}>
                    삭제
                  </button>
                ) : (
                  <button type="button" className="link muted-link" onClick={() => act(() => report(p.id, c.id), '신고했어요.')}>
                    신고
                  </button>
                )}
              </Comment>
            ))}
          </ul>
        ) : (
          <p className="cm-empty">아직 아무도 답을 안 남겼어요.</p>
        )}
        <form className="comment-form cm-reply" onSubmit={send}>
          <input
            className="input"
            aria-label="댓글"
            maxLength={COMMENT_MAX}
            placeholder={signedIn ? '익명 감자로 답 남기기' : '로그인하면 댓글을 쓸 수 있어요'}
            value={text}
            onFocus={() => !signedIn && onNeedLogin()}
            onChange={(e) => setText(e.target.value)}
          />
          <button type="submit" className="btn primary sm" disabled={busy || !text.trim()}>
            등록
          </button>
        </form>
      </section>
    </div>
  );
}

function PostNav({ board, onBack }) {
  return (
    <header className="cm-nav">
      <button type="button" className="icon-btn" aria-label="뒤로" onClick={onBack}>
        <BackIcon size={20} />
      </button>
      <h1>{BOARD_LABEL[board]}</h1>
      <span />
    </header>
  );
}

function Comment({ c, children }) {
  const w = whoOf(c.author);
  return (
    <li className="cm-comment">
      <div className="cm-who">
        <Ava grade={w.grade} size={24} />
        <b>익명 감자</b>
        <span>
          {w.short} {c.created_at ? timeAgo(c.created_at) : ''}
        </span>
        <span className="spacer" />
        {children}
      </div>
      <p>{c.body}</p>
    </li>
  );
}

/* 예시 글 보기: 도장·댓글을 남길 수 있지만 이 기기에만 저장된다 (로그인 없이도) */
function ExampleView({ id, profile, onToast, onBack }) {
  const [, bump] = useState(0);
  const [text, setText] = useState('');
  const p = withActs(exampleById(id));
  const w = whoOf(p.author);
  const send = (e) => {
    e.preventDefault();
    if (!text.trim()) return;
    addExampleComment(p.id, text.trim(), authorOf(profile));
    setText('');
    bump((n) => n + 1);
  };
  return (
    <div className="screen post-view cm-feed">
      <PostNav board={p.board} onBack={onBack} />
      <article className="cm-post">
        <div className="cm-who lg">
          <Ava grade={w.grade} size={38} />
          <div>
            <b>익명 감자</b>
            <span>{w.long}</span>
          </div>
          <span className="spacer" />
          <span className="cm-ex">예시</span>
        </div>
        <h1>{p.title}</h1>
        <p className="post-text">{p.body}</p>
        <div className="cm-post-actions">
          <button
            type="button"
            className={`cm-stamp-btn${p.liked ? ' on' : ''}`}
            aria-pressed={p.liked}
            aria-label={`공감 ${p.like_count}`}
            onClick={() => {
              toggleExampleLike(p.id);
              bump((n) => n + 1);
            }}
          >
            <small>{p.liked ? '쾅!' : '도장'}</small>
            <b>{p.like_count}</b>
          </button>
          <span className="cm-stamp-hint">예시 글이라 도장·댓글은 이 휴대폰에만 남아요.</span>
        </div>
      </article>
      <section className="cm-comments" aria-label="댓글 목록">
        <h2 className="cm-sub">댓글 {p.comments.length}</h2>
        {p.comments.length ? (
          <ul>
            {p.comments.map((c, i) => (
              <Comment key={c.id ?? i} c={c}>
                {c.mine && (
                  <button
                    type="button"
                    className="link danger-link"
                    onClick={() => {
                      deleteExampleComment(p.id, c.id);
                      onToast('댓글을 삭제했어요.');
                      bump((n) => n + 1);
                    }}
                  >
                    삭제
                  </button>
                )}
              </Comment>
            ))}
          </ul>
        ) : (
          <p className="cm-empty">아직 아무도 답을 안 남겼어요.</p>
        )}
        <form className="comment-form cm-reply" onSubmit={send}>
          <input className="input" aria-label="댓글" maxLength={COMMENT_MAX} placeholder="익명 감자로 답 남기기" value={text} onChange={(e) => setText(e.target.value)} />
          <button type="submit" className="btn primary sm" disabled={!text.trim()}>
            등록
          </button>
        </form>
      </section>
    </div>
  );
}
