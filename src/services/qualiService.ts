import { isSupabaseConfigured, supabase } from '../lib/supabase';
import { PERFIS_ONA_26 } from '../data/onaSeed';
import { extensaoDe, reduzirImagem } from '../utils/imagem';
import type {
  Area,
  AuditLogEntry,
  AuthSession,
  Cliente,
  Consultoria,
  Evidencia,
  Framework,
  FrameworkParametros,
  FrameworkRequisito,
  MagicLink,
  Membro,
  OnaNivel,
  PapelUsuario,
  PerfilONA,
  Projeto,
  ProjetoRequisito,
  Unidade,
} from '../types/quali';

const STORAGE_KEY = 'essence_quali_workspace_v2';

export const PARAMETROS_ONA_PADRAO: FrameworkParametros = {
  corte_n1_total: 80,
  corte_n1_core: 100,
  corte_n2_total: 80,
  corte_n2_core: 100,
  corte_n3_total: 90,
  corte_n3_core: 100,
};

export const PARAMETROS_CUSTOM_PADRAO: FrameworkParametros = {
  corte_n1_total: 80,
  corte_n1_core: 100,
  corte_n2_total: 80,
  corte_n2_core: 100,
  corte_n3_total: 80,
  corte_n3_core: 100,
};

export interface WorkspaceState {
  consultorias: Consultoria[];
  clientes: Cliente[];
  unidades: Unidade[];
  frameworks: Framework[];
  /** Usado só no modo demonstração (no Supabase os itens são buscados sob demanda). */
  frameworkRequisitos: FrameworkRequisito[];
  projetos: Projeto[];
  perfisONA: PerfilONA[];
  areas: Area[];
  membros: Membro[];
  requisitos: ProjetoRequisito[];
  evidencias: Evidencia[];
  magicLinks: MagicLink[];
  auditLogs: AuditLogEntry[];
  dataSource: 'supabase' | 'local';
}

export const newId = (): string => crypto.randomUUID();

// ───────────── Modo (remoto x demonstração) ─────────────
let modoRemoto = false;
export function setModoRemoto(on: boolean) {
  modoRemoto = on && Boolean(supabase) && isSupabaseConfigured;
}
export const isRemoto = () => modoRemoto;

function sb() {
  if (!supabase) throw new Error('Supabase não configurado.');
  return supabase;
}

function falha(error: { message: string } | null, contexto: string) {
  if (error) throw new Error(`${contexto}: ${error.message}`);
}

// ───────────── Persistência local (somente demonstração) ─────────────
export function emptyWorkspace(): WorkspaceState {
  return {
    consultorias: [{ id: 'demo-consultoria', nome: 'Minha Consultoria (demonstração)', slug: 'demo' }],
    clientes: [],
    unidades: [],
    frameworks: [],
    frameworkRequisitos: [],
    projetos: [],
    perfisONA: PERFIS_ONA_26,
    areas: [],
    membros: [],
    requisitos: [],
    evidencias: [],
    magicLinks: [],
    auditLogs: [],
    dataSource: 'local',
  };
}

function loadLocalWorkspace(): WorkspaceState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as WorkspaceState;
      if (parsed && Array.isArray(parsed.projetos)) {
        return { ...emptyWorkspace(), ...parsed, perfisONA: PERFIS_ONA_26, dataSource: 'local' };
      }
    }
  } catch {
    // leitura inválida: começa vazio
  }
  return emptyWorkspace();
}

export function saveLocalWorkspace(state: WorkspaceState): void {
  if (modoRemoto) return;
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // cota excedida
  }
}

// ───────────── Autenticação e perfil ─────────────
async function perfilDoUsuario(userId: string, email: string, fallbackNome: string): Promise<AuthSession> {
  const { data, error } = await sb().rpc('meu_perfil');
  falha(error, 'Perfil');
  const p = data as null | {
    membro_id: string;
    consultoria_id: string;
    papel: PapelUsuario;
    nome: string;
    email: string;
    area_id: string | null;
    projeto_id: string | null;
  };
  return {
    userId,
    email,
    nome: p?.nome ?? fallbackNome,
    papel: p?.papel ?? 'consultor',
    consultoria_id: p?.consultoria_id ?? null,
    membro_id: p?.membro_id ?? null,
    area_id: p?.area_id ?? null,
    projeto_id: p?.projeto_id ?? null,
    mode: 'supabase',
  };
}

