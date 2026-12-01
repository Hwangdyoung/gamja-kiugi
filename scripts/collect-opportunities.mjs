/* 기회 후보 수집기 (GitHub Actions가 매주 돌린다. 손으로는: node scripts/collect-opportunities.mjs)

   1. scripts/opportunity-sources.json의 게시판 목록 화면을 읽고, 제목에 모집·서포터즈·공모전 같은 말이 든 글을 고른다.
   2. 이미 기회 목록(src/data/opportunities.json)에 있는 글은 뺀다.
   3. ANTHROPIC_API_KEY가 있으면 글 본문을 Claude에게 보내 기회 목록과 같은 모양(유형·기관·마감일·대상…)으로 정리하고,
      대학생이 지원할 수 없는 글(직원 채용·대학원 입시·수강 안내 등)은 걸러 낸다. 키가 없으면 제목과 링크만 남긴다.
   4. 지금 있는 기회의 링크가 살아 있는지도 확인한다.
   결과는 data/opportunity-candidates.json(후보)과 PR 본문(markdown)으로 남긴다.
   앱에는 바로 들어가지 않는다: 사람이 PR에서 보고 opportunities.json으로 옮기고 학과 경로(paths)에 넣어야 보인다. */
import { createHash } from 'node:crypto';
import fs from 'node:fs/promises';
import Anthropic from '@anthropic-ai/sdk';
import { betaZodOutputFormat } from '@anthropic-ai/sdk/helpers/beta/zod';
import { z } from 'zod';
import { TYPES } from '../src/lib/data.js';

const DATA = 'src/data/opportunities.json';
const SOURCES = 'scripts/opportunity-sources.json';
const OUT = 'data/opportunity-candidates.json';
const BODY = process.argv[2] ?? 'opportunity-pr-body.md';
const MAX_NEW = 15; // 한 번에 Claude로 읽는 글 수 (비용 상한)
const UA = 'Mozilla/5.0 (compatible; gamja-kiugi-collector; +https://gamja-kiugi.vercel.app)';
const KEYWORDS = /서포터즈|기자단|공모전|경진대회|인턴|현장실습|일경험|체험형|대외활동|모집|채용|봉사단|멘토|해커톤|캠프|아카데미/;
const SKIP = /합격자|결과\s*발표|선정\s*결과|대학원|신입생|편입|전과|휴학|수강|생활관|성적/;

const decode = (s) =>
  s
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&#(\d+);/g, (_, n) => String.fromCharCode(Number(n)));
const textOf = (html) => decode(html.replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim();

/* 같은 글이 쪽수 매개변수만 달라 두 번 잡히지 않게 주소를 다듬는다 */
function normalize(u) {
  const url = new URL(u);
  for (const k of [...url.searchParams.keys()]) if (/offset|limit|page|pageIndex/i.test(k)) url.searchParams.delete(k);
  url.hash = '';
  return url.toString();
}

async function get(url) {
  const res = await fetch(url, { headers: { 'user-agent': UA }, redirect: 'follow', signal: AbortSignal.timeout(20000) });
  return { ok: res.ok, status: res.status, text: res.ok ? await res.text() : '' };
}

/* 목록 화면에서 후보 글 링크 고르기 */
function pickLinks(html, base) {
  const out = new Map();
  for (const m of html.matchAll(/<a\b[^>]*href=["']([^"']+)["'][^>]*>([\s\S]*?)<\/a>/g)) {
    const href = decode(m[1]);
    if (href.startsWith('#') || href.startsWith('javascript')) continue;
    const title = textOf(m[2]).replace(/^\[[^\]]*\]\s*/, '');
    if (title.length < 8 || !KEYWORDS.test(title) || SKIP.test(title)) continue;
    let url;
    try {
      url = normalize(new URL(href, base).toString());
    } catch {
      continue;
    }
    if (url === normalize(base)) continue;
    if (!out.has(url)) out.set(url, title);
  }
  return [...out].map(([url, title]) => ({ url, title }));
}

/* 글 본문: 본문 영역을 못 찾으면 화면 전체 글자를 쓴다. 너무 길면 앞부분만 (공고 핵심은 위에 있다) */
function articleText(html) {
  const body = html.match(/<(article|main)\b[\s\S]*?<\/\1>/i)?.[0] ?? html;
  return textOf(body.replace(/<(script|style|nav|header|footer)\b[\s\S]*?<\/\1>/gi, ' ')).slice(0, 8000);
}

