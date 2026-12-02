-- =====================================================================
-- MENTOR IA — esquema da base de dados (PostgreSQL / Supabase)
-- Isolamento por perfil através de Row Level Security (RLS).
-- Eliminação em cascata: apagar a conta apaga todos os dados do utilizador.
-- =====================================================================

create extension if not exists pgcrypto;

-- ---------- Contas (responsáveis) ----------
create table public.users (
  id            uuid primary key references auth.users(id) on delete cascade,
  display_name  text not null check (char_length(display_name) between 1 and 80),
  created_at    timestamptz not null default now()
);

-- ---------- Perfis de aprendizagem ----------
create table public.profiles (
  id                   uuid primary key default gen_random_uuid(),
  owner_id             uuid not null references public.users(id) on delete cascade,
  display_name         text not null check (char_length(display_name) between 1 and 80),
  education_level      text,
  is_minor             boolean not null default false,
  guardian_consent     boolean not null default false,
  guardian_consent_at  timestamptz,
  preferences          jsonb not null default '{}'::jsonb,
  permissions          jsonb not null default '{"allowAI": true, "allowWeb": true, "parentCanView": true}'::jsonb,
  created_at           timestamptz not null default now(),
  constraint minor_needs_consent check (not is_minor or guardian_consent)
);
create index profiles_owner_idx on public.profiles(owner_id);

-- Membros da família com sessão própria (ex.: um filho com conta) ligados a um perfil
create table public.family_members (
  id                uuid primary key default gen_random_uuid(),
  owner_id          uuid not null references public.users(id) on delete cascade,
  profile_id        uuid not null references public.profiles(id) on delete cascade,
  member_user_id    uuid references auth.users(id) on delete set null,
  role              text not null default 'estudante' check (role in ('responsavel', 'estudante')),
  can_view_progress boolean not null default true,
  created_at        timestamptz not null default now(),
  unique (profile_id, member_user_id)
);
create index family_members_member_idx on public.family_members(member_user_id);

-- ---------- Organização ----------
create table public.subjects (
  id          uuid primary key default gen_random_uuid(),
  profile_id  uuid not null references public.profiles(id) on delete cascade,
  name        text not null,
  area        text,
  created_at  timestamptz not null default now(),
  unique (profile_id, name)
);

create table public.courses (
  id          uuid primary key default gen_random_uuid(),
  profile_id  uuid not null references public.profiles(id) on delete cascade,
  name        text not null,
  created_at  timestamptz not null default now(),
  unique (profile_id, name)
);

-- ---------- Documentos e aulas ----------
create table public.documents (
  id            uuid primary key default gen_random_uuid(),
  profile_id    uuid not null references public.profiles(id) on delete cascade,
  file_name     text not null,
  mime_type     text not null check (mime_type in (
                  'application/pdf',
                  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
                  'application/vnd.openxmlformats-officedocument.presentationml.presentation',
                  'text/plain', 'image/jpeg', 'image/png', 'text/html')),
  size_bytes    bigint not null check (size_bytes > 0 and size_bytes <= 41943040),
  sha256        text,
  storage_path  text,
  source_url    text,
  status        text not null default 'processado' check (status in ('carregado', 'processado', 'erro')),
  created_at    timestamptz not null default now()
);
create index documents_profile_idx on public.documents(profile_id);

create table public.lessons (
  id               uuid primary key default gen_random_uuid(),
  profile_id       uuid not null references public.profiles(id) on delete cascade,
  subject_id       uuid references public.subjects(id) on delete set null,
  course_id        uuid references public.courses(id) on delete set null,
  document_id      uuid references public.documents(id) on delete set null,
  title            text not null,
  area             text,
  theme            text,
  chapter          text,
  education_level  text,
  goal             text,
  doc_type         text,
  analysis         jsonb not null default '{}'::jsonb,
  archived         boolean not null default false,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now()
);
create index lessons_profile_idx on public.lessons(profile_id, archived, created_at desc);
create index lessons_subject_idx on public.lessons(subject_id);

