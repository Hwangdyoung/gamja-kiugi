import { useCallback, useEffect, useState } from 'react';
import PageHead from '../components/PageHead.jsx';
import { BackIcon, ChatIcon, ChevronIcon, HeartIcon, PencilIcon } from '../components/Icons.jsx';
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
        <header className="cm-top">
          <h1>커뮤니티</h1>
          <p>춘천 대학생끼리 이름 없이 묻고 답해요</p>
        </header>
        {!enabled && <p className="notice-soft">커뮤니티 글쓰기는 로그인 기능을 켠 앱에서 열려요. 지금은 예시 글만 보여요.</p>}

        <section className="cm-box" aria-label="게시판">
          <h2 className="cm-box-h">게시판</h2>
          <ul className="cm-boards">
            {BOARDS.map((b) => {
              const latest = rows.find((p) => p.board === b.id);
              return (
                <li key={b.id}>
                  <button type="button" className="cm-board" onClick={() => openBoard(b.id)}>
                    <b className="cm-board-name">{b.label}</b>
                    <span className="cm-board-latest">{latest ? latest.title : b.hint}</span>
                    {latest && !latest.example && isNew(latest) && <span className="cm-new" aria-label="새 글">N</span>}
                  </button>
                </li>
              );
            })}
          </ul>
        </section>

        {status}
        {hot.length > 0 && (
          <section className="cm-box" aria-label="실시간 인기 글">
            <h2 className="cm-box-h">실시간 인기 글</h2>
            <ul className="cm-hot">
              {hot.map((p) => (
                <li key={p.id}>
                  <HotCard p={p} onOpen={() => open(p)} />
                </li>
              ))}
            </ul>
          </section>
        )}
        {rows.length > 0 && (
          <section className="cm-box" aria-label="최신 글">
            <h2 className="cm-box-h">최신 글</h2>
            <ul className="cm-lines">
              {rows.slice(0, 8).map((p) => (
                <li key={p.id}>
                  <button type="button" className="cm-line" onClick={() => open(p)}>
                    {p.example && <span className="tag tag-example">예시</span>}
                    <span className="cm-line-title">{p.title}</span>
                    <span className="cm-line-board">{BOARD_LABEL[p.board]}</span>
                  </button>
                </li>
              ))}
            </ul>
            {examples.length > 0 && <p className="cm-note">'예시' 글은 이런 이야기를 나누면 된다는 걸 보여 주려고 만든 글이에요.</p>}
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
        <div className="cm-nav-title">
          <h1>{meta.label}</h1>
          <p>{meta.hint}</p>
        </div>
        <span className="cm-nav-pad" />
      </header>

      <div className="cm-tools">
        <div className="cm-sort" role="tablist" aria-label="정렬">
          <button type="button" role="tab" aria-selected={sort === 'new'} onClick={() => setSort('new')}>
            최신
          </button>
          <button type="button" role="tab" aria-selected={sort === 'hot'} onClick={() => setSort('hot')}>
            인기
          </button>
        </div>
        <button type="button" className="cm-toggle" aria-pressed={ours} onClick={() => setOurs((v) => !v)}>
          우리 계열만
        </button>
      </div>

      {seniors.length > 0 && (
        <section className="cm-box" aria-label="선배 이야기">
          <h2 className="cm-box-h">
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
        <section aria-label="글 목록">
          <ul className="cm-list">
            {rows.map((p) => (
              <PostRow key={p.id} p={p} onOpen={() => open(p)} />
            ))}
          </ul>
          {examples.length > 0 && <p className="cm-note">'예시' 표시가 붙은 글은 실제 사용자가 쓴 글이 아니에요.</p>}
        </section>
      ) : (
        !status && (
          <div className="card empty">
            <p>
              {ours ? '우리 계열 글이 아직 없어요.' : '아직 글이 없어요.'}
              <br />첫 글을 남겨 보세요.
            </p>
          </div>
        )
      )}
      {writeBtn}
    </div>
  );
}

const isNew = (p) => Date.now() - new Date(p.created_at) < 24 * 3600 * 1000;
// "익명 감자 · 한림대 · 미디어 · 2학년" → 이름과 나머지
const splitAuthor = (a) => {
  const [name, ...rest] = authorLine(a).split(' · ');
  return { name, rest: rest.join(' · ') };
};

/* 글쓴이 자리의 작은 감자 얼굴 */
function Ava({ size = 30 }) {
  return (
    <svg className="cm-ava" width={size} height={size} viewBox="0 0 30 30" aria-hidden="true">
      <rect width="30" height="30" rx="9" fill="var(--muted)" />
      <ellipse cx="15" cy="17" rx="9.5" ry="8.5" fill="#d8b884" />
      <circle cx="12" cy="16" r="1.2" fill="#3a2a1a" />
      <circle cx="18" cy="16" r="1.2" fill="#3a2a1a" />
      <path d="M13 20 q2 1.4 4 0" stroke="#3a2a1a" strokeWidth="1.1" fill="none" strokeLinecap="round" />
    </svg>
  );
}

function Counts({ p }) {
  const comments = p.example ? p.comments.length : p.comment_count;
  return (
    <span className="cm-counts">
      <span className={`cm-like${p.liked ? ' on' : ''}`} aria-label={`공감 ${p.like_count}`}>
        <HeartIcon size={13} on={p.liked} />
        {p.like_count}
      </span>
      <span className="cm-cmt" aria-label={`댓글 ${comments}`}>
        <ChatIcon size={13} />
        {comments}
      </span>
    </span>
  );
}