const Candidate = z.object({
  relevant: z.boolean().describe('춘천·강원 대학생(또는 온라인으로 참여 가능한 대학생)이 지원할 수 있는 경험·일 기회면 true'),
  reason: z.string().describe('relevant 판단 이유 한 문장'),
  title: z.string(),
  type: z.enum(TYPES),
  org: z.string().describe('주최·주관 기관'),
  due: z.string().nullable().describe('지원 마감일 YYYY-MM-DD. 글에 없으면 null'),
  target: z.string().describe('지원 대상 (예: 강원대 춘천캠퍼스 재학생 10명 내외)'),
  when: z.string().nullable().describe('모집·활동 기간을 사람이 읽는 말로. 없으면 null'),
  months: z.array(z.number().int().min(1).max(12)).describe('해마다 모집이 열리는 달. 모르면 빈 배열'),
  online: z.boolean().describe('온라인으로 참여하면 true'),
  school: z.string().nullable().describe('특정 학교 재학생 전용이면 그 학교 이름(예: 강원대학교), 아니면 null'),
});

const SYSTEM = `너는 춘천의 대학생에게 경험·일 기회를 골라 주는 앱 "감자 키우기"의 기회 목록 편집자야.
공고 글 하나를 읽고 앱의 기회 목록 한 줄로 정리해.
- 유형은 ${TYPES.join('·')} 중 하나.
- 대학생이 직접 지원하는 서포터즈·기자단·공모전·경진대회·인턴·현장실습·일경험·프로젝트·채용만 relevant=true.
  교직원·공무원·위원 모집, 대학원·편입 입시, 수강·장학·행사 안내, 합격자 발표는 relevant=false.
- 글에 없는 내용은 지어내지 말고 null이나 빈 배열로 둬. 날짜는 글에 적힌 연도를 따르고, 연도가 없으면 오늘 날짜를 기준으로 가장 가까운 앞날로 잡아.`;

async function extract(client, { title, url, source }, text, today) {
  const res = await client.beta.messages.parse({
    model: 'claude-opus-5-5',
    max_tokens: 4000,
    betas: ['server-side-fallback-2026-07-01'],
    fallbacks: 'default',
    output_config: { effort: 'low', format: betaZodOutputFormat(Candidate) },
    system: SYSTEM,
    messages: [{ role: 'user', content: `오늘: ${today}\n게시판: ${source}\n목록 제목: ${title}\n주소: ${url}\n\n<공고>\n${text}\n</공고>` }],
  });
  if (res.stop_reason === 'refusal' || !res.parsed_output) return null;
  return res.parsed_output;
}

const slug = (url) => `auto-${createHash('sha1').update(url).digest('hex').slice(0, 8)}`;

