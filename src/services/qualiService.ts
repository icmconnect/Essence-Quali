import { isSupabaseConfigured, supabase } from '../lib/supabase';
import {
  PERFIS_ONA_26,
  SEED_AREAS,
  SEED_AUDIT_LOGS,
  SEED_CONSULTORIAS,
  SEED_EVIDENCIAS,
  SEED_FRAMEWORKS,
  SEED_MAGIC_LINKS,
  SEED_MEMBROS,
  SEED_PROJETOS,
  SEED_REQUISITOS,
  SEED_UNIDADES,
} from '../data/onaSeed';
import type {
  Area,
  AuditLogEntry,
  AuthSession,
  Consultoria,
  EscopoRequisito,
  EtapaEvidencia,
  Evidencia,
  Framework,
  FrameworkParametros,
  MagicLink,
  Membro,
  MotivoDevolucao,
  OnaNivel,
  PerfilONA,
  PlanoAcao5W2H,
  Projeto,
  ProjetoRequisito,
  SituacaoRequisito,
  Unidade,
} from '../types/quali';

const STORAGE_KEY = 'essence_quali_workspace_v1';

export interface WorkspaceState {
  consultorias: Consultoria[];
  unidades: Unidade[];
  frameworks: Framework[];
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

function loadLocalWorkspace(): WorkspaceState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as WorkspaceState;
      if (parsed && Array.isArray(parsed.projetos) && parsed.projetos.length > 0) {
        return {
          ...parsed,
          perfisONA: parsed.perfisONA?.length === 26 ? parsed.perfisONA : PERFIS_ONA_26,
          dataSource: 'local',
        };
      }
    }
  } catch {
    // ignore storage read error
  }
  const initial: WorkspaceState = {
    consultorias: SEED_CONSULTORIAS,
    unidades: SEED_UNIDADES,
    frameworks: SEED_FRAMEWORKS,
    projetos: SEED_PROJETOS,
    perfisONA: PERFIS_ONA_26,
    areas: SEED_AREAS,
    membros: SEED_MEMBROS,
    requisitos: SEED_REQUISITOS,
    evidencias: SEED_EVIDENCIAS,
    magicLinks: SEED_MAGIC_LINKS,
    auditLogs: SEED_AUDIT_LOGS,
    dataSource: 'local',
  };
  saveLocalWorkspace(initial);
  return initial;
}

export function saveLocalWorkspace(state: WorkspaceState): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // ignore storage quota errors
  }
}

export async function signInSupabase(email: string, password: string): Promise<{ session: AuthSession | null; error: string | null }> {
  if (!supabase || !isSupabaseConfigured) {
    return {
      session: null,
      error: 'Variáveis VITE_SUPABASE_URL e VITE_SUPABASE_ANON_KEY não configuradas neste ambiente. Utilize o acesso demonstrativo ou configure o .env.',
    };
  }
  const { data, error } = await supabase.auth.signInWithPassword({ email, password });
  if (error || !data.user) {
    return { session: null, error: error?.message ?? 'Falha ao autenticar no Supabase.' };
  }
  const meta = data.user.user_metadata || {};
  return {
    session: {
      userId: data.user.id,
      email: data.user.email ?? email,
      nome: (meta.full_name as string) || (meta.nome as string) || email.split('@')[0],
      papel: (meta.papel as AuthSession['papel']) || 'consultor',
      mode: 'supabase',
    },
    error: null,
  };
}

export async function signOutSupabase(): Promise<void> {
  if (supabase && isSupabaseConfigured) {
    await supabase.auth.signOut();
  }
}

async function safeSelect<T>(table: string): Promise<T[] | null> {
  if (!supabase || !isSupabaseConfigured) return null;
  try {
    const { data, error } = await supabase.from(table).select('*');
    if (error || !data) return null;
    return data as T[];
  } catch {
    return null;
  }
}

