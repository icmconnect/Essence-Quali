-- Essence Quali — schema multi-tenant (consultorias de saúde: ONA, ANVISA/RDC, PADI, PALC, ISO 7101, Gestão Clínica)
-- Rodar no SQL Editor do Supabase (projeto novo). Idempotente nas partes de catálogo.

create extension if not exists pgcrypto;
create schema if not exists app;

-- ───────────── Tabelas ─────────────
create table if not exists consultorias (
  id uuid primary key default gen_random_uuid(),
  nome text not null,
  slug text unique,
  plano text default 'Essencial',
  created_at timestamptz not null default now()
);

create table if not exists clientes (
  id uuid primary key default gen_random_uuid(),
  consultoria_id uuid not null references consultorias(id) on delete cascade,
  nome text not null,
  cnpj text,
  cidade text, uf text,
  responsavel_nome text, responsavel_email text, responsavel_telefone text,
  created_at timestamptz not null default now()
);

create table if not exists unidades (
  id uuid primary key default gen_random_uuid(),
  consultoria_id uuid not null references consultorias(id) on delete cascade,
  cliente_id uuid not null references clientes(id) on delete cascade,
  nome text not null,
  cnpj text,
  cidade text, uf text,
  tipo_unidade text,
  responsavel_nome text, responsavel_email text,
  created_at timestamptz not null default now()
);

-- Catálogo global dos 26 perfis ONA (Tabela de Obrigatoriedade)
create table if not exists perfis_ona (
  id text primary key,
  codigo text not null,
  nome text not null,
  categoria text,
  descricao text
);