export async function signInSupabase(
  email: string,
  password: string
): Promise<{ session: AuthSession | null; error: string | null }> {
  if (!supabase || !isSupabaseConfigured) {
    return {
      session: null,
      error: 'Variáveis VITE_SUPABASE_URL e VITE_SUPABASE_ANON_KEY não configuradas. Use o modo demonstração ou configure o .env.',
    };
  }
  const { data, error } = await supabase.auth.signInWithPassword({ email, password });
  if (error || !data.user) return { session: null, error: error?.message ?? 'Falha ao autenticar.' };
  try {
    return { session: await perfilDoUsuario(data.user.id, data.user.email ?? email, email.split('@')[0]), error: null };
  } catch (e) {
    return { session: null, error: (e as Error).message };
  }
}

export async function signUpSupabase(
  email: string,
  password: string
): Promise<{ session: AuthSession | null; error: string | null; precisaConfirmar?: boolean }> {
  if (!supabase || !isSupabaseConfigured) return { session: null, error: 'Supabase não configurado.' };
  const { data, error } = await supabase.auth.signUp({ email, password });
  if (error) return { session: null, error: error.message };
  if (!data.session || !data.user) return { session: null, error: null, precisaConfirmar: true };
  try {
    return { session: await perfilDoUsuario(data.user.id, data.user.email ?? email, email.split('@')[0]), error: null };
  } catch (e) {
    return { session: null, error: (e as Error).message };
  }
}

export async function restoreSession(): Promise<AuthSession | null> {
  if (!supabase || !isSupabaseConfigured) return null;
  const { data } = await supabase.auth.getSession();
  const u = data.session?.user;
  if (!u) return null;
  try {
    return await perfilDoUsuario(u.id, u.email ?? '', (u.user_metadata?.nome as string) || 'Usuário');
  } catch {
    return null;
  }
}

export async function criarConsultoria(nome: string): Promise<AuthSession> {
  const { error } = await sb().rpc('criar_consultoria', { p_nome: nome });
  falha(error, 'Criar consultoria');
  const { data } = await sb().auth.getUser();
  if (!data.user) throw new Error('Sessão expirada.');
  return perfilDoUsuario(data.user.id, data.user.email ?? '', nome);
}

export async function signOutSupabase(): Promise<void> {
  if (supabase && isSupabaseConfigured) await supabase.auth.signOut();
}

// ───────────── Carga do workspace ─────────────
async function fetchAll<T>(table: string, order?: { col: string; asc: boolean }): Promise<T[]> {
  const out: T[] = [];
  const page = 1000;
  for (let from = 0; ; from += page) {
    let q = sb().from(table).select('*').range(from, from + page - 1);
    if (order) q = q.order(order.col, { ascending: order.asc });
    const { data, error } = await q;
    if (error) throw new Error(`Tabela "${table}": ${error.message}. A migração 0001_essence_quali.sql foi executada?`);
    out.push(...((data ?? []) as T[]));
    if (!data || data.length < page) break;
  }
  return out;
}

type Raw = Record<string, unknown>;
const str = (v: unknown, d = '') => (v === null || v === undefined ? d : String(v));
const nivelDe = (v: unknown): OnaNivel => (Number(v) === 3 ? 3 : Number(v) === 2 ? 2 : 1);

export function mapRequisito(r: Raw): ProjetoRequisito {
  return {
    id: str(r.id),
    projeto_id: str(r.projeto_id),
    requisito_id: str(r.requisito_id),
    codigo: str(r.codigo),
    secao_codigo: str(r.secao_codigo),
    secao_nome: str(r.secao_nome),
    subsecao_codigo: str(r.subsecao_codigo),
    subsecao_nome: str(r.subsecao_nome),
    grupo_nome: str(r.grupo_nome),
    nivel: nivelDe(r.nivel),
    is_core: Boolean(r.is_core),
    titulo_humano: str(r.titulo_humano),
    descricao_normativa: str(r.descricao_normativa),
    orientacao_evidencia: str(r.orientacao_evidencia),
    escopo: r.escopo === 'rede' ? 'rede' : 'unidade',
    situacao: (str(r.situacao, 'pendente') as ProjetoRequisito['situacao']),
    area_id: r.area_id ? str(r.area_id) : null,
    responsavel_id: r.responsavel_id ? str(r.responsavel_id) : null,
    prazo: r.prazo ? str(r.prazo) : null,
    justificativa_na: r.justificativa_na ? str(r.justificativa_na) : undefined,
    perfis_aplicaveis: Array.isArray(r.perfis_aplicaveis) ? (r.perfis_aplicaveis as string[]) : [],
    plano_5w2h: (r.plano_5w2h as ProjetoRequisito['plano_5w2h']) ?? null,
    updated_at: str(r.updated_at, new Date().toISOString()),
  };
}