function mapRawRequisito(r: Record<string, unknown>, fallbackProjetoId: string): ProjetoRequisito {
  const nivelNum = Number(r.nivel ?? 1);
  const nivel: OnaNivel = nivelNum === 3 ? 3 : nivelNum === 2 ? 2 : 1;
  const situacaoRaw = String(r.situacao ?? r.status ?? 'pendente').toLowerCase();
  const situacao: SituacaoRequisito =
    situacaoRaw === 'atende' || situacaoRaw === 'conforme'
      ? 'atende'
      : situacaoRaw === 'parcial'
      ? 'parcial'
      : situacaoRaw === 'nao_atende' || situacaoRaw === 'nao_conforme'
      ? 'nao_atende'
      : situacaoRaw === 'nao_aplicavel' || situacaoRaw === 'na'
      ? 'nao_aplicavel'
      : 'pendente';

  const escopoRaw = String(r.escopo ?? 'unidade').toLowerCase();
  const escopo: EscopoRequisito = escopoRaw === 'rede' ? 'rede' : 'unidade';

  return {
    id: String(r.id ?? crypto.randomUUID()),
    projeto_id: String(r.projeto_id ?? fallbackProjetoId),
    requisito_id: String(r.requisito_id ?? r.framework_requisito_id ?? r.id ?? ''),
    codigo: String(r.codigo ?? '1.1.01'),
    secao_codigo: String(r.secao_codigo ?? String(r.codigo ?? '1').split('.')[0] ?? '1'),
    secao_nome: String(r.secao_nome ?? r.secao ?? 'Gestão Organizacional'),
    subsecao_codigo: String(r.subsecao_codigo ?? String(r.codigo ?? '1.1').split('.').slice(0, 2).join('.') ?? '1.1'),
    subsecao_nome: String(r.subsecao_nome ?? r.subsecao ?? 'Subseção'),
    grupo_nome: String(r.grupo_nome ?? r.grupo ?? 'Requisitos Gerais'),
    nivel,
    is_core: Boolean(r.is_core ?? r.core ?? false),
    titulo_humano: String(r.titulo_humano ?? r.titulo ?? r.descricao ?? 'Requisito ONA'),
    descricao_normativa: String(r.descricao_normativa ?? r.descricao ?? ''),
    orientacao_evidencia: String(r.orientacao_evidencia ?? r.orientacao ?? 'Anexar registro comprobatório vigente sem dados sensíveis de pacientes.'),
    escopo,
    situacao,
    area_id: r.area_id ? String(r.area_id) : null,
    responsavel_id: r.responsavel_id ? String(r.responsavel_id) : null,
    prazo: r.prazo ? String(r.prazo) : null,
    atrasado: Boolean(r.atrasado ?? false),
    justificativa_na: r.justificativa_na ? String(r.justificativa_na) : undefined,
    perfis_aplicaveis: Array.isArray(r.perfis_aplicaveis) ? (r.perfis_aplicaveis as string[]) : ['servicos_ambulatoriais'],
    plano_5w2h: (r.plano_5w2h as PlanoAcao5W2H | null) ?? null,
    updated_at: String(r.updated_at ?? new Date().toISOString()),
  };
}

