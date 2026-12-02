-- 감자 키우기 커뮤니티 글 사진 (12/2). community.sql을 먼저 실행한 뒤,
-- Supabase 대시보드 → SQL Editor에 이 파일 전체를 붙여 넣고 Run. 여러 번 실행해도 괜찮다.
-- 사진은 Storage의 post-images 통에 "내 계정 id/파일" 이름으로 올라가고, 글에는 그 공개 주소만 저장한다.
-- 올리기: 로그인한 사람이 자기 폴더에만. 보기: 누구나(공개 주소). 지우기: 내 사진만.
-- 앱이 올리기 전에 긴 변을 1280px로 줄이고 JPEG로 바꾸므로 한 장에 보통 300KB 안팎. 통 한도는 5MB.

-- 1) 사진 통
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('post-images', 'post-images', true, 5242880, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update set public = true, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "post images: upload to own folder" on storage.objects;
create policy "post images: upload to own folder" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'post-images' and (storage.foldername(name))[1] = auth.uid()::text);

-- 지우기는 Storage가 먼저 그 파일을 찾아봐야 해서, 내 폴더 읽기도 함께 열어 둔다 (보기 자체는 공개 주소라 누구나)
drop policy if exists "post images: read own" on storage.objects;
create policy "post images: read own" on storage.objects
  for select to authenticated
  using (bucket_id = 'post-images' and (storage.foldername(name))[1] = auth.uid()::text);

drop policy if exists "post images: delete own" on storage.objects;
create policy "post images: delete own" on storage.objects
  for delete to authenticated
  using (bucket_id = 'post-images' and (storage.foldername(name))[1] = auth.uid()::text);

-- 2) 글에 사진 주소 칸
alter table public.posts add column if not exists image text;

-- 3) 목록·글 보기에 사진 주소 같이 (맨 뒤에 칸 추가)
create or replace view public.post_feed as
select p.id, p.board, p.title, p.body, p.author, p.created_at,
  (select count(*) from public.likes l where l.post_id = p.id)::int as like_count,
  (select count(*) from public.comments c where c.post_id = p.id and not c.hidden)::int as comment_count,
  coalesce(p.user_id = auth.uid(), false) as mine,
  exists (select 1 from public.likes l where l.post_id = p.id and l.user_id = auth.uid()) as liked,
  p.image
from public.posts p
where not p.hidden;
grant select on public.post_feed to anon, authenticated;

-- 4) 글쓰기 함수에 사진 주소(없어도 됨). 남의 폴더나 바깥 주소는 받지 않는다
drop function if exists public.create_post(text, text, text, jsonb);
create or replace function public.create_post(p_board text, p_title text, p_body text, p_author jsonb, p_image text default null) returns bigint
language plpgsql security definer set search_path = public as $$
declare me uuid := need_login(); new_id bigint;
begin
  if p_image is not null and p_image not like '%/storage/v1/object/public/post-images/' || me::text || '/%' then
    raise exception '사진 주소가 올바르지 않아요';
  end if;
  insert into posts (user_id, board, title, body, author, image)
  values (me, p_board, trim(p_title), trim(p_body), coalesce(p_author, '{}'), p_image)
  returning id into new_id;
  return new_id;
end $$;

revoke execute on function public.create_post(text, text, text, jsonb, text) from public, anon;
grant execute on function public.create_post(text, text, text, jsonb, text) to authenticated;