function mapFramework(f: Raw, total: number): Framework {
  const p = (f.parametros as Partial<FrameworkParametros>) ?? {};
  const base = f.tipo === 'ona' ? PARAMETROS_ONA_PADRAO : PARAMETROS_CUSTOM_PADRAO;
  return {
    id: str(f.id),
    consultoria_id: f.consultoria_id ? str(f.consultoria_id) : null,
    nome: str(f.nome),
    versao: str(f.versao),
    tipo: f.tipo === 'ona' ? 'ona' : 'custom',
    categoria: str(f.categoria, 'Outro'),
    usa_perfis_ona: Boolean(f.usa_perfis_ona),
    total_requisitos: total,
    parametros: { ...base, ...p },
  };
}

export async function loadWorkspaceData(session: AuthSession | null): Promise<WorkspaceState> {
  if (!session || session.mode !== 'supabase') {
    setModoRemoto(false);
    return loadLocalWorkspace();
  }
  setModoRemoto(true);

  const [consultoriasRaw, clientesRaw, unidadesRaw, frameworksRaw, projetosRaw, areasRaw, membrosRaw, requisitosRaw, evidenciasRaw, linksRaw, logsRaw, perfisRaw] =
    await Promise.all([
      fetchAll<Raw>('consultorias'),
      fetchAll<Raw>('clientes', { col: 'nome', asc: true }),
      fetchAll<Raw>('unidades', { col: 'nome', asc: true }),
      fetchAll<Raw>('frameworks', { col: 'nome', asc: true }),
      fetchAll<Raw>('projetos', { col: 'created_at', asc: false }),
      fetchAll<Raw>('areas', { col: 'nome', asc: true }),
      fetchAll<Raw>('membros', { col: 'nome', asc: true }),
      fetchAll<Raw>('projeto_requisitos', { col: 'codigo', asc: true }),
      fetchAll<Raw>('evidencias', { col: 'enviado_em', asc: false }),
      fetchAll<Raw>('magic_links', { col: 'created_at', asc: false }),
      fetchAll<Raw>('audit_logs', { col: 'created_at', asc: false }),
      fetchAll<Raw>('perfis_ona', { col: 'codigo', asc: true }),
    ]);

  const totais = await Promise.all(
    frameworksRaw.map(async (f) => {
      const { count } = await sb().from('framework_requisitos').select('id', { count: 'exact', head: true }).eq('framework_id', str(f.id));
      return [str(f.id), count ?? 0] as const;
    })
  );
  const totalPorFw = new Map(totais);

  const clientes: Cliente[] = clientesRaw.map((c) => ({
    id: str(c.id),
    consultoria_id: str(c.consultoria_id),
    nome: str(c.nome),
    cnpj: str(c.cnpj),
    cidade: str(c.cidade),
    uf: str(c.uf),
    responsavel_nome: str(c.responsavel_nome),
    responsavel_email: str(c.responsavel_email),
    responsavel_telefone: str(c.responsavel_telefone),
  }));
  const nomeCliente = new Map(clientes.map((c) => [c.id, c.nome]));

  const unidades: Unidade[] = unidadesRaw.map((u) => ({
    id: str(u.id),
    consultoria_id: str(u.consultoria_id),
    cliente_id: str(u.cliente_id),
    cliente_nome: nomeCliente.get(str(u.cliente_id)) ?? '—',
    nome: str(u.nome),
    cnpj: str(u.cnpj),
    cidade: str(u.cidade),
    uf: str(u.uf),
    cidade_uf: [str(u.cidade), str(u.uf)].filter(Boolean).join(' / '),
    tipo_unidade: str(u.tipo_unidade),
    responsavel_nome: str(u.responsavel_nome),
    responsavel_email: str(u.responsavel_email),
  }));

  return {
    consultorias: consultoriasRaw.map((c) => ({ id: str(c.id), nome: str(c.nome), slug: str(c.slug), plano: c.plano ? str(c.plano) : undefined })),
    clientes,
    unidades,
    frameworks: frameworksRaw.map((f) => mapFramework(f, totalPorFw.get(str(f.id)) ?? 0)),
    frameworkRequisitos: [],
    projetos: projetosRaw.map((p) => ({
      id: str(p.id),
      consultoria_id: str(p.consultoria_id),
      unidade_id: str(p.unidade_id),
      framework_id: str(p.framework_id),
      nome: str(p.nome),
      nivel_alvo: nivelDe(p.nivel_alvo),
      data_visita_iac: str(p.data_visita_iac),
      perfis_selecionados: Array.isArray(p.perfis_selecionados) ? (p.perfis_selecionados as string[]) : [],
      parametros: (p.parametros as FrameworkParametros | null) ?? null,
      status: (str(p.status, 'ativo') as Projeto['status']),
      created_at: str(p.created_at),
    })),
    perfisONA:
      perfisRaw.length > 0
        ? perfisRaw.map((pf) => ({ id: str(pf.id), codigo: str(pf.codigo), nome: str(pf.nome), categoria: str(pf.categoria), descricao: str(pf.descricao) }))
        : PERFIS_ONA_26,
    areas: areasRaw.map((a) => ({
      id: str(a.id),
      projeto_id: str(a.projeto_id),
      nome: str(a.nome),
      gestor_nome: a.gestor_nome ? str(a.gestor_nome) : null,
      gestor_email: a.gestor_email ? str(a.gestor_email) : null,
      customizada: Boolean(a.customizada),
      escopo_padrao: a.escopo_padrao === 'rede' ? 'rede' : 'unidade',
    })),
    membros: membrosRaw.map((m) => ({
      id: str(m.id),
      consultoria_id: str(m.consultoria_id),
      projeto_id: m.projeto_id ? str(m.projeto_id) : null,
      area_id: m.area_id ? str(m.area_id) : null,
      nome: str(m.nome),
      cargo: str(m.cargo),
      email: str(m.email),
      papel: str(m.papel, 'executor') as PapelUsuario,
      ativo: m.ativo !== false,
      tem_login: Boolean(m.user_id),
    })),
    requisitos: requisitosRaw.map(mapRequisito),
    evidencias: evidenciasRaw.map((e) => ({
      id: str(e.id),
      projeto_id: str(e.projeto_id),
      projeto_requisito_id: str(e.projeto_requisito_id),
      area_id: e.area_id ? str(e.area_id) : null,
      titulo: str(e.titulo),
      observacao: str(e.observacao),
      arquivo_nome: str(e.arquivo_nome),
      arquivo_tipo: str(e.arquivo_tipo),
      arquivo_url: str(e.arquivo_url),
      arquivo_path: e.arquivo_path ? str(e.arquivo_path) : undefined,
      contem_dado_pessoal: Boolean(e.contem_dado_pessoal),
      lgpd_confirmado: Boolean(e.lgpd_confirmado),
      etapa: str(e.etapa, 'aguardando_gestor') as Evidencia['etapa'],
      enviado_por: str(e.enviado_por, 'Equipe'),
      enviado_canal: e.enviado_canal === 'Link Mágico' ? 'Link Mágico' : 'Web',
      enviado_em: str(e.enviado_em),
      conferido_por: e.conferido_por ? str(e.conferido_por) : undefined,
      aprovado_por: e.aprovado_por ? str(e.aprovado_por) : undefined,
      motivo_devolucao: (e.motivo_devolucao as Evidencia['motivo_devolucao']) ?? undefined,
      comentario_revisao: e.comentario_revisao ? str(e.comentario_revisao) : undefined,
    })),
    magicLinks: linksRaw.map((l) => ({
      id: str(l.id),
      projeto_id: str(l.projeto_id),
      area_id: str(l.area_id),
      membro_id: l.membro_id ? str(l.membro_id) : null,
      titulo: str(l.titulo),
      token: str(l.token),
      expira_em: str(l.expira_em),
      ativo: Boolean(l.ativo),
      acessos: Number(l.acessos ?? 0),
      created_at: str(l.created_at),
    })),
    auditLogs: logsRaw.map((l) => ({
      id: str(l.id),
      projeto_id: str(l.projeto_id),
      usuario_nome: str(l.usuario_nome, 'Sistema'),
      usuario_papel: str(l.usuario_papel),
      area_nome: str(l.area_nome, 'Geral'),
      acao: str(l.acao),
      entidade: str(l.entidade),
      entidade_codigo: l.entidade_codigo ? str(l.entidade_codigo) : undefined,
      canal: l.canal === 'Link Mágico' ? 'Link Mágico' : 'Web',
      detalhes: str(l.detalhes),
      antes: l.antes ? str(l.antes) : undefined,
      depois: l.depois ? str(l.depois) : undefined,
      created_at: str(l.created_at),
    })),
    dataSource: 'supabase',
  };
}

