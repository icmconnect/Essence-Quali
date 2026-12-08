import { requireSupabase, supabase } from '../lib/supabase';
import type {
  AuditLogEntry,
  AuthContext,
  Cliente,
  Consultoria,
  Evidencia,
  Framework,
  FrameworkParametros,
  FrameworkRequisito,
  LinkAcesso,
  Membro,
  MotivoDevolucao,
  OnaNivel,
  Pendencia,
  Perfil,
  Projeto,
  Requisito,
  Setor,
  SituacaoRequisito,
  StatusEvidencia,
  StatusPendencia,
  Unidade,
  UnidadePerfil,
  VwProntidao,
  VwProntidaoNivel,
  VwProntidaoSecao,
  VwRequisitoPronto,
} from '../types/quali';

export function formatSupabaseError(err: unknown): string {
  if (!err) return 'Erro desconhecido no Supabase.';
  if (typeof err === 'string') return err;
  const e = err as { message?: string; details?: string; hint?: string; code?: string };
  const parts = [e.message, e.details, e.hint].filter(Boolean);
  if (e.code) return `[${e.code}] ${parts.join(' · ')}`;
  return parts.join(' · ') || 'Falha na operação com o Supabase.';
}

export async function sha256Hex(data: string | ArrayBuffer): Promise<string> {
  const buffer =
    typeof data === 'string' ? new TextEncoder().encode(data).buffer : data;
  const hashBuffer = await crypto.subtle.digest('SHA-256', buffer);
  return Array.from(new Uint8Array(hashBuffer))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

export async function signInWithSupabase(
  email: string,
  password: string
): Promise<AuthContext> {
  const client = requireSupabase();
  const { data: authData, error: authErr } = await client.auth.signInWithPassword({
    email: email.trim(),
    password,
  });
  if (authErr || !authData.user) {
    throw new Error(formatSupabaseError(authErr ?? 'Credenciais inválidas.'));
  }

  const { data: membro, error: memErr } = await client
    .from('membros')
    .select('id, consultoria_id, user_id, nome, papel, unidade_id, setor_id, ativo, criado_em')
    .eq('user_id', authData.user.id)
    .eq('ativo', true)
    .limit(1)
    .maybeSingle();

  if (memErr) {
    throw new Error(
      `Erro ao consultar tabela membros (verifique RLS): ${formatSupabaseError(memErr)}`
    );
  }
  if (!membro) {
    throw new Error(
      `Usuário autenticado (${authData.user.id}), mas nenhum registro ativo foi encontrado na tabela public.membros para este user_id.`
    );
  }

  return {
    userId: authData.user.id,
    email: authData.user.email ?? email,
    membro: membro as Membro,
  };
}

export async function restoreAuthSession(): Promise<AuthContext | null> {
  if (!supabase) return null;
  const { data: sessionData, error: sessErr } = await supabase.auth.getSession();
  if (sessErr) {
    throw new Error(formatSupabaseError(sessErr));
  }
  const user = sessionData.session?.user;
  if (!user) return null;

  const { data: membro, error: memErr } = await supabase
    .from('membros')
    .select('id, consultoria_id, user_id, nome, papel, unidade_id, setor_id, ativo, criado_em')
    .eq('user_id', user.id)
    .eq('ativo', true)
    .limit(1)
    .maybeSingle();

  if (memErr) {
    throw new Error(
      `Erro ao consultar membros (verifique RLS): ${formatSupabaseError(memErr)}`
    );
  }
  if (!membro) {
    throw new Error(
      `Sessão ativa (${user.email}), porém sem vínculo ativo em public.membros.`
    );
  }

  return {
    userId: user.id,
    email: user.email ?? '',
    membro: membro as Membro,
  };
}

export async function signOutSupabase(): Promise<void> {
  if (supabase) {
    const { error } = await supabase.auth.signOut();
    if (error) throw new Error(formatSupabaseError(error));
  }
}

export interface ConsultoriaCatalog {
  consultoria: Consultoria;
  clientes: Cliente[];
  unidades: Unidade[];
  projetos: Projeto[];
  frameworks: Framework[];
  perfis: Perfil[];
  unidadePerfis: UnidadePerfil[];
  setores: Setor[];
  membros: Membro[];
}

export async function fetchConsultoriaCatalog(
  consultoriaId: string
): Promise<ConsultoriaCatalog> {
  const client = requireSupabase();

  const [
    consRes,
    cliRes,
    uniRes,
    projRes,
    fwRes,
    perfRes,
    uniPerfRes,
    setRes,
    memRes,
  ] = await Promise.all([
    client
      .from('consultorias')
      .select('id, nome, criado_em')
      .eq('id', consultoriaId)
      .single(),
    client
      .from('clientes')
      .select('id, consultoria_id, nome, criado_em')
      .eq('consultoria_id', consultoriaId)
      .order('nome', { ascending: true }),
    client
      .from('unidades')
      .select('id, consultoria_id, cliente_id, nome, cidade_uf, criado_em')
      .eq('consultoria_id', consultoriaId)
      .order('nome', { ascending: true }),
    client
      .from('projetos')
      .select('id, consultoria_id, unidade_id, framework_id, titulo, nivel_alvo, data_alvo, status, criado_em')
      .eq('consultoria_id', consultoriaId)
      .order('criado_em', { ascending: false }),
    client
      .from('frameworks')
      .select('id, consultoria_id, nome, versao, parametros, ativo, criado_em')
      .eq('consultoria_id', consultoriaId)
      .order('criado_em', { ascending: false }),
    client
      .from('perfis')
      .select('id, consultoria_id, nome, codigo, descricao, ordem, ativo')
      .eq('consultoria_id', consultoriaId)
      .eq('ativo', true)
      .order('ordem', { ascending: true }),
    client
      .from('unidade_perfis')
      .select('id, consultoria_id, unidade_id, perfil_id, ativo, criado_em')
      .eq('consultoria_id', consultoriaId),
    client
      .from('setores')
      .select('id, consultoria_id, unidade_id, nome, slug, responsavel_nome, responsavel_contato')
      .eq('consultoria_id', consultoriaId)
      .order('nome', { ascending: true }),
    client
      .from('membros')
      .select('id, consultoria_id, user_id, nome, papel, unidade_id, setor_id, ativo, criado_em')
      .eq('consultoria_id', consultoriaId)
      .order('nome', { ascending: true }),
  ]);

  const errors: string[] = [];
  if (consRes.error) errors.push(`consultorias: ${formatSupabaseError(consRes.error)}`);
  if (cliRes.error) errors.push(`clientes: ${formatSupabaseError(cliRes.error)}`);
  if (uniRes.error) errors.push(`unidades: ${formatSupabaseError(uniRes.error)}`);
  if (projRes.error) errors.push(`projetos: ${formatSupabaseError(projRes.error)}`);
  if (fwRes.error) errors.push(`frameworks: ${formatSupabaseError(fwRes.error)}`);
  if (perfRes.error) errors.push(`perfis: ${formatSupabaseError(perfRes.error)}`);
  if (uniPerfRes.error) errors.push(`unidade_perfis: ${formatSupabaseError(uniPerfRes.error)}`);
  if (setRes.error) errors.push(`setores: ${formatSupabaseError(setRes.error)}`);
  if (memRes.error) errors.push(`membros: ${formatSupabaseError(memRes.error)}`);

  if (errors.length > 0) {
    throw new Error(errors.join(' | '));
  }

  return {
    consultoria: consRes.data as Consultoria,
    clientes: (cliRes.data ?? []) as Cliente[],
    unidades: (uniRes.data ?? []) as Unidade[],
    projetos: (projRes.data ?? []) as Projeto[],
    frameworks: (fwRes.data ?? []) as Framework[],
    perfis: (perfRes.data ?? []) as Perfil[],
    unidadePerfis: (uniPerfRes.data ?? []) as UnidadePerfil[],
    setores: (setRes.data ?? []) as Setor[],
    membros: (memRes.data ?? []) as Membro[],
  };
}

export interface ProjetoWorkspaceData {
  requisitos: Requisito[];
  pendencias: Pendencia[];
  evidencias: Evidencia[];
  linksAcesso: LinkAcesso[];
  auditLogs: AuditLogEntry[];
  vwProntidao: VwProntidao[];
  vwProntidaoNivel: VwProntidaoNivel[];
  vwProntidaoSecao: VwProntidaoSecao[];
  vwRequisitoPronto: VwRequisitoPronto[];
}

export async function fetchAllProjetoRequisitos(projetoId: string): Promise<Requisito[]> {
  const client = requireSupabase();
  const pageSize = 1000;
  let from = 0;
  const all: Requisito[] = [];

  while (true) {
    const { data, error } = await client
      .from('requisitos')
      .select(
        'id, consultoria_id, projeto_id, unidade_id, setor_id, fase_id, origem_id, codigo, secao, titulo_humano, orientacao_evidencia, tipo_evidencia, nivel, core, aplicavel, justificativa_na, situacao, observacao, atualizado_em'
      )
      .eq('projeto_id', projetoId)
      .order('codigo', { ascending: true })
      .range(from, from + pageSize - 1);

    if (error) {
      throw new Error(`requisitos: ${formatSupabaseError(error)}`);
    }
    const batch = (data ?? []) as Requisito[];
    all.push(...batch);
    if (batch.length < pageSize) break;
    from += pageSize;
  }

  return all;
}

export async function fetchProjetoData(projetoId: string): Promise<ProjetoWorkspaceData> {
  const client = requireSupabase();

  const [
    requisitos,
    pendRes,
    evRes,
    linksRes,
    auditRes,
    vwProntRes,
    vwNivelRes,
    vwSecaoRes,
    vwReqProntoRes,
  ] = await Promise.all([
    fetchAllProjetoRequisitos(projetoId),
    client
      .from('pendencias')
      .select(
        'id, consultoria_id, projeto_id, unidade_id, setor_id, requisito_id, titulo, responsavel_nome, responsavel_contato, prazo, status, origem, criado_em, concluida_em'
      )
      .eq('projeto_id', projetoId)
      .order('criado_em', { ascending: false }),
    client
      .from('evidencias')
      .select(
        'id, consultoria_id, projeto_id, unidade_id, setor_id, requisito_id, pendencia_id, storage_path, mime, sha256, enviado_por, enviado_em, contem_dado_pessoal, status, motivo_devolucao, revisado_por, revisado_em'
      )
      .eq('projeto_id', projetoId)
      .order('enviado_em', { ascending: false }),
    client
      .from('links_acesso')
      .select(
        'id, consultoria_id, projeto_id, setor_id, token_hash, destinatario, expira_em, revogado, ultimo_uso, criado_em'
      )
      .eq('projeto_id', projetoId)
      .order('criado_em', { ascending: false }),
    client
      .from('audit_log')
      .select(
        'id, consultoria_id, projeto_id, ator, acao, entidade, entidade_id, antes, depois, criado_em'
      )
      .eq('projeto_id', projetoId)
      .order('criado_em', { ascending: false })
      .limit(250),
    client.from('vw_prontidao').select('*').eq('projeto_id', projetoId),
    client.from('vw_prontidao_nivel').select('*').eq('projeto_id', projetoId),
    client.from('vw_prontidao_secao').select('*').eq('projeto_id', projetoId),
    client.from('vw_requisito_pronto').select('*').eq('projeto_id', projetoId),
  ]);

  const errors: string[] = [];
  if (pendRes.error) errors.push(`pendencias: ${formatSupabaseError(pendRes.error)}`);
  if (evRes.error) errors.push(`evidencias: ${formatSupabaseError(evRes.error)}`);
  if (linksRes.error) errors.push(`links_acesso: ${formatSupabaseError(linksRes.error)}`);
  if (auditRes.error) errors.push(`audit_log: ${formatSupabaseError(auditRes.error)}`);
  if (errors.length > 0) {
    throw new Error(errors.join(' | '));
  }

  return {
    requisitos,
    pendencias: (pendRes.data ?? []) as Pendencia[],
    evidencias: (evRes.data ?? []) as Evidencia[],
    linksAcesso: (linksRes.data ?? []) as LinkAcesso[],
    auditLogs: (auditRes.data ?? []) as AuditLogEntry[],
    vwProntidao: vwProntRes.error ? [] : ((vwProntRes.data ?? []) as VwProntidao[]),
    vwProntidaoNivel: vwNivelRes.error
      ? []
      : ((vwNivelRes.data ?? []) as VwProntidaoNivel[]),
    vwProntidaoSecao: vwSecaoRes.error
      ? []
      : ((vwSecaoRes.data ?? []) as VwProntidaoSecao[]),
    vwRequisitoPronto: vwReqProntoRes.error
      ? []
      : ((vwReqProntoRes.data ?? []) as VwRequisitoPronto[]),
  };
}

export async function recordAuditLog(entry: {
  consultoria_id: string;
  projeto_id: string | null;
  ator: string;
  acao: string;
  entidade: string;
  entidade_id?: string | null;
  antes?: unknown;
  depois?: unknown;
}): Promise<AuditLogEntry | null> {
  const client = requireSupabase();
  const { data, error } = await client
    .from('audit_log')
    .insert({
      consultoria_id: entry.consultoria_id,
      projeto_id: entry.projeto_id,
      ator: entry.ator,
      acao: entry.acao,
      entidade: entry.entidade,
      entidade_id: entry.entidade_id ?? null,
      antes: entry.antes ?? null,
      depois: entry.depois ?? null,
    })
    .select(
      'id, consultoria_id, projeto_id, ator, acao, entidade, entidade_id, antes, depois, criado_em'
    )
    .single();

  if (error) {
    throw new Error(`audit_log: ${formatSupabaseError(error)}`);
  }
  return data as AuditLogEntry;
}

// Clientes & Unidades
export async function createCliente(
  consultoriaId: string,
  nome: string,
  ator: string
): Promise<Cliente> {
  const client = requireSupabase();
  const { data, error } = await client
    .from('clientes')
    .insert({ consultoria_id: consultoriaId, nome: nome.trim() })
    .select('id, consultoria_id, nome, criado_em')
    .single();
  if (error || !data) throw new Error(formatSupabaseError(error));

  await recordAuditLog({
    consultoria_id: consultoriaId,
    projeto_id: null,
    ator,
    acao: 'CRIOU_CLIENTE',
    entidade: 'clientes',
    entidade_id: data.id,
    depois: { nome: data.nome },
  }).catch(() => null);

  return data as Cliente;
}

export async function createUnidade(
  payload: {
    consultoria_id: string;
    cliente_id: string;
    nome: string;
    cidade_uf: string;
  },
  ator: string
): Promise<Unidade> {
  const client = requireSupabase();
  const { data, error } = await client
    .from('unidades')
    .insert({
      consultoria_id: payload.consultoria_id,
      cliente_id: payload.cliente_id,
      nome: payload.nome.trim(),
      cidade_uf: payload.cidade_uf.trim(),
    })
    .select('id, consultoria_id, cliente_id, nome, cidade_uf, criado_em')
    .single();
  if (error || !data) throw new Error(formatSupabaseError(error));

  await recordAuditLog({
    consultoria_id: payload.consultoria_id,
    projeto_id: null,
    ator,
    acao: 'CRIOU_UNIDADE',
    entidade: 'unidades',
    entidade_id: data.id,
    depois: { nome: data.nome, cidade_uf: data.cidade_uf },
  }).catch(() => null);

  return data as Unidade;
}

// Unidade Perfis
export async function saveUnidadePerfis(
  consultoriaId: string,
  unidadeId: string,
  selectedPerfilIds: string[],
  ator: string,
  projetoId: string | null = null
): Promise<UnidadePerfil[]> {
  const client = requireSupabase();

  // Read existing unidade_perfis for this unit
  const { data: existing, error: exErr } = await client
    .from('unidade_perfis')
    .select('id, perfil_id, ativo')
    .eq('consultoria_id', consultoriaId)
    .eq('unidade_id', unidadeId);

  if (exErr) throw new Error(`unidade_perfis: ${formatSupabaseError(exErr)}`);

  const existingMap = new Map(
    (existing ?? []).map((row) => [String(row.perfil_id), row])
  );

  // Deactivate unchecked
  const toDeactivate = (existing ?? [])
    .filter((row) => row.ativo && !selectedPerfilIds.includes(String(row.perfil_id)))
    .map((row) => row.id);

  if (toDeactivate.length > 0) {
    const { error: deactErr } = await client
      .from('unidade_perfis')
      .update({ ativo: false })
      .in('id', toDeactivate);
    if (deactErr) throw new Error(`unidade_perfis: ${formatSupabaseError(deactErr)}`);
  }

  // Activate existing inactive
  const toActivate = (existing ?? [])
    .filter((row) => !row.ativo && selectedPerfilIds.includes(String(row.perfil_id)))
    .map((row) => row.id);

  if (toActivate.length > 0) {
    const { error: actErr } = await client
      .from('unidade_perfis')
      .update({ ativo: true })
      .in('id', toActivate);
    if (actErr) throw new Error(`unidade_perfis: ${formatSupabaseError(actErr)}`);
  }

  // Insert new ones
  const toInsert = selectedPerfilIds
    .filter((pid) => !existingMap.has(pid))
    .map((pid) => ({
      consultoria_id: consultoriaId,
      unidade_id: unidadeId,
      perfil_id: pid,
      ativo: true,
    }));

  if (toInsert.length > 0) {
    const { error: insErr } = await client.from('unidade_perfis').insert(toInsert);
    if (insErr) throw new Error(`unidade_perfis: ${formatSupabaseError(insErr)}`);
  }

  await recordAuditLog({
    consultoria_id: consultoriaId,
    projeto_id: projetoId,
    ator,
    acao: 'ATUALIZOU_UNIDADE_PERFIS',
    entidade: 'unidade_perfis',
    entidade_id: unidadeId,
    depois: { total_perfis: selectedPerfilIds.length, perfis: selectedPerfilIds },
  }).catch(() => null);

  const { data: updated, error: reloadErr } = await client
    .from('unidade_perfis')
    .select('id, consultoria_id, unidade_id, perfil_id, ativo, criado_em')
    .eq('consultoria_id', consultoriaId);
  if (reloadErr) throw new Error(formatSupabaseError(reloadErr));

  return (updated ?? []) as UnidadePerfil[];
}

// Fetch ALL framework_requisitos (paginated for 780+ rows)
export async function fetchFrameworkRequisitos(
  frameworkId: string
): Promise<FrameworkRequisito[]> {
  const client = requireSupabase();
  const pageSize = 1000;
  let from = 0;
  const all: FrameworkRequisito[] = [];

  while (true) {
    const { data, error } = await client
      .from('framework_requisitos')
      .select(
        'id, consultoria_id, framework_id, codigo, secao, titulo_humano, orientacao_evidencia, tipo_evidencia, nivel, core, por_setor, setores_sugeridos, ordem'
      )
      .eq('framework_id', frameworkId)
      .order('ordem', { ascending: true })
      .range(from, from + pageSize - 1);

    if (error) {
      throw new Error(`framework_requisitos: ${formatSupabaseError(error)}`);
    }
    const batch = (data ?? []) as FrameworkRequisito[];
    all.push(...batch);
    if (batch.length < pageSize) break;
    from += pageSize;
  }

  return all;
}

export interface CreateProjetoPayload {
  consultoria_id: string;
  unidade_id: string;
  framework_id: string;
  titulo: string;
  nivel_alvo: OnaNivel;
  data_alvo: string;
  perfil_ids: string[];
}

export async function createProjetoWithClone(
  payload: CreateProjetoPayload,
  unitSetores: Setor[],
  ator: string
): Promise<{
  projeto: Projeto;
  clonedCount: number;
  unidadePerfis: UnidadePerfil[];
}> {
  const client = requireSupabase();

  // 1. Insert directly into projetos
  const { data: projeto, error: projErr } = await client
    .from('projetos')
    .insert({
      consultoria_id: payload.consultoria_id,
      unidade_id: payload.unidade_id,
      framework_id: payload.framework_id,
      titulo: payload.titulo.trim(),
      nivel_alvo: payload.nivel_alvo,
      data_alvo: payload.data_alvo || null,
      status: 'ativo',
    })
    .select(
      'id, consultoria_id, unidade_id, framework_id, titulo, nivel_alvo, data_alvo, status, criado_em'
    )
    .single();

  if (projErr || !projeto) {
    throw new Error(`projetos: ${formatSupabaseError(projErr)}`);
  }

  // 2. Save selected profiles in unidade_perfis
  const unidadePerfis = await saveUnidadePerfis(
    payload.consultoria_id,
    payload.unidade_id,
    payload.perfil_ids,
    ator,
    projeto.id
  );

  // 3. Fetch ALL framework_requisitos for the framework (all 780+ items)
  const fwReqs = await fetchFrameworkRequisitos(payload.framework_id);

  // Helper to match setores_sugeridos to unit setores
  const findSetorId = (sugeridos: string[] | null): string | null => {
    if (!sugeridos || sugeridos.length === 0 || unitSetores.length === 0) return null;
    for (const sug of sugeridos) {
      const sNorm = sug.trim().toLowerCase();
      const match = unitSetores.find(
        (st) =>
          st.slug.toLowerCase() === sNorm ||
          st.nome.toLowerCase() === sNorm ||
          st.nome.toLowerCase().includes(sNorm)
      );
      if (match) return match.id;
    }
    return null;
  };

  // 4. Batch insert cloned requirements into public.requisitos
  const rowsToInsert = fwReqs.map((fr) => ({
    consultoria_id: payload.consultoria_id,
    projeto_id: projeto.id,
    unidade_id: payload.unidade_id,
    setor_id: findSetorId(fr.setores_sugeridos),
    fase_id: null,
    origem_id: fr.id,
    codigo: fr.codigo,
    secao: fr.secao,
    titulo_humano: fr.titulo_humano,
    orientacao_evidencia: fr.orientacao_evidencia,
    tipo_evidencia: fr.tipo_evidencia,
    nivel: fr.nivel,
    core: fr.core,
    aplicavel: true,
    justificativa_na: null,
    situacao: 'nao_avaliado',
    observacao: null,
  }));

  const chunkSize = 150;
  for (let i = 0; i < rowsToInsert.length; i += chunkSize) {
    const chunk = rowsToInsert.slice(i, i + chunkSize);
    const { error: cloneErr } = await client.from('requisitos').insert(chunk);
    if (cloneErr) {
      throw new Error(
        `Falha na clonagem do lote ${Math.floor(i / chunkSize) + 1} em requisitos: ${formatSupabaseError(cloneErr)}`
      );
    }
  }

  // 5. Audit log
  await recordAuditLog({
    consultoria_id: payload.consultoria_id,
    projeto_id: projeto.id,
    ator,
    acao: 'CRIOU_PROJETO_E_CLONOU_REQUISITOS',
    entidade: 'projetos',
    entidade_id: projeto.id,
    depois: {
      titulo: projeto.titulo,
      nivel_alvo: projeto.nivel_alvo,
      requisitos_clonados: rowsToInsert.length,
    },
  });

  return {
    projeto: projeto as Projeto,
    clonedCount: rowsToInsert.length,
    unidadePerfis,
  };
}

// Requisito updates
export async function updateRequisitoReal(
  reqId: string,
  consultoriaId: string,
  projetoId: string,
  patch: Partial<
    Pick<
      Requisito,
      'situacao' | 'aplicavel' | 'justificativa_na' | 'setor_id' | 'observacao'
    >
  >,
  antes: unknown,
  ator: string,
  acao = 'ATUALIZOU_REQUISITO'
): Promise<Requisito> {
  const client = requireSupabase();
  const { data, error } = await client
    .from('requisitos')
    .update({
      ...patch,
      atualizado_em: new Date().toISOString(),
    })
    .eq('id', reqId)
    .select(
      'id, consultoria_id, projeto_id, unidade_id, setor_id, fase_id, origem_id, codigo, secao, titulo_humano, orientacao_evidencia, tipo_evidencia, nivel, core, aplicavel, justificativa_na, situacao, observacao, atualizado_em'
    )
    .single();

  if (error || !data) throw new Error(`requisitos: ${formatSupabaseError(error)}`);

  await recordAuditLog({
    consultoria_id: consultoriaId,
    projeto_id: projetoId,
    ator,
    acao,
    entidade: 'requisitos',
    entidade_id: reqId,
    antes,
    depois: patch,
  });

  return data as Requisito;
}

export async function marcarSecaoNaoAplicavelReal(
  consultoriaId: string,
  projetoId: string,
  secao: string,
  justificativa: string,
  ator: string
): Promise<void> {
  const client = requireSupabase();
  const { error } = await client
    .from('requisitos')
    .update({
      aplicavel: false,
      justificativa_na: justificativa.trim(),
      atualizado_em: new Date().toISOString(),
    })
    .eq('projeto_id', projetoId)
    .eq('secao', secao);

  if (error) throw new Error(`requisitos: ${formatSupabaseError(error)}`);

  await recordAuditLog({
    consultoria_id: consultoriaId,
    projeto_id: projetoId,
    ator,
    acao: 'MARCOU_SECAO_NA',
    entidade: 'requisitos',
    entidade_id: secao,
    depois: { aplicavel: false, justificativa_na: justificativa.trim() },
  });
}

// Pendencias (5W2H / Action Items)
export async function createPendenciaReal(
  payload: {
    consultoria_id: string;
    projeto_id: string;
    unidade_id: string;
    setor_id: string | null;
    requisito_id: string | null;
    titulo: string;
    responsavel_nome: string | null;
    responsavel_contato: string | null;
    prazo: string | null;
    origem: string;
  },
  ator: string
): Promise<Pendencia> {
  const client = requireSupabase();
  const { data, error } = await client
    .from('pendencias')
    .insert({
      consultoria_id: payload.consultoria_id,
      projeto_id: payload.projeto_id,
      unidade_id: payload.unidade_id,
      setor_id: payload.setor_id,
      requisito_id: payload.requisito_id,
      titulo: payload.titulo.trim(),
      responsavel_nome: payload.responsavel_nome?.trim() || null,
      responsavel_contato: payload.responsavel_contato?.trim() || null,
      prazo: payload.prazo || null,
      status: 'aberta',
      origem: payload.origem,
    })
    .select(
      'id, consultoria_id, projeto_id, unidade_id, setor_id, requisito_id, titulo, responsavel_nome, responsavel_contato, prazo, status, origem, criado_em, concluida_em'
    )
    .single();

  if (error || !data) throw new Error(`pendencias: ${formatSupabaseError(error)}`);

  await recordAuditLog({
    consultoria_id: payload.consultoria_id,
    projeto_id: payload.projeto_id,
    ator,
    acao: 'CRIOU_PENDENCIA_5W2H',
    entidade: 'pendencias',
    entidade_id: data.id,
    depois: { titulo: data.titulo, prazo: data.prazo },
  });

  return data as Pendencia;
}

export async function updatePendenciaStatusReal(
  pendenciaId: string,
  consultoriaId: string,
  projetoId: string,
  status: StatusPendencia,
  ator: string
): Promise<Pendencia> {
  const client = requireSupabase();
  const { data, error } = await client
    .from('pendencias')
    .update({
      status,
      concluida_em: status === 'concluida' ? new Date().toISOString() : null,
    })
    .eq('id', pendenciaId)
    .select(
      'id, consultoria_id, projeto_id, unidade_id, setor_id, requisito_id, titulo, responsavel_nome, responsavel_contato, prazo, status, origem, criado_em, concluida_em'
    )
    .single();

  if (error || !data) throw new Error(`pendencias: ${formatSupabaseError(error)}`);

  await recordAuditLog({
    consultoria_id: consultoriaId,
    projeto_id: projetoId,
    ator,
    acao: 'ATUALIZOU_PENDENCIA',
    entidade: 'pendencias',
    entidade_id: pendenciaId,
    depois: { status },
  });

  return data as Pendencia;
}

// Setores & Membros
export async function createSetorReal(
  payload: {
    consultoria_id: string;
    unidade_id: string;
    nome: string;
    responsavel_nome: string | null;
    responsavel_contato: string | null;
  },
  ator: string,
  projetoId: string | null = null
): Promise<Setor> {
  const client = requireSupabase();
  const slug = payload.nome
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '');

  const { data, error } = await client
    .from('setores')
    .insert({
      consultoria_id: payload.consultoria_id,
      unidade_id: payload.unidade_id,
      nome: payload.nome.trim(),
      slug: slug || `setor-${Date.now()}`,
      responsavel_nome: payload.responsavel_nome?.trim() || null,
      responsavel_contato: payload.responsavel_contato?.trim() || null,
    })
    .select('id, consultoria_id, unidade_id, nome, slug, responsavel_nome, responsavel_contato')
    .single();

  if (error || !data) throw new Error(`setores: ${formatSupabaseError(error)}`);

  await recordAuditLog({
    consultoria_id: payload.consultoria_id,
    projeto_id: projetoId,
    ator,
    acao: 'CRIOU_SETOR',
    entidade: 'setores',
    entidade_id: data.id,
    depois: { nome: data.nome, responsavel_nome: data.responsavel_nome },
  }).catch(() => null);

  return data as Setor;
}