-- consultoria_id nulo = framework global (somente leitura para todos)
create table if not exists frameworks (
  id uuid primary key default gen_random_uuid(),
  consultoria_id uuid references consultorias(id) on delete cascade,
  nome text not null,
  versao text not null default '1',
  tipo text not null default 'custom' check (tipo in ('ona','custom')),
  categoria text default 'Outro',
  usa_perfis_ona boolean not null default false,
  rotulos_niveis jsonb,
  parametros jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create table if not exists framework_requisitos (
  id uuid primary key default gen_random_uuid(),
  framework_id uuid not null references frameworks(id) on delete cascade,
  consultoria_id uuid references consultorias(id) on delete cascade,
  codigo text not null,
  secao_codigo text not null, secao_nome text not null,
  subsecao_codigo text not null, subsecao_nome text not null,
  grupo_nome text not null default '',
  nivel int not null default 1 check (nivel between 1 and 3),
  is_core boolean not null default false,
  titulo_humano text not null,
  descricao_normativa text not null default '',
  orientacao_evidencia text not null default '',
  escopo text not null default 'unidade' check (escopo in ('rede','unidade')),
  perfis_aplicaveis text[] not null default '{}',   -- vazio = aplica a todos os perfis
  perfis_obrigatorios text[] not null default '{}',
  ordem int not null default 0,
  unique (framework_id, codigo)
);
create index if not exists ix_fwreq_fw on framework_requisitos(framework_id, ordem);

create table if not exists projetos (
  id uuid primary key default gen_random_uuid(),
  consultoria_id uuid not null references consultorias(id) on delete cascade,
  unidade_id uuid not null references unidades(id) on delete cascade,
  framework_id uuid not null references frameworks(id),
  nome text not null,
  nivel_alvo int not null default 1 check (nivel_alvo between 1 and 3),
  data_visita_iac date,
  perfis_selecionados text[] not null default '{}',
  parametros jsonb,
  status text not null default 'ativo' check (status in ('ativo','concluido','pausado')),
  created_at timestamptz not null default now()
);

create table if not exists areas (
  id uuid primary key default gen_random_uuid(),
  consultoria_id uuid not null references consultorias(id) on delete cascade,
  projeto_id uuid not null references projetos(id) on delete cascade,
  nome text not null,
  gestor_nome text, gestor_email text,
  customizada boolean not null default false,
  escopo_padrao text not null default 'unidade' check (escopo_padrao in ('rede','unidade')),
  created_at timestamptz not null default now()
);

-- Pessoas (equipe + usuários com login). user_id é preenchido no 1º login pelo e-mail.
create table if not exists membros (
  id uuid primary key default gen_random_uuid(),
  consultoria_id uuid not null references consultorias(id) on delete cascade,
  projeto_id uuid references projetos(id) on delete cascade,   -- nulo = vale para toda a consultoria
  area_id uuid references areas(id) on delete set null,
  nome text not null,
  cargo text,
  email text,
  papel text not null check (papel in ('consultor','gestor_area','auditor','executor')),
  user_id uuid unique references auth.users(id) on delete set null,
  ativo boolean not null default true,
  created_at timestamptz not null default now()
);
create index if not exists ix_membros_email on membros(lower(email));

create table if not exists projeto_requisitos (
  id uuid primary key default gen_random_uuid(),
  consultoria_id uuid not null references consultorias(id) on delete cascade,
  projeto_id uuid not null references projetos(id) on delete cascade,
  requisito_id uuid references framework_requisitos(id) on delete set null,
  codigo text not null,
  secao_codigo text not null, secao_nome text not null,
  subsecao_codigo text not null, subsecao_nome text not null,
  grupo_nome text not null default '',
  nivel int not null default 1,
  is_core boolean not null default false,
  titulo_humano text not null,
  descricao_normativa text not null default '',
  orientacao_evidencia text not null default '',
  escopo text not null default 'unidade',
  situacao text not null default 'pendente' check (situacao in ('pendente','atende','parcial','nao_atende','nao_aplicavel')),
  area_id uuid references areas(id) on delete set null,
  responsavel_id uuid references membros(id) on delete set null,
  prazo date,
  justificativa_na text,
  perfis_aplicaveis text[] not null default '{}',
  plano_5w2h jsonb,
  updated_at timestamptz not null default now()
);
create index if not exists ix_pr_proj on projeto_requisitos(projeto_id, codigo);
create index if not exists ix_pr_area on projeto_requisitos(projeto_id, area_id);

create table if not exists evidencias (
  id uuid primary key default gen_random_uuid(),
  consultoria_id uuid not null references consultorias(id) on delete cascade,
  projeto_id uuid not null references projetos(id) on delete cascade,
  projeto_requisito_id uuid not null references projeto_requisitos(id) on delete cascade,
  area_id uuid references areas(id) on delete set null,
  titulo text not null,
  observacao text default '',
  arquivo_nome text, arquivo_tipo text,
  arquivo_path text,            -- caminho no bucket privado "evidencias"
  arquivo_url text,             -- apenas modo demo/local
  contem_dado_pessoal boolean not null default false,
  lgpd_confirmado boolean not null default false,
  etapa text not null default 'aguardando_gestor' check (etapa in ('aguardando_gestor','aguardando_consultor','aprovada','devolvida')),
  enviado_por text, enviado_canal text not null default 'Web' check (enviado_canal in ('Web','Link Mágico')),
  enviado_em timestamptz not null default now(),
  conferido_por text, aprovado_por text,
  motivo_devolucao text, comentario_revisao text
);
create index if not exists ix_ev_proj on evidencias(projeto_id, etapa);

create table if not exists magic_links (
  id uuid primary key default gen_random_uuid(),
  consultoria_id uuid not null references consultorias(id) on delete cascade,
  projeto_id uuid not null references projetos(id) on delete cascade,
  area_id uuid not null references areas(id) on delete cascade,
  membro_id uuid references membros(id) on delete set null,
  titulo text not null,
  token text not null unique,
  permissoes jsonb not null default '{"enviar_evidencia":true,"ver_missoes":true}',
  expira_em date not null,
  ativo boolean not null default true,
  acessos int not null default 0,
  revogado_em timestamptz,
  created_at timestamptz not null default now()
);

create table if not exists audit_logs (
  id uuid primary key default gen_random_uuid(),
  consultoria_id uuid not null references consultorias(id) on delete cascade,
  projeto_id uuid references projetos(id) on delete set null,
  usuario_nome text not null, usuario_papel text,
  area_nome text, acao text not null, entidade text not null, entidade_codigo text,
  canal text not null default 'Web',
  detalhes text, antes text, depois text,
  ator_user_id uuid,
  created_at timestamptz not null default now()
);
create index if not exists ix_audit_proj on audit_logs(projeto_id, created_at desc);

-- Log imutável: sem UPDATE / DELETE / TRUNCATE
create or replace function app.audit_imutavel() returns trigger language plpgsql as $$
begin raise exception 'audit_logs é imutável (append-only)'; end $$;
drop trigger if exists trg_audit_no_mod on audit_logs;
create trigger trg_audit_no_mod before update or delete on audit_logs for each row execute function app.audit_imutavel();
drop trigger if exists trg_audit_no_trunc on audit_logs;
create trigger trg_audit_no_trunc before truncate on audit_logs for each statement execute function app.audit_imutavel();

create or replace function app.audit_carimbo() returns trigger language plpgsql security definer set search_path = public as $$
begin new.ator_user_id := coalesce(new.ator_user_id, auth.uid()); new.created_at := now(); return new; end $$;
drop trigger if exists trg_audit_carimbo on audit_logs;
create trigger trg_audit_carimbo before insert on audit_logs for each row execute function app.audit_carimbo();

-- ───────────── Helpers de identidade ─────────────
create or replace function app.eu() returns membros language sql stable security definer set search_path = public as $$
  select m from membros m where m.user_id = auth.uid() and m.ativo limit 1 $$;
create or replace function app.minha_consultoria() returns uuid language sql stable security definer set search_path = public as $$
  select consultoria_id from membros where user_id = auth.uid() and ativo limit 1 $$;
create or replace function app.meu_papel() returns text language sql stable security definer set search_path = public as $$
  select papel from membros where user_id = auth.uid() and ativo limit 1 $$;
create or replace function app.minha_area() returns uuid language sql stable security definer set search_path = public as $$
  select area_id from membros where user_id = auth.uid() and ativo limit 1 $$;
create or replace function app.meu_projeto() returns uuid language sql stable security definer set search_path = public as $$
  select projeto_id from membros where user_id = auth.uid() and ativo limit 1 $$;
create or replace function app.e_consultor() returns boolean language sql stable security definer set search_path = public as $$
  select coalesce(app.meu_papel() = 'consultor', false) $$;
create or replace function app.le_tudo() returns boolean language sql stable security definer set search_path = public as $$
  select coalesce(app.meu_papel() in ('consultor','auditor'), false) $$;

-- Primeiro login: vincula auth.uid() ao membro cadastrado com o mesmo e-mail
create or replace function public.meu_perfil() returns jsonb language plpgsql security definer set search_path = public as $$
declare v membros; v_email text;
begin
  if auth.uid() is null then return null; end if;
  select * into v from membros where user_id = auth.uid() and ativo limit 1;
  if not found then
    v_email := lower(coalesce(auth.jwt() ->> 'email',''));
    update membros set user_id = auth.uid()
      where id = (select id from membros where lower(email) = v_email and user_id is null and ativo order by created_at limit 1);
    select * into v from membros where user_id = auth.uid() and ativo limit 1;
  end if;
  if not found then return null; end if;
  return jsonb_build_object('membro_id', v.id, 'consultoria_id', v.consultoria_id, 'papel', v.papel,
    'nome', v.nome, 'email', v.email, 'area_id', v.area_id, 'projeto_id', v.projeto_id);
end $$;

-- Cadastro self-service de uma nova consultoria (SaaS): quem ainda não tem vínculo vira consultor dela
create or replace function public.criar_consultoria(p_nome text) returns jsonb language plpgsql security definer set search_path = public as $$
declare v_cons uuid; v_email text := coalesce(auth.jwt() ->> 'email','');
begin
  if auth.uid() is null then raise exception 'não autenticado'; end if;
  if exists (select 1 from membros where user_id = auth.uid()) then raise exception 'usuário já vinculado a uma consultoria'; end if;
  insert into consultorias(nome, slug) values (trim(p_nome), lower(regexp_replace(trim(p_nome), '[^a-zA-Z0-9]+', '-', 'g')) || '-' || substr(gen_random_uuid()::text,1,6))
    returning id into v_cons;
  insert into membros(consultoria_id, nome, email, papel, cargo, user_id)
    values (v_cons, coalesce(nullif(split_part(v_email,'@',1),''),'Consultor'), v_email, 'consultor', 'Consultor', auth.uid());
  return public.meu_perfil();
end $$;

-- ───────────── RLS ─────────────
do $$ declare t text; begin
  foreach t in array array['consultorias','clientes','unidades','perfis_ona','frameworks','framework_requisitos','projetos','areas','membros','projeto_requisitos','evidencias','magic_links','audit_logs']
  loop execute format('alter table %I enable row level security', t); end loop;
end $$;

-- consultorias
drop policy if exists p_cons_sel on consultorias;
create policy p_cons_sel on consultorias for select to authenticated using (id = app.minha_consultoria());
drop policy if exists p_cons_upd on consultorias;
create policy p_cons_upd on consultorias for update to authenticated using (id = app.minha_consultoria() and app.e_consultor());

-- catálogo ONA: leitura pública
drop policy if exists p_perfis_sel on perfis_ona;
create policy p_perfis_sel on perfis_ona for select to anon, authenticated using (true);

-- tabelas de cadastro da consultoria: leitura (todos os papéis logados da consultoria) / escrita (consultor)
do $$ declare t text; begin
  foreach t in array array['clientes','unidades']
  loop
    execute format('drop policy if exists p_%1$s_sel on %1$s', t);
    execute format('create policy p_%1$s_sel on %1$s for select to authenticated using (consultoria_id = app.minha_consultoria())', t);
    execute format('drop policy if exists p_%1$s_all on %1$s', t);
    execute format('create policy p_%1$s_all on %1$s for all to authenticated using (consultoria_id = app.minha_consultoria() and app.e_consultor()) with check (consultoria_id = app.minha_consultoria() and app.e_consultor())', t);
  end loop;
end $$;

-- frameworks (globais ou da consultoria)
drop policy if exists p_fw_sel on frameworks;
create policy p_fw_sel on frameworks for select to authenticated using (consultoria_id is null or consultoria_id = app.minha_consultoria());
drop policy if exists p_fw_all on frameworks;
create policy p_fw_all on frameworks for all to authenticated using (consultoria_id = app.minha_consultoria() and app.e_consultor()) with check (consultoria_id = app.minha_consultoria() and app.e_consultor());
drop policy if exists p_fwr_sel on framework_requisitos;
create policy p_fwr_sel on framework_requisitos for select to authenticated using (consultoria_id is null or consultoria_id = app.minha_consultoria());
drop policy if exists p_fwr_all on framework_requisitos;
create policy p_fwr_all on framework_requisitos for all to authenticated using (consultoria_id = app.minha_consultoria() and app.e_consultor()) with check (consultoria_id = app.minha_consultoria() and app.e_consultor());

-- projetos / áreas / membros: consultor e auditor veem tudo; gestor só o próprio projeto
drop policy if exists p_proj_sel on projetos;
create policy p_proj_sel on projetos for select to authenticated using (consultoria_id = app.minha_consultoria() and (app.le_tudo() or id = app.meu_projeto()));
drop policy if exists p_proj_all on projetos;
create policy p_proj_all on projetos for all to authenticated using (consultoria_id = app.minha_consultoria() and app.e_consultor()) with check (consultoria_id = app.minha_consultoria() and app.e_consultor());

drop policy if exists p_area_sel on areas;
create policy p_area_sel on areas for select to authenticated using (consultoria_id = app.minha_consultoria() and (app.le_tudo() or projeto_id = app.meu_projeto()));
drop policy if exists p_area_all on areas;
create policy p_area_all on areas for all to authenticated using (consultoria_id = app.minha_consultoria() and app.e_consultor()) with check (consultoria_id = app.minha_consultoria() and app.e_consultor());

drop policy if exists p_mem_sel on membros;
create policy p_mem_sel on membros for select to authenticated using (consultoria_id = app.minha_consultoria() and (app.le_tudo() or projeto_id = app.meu_projeto() or user_id = auth.uid()));
drop policy if exists p_mem_all on membros;
create policy p_mem_all on membros for all to authenticated using (consultoria_id = app.minha_consultoria() and app.e_consultor()) with check (consultoria_id = app.minha_consultoria() and app.e_consultor());

-- requisitos do projeto: gestor só da própria área
drop policy if exists p_pr_sel on projeto_requisitos;
create policy p_pr_sel on projeto_requisitos for select to authenticated using (consultoria_id = app.minha_consultoria() and (app.le_tudo() or (app.meu_papel() = 'gestor_area' and area_id = app.minha_area())));
drop policy if exists p_pr_all on projeto_requisitos;
create policy p_pr_all on projeto_requisitos for all to authenticated using (consultoria_id = app.minha_consultoria() and app.e_consultor()) with check (consultoria_id = app.minha_consultoria() and app.e_consultor());
drop policy if exists p_pr_gestor_upd on projeto_requisitos;
create policy p_pr_gestor_upd on projeto_requisitos for update to authenticated using (consultoria_id = app.minha_consultoria() and app.meu_papel() = 'gestor_area' and area_id = app.minha_area()) with check (area_id = app.minha_area());

drop policy if exists p_ev_sel on evidencias;
create policy p_ev_sel on evidencias for select to authenticated using (consultoria_id = app.minha_consultoria() and (app.le_tudo() or (app.meu_papel() = 'gestor_area' and area_id = app.minha_area())));
drop policy if exists p_ev_all on evidencias;
create policy p_ev_all on evidencias for all to authenticated using (consultoria_id = app.minha_consultoria() and app.e_consultor()) with check (consultoria_id = app.minha_consultoria() and app.e_consultor());
drop policy if exists p_ev_gestor_ins on evidencias;
create policy p_ev_gestor_ins on evidencias for insert to authenticated with check (consultoria_id = app.minha_consultoria() and app.meu_papel() = 'gestor_area' and area_id = app.minha_area());
drop policy if exists p_ev_gestor_upd on evidencias;
create policy p_ev_gestor_upd on evidencias for update to authenticated using (consultoria_id = app.minha_consultoria() and app.meu_papel() = 'gestor_area' and area_id = app.minha_area() and etapa in ('aguardando_gestor','devolvida'))
  with check (area_id = app.minha_area() and etapa in ('aguardando_consultor','devolvida'));

drop policy if exists p_ml_all on magic_links;
create policy p_ml_all on magic_links for all to authenticated using (consultoria_id = app.minha_consultoria() and app.e_consultor()) with check (consultoria_id = app.minha_consultoria() and app.e_consultor());

-- audit: qualquer papel logado grava (somente na própria consultoria); leitura por consultor/auditor/gestor do projeto
drop policy if exists p_audit_ins on audit_logs;
create policy p_audit_ins on audit_logs for insert to authenticated with check (consultoria_id = app.minha_consultoria());
drop policy if exists p_audit_sel on audit_logs;
create policy p_audit_sel on audit_logs for select to authenticated using (consultoria_id = app.minha_consultoria() and (app.le_tudo() or projeto_id = app.meu_projeto()));

-- ───────────── Links mágicos (executor sem login; acesso só por RPC) ─────────────
create or replace function public.magic_token_valido(p_token text) returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from magic_links where token = p_token and ativo and expira_em >= current_date) $$;