// ───────────── Escrita genérica (no-op em modo demonstração) ─────────────
const CHUNK = 200;

export async function dbInsert(table: string, rows: object | object[]): Promise<void> {
  if (!modoRemoto) return;
  const list = Array.isArray(rows) ? rows : [rows];
  for (let i = 0; i < list.length; i += CHUNK) {
    const { error } = await sb().from(table).insert(list.slice(i, i + CHUNK));
    falha(error, `Gravar em ${table}`);
  }
}

export async function dbUpdate(table: string, id: string, patch: object): Promise<void> {
  if (!modoRemoto) return;
  const { error } = await sb().from(table).update(patch).eq('id', id);
  falha(error, `Atualizar ${table}`);
}

export async function dbUpdateMany(table: string, ids: string[], patch: object): Promise<void> {
  if (!modoRemoto || ids.length === 0) return;
  for (let i = 0; i < ids.length; i += CHUNK) {
    const { error } = await sb().from(table).update(patch).in('id', ids.slice(i, i + CHUNK));
    falha(error, `Atualizar ${table}`);
  }
}

export async function dbDelete(table: string, id: string): Promise<void> {
  if (!modoRemoto) return;
  const { error } = await sb().from(table).delete().eq('id', id);
  falha(error, `Excluir em ${table}`);
}