create table public.lesson_sections (
  id          uuid primary key default gen_random_uuid(),
  lesson_id   uuid not null references public.lessons(id) on delete cascade,
  position    int not null,
  title       text not null,
  level       smallint not null default 1,
  source_ref  text,
  content     text not null default '',
  unique (lesson_id, position)
);

create table public.concepts (
  id           uuid primary key default gen_random_uuid(),
  lesson_id    uuid not null references public.lessons(id) on delete cascade,
  section_id   uuid references public.lesson_sections(id) on delete set null,
  term         text not null,
  definition   text,
  simple_explanation text,
  synonyms     text[],
  example      text,
  application  text,
  source_ref   text,
  unique (lesson_id, term)
);

create table public.keywords (
  id          uuid primary key default gen_random_uuid(),
  lesson_id   uuid not null references public.lessons(id) on delete cascade,
  concept_id  uuid references public.concepts(id) on delete set null,
  term        text not null,
  score       real not null default 0,
  frequency   int not null default 1,
  source_ref  text,
  unique (lesson_id, term)
);

create table public.mind_maps (
  id          uuid primary key default gen_random_uuid(),
  lesson_id   uuid not null references public.lessons(id) on delete cascade,
  tree        jsonb not null,
  updated_at  timestamptz not null default now()
);
create index mind_maps_lesson_idx on public.mind_maps(lesson_id, updated_at desc);

create table public.summaries (
  id            uuid primary key default gen_random_uuid(),
  lesson_id     uuid not null references public.lessons(id) on delete cascade,
  level         smallint not null check (level between 1 and 3),
  content       jsonb not null,
  generated_by  text not null default 'local' check (generated_by in ('local', 'ia')),
  created_at    timestamptz not null default now(),
  unique (lesson_id, level, generated_by)
);

create table public.media_assets (
  id                uuid primary key default gen_random_uuid(),
  lesson_id         uuid not null references public.lessons(id) on delete cascade,
  kind              text not null check (kind in ('audio', 'video', 'image', 'script')),
  storage_path      text,
  duration_seconds  int,
  metadata          jsonb not null default '{}'::jsonb,
  created_at        timestamptz not null default now()
);

-- ---------- Professor IA ----------
create table public.conversations (
  id          uuid primary key default gen_random_uuid(),
  profile_id  uuid not null references public.profiles(id) on delete cascade,
  lesson_id   uuid not null references public.lessons(id) on delete cascade,
  created_at  timestamptz not null default now()
);

create table public.messages (
  id               uuid primary key default gen_random_uuid(),
  conversation_id  uuid not null references public.conversations(id) on delete cascade,
  role             text not null check (role in ('user', 'assistant')),
  content          text not null,
  sources          jsonb not null default '[]'::jsonb,
  used_external    boolean not null default false,
  created_at       timestamptz not null default now()
);
create index messages_conv_idx on public.messages(conversation_id, created_at);

-- ---------- Avaliação ----------
create table public.assessments (
  id          uuid primary key default gen_random_uuid(),
  profile_id  uuid not null references public.profiles(id) on delete cascade,
  lesson_id   uuid not null references public.lessons(id) on delete cascade,
  origin      text not null default 'local' check (origin in ('local', 'ia')),
  created_at  timestamptz not null default now()
);

create table public.questions (
  id              uuid primary key default gen_random_uuid(),
  assessment_id   uuid not null references public.assessments(id) on delete cascade,
  type            text not null check (type in ('mcq', 'tf', 'match', 'cloze', 'open', 'practical', 'case_study', 'critical')),
  level           smallint not null check (level between 0 and 4),
  prompt          text not null,
  stem            text,
  options         jsonb,
  correct_answer  text,
  explanation     text,
  source_ref      text
);

create table public.answers (
  id             uuid primary key default gen_random_uuid(),
  question_id    uuid not null references public.questions(id) on delete cascade,
  assessment_id  uuid not null references public.assessments(id) on delete cascade,
  answer_text    text not null,
  is_correct     boolean,
  score          real check (score between 0 and 1),
  feedback       jsonb,
  created_at     timestamptz not null default now()
);