export async function updateSetorResponsavelReal(
  setorId: string,
  consultoriaId: string,
  responsavelNome: string,
  responsavelContato: string,
  ator: string,
  projetoId: string | null = null
): Promise<Setor> {
  const client = requireSupabase();
  const { data, error } = await client
    .from('setores')
    .update({
      responsavel_nome: responsavelNome.trim() || null,
      responsavel_contato: responsavelContato.trim() || null,
    })
    .eq('id', setorId)
    .select('id, consultoria_id, unidade_id, nome, slug, responsavel_nome, responsavel_contato')
    .single();

  if (error || !data) throw new Error(`setores: ${formatSupabaseError(error)}`);

  await recordAuditLog({
    consultoria_id: consultoriaId,
    projeto_id: projetoId,
    ator,
    acao: 'ATUALIZOU_RESPONSAVEL_SETOR',
    entidade: 'setores',
    entidade_id: setorId,
    depois: { responsavel_nome: responsavelNome },
  }).catch(() => null);

  return data as Setor;
}

export async function createMembroReal(
  payload: {
    consultoria_id: string;
    nome: string;
    papel: string;
    unidade_id: string | null;
    setor_id: string | null;
    user_id?: string | null;
  },
  ator: string,
  projetoId: string | null = null
): Promise<Membro> {
  const client = requireSupabase();
  const { data, error } = await client
    .from('membros')
    .insert({
      consultoria_id: payload.consultoria_id,
      user_id: payload.user_id || null,
      nome: payload.nome.trim(),
      papel: payload.papel,
      unidade_id: payload.unidade_id,
      setor_id: payload.setor_id,
      ativo: true,
    })
    .select('id, consultoria_id, user_id, nome, papel, unidade_id, setor_id, ativo, criado_em')
    .single();

  if (error || !data) throw new Error(`membros: ${formatSupabaseError(error)}`);

  await recordAuditLog({
    consultoria_id: payload.consultoria_id,
    projeto_id: projetoId,
    ator,
    acao: 'ADICIONOU_MEMBRO',
    entidade: 'membros',
    entidade_id: data.id,
    depois: { nome: data.nome, papel: data.papel },
  }).catch(() => null);

  return data as Membro;
}