export async function loadWorkspaceData(useSupabase: boolean): Promise<WorkspaceState> {
  const local = loadLocalWorkspace();
  if (!useSupabase || !supabase || !isSupabaseConfigured) {
    return local;
  }

  try {
    const [
      consultoriasRaw,
      unidadesRaw,
      frameworksRaw,
      projetosRaw,
      areasRaw,
      membrosRaw,
      requisitosRaw,
      evidenciasRaw,
      auditPrimary,
      auditSecondary,
      perfisRaw,
    ] = await Promise.all([
      safeSelect<Record<string, unknown>>('consultorias'),
      safeSelect<Record<string, unknown>>('unidades'),
      safeSelect<Record<string, unknown>>('frameworks'),
      safeSelect<Record<string, unknown>>('projetos'),
      safeSelect<Record<string, unknown>>('areas'),
      safeSelect<Record<string, unknown>>('membros'),
      safeSelect<Record<string, unknown>>('projeto_requisitos'),
      safeSelect<Record<string, unknown>>('evidencias'),
      safeSelect<Record<string, unknown>>('auditoria'),
      safeSelect<Record<string, unknown>>('audit_logs'),
      safeSelect<Record<string, unknown>>('perfis_ona'),
    ]);

    const consultorias: Consultoria[] =
      consultoriasRaw && consultoriasRaw.length > 0
        ? consultoriasRaw.map((c) => ({
            id: String(c.id),
            nome: String(c.nome ?? 'Essence Saúde Corporativa'),
            slug: String(c.slug ?? 'essence-saude'),
            plano: c.plano ? String(c.plano) : undefined,
          }))
        : local.consultorias;

    const unidades: Unidade[] =
      unidadesRaw && unidadesRaw.length > 0
        ? unidadesRaw.map((u) => ({
            id: String(u.id),
            consultoria_id: String(u.consultoria_id ?? consultorias[0].id),
            cliente_nome: String(u.cliente_nome ?? u.cliente ?? 'Instituição Cliente'),
            nome: String(u.nome ?? 'Unidade Operacional'),
            cidade_uf: String(u.cidade_uf ?? u.cidade ?? 'Cidade / UF'),
            tipo_unidade: String(u.tipo_unidade ?? 'Reabilitação Hospitalar e Ambulatorial'),
          }))
        : local.unidades;

    const frameworks: Framework[] =
      frameworksRaw && frameworksRaw.length > 0
        ? frameworksRaw.map((f) => {
            const p = (f.parametros as Record<string, unknown>) || {};
            return {
              id: String(f.id),
              nome: String(f.nome ?? 'Manual OPSS ONA 2026–2029'),
              versao: String(f.versao ?? '2026.1'),
              total_requisitos: Number(f.total_requisitos ?? 780),
              parametros: {
                corte_n1_total: Number(p.corte_n1_total ?? 80),
                corte_n1_core: Number(p.corte_n1_core ?? 100),
                corte_n2_total: Number(p.corte_n2_total ?? 80),
                corte_n2_core: Number(p.corte_n2_core ?? 100),
                corte_n3_total: Number(p.corte_n3_total ?? 90),
                corte_n3_core: Number(p.corte_n3_core ?? 100),
              },
            };
          })
        : local.frameworks;

    const projetos: Projeto[] =
      projetosRaw && projetosRaw.length > 0
        ? projetosRaw.map((p) => {
            const n = Number(p.nivel_alvo ?? 3);
            return {
              id: String(p.id),
              consultoria_id: String(p.consultoria_id ?? consultorias[0].id),
              unidade_id: String(p.unidade_id ?? unidades[0].id),
              framework_id: String(p.framework_id ?? frameworks[0].id),
              nome: String(p.nome ?? 'Acreditação ONA 2026–2029'),
              nivel_alvo: n === 1 ? 1 : n === 2 ? 2 : 3,
              data_visita_iac: String(p.data_visita_iac ?? '2027-02-18'),
              perfis_selecionados: Array.isArray(p.perfis_selecionados)
                ? (p.perfis_selecionados as string[])
                : ['servicos_ambulatoriais'],
              parametros: (p.parametros as FrameworkParametros) || frameworks[0].parametros,
              status: (p.status as Projeto['status']) || 'ativo',
              created_at: String(p.created_at ?? new Date().toISOString()),
            };
          })
        : local.projetos;

    const defaultProjId = projetos[0]?.id ?? local.projetos[0].id;

    const areas: Area[] =
      areasRaw && areasRaw.length > 0
        ? areasRaw.map((a) => ({
            id: String(a.id),
            projeto_id: String(a.projeto_id ?? defaultProjId),
            nome: String(a.nome ?? 'Área Assistencial'),
            gestor_nome: a.gestor_nome ? String(a.gestor_nome) : null,
            gestor_email: a.gestor_email ? String(a.gestor_email) : null,
            customizada: Boolean(a.customizada ?? false),
            escopo_padrao: a.escopo_padrao === 'rede' ? 'rede' : 'unidade',
          }))
        : local.areas;

    const membros: Membro[] =
      membrosRaw && membrosRaw.length > 0
        ? membrosRaw.map((m) => ({
            id: String(m.id),
            projeto_id: String(m.projeto_id ?? defaultProjId),
            area_id: String(m.area_id ?? areas[0]?.id ?? ''),
            nome: String(m.nome ?? 'Profissional'),
            cargo: String(m.cargo ?? 'Equipe Assistencial'),
            email: String(m.email ?? ''),
            papel: (m.papel as Membro['papel']) || 'executor',
          }))
        : local.membros;

    const requisitos: ProjetoRequisito[] =
      requisitosRaw && requisitosRaw.length > 0
        ? requisitosRaw.map((r) => mapRawRequisito(r, defaultProjId))
        : local.requisitos;

    const evidencias: Evidencia[] =
      evidenciasRaw && evidenciasRaw.length > 0
        ? evidenciasRaw.map((e) => ({
            id: String(e.id),
            projeto_id: String(e.projeto_id ?? defaultProjId),
            projeto_requisito_id: String(e.projeto_requisito_id ?? e.requisito_id ?? ''),
            area_id: e.area_id ? String(e.area_id) : null,
            titulo: String(e.titulo ?? 'Evidência Anexada'),
            observacao: String(e.observacao ?? ''),
            arquivo_nome: String(e.arquivo_nome ?? 'evidencia.pdf'),
            arquivo_tipo: String(e.arquivo_tipo ?? 'application/pdf'),
            arquivo_url: String(e.arquivo_url ?? ''),
            contem_dado_pessoal: Boolean(e.contem_dado_pessoal ?? false),
            lgpd_confirmado: Boolean(e.lgpd_confirmado ?? true),
            etapa: (e.etapa as EtapaEvidencia) || 'aguardando_gestor',
            enviado_por: String(e.enviado_por ?? 'Equipe'),
            enviado_canal: e.enviado_canal === 'Link Mágico' ? 'Link Mágico' : 'Web',
            enviado_em: String(e.enviado_em ?? e.created_at ?? new Date().toISOString()),
            conferido_por: e.conferido_por ? String(e.conferido_por) : undefined,
            aprovado_por: e.aprovado_por ? String(e.aprovado_por) : undefined,
            motivo_devolucao: e.motivo_devolucao as MotivoDevolucao | undefined,
            comentario_revisao: e.comentario_revisao ? String(e.comentario_revisao) : undefined,
          }))
        : local.evidencias;

    const rawLogs = auditPrimary && auditPrimary.length > 0 ? auditPrimary : auditSecondary;
    const auditLogs: AuditLogEntry[] =
      rawLogs && rawLogs.length > 0
        ? rawLogs.map((l) => ({
            id: String(l.id),
            projeto_id: String(l.projeto_id ?? defaultProjId),
            usuario_nome: String(l.usuario_nome ?? l.ator_nome ?? 'Sistema'),
            usuario_papel: String(l.usuario_papel ?? 'Consultor'),
            area_nome: String(l.area_nome ?? 'Geral'),
            acao: String(l.acao ?? 'ATUALIZACAO'),
            entidade: String(l.entidade ?? 'Requisito'),
            entidade_codigo: l.entidade_codigo ? String(l.entidade_codigo) : undefined,
            canal: l.canal === 'Link Mágico' ? 'Link Mágico' : 'Web',
            detalhes: String(l.detalhes ?? ''),
            antes: l.antes ? String(l.antes) : undefined,
            depois: l.depois ? String(l.depois) : undefined,
            created_at: String(l.created_at ?? new Date().toISOString()),
          }))
        : local.auditLogs;

    const perfisONA: PerfilONA[] =
      perfisRaw && perfisRaw.length >= 26
        ? perfisRaw.map((pf, idx) => ({
            id: String(pf.id ?? pf.slug ?? `p_${idx}`),
            codigo: String(pf.codigo ?? `P${String(idx + 1).padStart(2, '0')}`),
            nome: String(pf.nome ?? ''),
            categoria: String(pf.categoria ?? 'ONA OPSS'),
            descricao: String(pf.descricao ?? ''),
          }))
        : PERFIS_ONA_26;

    return {
      consultorias,
      unidades,
      frameworks,
      projetos,
      perfisONA,
      areas,
      membros,
      requisitos,
      evidencias,
      magicLinks: local.magicLinks,
      auditLogs,
      dataSource: 'supabase',
    };
  } catch {
    return local;
  }
}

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