-- ---------- Domínio, sessões e revisão ----------
create table public.mastery_records (
  id          uuid primary key default gen_random_uuid(),
  profile_id  uuid not null references public.profiles(id) on delete cascade,
  concept_id  uuid not null references public.concepts(id) on delete cascade,
  state       smallint not null default 0 check (state between 0 and 4),  -- 0 Por iniciar … 4 Domínio demonstrado
  evidence    jsonb not null default '{}'::jsonb,
  updated_at  timestamptz not null default now(),
  unique (profile_id, concept_id)
);

create table public.study_sessions (
  id          uuid primary key default gen_random_uuid(),
  profile_id  uuid not null references public.profiles(id) on delete cascade,
  lesson_id   uuid references public.lessons(id) on delete set null,
  activity    text not null,
  started_at  timestamptz not null,
  minutes     real not null check (minutes >= 0 and minutes <= 600)
);
create index study_sessions_profile_idx on public.study_sessions(profile_id, started_at desc);

create table public.review_schedule (
  id                uuid primary key default gen_random_uuid(),
  profile_id        uuid not null references public.profiles(id) on delete cascade,
  concept_id        uuid not null references public.concepts(id) on delete cascade,
  ease_factor       real not null default 2.5,
  interval_days     int not null default 0,
  repetitions       int not null default 0,
  lapses            int not null default 0,
  due_at            timestamptz not null default now(),
  last_reviewed_at  timestamptz,
  unique (profile_id, concept_id)
);
create index review_due_idx on public.review_schedule(profile_id, due_at);

-- Resultados enviados pela app depois de trabalho offline
create table public.sync_events (
  id           uuid primary key default gen_random_uuid(),
  profile_id   text not null,
  owner_id     uuid not null default auth.uid() references public.users(id) on delete cascade,
  kind         text not null,
  payload      jsonb not null,
  client_at    bigint,
  received_at  timestamptz not null default now()
);
create index sync_events_owner_idx on public.sync_events(owner_id, received_at desc);

-- =====================================================================
-- Funções auxiliares de acesso
-- =====================================================================
create or replace function public.can_access_profile(pid uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.profiles p where p.id = pid and p.owner_id = auth.uid())
      or exists (select 1 from public.family_members f where f.profile_id = pid and f.member_user_id = auth.uid());
$$;