// Links de Acesso (Magic Links)
export async function createLinkAcessoReal(
  payload: {
    consultoria_id: string;
    projeto_id: string;
    setor_id: string | null;
    destinatario: string;
    expira_em: string;
  },
  ator: string
): Promise<{ link: LinkAcesso; rawToken: string }> {
  const client = requireSupabase();
  const rawToken = `eq-${crypto.randomUUID().replace(/-/g, '').slice(0, 16)}`;
  const tokenHash = await sha256Hex(rawToken);

  const { data, error } = await client
    .from('links_acesso')
    .insert({
      consultoria_id: payload.consultoria_id,
      projeto_id: payload.projeto_id,
      setor_id: payload.setor_id,
      token_hash: tokenHash,
      destinatario: payload.destinatario.trim(),
      expira_em: payload.expira_em,
      revogado: false,
    })
    .select(
      'id, consultoria_id, projeto_id, setor_id, token_hash, destinatario, expira_em, revogado, ultimo_uso, criado_em'
    )
    .single();

  if (error || !data) throw new Error(`links_acesso: ${formatSupabaseError(error)}`);

  await recordAuditLog({
    consultoria_id: payload.consultoria_id,
    projeto_id: payload.projeto_id,
    ator,
    acao: 'CRIOU_LINK_ACESSO',
    entidade: 'links_acesso',
    entidade_id: data.id,
    depois: { destinatario: data.destinatario, expira_em: data.expira_em },
  });

  return { link: data as LinkAcesso, rawToken };
}

