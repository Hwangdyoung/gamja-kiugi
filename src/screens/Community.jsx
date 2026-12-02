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
    const hot = [...rows].filter((p) => p.like_count >= HOT_MIN).sort((a, b) => b.like_count - a.like_count).slice(0, 3);
    return (
      <div className="screen community">
        <PageHead title="같이 묻고, 같이 크자." lead="춘천 대학생끼리 이름 없이 묻고 답하는 곳이에요." />
        {!enabled && <p className="notice-soft">커뮤니티 글쓰기는 로그인 기능을 켠 앱에서 열려요. 지금은 예시 글만 보여요.</p>}

        <section className="cm-group" aria-label="게시판">
          <h2 className="cm-h">게시판</h2>
          <ul className="cm-sheet cm-boards">
            {BOARDS.map((b) => {
              const latest = rows.find((p) => p.board === b.id);
              return (
                <li key={b.id}>
                  <button type="button" className="cm-board" onClick={() => openBoard(b.id)}>
                    <b className={`cm-board-name board-${b.id}`}>{b.label}</b>
                    <span className="cm-board-latest">{latest ? latest.title : b.hint}</span>
                    <ChevronIcon size={16} />
                  </button>
                </li>
              );
            })}
          </ul>
        </section>

        {status}
        {hot.length > 0 && (
          <section className="cm-group" aria-label="인기 글">
            <h2 className="cm-h">
              인기 글 <small>공감 {HOT_MIN}개 이상</small>
            </h2>
            <ul className="cm-sheet">
              {hot.map((p) => (
                <PostRow key={p.id} p={p} showBoard hot onOpen={() => open(p)} />
              ))}
            </ul>
          </section>
        )}
        {rows.length > 0 && (
          <section className="cm-group" aria-label="최신 글">
            <h2 className="cm-h">최신 글</h2>
            <ul className="cm-sheet">
              {rows.map((p) => (
                <PostRow key={p.id} p={p} showBoard onOpen={() => open(p)} />
              ))}
            </ul>
            {examples.length > 0 && <p className="disclaimer">'예시' 표시가 붙은 글은 이런 이야기를 나누면 된다는 걸 보여 주려고 만든 글이에요.</p>}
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
    <div className="screen community">
      <header className="cm-board-head">
        <button type="button" className="icon-btn" aria-label="게시판 목록으로" onClick={() => setBoard('home')}>
          <BackIcon size={20} />
        </button>
        <div>
          <h1 className={`board-${board}`}>{meta.label}</h1>
          <p>{meta.hint}</p>
        </div>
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
        <button type="button" className="chip" aria-pressed={ours} onClick={() => setOurs((v) => !v)}>
          우리 계열만
        </button>
      </div>

      {seniors.length > 0 && (
        <section className="cm-group" aria-label="선배 이야기">
          <h2 className="cm-h">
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
        <section className="cm-group" aria-label="글 목록">
          {board === 'advice' && <h2 className="cm-h">선배가 쓴 조언</h2>}
          <ul className="cm-sheet">
            {rows.map((p) => (
              <PostRow key={p.id} p={p} onOpen={() => open(p)} />
            ))}
          </ul>
          {examples.length > 0 && <p className="disclaimer">'예시' 표시가 붙은 글은 실제 사용자가 쓴 글이 아니에요.</p>}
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

/* 글 한 줄: 제목 → 본문 한 줄 → 시간·글쓴이 | 공감·댓글 수 (익명 커뮤니티에서 흔한 모양) */
function PostRow({ p, showBoard, hot, onOpen }) {
  const comments = p.example ? p.comments.length : p.comment_count;
  return (
    <li>
      <button type="button" className={`cm-row${hot ? ' is-hot' : ''}`} onClick={onOpen}>
        <span className="cm-row-title">
          {p.example && <span className="tag tag-example">예시</span>}
          <b>{p.title}</b>
        </span>
        <span className="cm-row-body">{p.body}</span>
        <span className="cm-row-meta">
          {showBoard && <span className={`cm-row-board board-${p.board}`}>{BOARD_LABEL[p.board]}</span>}
          {!p.example && <span>{timeAgo(p.created_at)}</span>}
          <span className="cm-row-author">{authorLine(p.author)}</span>
          <span className="cm-row-counts">
            <span className={`cm-like${p.liked ? ' on' : ''}`} aria-label={`공감 ${p.like_count}`}>
              <HeartIcon size={13} on={p.liked} />
              {p.like_count}
            </span>
            <span className="cm-cmt" aria-label={`댓글 ${comments}`}>
              <ChatIcon size={13} />
              {comments}
            </span>
          </span>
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

  return (
    <div className="screen post-view">
      <button type="button" className="link back-link" onClick={onBack}>
        ← 커뮤니티
      </button>
      <article className="card post-full">
        <span className={`tag board-${p.board}`}>{BOARD_LABEL[p.board]}</span>
        <h1>{p.title}</h1>
        <p className="post-meta">
          <span>{authorLine(p.author)}</span>
          <span>{timeAgo(p.created_at)}</span>
        </p>
        <p className="post-text">{p.body}</p>
        <div className="post-actions">
          <button type="button" className={`like-btn${p.liked ? ' on' : ''}`} aria-pressed={p.liked} onClick={() => act(() => toggleLike(p.id))}>
            <HeartIcon size={18} on={p.liked} /> 공감 {p.like_count}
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

      <section className="cm-group" aria-label="댓글 목록">
        <div className="section-head">
          <h2>
            댓글 <span className="muted">{comments.length}</span>
          </h2>
        </div>
        {comments.length ? (
          <ul className="comments">
            {comments.map((c) => (
              <li key={c.id} className="comment">
                <p>{c.body}</p>
                <span className="post-meta">
                  <span>{authorLine(c.author)}</span>
                  <span>{timeAgo(c.created_at)}</span>
                  <span className="spacer" />
                  {c.mine ? (
                    <button type="button" className="link danger-link" onClick={() => act(() => deleteComment(c.id), '댓글을 지웠어요.')}>
                      지우기
                    </button>
                  ) : (
                    <button type="button" className="link muted-link" onClick={() => act(() => report(p.id, c.id), '신고했어요.')}>
                      신고
                    </button>
                  )}
                </span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="fine">아직 댓글이 없어요.</p>
        )}
        <form className="comment-form" onSubmit={send}>
          <input
            className="input"
            aria-label="댓글"
            maxLength={COMMENT_MAX}
            placeholder={signedIn ? '댓글 남기기' : '로그인하면 댓글을 쓸 수 있어요'}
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

/* 예시 글 보기: 읽기만 (공감·댓글·신고 없음) */
function ExampleView({ p, onBack }) {
  return (
    <div className="screen post-view">
      <button type="button" className="link back-link" onClick={onBack}>
        ← 커뮤니티
      </button>
      <article className="card post-full">
        <span className="post-tags">
          <span className="tag tag-example">예시</span>
          <span className={`tag board-${p.board}`}>{BOARD_LABEL[p.board]}</span>
        </span>
        <h1>{p.title}</h1>
        <p className="post-meta">
          <span>{authorLine(p.author)}</span>
        </p>
        <p className="post-text">{p.body}</p>
        <p className="disclaimer">커뮤니티 사용법을 보여 주려고 만든 예시 글이에요. 공감·댓글·신고는 실제 글에서 할 수 있어요.</p>
      </article>

      <section className="cm-group" aria-label="댓글 목록">
        <div className="section-head">
          <h2>
            댓글 <span className="muted">{p.comments.length}</span>
          </h2>
        </div>
        {p.comments.length ? (
          <ul className="comments">
            {p.comments.map((c, i) => (
              <li key={i} className="comment">
                <p>{c.body}</p>
                <span className="post-meta">
                  <span>{authorLine(c.author)}</span>
                </span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="fine">아직 댓글이 없어요.</p>
        )}
      </section>
    </div>
  );
}
