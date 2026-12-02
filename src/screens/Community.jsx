import { useCallback, useEffect, useState } from 'react';
import PageHead from '../components/PageHead.jsx';
import { BackIcon, PencilIcon } from '../components/Icons.jsx';
import { SeniorDetail, SeniorRow, collect } from '../components/SeniorStories.jsx';
import {
  BOARDS,
  BOARD_LABEL,
  BODY_MAX,
  COMMENT_MAX,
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
  report,
  timeAgo,
  toggleLike,
} from '../lib/community.js';
import { EXAMPLE_UNDER, exampleById, examplesFor } from '../lib/communityExamples.js';

const HOT_MIN = 3; // 공감이 이만큼은 돼야 인기 글

/* 커뮤니티 (11/20 → 12/2 익명 커뮤니티 모양으로)
   첫 화면(home): 게시판 목록(게시판마다 최신 글 제목) → 인기 글 → 최신 글.
   게시판을 누르면 그 게시판 글 목록(최신/인기 · 우리 계열만). 선배 조언 게시판 맨 위에는 선배 이야기(가상 사례).
   글 줄은 카드 대신 줄 노트 한 장 위에 한 줄씩: 제목 → 본문 한 줄 → 시간·글쓴이 | 공감·댓글 수.
   읽기는 누구나, 쓰기·공감·댓글·신고는 로그인한 사람. 글쓴이는 "익명 감자 · 학교 · 계열 · 학년"으로만 보인다.
   글이 적으면 "예시" 표시를 단 앱 안 예시 글을 섞어 보여 준다(lib/communityExamples.js). */