export async function revogarLinkAcessoReal(
  linkId: string,
  consultoriaId: string,
  projetoId: string,
  ator: string
): Promise<LinkAcesso> {
  const client = requireSupabase();
  const { data, error } = await client
    .from('links_acesso')
    .update({ revogado: true })
    .eq('id', linkId)
    .select(
      'id, consultoria_id, projeto_id, setor_id, token_hash, destinatario, expira_em, revogado, ultimo_uso, criado_em'
    )
    .single();

  if (error || !data) throw new Error(`links_acesso: ${formatSupabaseError(error)}`);

  await recordAuditLog({
    consultoria_id: consultoriaId,
    projeto_id: projetoId,
    ator,
    acao: 'REVOGOU_LINK_ACESSO',
    entidade: 'links_acesso',
    entidade_id: linkId,
    antes: { revogado: false },
    depois: { revogado: true },
  });

  return data as LinkAcesso;
}

export async function resolveMagicLinkReal(rawToken: string): Promise<{
  link: LinkAcesso;
  projeto: Projeto;
  unidade: Unidade;
  setor: Setor | null;
  requisitos: Requisito[];
  evidencias: Evidencia[];
  pendencias: Pendencia[];
}> {
  const client = requireSupabase();
  const hash = await sha256Hex(rawToken.trim());

  const { data: links, error: linkErr } = await client
    .from('links_acesso')
    .select(
      'id, consultoria_id, projeto_id, setor_id, token_hash, destinatario, expira_em, revogado, ultimo_uso, criado_em'
    )
    .or(`token_hash.eq.${hash},token_hash.eq.${rawToken.trim()}`)
    .limit(1);

  if (linkErr) throw new Error(`links_acesso: ${formatSupabaseError(linkErr)}`);
  const link = links?.[0] as LinkAcesso | undefined;
  if (!link) throw new Error('Link de acesso não encontrado ou inválido.');
  if (link.revogado) throw new Error('Este link de acesso foi revogado pelo gestor.');
  if (new Date(link.expira_em) < new Date()) {
    throw new Error('Este link de acesso expirou.');
  }

  await client
    .from('links_acesso')
    .update({ ultimo_uso: new Date().toISOString() })
    .eq('id', link.id);

  const [projRes, setorRes, reqs, evRes, pendRes] = await Promise.all([
    client
      .from('projetos')
      .select(
        'id, consultoria_id, unidade_id, framework_id, titulo, nivel_alvo, data_alvo, status, criado_em'
      )
      .eq('id', link.projeto_id)
      .single(),
    link.setor_id
      ? client
          .from('setores')
          .select('id, consultoria_id, unidade_id, nome, slug, responsavel_nome, responsavel_contato')
          .eq('id', link.setor_id)
          .single()
      : Promise.resolve({ data: null, error: null }),
    fetchAllProjetoRequisitos(link.projeto_id),
    client
      .from('evidencias')
      .select(
        'id, consultoria_id, projeto_id, unidade_id, setor_id, requisito_id, pendencia_id, storage_path, mime, sha256, enviado_por, enviado_em, contem_dado_pessoal, status, motivo_devolucao, revisado_por, revisado_em'
      )
      .eq('projeto_id', link.projeto_id)
      .order('enviado_em', { ascending: false }),
    client
      .from('pendencias')
      .select(
        'id, consultoria_id, projeto_id, unidade_id, setor_id, requisito_id, titulo, responsavel_nome, responsavel_contato, prazo, status, origem, criado_em, concluida_em'
      )
      .eq('projeto_id', link.projeto_id),
  ]);

  if (projRes.error || !projRes.data) {
    throw new Error(`projetos: ${formatSupabaseError(projRes.error)}`);
  }

  const { data: uniData, error: uniErr } = await client
    .from('unidades')
    .select('id, consultoria_id, cliente_id, nome, cidade_uf, criado_em')
    .eq('id', projRes.data.unidade_id)
    .single();
  if (uniErr || !uniData) throw new Error(`unidades: ${formatSupabaseError(uniErr)}`);

  return {
    link,
    projeto: projRes.data as Projeto,
    unidade: uniData as Unidade,
    setor: (setorRes.data as Setor) ?? null,
    requisitos: link.setor_id ? reqs.filter((r) => r.setor_id === link.setor_id) : reqs,
    evidencias: (evRes.data ?? []) as Evidencia[],
    pendencias: (pendRes.data ?? []) as Pendencia[],
  };
}