/**
 * Direct insertion into `projetos` and snapshot cloning from `framework_requisitos` -> `projeto_requisitos`
 * (Replaces broken `criar_projeto` RPC cleanly and reliably).
 */
export async function createProjetoDireto(
  input: CreateProjetoInput,
  currentState: WorkspaceState,
  actorName: string
): Promise<{
  projeto: Projeto;
  clonedRequisitos: ProjetoRequisito[];
  clonedAreas: Area[];
  logEntry: AuditLogEntry;
  persistedRemote: boolean;
}> {
  const newProjId = `proj-${Date.now()}`;
  const nowIso = new Date().toISOString();

  let finalProjeto: Projeto = {
    id: newProjId,
    consultoria_id: input.consultoria_id,
    unidade_id: input.unidade_id,
    framework_id: input.framework_id,
    nome: input.nome,
    nivel_alvo: input.nivel_alvo,
    data_visita_iac: input.data_visita_iac,
    perfis_selecionados: input.perfis_selecionados,
    parametros: input.parametros,
    status: 'ativo',
    created_at: nowIso,
  };

  let persistedRemote = false;
  let clonedRequisitos: ProjetoRequisito[] = [];

  if (supabase && isSupabaseConfigured) {
    try {
      const { data: insertedProj, error: projErr } = await supabase
        .from('projetos')
        .insert({
          consultoria_id: input.consultoria_id,
          unidade_id: input.unidade_id,
          framework_id: input.framework_id,
          nome: input.nome,
          nivel_alvo: input.nivel_alvo,
          data_visita_iac: input.data_visita_iac,
          perfis_selecionados: input.perfis_selecionados,
          parametros: input.parametros,
          status: 'ativo',
        })
        .select()
        .single();

      if (!projErr && insertedProj) {
        finalProjeto = {
          ...finalProjeto,
          id: String(insertedProj.id),
        };

        const { data: fwReqs } = await supabase
          .from('framework_requisitos')
          .select('*')
          .eq('framework_id', input.framework_id)
          .lte('nivel', input.nivel_alvo);

        if (fwReqs && fwReqs.length > 0) {
          const filtered = fwReqs.filter((fr) => {
            const perfis = fr.perfis_aplicaveis as string[] | undefined;
            if (!perfis || perfis.length === 0) return true;
            return perfis.some((p) => input.perfis_selecionados.includes(p));
          });

          const snapshotPayload = filtered.map((fr) => ({
            projeto_id: finalProjeto.id,
            requisito_id: fr.id,
            codigo: fr.codigo,
            secao_codigo: fr.secao_codigo ?? String(fr.codigo ?? '1').split('.')[0],
            secao_nome: fr.secao_nome ?? fr.secao ?? 'Gestão Organizacional',
            subsecao_codigo: fr.subsecao_codigo ?? String(fr.codigo ?? '1.1').split('.').slice(0, 2).join('.'),
            subsecao_nome: fr.subsecao_nome ?? fr.subsecao ?? 'Geral',
            grupo_nome: fr.grupo_nome ?? fr.grupo ?? 'Geral',
            nivel: fr.nivel ?? 1,
            is_core: Boolean(fr.is_core ?? fr.core),
            titulo_humano: fr.titulo_humano ?? fr.titulo ?? fr.descricao,
            descricao_normativa: fr.descricao_normativa ?? fr.descricao ?? '',
            orientacao_evidencia: fr.orientacao_evidencia ?? '',
            escopo: fr.escopo ?? 'unidade',
            situacao: 'pendente',
            perfis_aplicaveis: fr.perfis_aplicaveis ?? [],
          }));

          // Batch insert into projeto_requisitos (chunks of 150)
          for (let i = 0; i < snapshotPayload.length; i += 150) {
            const chunk = snapshotPayload.slice(i, i + 150);
            await supabase.from('projeto_requisitos').insert(chunk);
          }

          clonedRequisitos = snapshotPayload.map((item, idx) =>
            mapRawRequisito({ ...item, id: `${finalProjeto.id}-req-${idx}` }, finalProjeto.id)
          );
        }
        persistedRemote = true;
      }
    } catch {
      persistedRemote = false;
    }
  }

  // Fallback / local snapshot cloning from existing seed framework requirements
  if (clonedRequisitos.length === 0) {
    const baseTemplate = SEED_REQUISITOS.filter((r) => r.nivel <= input.nivel_alvo);
    clonedRequisitos = baseTemplate.map((r, idx) => ({
      ...r,
      id: `${finalProjeto.id}-req-${idx + 1}`,
      projeto_id: finalProjeto.id,
      situacao: 'pendente',
      atrasado: false,
      plano_5w2h: null,
      justificativa_na: undefined,
      updated_at: nowIso,
    }));
  }

  const baseAreas = currentState.areas.filter((a) => a.projeto_id === currentState.projetos[0]?.id);
  const clonedAreas: Area[] = (baseAreas.length > 0 ? baseAreas : SEED_AREAS).map((a, idx) => ({
    ...a,
    id: `${finalProjeto.id}-area-${idx + 1}`,
    projeto_id: finalProjeto.id,
  }));

  const logEntry: AuditLogEntry = {
    id: `log-${Date.now()}`,
    projeto_id: finalProjeto.id,
    usuario_nome: actorName,
    usuario_papel: 'Consultor ONA',
    area_nome: 'Governança & Projeto',
    acao: 'CRIOU_PROJETO_DIRETO',
    entidade: 'Projeto',
    entidade_codigo: finalProjeto.nome,
    canal: 'Web',
    detalhes: `Projeto criado com inserção direta e snapshot de ${clonedRequisitos.length} requisitos (Nível ${input.nivel_alvo}, ${input.perfis_selecionados.length} perfis ONA).`,
    depois: `${clonedRequisitos.length} requisitos clonados`,
    created_at: nowIso,
  };

  if (persistedRemote && supabase) {
    await persistAuditRemote(logEntry);
  }

  return {
    projeto: finalProjeto,
    clonedRequisitos,
    clonedAreas,
    logEntry,
    persistedRemote,
  };
}