async function main() {
  const data = JSON.parse(await fs.readFile(DATA, 'utf8'));
  const { sources } = JSON.parse(await fs.readFile(SOURCES, 'utf8'));
  const known = new Set(data.opportunities.map((o) => normalize(o.src)));
  const today = new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 10); // 한국 날짜

  // 1) 게시판에서 새 글 고르기
  const found = [];
  const sourceErrors = [];
  for (const s of sources) {
    try {
      const page = await get(s.url);
      if (!page.ok) throw new Error(`HTTP ${page.status}`);
      for (const l of pickLinks(page.text, s.url)) if (!known.has(l.url)) found.push({ ...l, source: s.name });
    } catch (e) {
      sourceErrors.push(`${s.name}: ${e.message}`);
    }
  }
  const seen = new Set();
  const fresh = found.filter((f) => !seen.has(f.url) && seen.add(f.url)).slice(0, MAX_NEW);

  // 2) Claude로 정리 (키가 없으면 제목·링크만)
  let client = process.env.ANTHROPIC_API_KEY ? new Anthropic() : null;
  let aiOff = null; // 크레딧이 없거나 키가 틀려 Claude를 못 쓰게 된 이유
  const candidates = [];
  const dropped = [];
  for (const f of fresh) {
    if (!client) {
      candidates.push({ id: slug(f.url), title: f.title, src: f.url, source: f.source, checked: false });
      continue;
    }
    try {
      const page = await get(f.url);
      const x = page.ok ? await extract(client, f, articleText(page.text), today) : null;
      if (!x) {
        dropped.push(`${f.title} (읽지 못함)`);
        continue;
      }
      if (!x.relevant) {
        dropped.push(`${f.title} — ${x.reason}`);
        continue;
      }
      candidates.push({
        id: slug(f.url),
        title: x.title,
        type: x.type,
        org: x.org,
        due: x.due && /^\d{4}-\d{2}-\d{2}$/.test(x.due) ? x.due : null,
        target: x.target,
        src: f.url,
        when: x.when,
        ...(x.months.length ? { months: x.months } : {}),
        ...(x.online ? { where: '온라인' } : {}),
        ...(x.school ? { school: x.school } : {}),
        source: f.source,
        reason: x.reason,
        checked: true,
      });
    } catch (e) {
      // 크레딧 부족(400 credit balance)·키 오류(401)·권한(403)이면 이번 주는 제목·링크만 모은다
      const billing = e instanceof Anthropic.BadRequestError && /credit|balance|billing/i.test(e.message);
      if (billing || e instanceof Anthropic.AuthenticationError || e instanceof Anthropic.PermissionDeniedError) {
        aiOff = billing ? 'Anthropic 크레딧이 부족해서' : 'ANTHROPIC_API_KEY가 맞지 않아서';
        client = null;
        candidates.push({ id: slug(f.url), title: f.title, src: f.url, source: f.source, checked: false });
        continue;
      }
      dropped.push(`${f.title} (오류: ${e.message})`);
    }
  }

  // 3) 지금 목록의 링크 점검
  const broken = [];
  for (const o of data.opportunities) {
    try {
      const r = await fetch(o.src, { headers: { 'user-agent': UA }, redirect: 'follow', signal: AbortSignal.timeout(15000) });
      if (r.status >= 400) broken.push(`\`${o.id}\` ${o.title} — HTTP ${r.status}`);
    } catch (e) {
      broken.push(`\`${o.id}\` ${o.title} — ${e.name === 'TimeoutError' ? '응답 없음' : e.message}`);
    }
  }
  const expired = data.opportunities.filter((o) => o.due && o.due < today).map((o) => `\`${o.id}\` ${o.title} — ${o.due} 마감`);

  await fs.mkdir('data', { recursive: true });
  await fs.writeFile(OUT, `${JSON.stringify({ collectedAt: today, candidates }, null, 2)}\n`);

  const list = (xs) => (xs.length ? xs.map((x) => `- ${x}`).join('\n') : '- 없음');
  const body = `## 이번 주 기회 후보 (${today})

게시판 ${sources.length}곳에서 새 글을 읽고 **후보 ${candidates.length}건**을 \`${OUT}\`에 모았어요.
${aiOff ? `${aiOff} Claude로 정리하지 못한 후보는 제목과 링크만 모았어요(\`checked: false\`).` : client ? '글 본문은 Claude가 기회 목록 모양으로 정리했어요. 마감일과 대상은 원문과 한 번 맞춰 봐 주세요.' : 'ANTHROPIC_API_KEY가 없어서 제목과 링크만 모았어요.'}

**합치기 전에 할 일:** 쓸 후보를 \`src/data/opportunities.json\`의 \`opportunities\`로 옮기고(\`source\`·\`reason\`·\`checked\`는 빼기), 맞는 학과·학년 \`paths\`에 id를 넣어야 앱에 보여요. 안 쓸 후보는 지우면 돼요.

### 후보
${list(candidates.map((c) => `[${c.title}](${c.src}) · ${c.type ?? '유형 미정'} · ${c.org ?? c.source}${c.due ? ` · ${c.due} 마감` : ''}`))}

<details><summary>걸러 낸 글 ${dropped.length}건</summary>

${list(dropped)}
</details>

### 지금 목록 점검
**링크가 안 열리는 기회 ${broken.length}건**
${list(broken)}

**마감이 지난 기회 ${expired.length}건** (앱에서는 1년 동안 '지난 공고'로 보여요. 다음 모집 공고가 뜨면 링크·마감일을 바꿔 주세요)
${list(expired)}
${sourceErrors.length ? `\n### 읽지 못한 게시판\n${list(sourceErrors)}\n` : ''}`;
  await fs.writeFile(BODY, body);
  // Actions에 PR을 열지 알려 준다: 새 후보나 깨진 링크가 있을 때만
  if (process.env.GITHUB_OUTPUT) await fs.appendFile(process.env.GITHUB_OUTPUT, `open_pr=${candidates.length + broken.length > 0}\n`);
  console.log(`후보 ${candidates.length} · 걸러 냄 ${dropped.length} · 깨진 링크 ${broken.length} · 마감 지남 ${expired.length}`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