// Evidencias + Storage Upload
export async function uploadEvidenciaReal(payload: {
  consultoria_id: string;
  projeto_id: string;
  unidade_id: string;
  setor_id: string | null;
  requisito_id: string;
  pendencia_id?: string | null;
  file: File;
  enviado_por: string;
  contem_dado_pessoal: boolean;
}): Promise<Evidencia> {
  const client = requireSupabase();

  const arrayBuffer = await payload.file.arrayBuffer();
  const sha256 = await sha256Hex(arrayBuffer);
  const safeName = payload.file.name.replace(/[^a-zA-Z0-9._-]/g, '_');
  const storagePath = `${payload.consultoria_id}/${payload.projeto_id}/${payload.requisito_id}/${Date.now()}_${safeName}`;

  const { error: uploadErr } = await client.storage
    .from('evidencias')
    .upload(storagePath, payload.file, {
      contentType: payload.file.type || 'application/octet-stream',
      upsert: false,
    });

  if (uploadErr) {
    throw new Error(
      `Storage (bucket "evidencias"): ${formatSupabaseError(uploadErr)}`
    );
  }

  const { data, error } = await client
    .from('evidencias')
    .insert({
      consultoria_id: payload.consultoria_id,
      projeto_id: payload.projeto_id,
      unidade_id: payload.unidade_id,
      setor_id: payload.setor_id,
      requisito_id: payload.requisito_id,
      pendencia_id: payload.pendencia_id ?? null,
      storage_path: storagePath,
      mime: payload.file.type || null,
      sha256,
      enviado_por: payload.enviado_por,
      contem_dado_pessoal: payload.contem_dado_pessoal,
      status: 'pendente',
    })
    .select(
      'id, consultoria_id, projeto_id, unidade_id, setor_id, requisito_id, pendencia_id, storage_path, mime, sha256, enviado_por, enviado_em, contem_dado_pessoal, status, motivo_devolucao, revisado_por, revisado_em'
    )
    .single();

  if (error || !data) throw new Error(`evidencias: ${formatSupabaseError(error)}`);

  await recordAuditLog({
    consultoria_id: payload.consultoria_id,
    projeto_id: payload.projeto_id,
    ator: payload.enviado_por,
    acao: 'ENVIOU_EVIDENCIA',
    entidade: 'evidencias',
    entidade_id: data.id,
    depois: { storage_path: storagePath, sha256, contem_dado_pessoal: payload.contem_dado_pessoal },
  }).catch(() => null);

  return data as Evidencia;
}