create or replace function public.magic_sessao(p_token text) returns jsonb language plpgsql security definer set search_path = public as $$
declare l magic_links; r jsonb;
begin
  select * into l from magic_links where token = p_token and ativo and expira_em >= current_date;
  if not found then return null; end if;
  update magic_links set acessos = acessos + 1 where id = l.id;
  select jsonb_build_object(
    'link', jsonb_build_object('id', l.id, 'titulo', l.titulo, 'projeto_id', l.projeto_id, 'area_id', l.area_id, 'membro_id', l.membro_id, 'expira_em', l.expira_em, 'consultoria_id', l.consultoria_id),
    'projeto', (select jsonb_build_object('id', p.id, 'nome', p.nome, 'unidade', u.nome, 'cliente', c.nome)
                from projetos p join unidades u on u.id = p.unidade_id join clientes c on c.id = u.cliente_id where p.id = l.projeto_id),
    'area', (select jsonb_build_object('id', a.id, 'nome', a.nome) from areas a where a.id = l.area_id),
    'requisitos', coalesce((select jsonb_agg(jsonb_build_object('id', pr.id, 'codigo', pr.codigo, 'titulo_humano', pr.titulo_humano,
              'orientacao_evidencia', pr.orientacao_evidencia, 'situacao', pr.situacao, 'prazo', pr.prazo, 'nivel', pr.nivel, 'is_core', pr.is_core,
              'secao_codigo', pr.secao_codigo, 'secao_nome', pr.secao_nome, 'subsecao_codigo', pr.subsecao_codigo, 'subsecao_nome', pr.subsecao_nome,
              'grupo_nome', pr.grupo_nome, 'area_id', pr.area_id, 'responsavel_id', pr.responsavel_id) order by pr.codigo)
              from projeto_requisitos pr
              where pr.projeto_id = l.projeto_id and pr.area_id = l.area_id and pr.situacao <> 'nao_aplicavel'
                and (l.membro_id is null or pr.responsavel_id is null or pr.responsavel_id = l.membro_id)), '[]'::jsonb),
    'evidencias', coalesce((select jsonb_agg(jsonb_build_object('id', e.id, 'projeto_requisito_id', e.projeto_requisito_id, 'titulo', e.titulo, 'etapa', e.etapa,
              'motivo_devolucao', e.motivo_devolucao, 'comentario_revisao', e.comentario_revisao, 'enviado_em', e.enviado_em))
              from evidencias e where e.projeto_id = l.projeto_id and e.area_id = l.area_id), '[]'::jsonb)
  ) into r;
  return r;