create or replace function public.can_access_lesson(lid uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select public.can_access_profile((select l.profile_id from public.lessons l where l.id = lid));
$$;

-- Cria a linha em public.users quando uma conta é registada
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.users (id, display_name)
  values (new.id, coalesce(new.raw_user_meta_data->>'display_name', split_part(new.email, '@', 1)));
  return new;
end;
$$;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- Regista a data do consentimento parental
create or replace function public.stamp_consent()
returns trigger language plpgsql as $$
begin
  if new.guardian_consent and new.guardian_consent_at is null then new.guardian_consent_at := now(); end if;
  return new;
end;
$$;
create trigger profiles_consent before insert or update on public.profiles
  for each row execute function public.stamp_consent();

create or replace function public.touch_updated_at()
returns trigger language plpgsql as $$ begin new.updated_at := now(); return new; end; $$;
create trigger lessons_touch before update on public.lessons for each row execute function public.touch_updated_at();

-- Retenção: eventos de sincronização com mais de 180 dias são removidos
create or replace function public.purge_old_sync_events()
returns void language sql security definer set search_path = public as $$
  delete from public.sync_events where received_at < now() - interval '180 days';
$$;

-- =====================================================================
-- Row Level Security
-- =====================================================================
alter table public.users            enable row level security;
alter table public.profiles         enable row level security;
alter table public.family_members   enable row level security;
alter table public.subjects         enable row level security;
alter table public.courses          enable row level security;
alter table public.documents        enable row level security;
alter table public.lessons          enable row level security;
alter table public.lesson_sections  enable row level security;
alter table public.concepts         enable row level security;
alter table public.keywords         enable row level security;
alter table public.mind_maps        enable row level security;
alter table public.summaries        enable row level security;
alter table public.media_assets     enable row level security;
alter table public.conversations    enable row level security;
alter table public.messages         enable row level security;
alter table public.assessments      enable row level security;
alter table public.questions        enable row level security;
alter table public.answers          enable row level security;
alter table public.mastery_records  enable row level security;
alter table public.study_sessions   enable row level security;
alter table public.review_schedule  enable row level security;
alter table public.sync_events      enable row level security;

create policy users_self on public.users for all using (id = auth.uid()) with check (id = auth.uid());

create policy profiles_owner on public.profiles for all
  using (owner_id = auth.uid() or public.can_access_profile(id))
  with check (owner_id = auth.uid());

create policy family_owner on public.family_members for all
  using (owner_id = auth.uid() or member_user_id = auth.uid())
  with check (owner_id = auth.uid());

-- tabelas ligadas directamente a um perfil
create policy subjects_p       on public.subjects        for all using (public.can_access_profile(profile_id)) with check (public.can_access_profile(profile_id));
create policy courses_p        on public.courses         for all using (public.can_access_profile(profile_id)) with check (public.can_access_profile(profile_id));
create policy documents_p      on public.documents       for all using (public.can_access_profile(profile_id)) with check (public.can_access_profile(profile_id));
create policy lessons_p        on public.lessons         for all using (public.can_access_profile(profile_id)) with check (public.can_access_profile(profile_id));
create policy conversations_p  on public.conversations   for all using (public.can_access_profile(profile_id)) with check (public.can_access_profile(profile_id));
create policy assessments_p    on public.assessments     for all using (public.can_access_profile(profile_id)) with check (public.can_access_profile(profile_id));
create policy mastery_p        on public.mastery_records for all using (public.can_access_profile(profile_id)) with check (public.can_access_profile(profile_id));
create policy sessions_p       on public.study_sessions  for all using (public.can_access_profile(profile_id)) with check (public.can_access_profile(profile_id));
create policy review_p         on public.review_schedule for all using (public.can_access_profile(profile_id)) with check (public.can_access_profile(profile_id));

-- tabelas ligadas a uma aula
create policy sections_l   on public.lesson_sections for all using (public.can_access_lesson(lesson_id)) with check (public.can_access_lesson(lesson_id));
create policy concepts_l   on public.concepts        for all using (public.can_access_lesson(lesson_id)) with check (public.can_access_lesson(lesson_id));
create policy keywords_l   on public.keywords        for all using (public.can_access_lesson(lesson_id)) with check (public.can_access_lesson(lesson_id));
create policy mindmaps_l   on public.mind_maps       for all using (public.can_access_lesson(lesson_id)) with check (public.can_access_lesson(lesson_id));
create policy summaries_l  on public.summaries       for all using (public.can_access_lesson(lesson_id)) with check (public.can_access_lesson(lesson_id));
create policy media_l      on public.media_assets    for all using (public.can_access_lesson(lesson_id)) with check (public.can_access_lesson(lesson_id));

-- tabelas de segundo nível
create policy messages_c on public.messages for all
  using (exists (select 1 from public.conversations c where c.id = conversation_id and public.can_access_profile(c.profile_id)))
  with check (exists (select 1 from public.conversations c where c.id = conversation_id and public.can_access_profile(c.profile_id)));
create policy questions_a on public.questions for all
  using (exists (select 1 from public.assessments a where a.id = assessment_id and public.can_access_profile(a.profile_id)))
  with check (exists (select 1 from public.assessments a where a.id = assessment_id and public.can_access_profile(a.profile_id)));
create policy answers_a on public.answers for all
  using (exists (select 1 from public.assessments a where a.id = assessment_id and public.can_access_profile(a.profile_id)))
  with check (exists (select 1 from public.assessments a where a.id = assessment_id and public.can_access_profile(a.profile_id)));

create policy sync_owner on public.sync_events for all using (owner_id = auth.uid()) with check (owner_id = auth.uid());

-- =====================================================================
-- Armazenamento privado de ficheiros (cada conta só vê a sua pasta)
-- =====================================================================
insert into storage.buckets (id, name, public, file_size_limit)
values ('mentor-files', 'mentor-files', false, 41943040)
on conflict (id) do nothing;

create policy mentor_files_rw on storage.objects for all to authenticated
  using (bucket_id = 'mentor-files' and (storage.foldername(name))[1] = auth.uid()::text)
  with check (bucket_id = 'mentor-files' and (storage.foldername(name))[1] = auth.uid()::text);