export async function revisarEvidenciaReal(payload: {
  evidencia_id: string;
  consultoria_id: string;
  projeto_id: string;
  status: StatusEvidencia;
  motivo_devolucao?: MotivoDevolucao | string | null;
  revisado_por: string;
}): Promise<Evidencia> {
  const client = requireSupabase();
  const { data, error } = await client
    .from('evidencias')
    .update({
      status: payload.status,
      motivo_devolucao: payload.motivo_devolucao ?? null,
      revisado_por: payload.revisado_por,
      revisado_em: new Date().toISOString(),
    })
    .eq('id', payload.evidencia_id)
    .select(
      'id, consultoria_id, projeto_id, unidade_id, setor_id, requisito_id, pendencia_id, storage_path, mime, sha256, enviado_por, enviado_em, contem_dado_pessoal, status, motivo_devolucao, revisado_por, revisado_em'
    )
    .single();

  if (error || !data) throw new Error(`evidencias: ${formatSupabaseError(error)}`);

  await recordAuditLog({
    consultoria_id: payload.consultoria_id,
    projeto_id: payload.projeto_id,
    ator: payload.revisado_por,
    acao: payload.status === 'aprovada' ? 'APROVOU_EVIDENCIA' : payload.status === 'devolvida' ? 'DEVOLVEU_EVIDENCIA' : 'REVISOU_EVIDENCIA',
    entidade: 'evidencias',
    entidade_id: payload.evidencia_id,
    depois: { status: payload.status, motivo_devolucao: payload.motivo_devolucao ?? null },
  });

  return data as Evidencia;
}