end $$;

create or replace function public.magic_enviar(p_token text, p_requisito uuid, p_titulo text, p_obs text, p_nome text, p_tipo text, p_path text, p_pessoal boolean, p_lgpd boolean)
returns uuid language plpgsql security definer set search_path = public as $$
declare l magic_links; pr projeto_requisitos; v_id uuid := gen_random_uuid(); v_quem text; v_area text;
begin
  if not coalesce(p_lgpd,false) then raise exception 'confirmação LGPD obrigatória'; end if;
  select * into l from magic_links where token = p_token and ativo and expira_em >= current_date;
  if not found then raise exception 'link inválido, expirado ou revogado'; end if;
  select * into pr from projeto_requisitos where id = p_requisito and projeto_id = l.projeto_id and area_id = l.area_id;
  if not found then raise exception 'requisito não pertence a este link'; end if;
  if p_path is not null and p_path not like 'magic/' || p_token || '/%' then raise exception 'caminho de arquivo inválido'; end if;
  select coalesce((select nome from membros where id = l.membro_id), l.titulo) into v_quem;
  select nome into v_area from areas where id = l.area_id;
  insert into evidencias(id, consultoria_id, projeto_id, projeto_requisito_id, area_id, titulo, observacao, arquivo_nome, arquivo_tipo, arquivo_path,
                         contem_dado_pessoal, lgpd_confirmado, etapa, enviado_por, enviado_canal)
    values (v_id, l.consultoria_id, l.projeto_id, pr.id, l.area_id, left(p_titulo,200), left(coalesce(p_obs,''),500), p_nome, p_tipo, p_path,
            coalesce(p_pessoal,false), true, 'aguardando_gestor', v_quem, 'Link Mágico');
  insert into audit_logs(consultoria_id, projeto_id, usuario_nome, usuario_papel, area_nome, acao, entidade, entidade_codigo, canal, detalhes, depois)
    values (l.consultoria_id, l.projeto_id, v_quem, 'Executor (Ponta)', v_area, 'ENVIOU_EVIDENCIA', 'Evidência', pr.codigo, 'Link Mágico',
            'Evidência "' || left(p_titulo,120) || '" enviada com termo LGPD confirmado', 'aguardando_gestor');
  return v_id;