// ───────────── Linhas de banco a partir dos tipos do app ─────────────
export const rowCliente = (c: Cliente) => ({ ...c });

export function rowUnidade(u: Unidade) {
  return {
    id: u.id,
    consultoria_id: u.consultoria_id,
    cliente_id: u.cliente_id,
    nome: u.nome,
    cnpj: u.cnpj || null,
    cidade: u.cidade || null,
    uf: u.uf || null,
    tipo_unidade: u.tipo_unidade || null,
    responsavel_nome: u.responsavel_nome || null,
    responsavel_email: u.responsavel_email || null,
  };
}

export function rowMembro(m: Membro) {
  return {
    id: m.id,
    consultoria_id: m.consultoria_id,
    projeto_id: m.projeto_id,
    area_id: m.area_id,
    nome: m.nome,
    cargo: m.cargo || null,
    email: m.email ? m.email.trim().toLowerCase() : null,
    papel: m.papel,
    ativo: m.ativo,
  };
}

export function rowRequisito(r: ProjetoRequisito, consultoria_id: string) {
  return {
    id: r.id,
    consultoria_id,
    projeto_id: r.projeto_id,
    requisito_id: r.requisito_id || null,
    codigo: r.codigo,
    secao_codigo: r.secao_codigo,
    secao_nome: r.secao_nome,
    subsecao_codigo: r.subsecao_codigo,
    subsecao_nome: r.subsecao_nome,
    grupo_nome: r.grupo_nome,
    nivel: r.nivel,
    is_core: r.is_core,
    titulo_humano: r.titulo_humano,
    descricao_normativa: r.descricao_normativa,
    orientacao_evidencia: r.orientacao_evidencia,
    escopo: r.escopo,
    situacao: r.situacao,
    area_id: r.area_id,
    responsavel_id: r.responsavel_id,
    prazo: r.prazo,
    justificativa_na: r.justificativa_na ?? null,
    perfis_aplicaveis: r.perfis_aplicaveis,
    plano_5w2h: r.plano_5w2h ?? null,
  };
}

export async function persistRequisitoRemote(req: ProjetoRequisito): Promise<void> {
  await dbUpdate('projeto_requisitos', req.id, {
    situacao: req.situacao,
    escopo: req.escopo,
    area_id: req.area_id,
    responsavel_id: req.responsavel_id,
    prazo: req.prazo,
    justificativa_na: req.justificativa_na ?? null,
    plano_5w2h: req.plano_5w2h ?? null,
    updated_at: req.updated_at,
  });
}

export async function persistAuditRemote(entry: AuditLogEntry, consultoria_id: string): Promise<void> {
  await dbInsert('audit_logs', {
    id: entry.id,
    consultoria_id,
    projeto_id: entry.projeto_id || null,
    usuario_nome: entry.usuario_nome,
    usuario_papel: entry.usuario_papel,
    area_nome: entry.area_nome,
    acao: entry.acao,
    entidade: entry.entidade,
    entidade_codigo: entry.entidade_codigo ?? null,
    canal: entry.canal,
    detalhes: entry.detalhes,
    antes: entry.antes ?? null,
    depois: entry.depois ?? null,
  });
}

// ───────────── Frameworks ─────────────
export interface FrameworkRequisitoInput {
  codigo: string;
  secao_codigo: string;
  secao_nome: string;
  subsecao_codigo: string;
  subsecao_nome: string;
  grupo_nome: string;
  nivel: OnaNivel;
  is_core: boolean;
  titulo_humano: string;
  descricao_normativa: string;
  orientacao_evidencia: string;
  escopo: 'rede' | 'unidade';
  perfis_aplicaveis: string[];
  perfis_obrigatorios: string[];
}