export async function getEvidenciaSignedUrl(storagePath: string): Promise<string | null> {
  if (!supabase || !storagePath) return null;
  const { data, error } = await supabase.storage
    .from('evidencias')
    .createSignedUrl(storagePath, 3600);
  if (error || !data) return null;
  return data.signedUrl;
}

// Frameworks & Multi-Consultoria CSV Import
export async function updateFrameworkParametrosReal(
  frameworkId: string,
  consultoriaId: string,
  parametros: FrameworkParametros,
  ator: string,
  projetoId: string | null = null
): Promise<Framework> {
  const client = requireSupabase();
  const { data, error } = await client
    .from('frameworks')
    .update({ parametros })
    .eq('id', frameworkId)
    .select('id, consultoria_id, nome, versao, parametros, ativo, criado_em')
    .single();

  if (error || !data) throw new Error(`frameworks: ${formatSupabaseError(error)}`);

  await recordAuditLog({
    consultoria_id: consultoriaId,
    projeto_id: projetoId,
    ator,
    acao: 'ATUALIZOU_PARAMETROS_FRAMEWORK',
    entidade: 'frameworks',
    entidade_id: frameworkId,
    depois: parametros,
  }).catch(() => null);

  return data as Framework;
}

export interface CsvFrameworkRow {
  codigo: string;
  secao: string;
  titulo_humano: string;
  orientacao_evidencia: string;
  tipo_evidencia: string;
  nivel: number;
  core: boolean;
  por_setor: boolean;
  setores_sugeridos: string[];
  ordem: number;
}