export async function persistAuditRemote(entry: AuditLogEntry): Promise<void> {
  if (!supabase || !isSupabaseConfigured) return;
  try {
    const { error } = await supabase.from('auditoria').insert({
      projeto_id: entry.projeto_id,
      usuario_nome: entry.usuario_nome,
      usuario_papel: entry.usuario_papel,
      area_nome: entry.area_nome,
      acao: entry.acao,
      entidade: entry.entidade,
      entidade_codigo: entry.entidade_codigo,
      canal: entry.canal,
      detalhes: entry.detalhes,
      antes: entry.antes,
      depois: entry.depois,
    });
    if (error) {
      await supabase.from('audit_logs').insert({
        projeto_id: entry.projeto_id,
        usuario_nome: entry.usuario_nome,
        acao: entry.acao,
        entidade: entry.entidade,
        detalhes: entry.detalhes,
        canal: entry.canal,
      });
    }
  } catch {
    // non-blocking remote audit fallback
  }
}

export async function persistRequisitoRemote(req: ProjetoRequisito): Promise<void> {
  if (!supabase || !isSupabaseConfigured) return;
  try {
    await supabase
      .from('projeto_requisitos')
      .update({
        situacao: req.situacao,
        escopo: req.escopo,
        area_id: req.area_id,
        responsavel_id: req.responsavel_id,
        justificativa_na: req.justificativa_na ?? null,
        plano_5w2h: req.plano_5w2h ?? null,
        updated_at: req.updated_at,
      })
      .eq('id', req.id);
  } catch {
    // non-blocking fallback
  }
}