export async function criarFramework(
  consultoria_id: string,
  meta: { nome: string; versao: string; tipo: 'ona' | 'custom'; categoria: string; usa_perfis_ona: boolean; parametros: FrameworkParametros },
  itens: FrameworkRequisitoInput[]
): Promise<{ framework: Framework; requisitos: FrameworkRequisito[] }> {
  const fwId = newId();
  const framework: Framework = {
    id: fwId,
    consultoria_id,
    nome: meta.nome,
    versao: meta.versao,
    tipo: meta.tipo,
    categoria: meta.categoria,
    usa_perfis_ona: meta.usa_perfis_ona,
    total_requisitos: itens.length,
    parametros: meta.parametros,
  };
  const requisitos: FrameworkRequisito[] = itens.map((it, i) => ({ ...it, id: newId(), framework_id: fwId, ordem: i + 1 }));

  await dbInsert('frameworks', {
    id: fwId,
    consultoria_id,
    nome: meta.nome,
    versao: meta.versao,
    tipo: meta.tipo,
    categoria: meta.categoria,
    usa_perfis_ona: meta.usa_perfis_ona,
    parametros: meta.parametros,
  });
  try {
    await dbInsert(
      'framework_requisitos',
      requisitos.map((r) => ({ ...r, consultoria_id }))
    );
  } catch (e) {
    if (modoRemoto) await sb().from('frameworks').delete().eq('id', fwId); // não deixa framework pela metade
    throw e;
  }
  return { framework, requisitos };
}

interface OnaJson {
  nome: string;
  versao: string;
  requisitos: Array<{ c: string; sc: string; sn: string; ssc: string; ssn: string; g: string; n: number; k: number; pa: string[]; po: string[] }>;
}

/** Carrega o catálogo estrutural do Manual OPSS 2026–2029 (780 itens) empacotado com o app. */
export async function carregarCatalogoONA(): Promise<FrameworkRequisitoInput[]> {
  const res = await fetch('/data/ona_opss_2026_2029.json');
  if (!res.ok) throw new Error('Catálogo ONA não encontrado no app (public/data/ona_opss_2026_2029.json).');
  const json = (await res.json()) as OnaJson;
  return json.requisitos.map((r) => ({
    codigo: r.c,
    secao_codigo: r.sc,
    secao_nome: r.sn,
    subsecao_codigo: r.ssc,
    subsecao_nome: r.ssn,
    grupo_nome: r.g,
    nivel: nivelDe(r.n),
    is_core: r.k === 1,
    // Texto próprio, provisório: a linguagem humana é preenchida na 2ª passada (por seção).
    titulo_humano: `${r.c} · ${r.ssn}`,
    descricao_normativa: '',
    orientacao_evidencia:
      'Anexe o registro, a foto ou o documento que comprove que esta prática está implantada e vigente. Não inclua dados de pacientes.',
    escopo: 'unidade' as const,
    perfis_aplicaveis: r.pa,
    perfis_obrigatorios: r.po,
  }));
}

export async function getFrameworkRequisitos(state: WorkspaceState, frameworkId: string): Promise<FrameworkRequisito[]> {
  if (!modoRemoto) return state.frameworkRequisitos.filter((r) => r.framework_id === frameworkId);
  const rows = await fetchAll<Raw>('framework_requisitos', { col: 'ordem', asc: true });
  return rows
    .filter((r) => str(r.framework_id) === frameworkId)
    .map((r) => ({
      id: str(r.id),
      framework_id: str(r.framework_id),
      codigo: str(r.codigo),
      secao_codigo: str(r.secao_codigo),
      secao_nome: str(r.secao_nome),
      subsecao_codigo: str(r.subsecao_codigo),
      subsecao_nome: str(r.subsecao_nome),
      grupo_nome: str(r.grupo_nome),
      nivel: nivelDe(r.nivel),
      is_core: Boolean(r.is_core),
      titulo_humano: str(r.titulo_humano),
      descricao_normativa: str(r.descricao_normativa),
      orientacao_evidencia: str(r.orientacao_evidencia),
      escopo: r.escopo === 'rede' ? 'rede' : 'unidade',
      perfis_aplicaveis: (r.perfis_aplicaveis as string[]) ?? [],
      perfis_obrigatorios: (r.perfis_obrigatorios as string[]) ?? [],
      ordem: Number(r.ordem ?? 0),
    }));
}

// ───────────── Projetos ─────────────
export interface CreateProjetoInput {
  consultoria_id: string;
  unidade_id: string;
  framework_id: string;
  nome: string;
  nivel_alvo: OnaNivel;
  data_visita_iac: string;
  perfis_selecionados: string[];
  parametros: FrameworkParametros;
}

export function perfilAplica(perfisReq: string[], perfisProjeto: string[]): boolean {
  return perfisReq.length === 0 || perfisReq.some((p) => perfisProjeto.includes(p));
}