export async function importFrameworkFromCsvReal(
  payload: {
    consultoria_id: string;
    nome: string;
    versao: string;
    parametros: FrameworkParametros;
    rows: CsvFrameworkRow[];
  },
  ator: string
): Promise<{ framework: Framework; importedCount: number }> {
  const client = requireSupabase();

  const { data: fw, error: fwErr } = await client
    .from('frameworks')
    .insert({
      consultoria_id: payload.consultoria_id,
      nome: payload.nome.trim(),
      versao: payload.versao.trim(),
      parametros: payload.parametros,
      ativo: true,
    })
    .select('id, consultoria_id, nome, versao, parametros, ativo, criado_em')
    .single();

  if (fwErr || !fw) throw new Error(`frameworks: ${formatSupabaseError(fwErr)}`);

  const toInsert = payload.rows.map((r, idx) => ({
    consultoria_id: payload.consultoria_id,
    framework_id: fw.id,
    codigo: r.codigo,
    secao: r.secao,
    titulo_humano: r.titulo_humano,
    orientacao_evidencia: r.orientacao_evidencia || null,
    tipo_evidencia: r.tipo_evidencia || null,
    nivel: r.nivel,
    core: r.core,
    por_setor: r.por_setor,
    setores_sugeridos: r.setores_sugeridos.length > 0 ? r.setores_sugeridos : null,
    ordem: r.ordem || idx + 1,
  }));

  const chunkSize = 150;
  for (let i = 0; i < toInsert.length; i += chunkSize) {
    const chunk = toInsert.slice(i, i + chunkSize);
    const { error: reqErr } = await client
      .from('framework_requisitos')
      .insert(chunk);
    if (reqErr) {
      throw new Error(
        `framework_requisitos (lote ${Math.floor(i / chunkSize) + 1}): ${formatSupabaseError(reqErr)}`
      );
    }
  }

  await recordAuditLog({
    consultoria_id: payload.consultoria_id,
    projeto_id: null,
    ator,
    acao: 'IMPORTOU_FRAMEWORK_CSV',
    entidade: 'frameworks',
    entidade_id: fw.id,
    depois: { nome: fw.nome, versao: fw.versao, total_requisitos: toInsert.length },
  }).catch(() => null);

  return { framework: fw as Framework, importedCount: toInsert.length };
}