export async function persistEvidenciaRemote(ev: Evidencia, isNew: boolean): Promise<void> {
  if (!supabase || !isSupabaseConfigured) return;
  try {
    if (isNew) {
      await supabase.from('evidencias').insert({
        id: ev.id,
        projeto_id: ev.projeto_id,
        projeto_requisito_id: ev.projeto_requisito_id,
        area_id: ev.area_id,
        titulo: ev.titulo,
        observacao: ev.observacao,
        arquivo_nome: ev.arquivo_nome,
        arquivo_tipo: ev.arquivo_tipo,
        arquivo_url: ev.arquivo_url,
        contem_dado_pessoal: ev.contem_dado_pessoal,
        lgpd_confirmado: ev.lgpd_confirmado,
        etapa: ev.etapa,
        enviado_por: ev.enviado_por,
        enviado_canal: ev.enviado_canal,
      });
    } else {
      await supabase
        .from('evidencias')
        .update({
          etapa: ev.etapa,
          conferido_por: ev.conferido_por ?? null,
          aprovado_por: ev.aprovado_por ?? null,
          motivo_devolucao: ev.motivo_devolucao ?? null,
          comentario_revisao: ev.comentario_revisao ?? null,
        })
        .eq('id', ev.id);
    }
  } catch {
    // non-blocking fallback
  }
}