export default function Community({ profile, signedIn, onLogin, onToast, onTrack }) {
  const [view, setView] = useState({ kind: 'list' }); // list | post | write | senior | example
  const [board, setBoard] = useState('home'); // home | 게시판 id
  const [sort, setSort] = useState('new');
  const [ours, setOurs] = useState(false);
  const [posts, setPosts] = useState(null); // null = 불러오는 중
  const [err, setErr] = useState('');
  const [moreSeniors, setMoreSeniors] = useState(false);
  const enabled = communityEnabled();
  const home = board === 'home';

  const load = useCallback(() => {
    if (!enabled) return setPosts([]);
    setPosts(null);
    setErr('');
    listPosts({ board: home ? 'all' : board, sort: home ? 'new' : sort, major: !home && ours ? profile.major : null })
      .then(setPosts)
      .catch((e) => {
        setErr(e.message);
        setPosts([]);
      });
  }, [enabled, home, board, sort, ours, profile.major]);
  useEffect(() => {
    if (view.kind === 'list') load();
  }, [load, view.kind]);

  const needLogin = () => {
    onToast('로그인하면 글쓰기·댓글·공감을 할 수 있어요.');
    onLogin();
  };
  const openBoard = (id) => {
    setBoard(id);
    setSort('new');
    setOurs(false);
  };

  if (view.kind === 'example') return <ExampleView p={exampleById(view.id)} onBack={() => setView({ kind: 'list' })} />;
  if (view.kind === 'senior') return <SeniorDetail s={view.s} onBack={() => setView({ kind: 'list' })} />;
  if (view.kind === 'write')
    return (
      <Write
        profile={profile}
        board={home ? 'question' : board}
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
  const examples = fewPosts ? (home ? examplesFor({ board: 'all' }) : examplesFor({ board, major: ours ? profile.major : null })) : [];
  const rows = [...real, ...examples.map((e) => ({ ...e, example: true }))];
  if (!home && sort === 'hot') rows.sort((a, b) => b.like_count - a.like_count);
  const open = (p) => setView(p.example ? { kind: 'example', id: p.id } : { kind: 'post', id: p.id });

  const writeBtn = enabled && (
    <button type="button" className="fab" onClick={() => (signedIn ? setView({ kind: 'write' }) : needLogin())}>
      <PencilIcon size={18} />
      글쓰기
    </button>
  );
  const status =
    enabled && posts === null ? (
      <p className="fine">글을 불러오는 중…</p>
    ) : err ? (
      <div className="card empty">
        <p>{err}</p>
        <button type="button" className="btn outline sm" onClick={load}>
          다시 불러오기
        </button>
      </div>
    ) : null;

  if (home) {
    const hot = [...rows].filter((p) => p.like_count >= HOT_MIN).sort((a, b) => b.like_count - a.like_count).slice(0, 2);
    return (
      <div className="screen community cm-home">
        <h1 className="cm-label">커뮤니티</h1>
        {!enabled && <p className="notice-soft">커뮤니티 글쓰기는 로그인 기능을 켠 앱에서 열려요. 지금은 예시 글만 보여요.</p>}

        <section className="cm-sheet" aria-label="게시판">
          <h2 className="cm-sheet-h">게시판</h2>
          <ul>
            {BOARDS.map((b) => {
              const latest = rows.find((p) => p.board === b.id);
              return (
                <li key={b.id}>
                  <button type="button" className="cm-board" onClick={() => openBoard(b.id)}>
                    <b className="cm-board-name">{b.label}</b>
                    <span className="cm-board-latest">{latest ? latest.title : '아직 붙은 쪽지가 없어요'}</span>
                    {latest && !latest.example && isNew(latest) && <span className="cm-new" aria-label="새 글">N</span>}
                  </button>
                </li>
              );
            })}
          </ul>
        </section>

        {status}
        {hot.length > 0 && (
          <section className="cm-hot" aria-label="실시간 인기 글">
            <h2 className="cm-sheet-h">
              도장 많이 받은 쪽지 <small>공감 {HOT_MIN}개부터</small>
            </h2>
            {hot.map((p) => (
              <HotNote key={p.id} p={p} onOpen={() => open(p)} />
            ))}
          </section>
        )}
        {rows.length > 0 && (
          <section className="cm-sheet" aria-label="최신 글">
            <h2 className="cm-sheet-h">방금 붙은 쪽지</h2>
            <ul>
              {rows.slice(0, 8).map((p) => (
                <li key={p.id}>
                  <button type="button" className="cm-line" onClick={() => open(p)}>
                    <span className="cm-line-title">{p.title}</span>
                    {p.example && <span className="cm-ex">예시</span>}
                    <span className="cm-line-board">{BOARD_LABEL[p.board]}</span>
                  </button>
                </li>
              ))}
            </ul>
            {examples.length > 0 && <p className="cm-note">예시 글은 앱이 만든 본보기예요. 진짜 글이 쌓이면 사라져요.</p>}
          </section>
        )}
        {writeBtn}
      </div>
    );
  }

  const meta = BOARDS.find((b) => b.id === board);
  const seniors = board === 'advice' ? collect(profile, 'all') : [];
  const shownSeniors = moreSeniors ? seniors : seniors.slice(0, 2);
  return (
    <div className="screen community cm-feed">
      <header className="cm-nav">
        <button type="button" className="icon-btn" aria-label="게시판 목록으로" onClick={() => setBoard('home')}>
          <BackIcon size={20} />
        </button>
        <h1>{meta.label}</h1>
        <span />
      </header>

      <div className="cm-tools">
        <div className="seg" role="tablist" aria-label="정렬">
          <button type="button" role="tab" aria-selected={sort === 'new'} onClick={() => setSort('new')}>
            최신
          </button>
          <button type="button" role="tab" aria-selected={sort === 'hot'} onClick={() => setSort('hot')}>
            도장 순
          </button>
        </div>
        <button type="button" className="chip" aria-pressed={ours} onClick={() => setOurs((v) => !v)}>
          우리 계열만
        </button>
      </div>

      {seniors.length > 0 && (
        <section className="cm-sheet" aria-label="선배 이야기">
          <h2 className="cm-sheet-h">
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
      {rows.length > 0 ? (
        <section className="cm-sheet flush" aria-label="글 목록">
          <ul>
            {rows.map((p) => (
              <PostRow key={p.id} p={p} onOpen={() => open(p)} />
            ))}
          </ul>
          {examples.length > 0 && <p className="cm-note">예시 글은 앱이 만든 본보기예요.</p>}
        </section>
      ) : (
        !status && <p className="cm-empty">{ours ? '우리 계열 쪽지는 아직 없어요.' : '아직 붙은 쪽지가 없어요.'}</p>
      )}
      {writeBtn}
    </div>
  );
}

const isNew = (p) => Date.now() - new Date(p.created_at) < 24 * 3600 * 1000;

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
      <span className="cm-row-body two">{p.body}</span>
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
function PostRow({ p, onOpen }) {
  const w = whoOf(p.author);
  return (
    <li>
      <button type="button" className="cm-row" onClick={onOpen}>
        <span className="cm-row-title">
          <b>{p.title}</b>
          {p.example && <span className="cm-ex">예시</span>}
        </span>
        <span className="cm-row-body two">{p.body}</span>
        <span className="cm-row-meta">
          <Ava grade={w.grade} size={18} />
          <span className="cm-row-author">{w.short}</span>
          {!p.example && <span>{timeAgo(p.created_at)}</span>}
          <Counts p={p} />
        </span>
      </button>
    </li>
  );
}

function Write({ profile, board: start, onCancel, onDone }) {
  const [board, setBoard] = useState(start);
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const hint = BOARDS.find((b) => b.id === board).hint;

  const submit = async (e) => {
    e.preventDefault();
    if (!title.trim()) return setErr('제목을 적어 주세요.');
    if (!body.trim()) return setErr('내용을 적어 주세요.');
    setBusy(true);
    setErr('');
    try {
      const id = await createPost({ board, title: title.trim(), body: body.trim(), author: authorOf(profile) });
      onDone(id, board);
    } catch (x) {
      setErr(x.message);
      setBusy(false);
    }
  };

  return (
    <form className="screen write" onSubmit={submit} noValidate>
      <button type="button" className="link back-link" onClick={onCancel}>
        ← 취소
      </button>
      <h1 className="write-title">글쓰기</h1>
      <div className="seg" role="radiogroup" aria-label="게시판 고르기">
        {BOARDS.map((b) => (
          <button key={b.id} type="button" role="radio" aria-checked={board === b.id} aria-selected={board === b.id} onClick={() => setBoard(b.id)}>
            {b.label}
          </button>
        ))}
      </div>
      <p className="muted small">{hint}</p>
      <div className="field">
        <label htmlFor="post-title">제목</label>
        <input id="post-title" className="input" maxLength={TITLE_MAX} value={title} onChange={(e) => setTitle(e.target.value)} placeholder="한 줄로" />
      </div>
      <div className="field">
        <label htmlFor="post-body">내용</label>
        <textarea id="post-body" className="input textarea" rows={8} maxLength={BODY_MAX} value={body} onChange={(e) => setBody(e.target.value)} placeholder="편하게 적어 주세요. 개인 연락처는 적지 말아 주세요." />
        <small className="count">
          {body.length} / {BODY_MAX}
        </small>
      </div>
      <p className="notice-soft">
        <b>{authorLine(authorOf(profile))}</b>(으)로 올라가요. 이름·이메일은 보이지 않아요.
      </p>
      {err && (
        <p className="error" role="alert">
          {err}
        </p>
      )}
      <button type="submit" className="btn primary block" disabled={busy}>
        {busy ? '올리는 중…' : '올리기'}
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
        .then((d) => (d ? setData(d) : setErr('지워졌거나 숨겨진 글이에요.')))
        .catch((e) => setErr(e.message)),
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
                    deletePost(p.id)
                      .then(() => {
                        onToast('글을 지웠어요.');
                        onBack();
                      })
                      .catch((e) => onToast(e.message))
                  }>
                  지우기
                </button>
                <button type="button" className="link" onClick={() => setConfirmDel(false)}>
                  취소
                </button>
              </span>
            ) : (
              <button type="button" className="link danger-link" onClick={() => setConfirmDel(true)}>
                내 글 지우기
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
        <h2 className="cm-sheet-h">댓글 {comments.length}</h2>
        {comments.length ? (
          <ul>
            {comments.map((c) => (
              <Comment key={c.id} c={c}>
                {c.mine ? (
                  <button type="button" className="link danger-link" onClick={() => act(() => deleteComment(c.id), '댓글을 지웠어요.')}>
                    지우기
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

/* 예시 글 보기: 읽기만 (공감·댓글·신고 없음) */
function ExampleView({ p, onBack }) {
  const w = whoOf(p.author);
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
          <span className="cm-stamp-btn on" aria-hidden="true">
            <small>쾅</small>
            <b>{p.like_count}</b>
          </span>
          <span className="cm-stamp-hint">커뮤니티 사용법을 보여 주려고 만든 예시 글이에요. 도장·댓글은 진짜 글에서 남길 수 있어요.</span>
        </div>
      </article>
      <section className="cm-comments" aria-label="댓글 목록">
        <h2 className="cm-sheet-h">댓글 {p.comments.length}</h2>
        {p.comments.length ? (
          <ul>
            {p.comments.map((c, i) => (
              <Comment key={i} c={c} />
            ))}
          </ul>
        ) : (
          <p className="cm-empty">아직 아무도 답을 안 남겼어요.</p>
        )}
      </section>
    </div>
  );
}
