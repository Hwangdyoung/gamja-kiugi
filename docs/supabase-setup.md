# 로그인 켜기 (Supabase, 무료)

앱에는 이메일+비밀번호 로그인이 들어 있지만, Supabase 주소와 키를 넣기 전까지는 꺼져 있습니다(예전처럼 기기에만 저장).
아래를 한 번만 하면 켜집니다.

## 1. 프로젝트 만들기
1. https://supabase.com 에 가입 → **New project** → 이름 `gamja-kiugi`, 지역 **Northeast Asia (Seoul)**, DB 암호는 아무거나(따로 보관).
2. 만들어지면 **Project Settings → API**에서 두 값을 복사합니다.
   - **Project URL** (`https://xxxx.supabase.co`)
   - **anon public** 키 (공개해도 되는 키. `service_role` 키는 절대 쓰지 않기)

## 2. 테이블 만들기
**SQL Editor → New query**에 [`supabase/schema.sql`](../supabase/schema.sql) 내용을 붙여 넣고 **Run**.
(진행 상황 `progress`, 테스트 지표 `events` 두 표가 생기고, 각자 자기 줄만 읽고 쓸 수 있게 잠깁니다.)

이어서 **New query**를 하나 더 열어 [`supabase/community.sql`](../supabase/community.sql)을 붙여 넣고 **Run** (커뮤니티 글·댓글·공감·신고).
누가 쓴 글인지 계정이 새지 않게, 앱은 표를 직접 읽지 않고 `post_feed`·`comment_feed` 보기와 `create_post` 같은 함수만 씁니다. 신고가 3건 쌓이면 글·댓글이 숨겨지고, 팀은 대시보드 **Table Editor → reports**에서 봅니다.

글에 사진을 붙이려면 **New query**를 하나 더 열어 [`supabase/post-images.sql`](../supabase/post-images.sql)을 붙여 넣고 **Run** (Storage `post-images` 통 + 글 사진 칸). 이걸 안 돌려도 글쓰기는 되고, 사진을 붙여 올릴 때만 "사진 올리기가 아직 준비되지 않았어요"가 떠요.

## 3. 메일 확인 끄기
**Authentication → Sign In / Providers → Email**에서 **Confirm email**을 끄고 **Save**.
(무료 요금제는 메일을 시간당 몇 통만 보내고 메일 내용도 못 바꿔서, 메일 없이 이메일+비밀번호로 바로 가입·로그인하게 했습니다.)

## 4. 앱에 값 넣기
- **로컬**: 프로젝트 폴더에 `.env.local` 파일을 만들고(깃에 올라가지 않음)
  ```
  VITE_SUPABASE_URL=https://xxxx.supabase.co
  VITE_SUPABASE_ANON_KEY=복사한 anon 키
  ```
- **Vercel**: 프로젝트 → Settings → Environment Variables에 같은 두 값을 넣고 **Redeploy**.
- **iPhone 앱**: `.env.local`이 있는 상태로 `npm run build && npx cap sync ios` 후 다시 설치.

## 동작
- 처음 열면 로그인 화면 → 이메일·비밀번호 → 시작(처음이면 그대로 가입). "로그인 없이 둘러보기"도 남아 있습니다.
- 로그인하면 진행 상황이 계정에 저장되고, 다른 폰에서 로그인하면 이어서 키웁니다.
- 테스트 지표 이벤트가 `events` 표에 쌓여, 팀은 대시보드 **Table Editor**에서 한 번에 봅니다.
- 설정(톱니)에서 로그인·로그아웃.