/* 실시간 인기 글 카드: 글쓴이 → 제목 → 본문 두 줄 → 게시판 | 공감·댓글 */
function HotCard({ p, onOpen }) {
  const { name, rest } = splitAuthor(p.author);
  return (
    <button type="button" className="cm-hotcard" onClick={onOpen}>
      <span className="cm-who">
        <Ava size={26} />
        <b>{name}</b>
        <span>{p.example ? rest : timeAgo(p.created_at)}</span>
      </span>
      <span className="cm-row-title">
        {p.example && <span className="tag tag-example">예시</span>}
        <b>{p.title}</b>
      </span>
      <span className="cm-row-body two">{p.body}</span>
      <span className="cm-row-meta">
        <span>{BOARD_LABEL[p.board]}</span>
        <Counts p={p} />
      </span>
    </button>
  );
}

/* 게시판 안 글 한 줄: 제목 → 본문 → 시간 | 익명 감자 · 학교 ... 공감·댓글 */
function PostRow({ p, onOpen }) {
  const { name, rest } = splitAuthor(p.author);
  return (
    <li>
      <button type="button" className="cm-row" onClick={onOpen}>
        <span className="cm-row-title">
          {p.example && <span className="tag tag-example">예시</span>}
          <b>{p.title}</b>
        </span>
        <span className="cm-row-body two">{p.body}</span>
        <span className="cm-row-meta">
          {!p.example && <span>{timeAgo(p.created_at)}</span>}
          <span className="cm-row-author">
            {name}
            {rest && ` · ${rest}`}
          </span>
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

  const { name, rest } = splitAuthor(p.author);
  return (
    <div className="screen post-view cm-feed">
      <PostNav board={p.board} onBack={onBack} />
      <article className="cm-post">
        <div className="cm-who lg">
          <Ava size={36} />
          <div>
            <b>{name}</b>
            <span>
              {rest}
              {rest && ' · '}
              {timeAgo(p.created_at)}
            </span>
          </div>
        </div>
        <h1>{p.title}</h1>
        <p className="post-text">{p.body}</p>
        <span className="cm-row-meta">
          <Counts p={{ ...p, comment_count: comments.length }} />
        </span>
        <div className="cm-post-actions">
          <button type="button" className={`cm-act${p.liked ? ' on' : ''}`} aria-pressed={p.liked} onClick={() => act(() => toggleLike(p.id))}>
            <HeartIcon size={15} on={p.liked} /> 공감 {p.like_count}
          </button>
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
          <p className="cm-note">아직 댓글이 없어요. 첫 댓글을 남겨 보세요.</p>
        )}
      </section>
      <form className="comment-form cm-reply" onSubmit={send}>
        <input
          className="input"
          aria-label="댓글"
          maxLength={COMMENT_MAX}
          placeholder={signedIn ? '익명으로 댓글 남기기' : '로그인하면 댓글을 쓸 수 있어요'}
          value={text}
          onFocus={() => !signedIn && onNeedLogin()}
          onChange={(e) => setText(e.target.value)}
        />
        <button type="submit" className="btn primary sm" disabled={busy || !text.trim()}>
          등록
        </button>
      </form>
    </div>
  );
}

function PostNav({ board, onBack }) {
  return (
    <header className="cm-nav">
      <button type="button" className="icon-btn" aria-label="뒤로" onClick={onBack}>
        <BackIcon size={20} />
      </button>
      <div className="cm-nav-title">
        <h1>{BOARD_LABEL[board]}</h1>
      </div>
      <span className="cm-nav-pad" />
    </header>
  );
}

function Comment({ c, children }) {
  const { name, rest } = splitAuthor(c.author);
  return (
    <li className="cm-comment">
      <div className="cm-who">
        <Ava size={24} />
        <b>{name}</b>
        <span>{rest}</span>
        <span className="spacer" />
        {children}
      </div>
      <p>{c.body}</p>
      {c.created_at && <span className="cm-time">{timeAgo(c.created_at)}</span>}
    </li>
  );
}

/* 예시 글 보기: 읽기만 (공감·댓글·신고 없음) */
function ExampleView({ p, onBack }) {
  const { name, rest } = splitAuthor(p.author);
  return (
    <div className="screen post-view cm-feed">
      <PostNav board={p.board} onBack={onBack} />
      <article className="cm-post">
        <div className="cm-who lg">
          <Ava size={36} />
          <div>
            <b>{name}</b>
            <span>{rest}</span>
          </div>
          <span className="spacer" />
          <span className="tag tag-example">예시</span>
        </div>
        <h1>{p.title}</h1>
        <p className="post-text">{p.body}</p>
        <span className="cm-row-meta">
          <Counts p={{ ...p, example: true }} />
        </span>
        <p className="cm-note">커뮤니티 사용법을 보여 주려고 만든 예시 글이에요. 공감·댓글·신고는 실제 글에서 할 수 있어요.</p>
      </article>
      <section className="cm-comments" aria-label="댓글 목록">
        {p.comments.length ? (
          <ul>
            {p.comments.map((c, i) => (
              <Comment key={i} c={c} />
            ))}
          </ul>
        ) : (
          <p className="cm-note">아직 댓글이 없어요.</p>
        )}
      </section>
    </div>
  );
}