/** Cria o projeto e o snapshot de requisitos direto nas tabelas (sem RPC). */
export async function createProjetoDireto(
  input: CreateProjetoInput,
  state: WorkspaceState,
  actorName: string
): Promise<{ projeto: Projeto; requisitos: ProjetoRequisito[]; logEntry: AuditLogEntry }> {
  const framework = state.frameworks.find((f) => f.id === input.framework_id);
  if (!framework) throw new Error('Framework não encontrado.');
  const fwReqs = await getFrameworkRequisitos(state, framework.id);
  if (fwReqs.length === 0) throw new Error('Este framework ainda não tem requisitos. Instale ou importe os itens na aba Frameworks & Normas.');

  const nowIso = new Date().toISOString();
  const projeto: Projeto = {
    id: newId(),
    consultoria_id: input.consultoria_id,
    unidade_id: input.unidade_id,
    framework_id: input.framework_id,
    nome: input.nome,
    nivel_alvo: input.nivel_alvo,
    data_visita_iac: input.data_visita_iac,
    perfis_selecionados: framework.usa_perfis_ona ? input.perfis_selecionados : [],
    parametros: input.parametros,
    status: 'ativo',
    created_at: nowIso,
  };

  const requisitos: ProjetoRequisito[] = fwReqs
    .filter((fr) => fr.nivel <= input.nivel_alvo)
    .map((fr) => {
      const aplica = !framework.usa_perfis_ona || perfilAplica(fr.perfis_aplicaveis, projeto.perfis_selecionados);
      return {
        id: newId(),
        projeto_id: projeto.id,
        requisito_id: fr.id,
        codigo: fr.codigo,
        secao_codigo: fr.secao_codigo,
        secao_nome: fr.secao_nome,
        subsecao_codigo: fr.subsecao_codigo,
        subsecao_nome: fr.subsecao_nome,
        grupo_nome: fr.grupo_nome,
        nivel: fr.nivel,
        is_core: fr.is_core,
        titulo_humano: fr.titulo_humano,
        descricao_normativa: fr.descricao_normativa,
        orientacao_evidencia: fr.orientacao_evidencia,
        escopo: fr.escopo,
        situacao: aplica ? 'pendente' : 'nao_aplicavel',
        area_id: null,
        responsavel_id: null,
        prazo: null,
        justificativa_na: aplica ? undefined : AUTO_NA_PERFIL,
        perfis_aplicaveis: fr.perfis_aplicaveis,
        plano_5w2h: null,
        updated_at: nowIso,
      } satisfies ProjetoRequisito;
    });

  await dbInsert('projetos', {
    id: projeto.id,
    consultoria_id: projeto.consultoria_id,
    unidade_id: projeto.unidade_id,
    framework_id: projeto.framework_id,
    nome: projeto.nome,
    nivel_alvo: projeto.nivel_alvo,
    data_visita_iac: projeto.data_visita_iac || null,
    perfis_selecionados: projeto.perfis_selecionados,
    parametros: projeto.parametros,
    status: projeto.status,
  });
  try {
    await dbInsert(
      'projeto_requisitos',
      requisitos.map((r) => rowRequisito(r, projeto.consultoria_id))
    );
  } catch (e) {
    if (modoRemoto) await sb().from('projetos').delete().eq('id', projeto.id);
    throw e;
  }

  const logEntry: AuditLogEntry = {
    id: newId(),
    projeto_id: projeto.id,
    usuario_nome: actorName,
    usuario_papel: 'Consultor',
    area_nome: 'Governança & Projeto',
    acao: 'CRIOU_PROJETO',
    entidade: 'Projeto',
    entidade_codigo: projeto.nome,
    canal: 'Web',
    detalhes: `Projeto criado com snapshot de ${requisitos.length} requisitos de "${framework.nome}" (meta Nível ${input.nivel_alvo}).`,
    depois: `${requisitos.length} requisitos`,
    created_at: nowIso,
  };
  await persistAuditRemote(logEntry, projeto.consultoria_id);
  return { projeto, requisitos, logEntry };
}

/** Marca usada para distinguir N/A automático (perfil) de N/A decidido pelo consultor. */
export const AUTO_NA_PERFIL = '[auto] Perfil de serviço não selecionado para esta unidade';

/**
 * Reaplica a Tabela de Obrigatoriedade quando os perfis da unidade mudam.
 * Nunca apaga dado: só alterna entre "pendente" e "N/A automático" itens que ainda não foram avaliados,
 * e devolve à fila os que tinham sido ocultados automaticamente.
 */