end $$;

revoke all on function public.magic_sessao(text), public.magic_enviar(text,uuid,text,text,text,text,text,boolean,boolean), public.magic_token_valido(text) from public;
grant execute on function public.magic_sessao(text), public.magic_enviar(text,uuid,text,text,text,text,text,boolean,boolean), public.magic_token_valido(text) to anon, authenticated;
grant execute on function public.meu_perfil(), public.criar_consultoria(text) to authenticated;
grant usage on schema app to authenticated, anon;
grant execute on all functions in schema app to authenticated, anon;

-- ───────────── Storage: bucket privado de evidências ─────────────
insert into storage.buckets (id, name, public) values ('evidencias', 'evidencias', false) on conflict (id) do nothing;

drop policy if exists ev_obj_auth_rw on storage.objects;
create policy ev_obj_auth_rw on storage.objects for all to authenticated
  using (bucket_id = 'evidencias' and (
          (storage.foldername(name))[1] = app.minha_consultoria()::text
       or ((storage.foldername(name))[1] = 'magic' and exists (select 1 from magic_links ml where ml.token = (storage.foldername(name))[2] and ml.consultoria_id = app.minha_consultoria()))))
  with check (bucket_id = 'evidencias' and (storage.foldername(name))[1] = app.minha_consultoria()::text);