export function recalcularAplicabilidade(
  requisitos: ProjetoRequisito[],
  perfis: string[]
): { paraNA: ProjetoRequisito[]; paraPendente: ProjetoRequisito[] } {
  const paraNA: ProjetoRequisito[] = [];
  const paraPendente: ProjetoRequisito[] = [];
  const nowIso = new Date().toISOString();
  for (const r of requisitos) {
    const aplica = perfilAplica(r.perfis_aplicaveis, perfis);
    if (!aplica && r.situacao === 'pendente') paraNA.push({ ...r, situacao: 'nao_aplicavel', justificativa_na: AUTO_NA_PERFIL, updated_at: nowIso });
    if (aplica && r.situacao === 'nao_aplicavel' && r.justificativa_na === AUTO_NA_PERFIL)
      paraPendente.push({ ...r, situacao: 'pendente', justificativa_na: undefined, updated_at: nowIso });
  }
  return { paraNA, paraPendente };
}

// ───────────── Evidências e arquivos ─────────────
const BUCKET = 'evidencias';

export async function uploadArquivoEvidencia(
  file: File,
  pasta: string
): Promise<{ path: string; tipo: string; nome: string }> {
  const blob = await reduzirImagem(file);
  const tipo = blob.type || file.type || 'application/octet-stream';
  const path = `${pasta}/${newId()}.${extensaoDe(file.name, tipo)}`;
  const { error } = await sb().storage.from(BUCKET).upload(path, blob, { contentType: tipo, upsert: false });
  falha(error, 'Upload do arquivo');
  return { path, tipo, nome: file.name };
}

export async function urlDaEvidencia(ev: Pick<Evidencia, 'arquivo_path' | 'arquivo_url'>): Promise<string> {
  if (ev.arquivo_path && modoRemoto) {
    const { data, error } = await sb().storage.from(BUCKET).createSignedUrl(ev.arquivo_path, 600);
    if (error) throw new Error(error.message);
    return data.signedUrl;
  }
  return ev.arquivo_url;
}

// ───────────── Links Mágicos (executor, sem login) ─────────────
export function gerarTokenMagico(): string {
  const b = new Uint8Array(18);
  crypto.getRandomValues(b);
  return Array.from(b, (x) => x.toString(16).padStart(2, '0')).join('');
}

export interface MagicSessao {
  link: { id: string; titulo: string; projeto_id: string; area_id: string; membro_id: string | null; expira_em: string };
  projeto: { id: string; nome: string; unidade: string; cliente: string };
  area: { id: string; nome: string };
  requisitos: ProjetoRequisito[];
  evidencias: Evidencia[];
}

export async function magicCarregar(token: string): Promise<MagicSessao | null> {
  const { data, error } = await sb().rpc('magic_sessao', { p_token: token });
  falha(error, 'Link mágico');
  if (!data) return null;
  const d = data as {
    link: MagicSessao['link'];
    projeto: MagicSessao['projeto'];
    area: MagicSessao['area'];
    requisitos: Raw[];
    evidencias: Raw[];
  };
  return {
    link: d.link,
    projeto: d.projeto,
    area: d.area,
    requisitos: d.requisitos.map((r) => mapRequisito({ ...r, projeto_id: d.link.projeto_id })),
    evidencias: d.evidencias.map((e) => ({
      id: str(e.id),
      projeto_id: d.link.projeto_id,
      projeto_requisito_id: str(e.projeto_requisito_id),
      area_id: d.link.area_id,
      titulo: str(e.titulo),
      observacao: '',
      arquivo_nome: '',
      arquivo_tipo: '',
      arquivo_url: '',
      contem_dado_pessoal: false,
      lgpd_confirmado: true,
      etapa: str(e.etapa) as Evidencia['etapa'],
      enviado_por: '',
      enviado_canal: 'Link Mágico' as const,
      enviado_em: str(e.enviado_em),
      motivo_devolucao: (e.motivo_devolucao as Evidencia['motivo_devolucao']) ?? undefined,
      comentario_revisao: e.comentario_revisao ? str(e.comentario_revisao) : undefined,
    })),
  };
}

export async function magicEnviar(
  token: string,
  p: { requisito_id: string; titulo: string; observacao: string; file: File | null; contem_dado_pessoal: boolean; lgpd_confirmado: boolean }
): Promise<void> {
  let up: { path: string; tipo: string; nome: string } | null = null;
  if (p.file) up = await uploadArquivoEvidencia(p.file, `magic/${token}`);
  const { error } = await sb().rpc('magic_enviar', {
    p_token: token,
    p_requisito: p.requisito_id,
    p_titulo: p.titulo,
    p_obs: p.observacao,
    p_nome: up?.nome ?? null,
    p_tipo: up?.tipo ?? null,
    p_path: up?.path ?? null,
    p_pessoal: p.contem_dado_pessoal,
    p_lgpd: p.lgpd_confirmado,
  });
  falha(error, 'Envio da evidência');
}