drop policy if exists ev_obj_magic_ins on storage.objects;
create policy ev_obj_magic_ins on storage.objects for insert to anon
  with check (bucket_id = 'evidencias' and (storage.foldername(name))[1] = 'magic' and public.magic_token_valido((storage.foldername(name))[2]));

-- ───────────── Catálogo dos 26 perfis ONA ─────────────
insert into perfis_ona(id,codigo,nome,categoria,descricao) values
  ('servicos_hospitalares','P01','Serviços Hospitalares','Internação & Alta Complexidade','Unidades com leitos de internação clínica, cirúrgica ou reabilitação intensiva.'),
  ('hospital_dia','P02','Hospital-dia','Internação & Alta Complexidade','Procedimentos com permanência inferior a 24 horas.'),
  ('hemoterapia','P03','Hemoterapia','Apoio Terapêutico','Agência transfusional, coleta, processamento e hemocomponentes.'),
  ('laboratoriais','P04','Laboratoriais','Diagnóstico','Análises clínicas, microbiologia e bioquímica.'),
  ('anatomia_patologica','P05','Anatomia Patológica','Diagnóstico','Citopatologia, biópsias e exames anatomopatológicos.'),
  ('nefrologia_cronica','P06','Nefrologia Crônica','Terapia Renal','Serviços ambulatoriais de hemodiálise e diálise peritoneal crônica.'),
  ('nefrologia_aguda','P07','Nefrologia Aguda','Terapia Renal','Terapia renal substitutiva beira-leito para pacientes agudos.'),
  ('diagnostico_imagem','P08','Diagnóstico por Imagem','Diagnóstico','Radiologia, ultrassonografia, tomografia e ressonância magnética.'),
  ('medicina_nuclear','P09','Medicina Nuclear','Diagnóstico','Cintilografia, PET-CT e radiofármacos.'),
  ('endoscopia','P10','Endoscopia','Diagnóstico & Procedimentos','Endoscopia digestiva alta, colonoscopia e broncoscopia.'),
  ('servicos_ambulatoriais','P11','Serviços Ambulatoriais','Ambulatório & Reabilitação','Consultas multiprofissionais, terapias ambulatoriais e reabilitação física.'),
  ('pronto_atendimento','P12','Pronto Atendimento','Urgência & Emergência','Atendimento de urgência/emergência 24h ou pronto-socorro.'),
  ('atencao_domiciliar_pontual','P13','Atenção Domiciliar Pontual','Atenção Domiciliar','Assistência domiciliar programada para procedimentos e reabilitação pontual.'),
  ('atencao_domiciliar_internacao','P14','Atenção Domiciliar Internação','Atenção Domiciliar','Home care de média/alta complexidade com internação domiciliar.'),
  ('oncologicos','P15','Oncológicos','Alta Complexidade','Quimioterapia, radioterapia e cuidado oncológico integrado.'),
  ('medicina_hiperbarica','P16','Medicina Hiperbárica','Terapias Especiais','Oxigenoterapia hiperbárica e tratamento de feridas complexas.'),
  ('oftalmologia','P17','Oftalmologia','Especialidades','Consultas, exames e cirurgias oftalmológicas.'),
  ('odontologia','P18','Odontologia','Especialidades','Atendimento odontológico ambulatorial ou hospitalar.'),
  ('aps','P19','APS','Atenção Primária','Atenção Primária à Saúde, coordenação do cuidado e promoção.'),
  ('pre_hospitalar_remocao','P20','Pré-Hospitalar/Remoção','Urgência & Transporte','Transporte inter-hospitalar e remoção assistida por ambulância.'),
  ('telemedicina_telessaude','P21','Telemedicina/Telessaúde','Saúde Digital','Teleconsulta, teleinterconsulta e telereabilitação.'),
  ('vacinacao','P22','Vacinação','Prevenção','Sala de vacinas, rede de frio e imunização.'),
  ('ilpi','P23','ILPI','Longa Permanência','Instituição de Longa Permanência para Idosos.'),
  ('reproducao_humana','P24','Reprodução Humana','Especialidades','Fertilização assistida e embriologia clínica.'),
  ('saude_mental','P25','Saúde Mental','Especialidades','Atenção psicossocial, psiquiatria e reabilitação psicossocial.'),
  ('transtorno_neurodesenvolvimento','P26','Transtorno do Neurodesenvolvimento','Reabilitação Especializada','Cuidado multiprofissional em TEA, paralisia cerebral e desenvolvimento neuropsicomotor.')
on conflict (id) do update set nome=excluded.nome, categoria=excluded.categoria, descricao=excluded.descricao;
