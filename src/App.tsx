/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useCallback, useEffect, useMemo, useState } from 'react';
import { AppShell } from './components/AppShell';
import { AreasDelegacaoView } from './components/AreasDelegacaoView';
import {
  CentralAprovacaoView,
  LogImutavelView,
} from './components/CentralAprovacaoLog';
import { CommandPalette } from './components/CommandPalette';
import { DashboardONA } from './components/DashboardONA';
import { LoginScreen } from './components/LoginScreen';
import { MatrizDiagnostico } from './components/MatrizDiagnostico';
import { ModoAvaliadorIAC } from './components/ModoAvaliadorIAC';
import { ModoZeroAtritoView } from './components/ModoZeroAtritoView';
import { NovoProjetoModal } from './components/NovoProjetoModal';
import { PerfisUnidadeView } from './components/PerfisUnidadeView';
import { OfflineBanner } from './components/PWAInstallButton';
import { RequisitoDrawer } from './components/RequisitoDrawer';
import { isSupabaseConfigured, supabase } from './lib/supabase';
import {
  type CreateProjetoInput,
  type WorkspaceState,
  createProjetoDireto,
  loadWorkspaceData,
  persistAuditRemote,
  persistEvidenciaRemote,
  persistRequisitoRemote,
  saveLocalWorkspace,
  signOutSupabase,
} from './services/qualiService';
import type {
  Area,
  AuditLogEntry,
  AuthSession,
  EscopoRequisito,
  Evidencia,
  FrameworkParametros,
  LensMode,
  MagicLink,
  Membro,
  MotivoDevolucao,
  NavView,
  ProjetoRequisito,
  SituacaoRequisito,
} from './types/quali';

export default function App() {
  const [session, setSession] = useState<AuthSession | null>(null);
  const [workspace, setWorkspace] = useState<WorkspaceState | null>(null);
  const [loadingWorkspace, setLoadingWorkspace] = useState(true);

  const [lensMode, setLensMode] = useState<LensMode>('consultor');
  const [activeView, setActiveView] = useState<NavView>('dashboard');
  const [activeProjetoId, setActiveProjetoId] = useState<string>('');
  const [globalSearch, setGlobalSearch] = useState('');
  const [matrizSecaoFilter, setMatrizSecaoFilter] = useState<string>('todas');

  const [drawerReqId, setDrawerReqId] = useState<string | null>(null);
  const [newProjetoOpen, setNewProjetoOpen] = useState(false);
  const [commandPaletteOpen, setCommandPaletteOpen] = useState(false);
  const [activeMagicToken, setActiveMagicToken] = useState<string | null>(null);

  // Global Ctrl+K / Cmd+K shortcut for Spotlight Command Palette
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        if (session) {
          setCommandPaletteOpen((prev) => !prev);
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [session]);

  // Check URL ?magic=token and Supabase session on boot
  useEffect(() => {
    let mounted = true;

    async function init() {
      const params = new URLSearchParams(window.location.search);
      const magicParam = params.get('magic');

      if (supabase && isSupabaseConfigured) {
        const { data } = await supabase.auth.getSession();
        if (data.session?.user && mounted) {
          const meta = data.session.user.user_metadata || {};
          setSession({
            userId: data.session.user.id,
            email: data.session.user.email ?? '',
            nome: (meta.full_name as string) || (meta.nome as string) || 'Consultor',
            papel: (meta.papel as AuthSession['papel']) || 'consultor',
            mode: 'supabase',
          });
        }
      }

      const data = await loadWorkspaceData(isSupabaseConfigured);
      if (!mounted) return;
      setWorkspace(data);
      setActiveProjetoId(data.projetos[0]?.id ?? '');

      if (magicParam) {
        const foundLink = data.magicLinks.find(
          (l) => l.token === magicParam && l.ativo
        );
        if (foundLink) {
          setActiveMagicToken(foundLink.token);
          setLensMode('executor');
          setSession((prev) =>
            prev ?? {
              userId: 'magic-field-user',
              email: 'equipe@instituicao.org.br',
              nome: foundLink.titulo,
              papel: 'executor',
              mode: 'demo',
            }
          );
        }
      }

      setLoadingWorkspace(false);
    }

    init();
    return () => {
      mounted = false;
    };
  }, []);

  const updateWorkspace = useCallback(
    (updater: (prev: WorkspaceState) => WorkspaceState) => {
      setWorkspace((prev) => {
        if (!prev) return prev;
        const next = updater(prev);
        saveLocalWorkspace(next);
        return next;
      });
    },
    []
  );

  const appendAuditLog = useCallback(
    (
      entry: Omit<AuditLogEntry, 'id' | 'created_at'>,
      customUpdater?: (prev: WorkspaceState) => WorkspaceState
    ) => {
      const fullEntry: AuditLogEntry = {
        ...entry,
        id: `log-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        created_at: new Date().toISOString(),
      };
      updateWorkspace((prev) => {
        const base = customUpdater ? customUpdater(prev) : prev;
        return {
          ...base,
          auditLogs: [fullEntry, ...base.auditLogs],
        };
      });
      persistAuditRemote(fullEntry);
    },
    [updateWorkspace]
  );

  // Derived active project entities
  const activeProjeto = useMemo(() => {
    if (!workspace) return null;
    return (
      workspace.projetos.find((p) => p.id === activeProjetoId) ??
      workspace.projetos[0] ??
      null
    );
  }, [workspace, activeProjetoId]);

  const activeUnidade = useMemo(() => {
    if (!workspace || !activeProjeto) return null;
    return (
      workspace.unidades.find((u) => u.id === activeProjeto.unidade_id) ??
      workspace.unidades[0] ??
      null
    );
  }, [workspace, activeProjeto]);

  const activeConsultoria = useMemo(() => {
    if (!workspace || !activeProjeto) return null;
    return (
      workspace.consultorias.find((c) => c.id === activeProjeto.consultoria_id) ??
      workspace.consultorias[0] ??
      null
    );
  }, [workspace, activeProjeto]);

  const activeFramework = useMemo(() => {
    if (!workspace || !activeProjeto) return null;
    return (
      workspace.frameworks.find((f) => f.id === activeProjeto.framework_id) ??
      workspace.frameworks[0] ??
      null
    );
  }, [workspace, activeProjeto]);

  const activeParametros: FrameworkParametros = useMemo(() => {
    return (
      activeProjeto?.parametros ??
      activeFramework?.parametros ?? {
        corte_n1_total: 80,
        corte_n1_core: 100,
        corte_n2_total: 80,
        corte_n2_core: 100,
        corte_n3_total: 90,
        corte_n3_core: 100,
      }
    );
  }, [activeProjeto, activeFramework]);

  const projRequisitos = useMemo(
    () =>
      workspace && activeProjeto
        ? workspace.requisitos.filter((r) => r.projeto_id === activeProjeto.id)
        : [],
    [workspace, activeProjeto]
  );

  const projAreas = useMemo(
    () =>
      workspace && activeProjeto
        ? workspace.areas.filter((a) => a.projeto_id === activeProjeto.id)
        : [],
    [workspace, activeProjeto]
  );

  const projMembros = useMemo(
    () =>
      workspace && activeProjeto
        ? workspace.membros.filter((m) => m.projeto_id === activeProjeto.id)
        : [],
    [workspace, activeProjeto]
  );

  const projEvidencias = useMemo(
    () =>
      workspace && activeProjeto
        ? workspace.evidencias.filter((e) => e.projeto_id === activeProjeto.id)
        : [],
    [workspace, activeProjeto]
  );

  const projMagicLinks = useMemo(
    () =>
      workspace && activeProjeto
        ? workspace.magicLinks.filter((l) => l.projeto_id === activeProjeto.id)
        : [],
    [workspace, activeProjeto]
  );

  const projLogs = useMemo(
    () =>
      workspace && activeProjeto
        ? workspace.auditLogs.filter((l) => l.projeto_id === activeProjeto.id)
        : [],
    [workspace, activeProjeto]
  );

  const activeMagicLink = useMemo(
    () =>
      activeMagicToken
        ? projMagicLinks.find((l) => l.token === activeMagicToken && l.ativo) ?? null
        : null,
    [projMagicLinks, activeMagicToken]
  );

  const drawerRequisito = useMemo(
    () => projRequisitos.find((r) => r.id === drawerReqId) ?? null,
    [projRequisitos, drawerReqId]
  );

  const pendingApprovalCount = useMemo(
    () =>
      projEvidencias.filter(
        (e) => e.etapa === 'aguardando_gestor' || e.etapa === 'aguardando_consultor'
      ).length,
    [projEvidencias]
  );

  // Handlers
  const handleAuthenticated = async (auth: AuthSession) => {
    setSession(auth);
    setLoadingWorkspace(true);
    const data = await loadWorkspaceData(auth.mode === 'supabase');
    setWorkspace(data);
    setActiveProjetoId(data.projetos[0]?.id ?? '');
    setLoadingWorkspace(false);
  };

  const handleEnterMagicToken = (token: string) => {
    if (!workspace) return;
    const found = workspace.magicLinks.find((l) => l.token === token && l.ativo);
    if (!found) return;
    setActiveMagicToken(found.token);
    setLensMode('executor');
    setSession({
      userId: 'magic-field-user',
      email: 'equipe@instituicao.org.br',
      nome: found.titulo,
      papel: 'executor',
      mode: 'demo',
    });
  };

  const handleSignOut = async () => {
    await signOutSupabase();
    setSession(null);
    setActiveMagicToken(null);
    setLensMode('consultor');
  };

  const handleSaveParametros = (next: FrameworkParametros) => {
    if (!activeProjeto || !session) return;
    appendAuditLog(
      {
        projeto_id: activeProjeto.id,
        usuario_nome: session.nome,
        usuario_papel: 'Consultor ONA',
        area_nome: 'Governança & Projeto',
        acao: 'ATUALIZOU_PARAMETROS_ONA',
        entidade: 'Framework',
        entidade_codigo: 'frameworks.parametros',
        canal: 'Web',
        detalhes: `Cortes atualizados: N1 ${next.corte_n1_total}%/${next.corte_n1_core}%, N2 ${next.corte_n2_total}%/${next.corte_n2_core}%, N3 ${next.corte_n3_total}%/${next.corte_n3_core}%`,
      },
      (prev) => ({
        ...prev,
        projetos: prev.projetos.map((p) =>
          p.id === activeProjeto.id ? { ...p, parametros: next } : p
        ),
        frameworks: prev.frameworks.map((f) =>
          f.id === activeProjeto.framework_id ? { ...f, parametros: next } : f
        ),
      })
    );
  };

  const handleUpdateRequisito = (updated: ProjetoRequisito, actionLabel: string) => {
    if (!activeProjeto || !session) return;
    const prevReq = projRequisitos.find((r) => r.id === updated.id);
    const areaName =
      projAreas.find((a) => a.id === updated.area_id)?.nome ?? 'Sem área';

    appendAuditLog(
      {
        projeto_id: activeProjeto.id,
        usuario_nome: session.nome,
        usuario_papel: 'Consultor ONA',
        area_nome: areaName,
        acao: actionLabel,
        entidade: 'Requisito',
        entidade_codigo: updated.codigo,
        canal: 'Web',
        detalhes: `Situação: ${updated.situacao} · Escopo: ${
          updated.escopo === 'rede' ? 'Herdado da Rede' : 'Execução Local'
        }`,
        antes: prevReq?.situacao,
        depois: updated.situacao,
      },
      (prev) => ({
        ...prev,
        requisitos: prev.requisitos.map((r) => (r.id === updated.id ? updated : r)),
      })
    );
    persistRequisitoRemote(updated);
  };

  const handleQuickChangeSituacao = (reqId: string, nextSituacao: SituacaoRequisito) => {
    const req = projRequisitos.find((r) => r.id === reqId);
    if (!req || req.situacao === nextSituacao) return;

    const needs5W2H = nextSituacao === 'parcial' || nextSituacao === 'nao_atende';
    const nextPlano = needs5W2H
      ? req.plano_5w2h ?? {
          what: `Adequar rotina e evidência para o item ${req.codigo}`,
          why: req.is_core
            ? 'Requisito CORE obrigatório para certificação ONA'
            : 'Adequação ao padrão OPSS 2026–2029',
          where: projAreas.find((a) => a.id === req.area_id)?.nome ?? (activeUnidade?.nome || 'Unidade Operacional'),
          when: req.prazo ?? '2026-12-28',
          who: projMembros.find((m) => m.id === req.responsavel_id)?.nome ?? 'Gestor da área',
          how: req.orientacao_evidencia,
          how_much: 'Sem custo adicional',
          status: 'aberto' as const,
        }
      : null;

    handleUpdateRequisito(
      {
        ...req,
        situacao: nextSituacao,
        plano_5w2h: nextPlano,
        updated_at: new Date().toISOString(),
      },
      'MOVEU_KANBAN_REQUISITO'
    );
  };

  const handleUploadEvidencia = (payload: {
    projeto_requisito_id: string;
    area_id: string | null;
    titulo: string;
    observacao: string;
    arquivo_nome: string;
    arquivo_tipo: string;
    arquivo_url: string;
    contem_dado_pessoal: boolean;
    lgpd_confirmado: boolean;
    canal: 'Web' | 'Link Mágico';
    enviado_por?: string;
  }) => {
    if (!activeProjeto || !session) return;
    const req = projRequisitos.find((r) => r.id === payload.projeto_requisito_id);
    const areaName =
      projAreas.find((a) => a.id === payload.area_id)?.nome ?? 'Geral';

    const newEv: Evidencia = {
      id: `ev-${Date.now()}`,
      projeto_id: activeProjeto.id,
      projeto_requisito_id: payload.projeto_requisito_id,
      area_id: payload.area_id,
      titulo: payload.titulo,
      observacao: payload.observacao,
      arquivo_nome: payload.arquivo_nome,
      arquivo_tipo: payload.arquivo_tipo,
      arquivo_url: payload.arquivo_url,
      contem_dado_pessoal: payload.contem_dado_pessoal,
      lgpd_confirmado: payload.lgpd_confirmado,
      etapa: 'aguardando_gestor',
      enviado_por: payload.enviado_por ?? session.nome,
      enviado_canal: payload.canal,
      enviado_em: new Date().toISOString(),
    };

    appendAuditLog(
      {
        projeto_id: activeProjeto.id,
        usuario_nome: newEv.enviado_por,
        usuario_papel: payload.canal === 'Link Mágico' ? 'Executor (Ponta)' : 'Consultor/Gestor',
        area_nome: areaName,
        acao: 'ENVIOU_EVIDENCIA',
        entidade: 'Evidência',
        entidade_codigo: req?.codigo,
        canal: payload.canal,
        detalhes: `Evidência "${newEv.titulo}" enviada com termo LGPD confirmado`,
        depois: 'aguardando_gestor',
      },
      (prev) => ({
        ...prev,
        evidencias: [newEv, ...prev.evidencias],
      })
    );
    persistEvidenciaRemote(newEv, true);
  };

  const handleMarcarSubsecaoNA = (subsecaoCodigo: string, justificativa: string) => {
    if (!activeProjeto || !session) return;
    const affected = projRequisitos.filter((r) => r.subsecao_codigo === subsecaoCodigo);
    appendAuditLog(
      {
        projeto_id: activeProjeto.id,
        usuario_nome: session.nome,
        usuario_papel: 'Consultor ONA',
        area_nome: 'Governança & Perfis',
        acao: 'SUBSECAO_MARCADA_NA',
        entidade: 'Subseção',
        entidade_codigo: subsecaoCodigo,
        canal: 'Web',
        detalhes: `${affected.length} itens marcados como N/A preservando histórico. Justificativa: ${justificativa}`,
        depois: 'nao_aplicavel',
      },
      (prev) => ({
        ...prev,
        requisitos: prev.requisitos.map((r) =>
          r.projeto_id === activeProjeto.id && r.subsecao_codigo === subsecaoCodigo
            ? {
                ...r,
                situacao: 'nao_aplicavel',
                justificativa_na: justificativa,
                updated_at: new Date().toISOString(),
              }
            : r
        ),
      })
    );
  };

  const handleSavePerfis = (perfisIds: string[]) => {
    if (!activeProjeto || !session) return;
    appendAuditLog(
      {
        projeto_id: activeProjeto.id,
        usuario_nome: session.nome,
        usuario_papel: 'Consultor ONA',
        area_nome: 'Configuração da Unidade',
        acao: 'ATUALIZOU_PERFIS_ONA',
        entidade: 'Projeto',
        entidade_codigo: activeProjeto.nome,
        canal: 'Web',
        detalhes: `${perfisIds.length} perfis ONA OPSS habilitados na unidade sem perda de histórico`,
        antes: `${activeProjeto.perfis_selecionados.length} perfis`,
        depois: `${perfisIds.length} perfis`,
      },
      (prev) => ({
        ...prev,
        projetos: prev.projetos.map((p) =>
          p.id === activeProjeto.id ? { ...p, perfis_selecionados: perfisIds } : p
        ),
      })
    );
  };

  const handleCreateSetorCustomizado = (nome: string, escopo: EscopoRequisito) => {
    if (!activeProjeto || !session) return;
    const newArea: Area = {
      id: `area-${Date.now()}`,
      projeto_id: activeProjeto.id,
      nome,
      gestor_nome: null,
      gestor_email: null,
      customizada: true,
      escopo_padrao: escopo,
    };
    appendAuditLog(
      {
        projeto_id: activeProjeto.id,
        usuario_nome: session.nome,
        usuario_papel: 'Consultor ONA',
        area_nome: nome,
        acao: 'CRIOU_SETOR_CUSTOMIZADO',
        entidade: 'Área',
        canal: 'Web',
        detalhes: `Setor customizado "${nome}" criado (${escopo === 'rede' ? 'Rede' : 'Unidade'})`,
      },
      (prev) => ({
        ...prev,
        areas: [...prev.areas, newArea],
      })
    );
  };

  const handleToggleEscopoRequisito = (reqId: string, nextEscopo: EscopoRequisito) => {
    const req = projRequisitos.find((r) => r.id === reqId);
    if (!req) return;
    handleUpdateRequisito(
      { ...req, escopo: nextEscopo, updated_at: new Date().toISOString() },
      'ALTEROU_ESCOPO_REDE_UNIDADE'
    );
  };

  const handleCreateArea = (payload: {
    nome: string;
    gestor_nome: string | null;
    gestor_email: string | null;
    escopo_padrao: EscopoRequisito;
  }) => {
    if (!activeProjeto || !session) return;
    const newArea: Area = {
      id: `area-${Date.now()}`,
      projeto_id: activeProjeto.id,
      ...payload,
    };
    appendAuditLog(
      {
        projeto_id: activeProjeto.id,
        usuario_nome: session.nome,
        usuario_papel: 'Consultor ONA',
        area_nome: payload.nome,
        acao: 'CRIOU_AREA',
        entidade: 'Área',
        canal: 'Web',
        detalhes: payload.gestor_nome
          ? `Área criada com gestor ${payload.gestor_nome}`
          : 'Área criada em modo progressivo (gestor pendente de vínculo)',
      },
      (prev) => ({
        ...prev,
        areas: [...prev.areas, newArea],
      })
    );
  };

  const handleUpdateAreaGestor = (
    areaId: string,
    gestorNome: string,
    gestorEmail: string
  ) => {
    if (!activeProjeto || !session) return;
    const area = projAreas.find((a) => a.id === areaId);
    appendAuditLog(
      {
        projeto_id: activeProjeto.id,
        usuario_nome: session.nome,
        usuario_papel: 'Consultor ONA',
        area_nome: area?.nome ?? 'Área',
        acao: 'VINCULOU_GESTOR_AREA',
        entidade: 'Área',
        canal: 'Web',
        detalhes: `Gestor principal definido: ${gestorNome}`,
      },
      (prev) => ({
        ...prev,
        areas: prev.areas.map((a) =>
          a.id === areaId
            ? { ...a, gestor_nome: gestorNome, gestor_email: gestorEmail || null }
            : a
        ),
      })
    );
  };

  const handleAddMembro = (payload: {
    area_id: string;
    nome: string;
    cargo: string;
    email: string;
    papel: Membro['papel'];
  }) => {
    if (!activeProjeto || !session) return;
    const area = projAreas.find((a) => a.id === payload.area_id);
    const newMembro: Membro = {
      id: `mem-${Date.now()}`,
      projeto_id: activeProjeto.id,
      ...payload,
    };
    appendAuditLog(
      {
        projeto_id: activeProjeto.id,
        usuario_nome: session.nome,
        usuario_papel: 'Consultor ONA',
        area_nome: area?.nome ?? 'Equipe',
        acao: 'ADICIONOU_MEMBRO',
        entidade: 'Equipe',
        canal: 'Web',
        detalhes: `${payload.nome} (${payload.cargo}) adicionado como ${payload.papel}`,
      },
      (prev) => ({
        ...prev,
        membros: [...prev.membros, newMembro],
      })
    );
  };

  const handleDelegateRequisito = (
    reqId: string,
    areaId: string,
    membroId: string,
    prazo: string
  ) => {
    const req = projRequisitos.find((r) => r.id === reqId);
    if (!req) return;
    handleUpdateRequisito(
      {
        ...req,
        area_id: areaId,
        responsavel_id: membroId || null,
        prazo,
        updated_at: new Date().toISOString(),
      },
      'DELEGOU_REQUISITO'
    );
  };

  const handleCreateMagicLink = (payload: {
    area_id: string;
    membro_id: string | null;
    titulo: string;
    expira_em: string;
  }) => {
    if (!activeProjeto || !session) return;
    const area = projAreas.find((a) => a.id === payload.area_id);
    const token = `lucy-pp-${Math.random().toString(36).slice(2, 8)}`;
    const newLink: MagicLink = {
      id: `ml-${Date.now()}`,
      projeto_id: activeProjeto.id,
      area_id: payload.area_id,
      membro_id: payload.membro_id,
      titulo: payload.titulo,
      token,
      expira_em: payload.expira_em,
      ativo: true,
      acessos: 0,
      created_at: new Date().toISOString(),
    };
    appendAuditLog(
      {
        projeto_id: activeProjeto.id,
        usuario_nome: session.nome,
        usuario_papel: 'Consultor ONA',
        area_nome: area?.nome ?? 'Área',
        acao: 'GEROU_LINK_MAGICO',
        entidade: 'Link Mágico',
        entidade_codigo: token,
        canal: 'Web',
        detalhes: `Link Mágico "${payload.titulo}" válido até ${payload.expira_em}`,
      },
      (prev) => ({
        ...prev,
        magicLinks: [newLink, ...prev.magicLinks],
      })
    );
  };

  const handleRevokeMagicLink = (linkId: string) => {
    if (!activeProjeto || !session) return;
    const link = projMagicLinks.find((l) => l.id === linkId);
    appendAuditLog(
      {
        projeto_id: activeProjeto.id,
        usuario_nome: session.nome,
        usuario_papel: 'Consultor ONA',
        area_nome: 'Segurança de Acesso',
        acao: 'REVOGOU_LINK_MAGICO',
        entidade: 'Link Mágico',
        entidade_codigo: link?.token,
        canal: 'Web',
        detalhes: `Token "${link?.titulo ?? linkId}" revogado imediatamente`,
        antes: 'ativo',
        depois: 'revogado',
      },
      (prev) => ({
        ...prev,
        magicLinks: prev.magicLinks.map((l) =>
          l.id === linkId ? { ...l, ativo: false } : l
        ),
      })
    );
  };

  const handleAvancarEtapaEvidencia = (
    evidenciaId: string,
    nextEtapa: 'aguardando_consultor' | 'aprovada'
  ) => {
    if (!activeProjeto || !session) return;
    const ev = projEvidencias.find((e) => e.id === evidenciaId);
    if (!ev) return;
    const req = projRequisitos.find((r) => r.id === ev.projeto_requisito_id);
    const areaName = projAreas.find((a) => a.id === ev.area_id)?.nome ?? 'Área';

    const updatedEv: Evidencia = {
      ...ev,
      etapa: nextEtapa,
      conferido_por:
        nextEtapa === 'aguardando_consultor' ? session.nome : ev.conferido_por,
      aprovado_por: nextEtapa === 'aprovada' ? session.nome : ev.aprovado_por,
    };

    appendAuditLog(
      {
        projeto_id: activeProjeto.id,
        usuario_nome: session.nome,
        usuario_papel:
          nextEtapa === 'aguardando_consultor' ? 'Gestor de Área' : 'Consultor ONA',
        area_nome: areaName,
        acao:
          nextEtapa === 'aguardando_consultor'
            ? 'CONFERIU_EVIDENCIA'
            : 'APROVOU_EVIDENCIA',
        entidade: 'Evidência',
        entidade_codigo: req?.codigo,
        canal: 'Web',
        detalhes:
          nextEtapa === 'aprovada'
            ? `Evidência "${ev.titulo}" aprovada para Dia da Visita IAC`
            : `Evidência "${ev.titulo}" conferida pelo gestor e enviada ao consultor`,
        antes: ev.etapa,
        depois: nextEtapa,
      },
      (prev) => ({
        ...prev,
        evidencias: prev.evidencias.map((item) =>
          item.id === evidenciaId ? updatedEv : item
        ),
        requisitos:
          nextEtapa === 'aprovada' && req && req.situacao === 'pendente'
            ? prev.requisitos.map((r) =>
                r.id === req.id
                  ? { ...r, situacao: 'atende', updated_at: new Date().toISOString() }
                  : r
              )
            : prev.requisitos,
      })
    );
    persistEvidenciaRemote(updatedEv, false);
  };

  const handleDevolverEvidencia = (
    evidenciaId: string,
    motivo: MotivoDevolucao,
    comentario: string
  ) => {
    if (!activeProjeto || !session) return;
    const ev = projEvidencias.find((e) => e.id === evidenciaId);
    if (!ev) return;
    const req = projRequisitos.find((r) => r.id === ev.projeto_requisito_id);
    const areaName = projAreas.find((a) => a.id === ev.area_id)?.nome ?? 'Área';

    const updatedEv: Evidencia = {
      ...ev,
      etapa: 'devolvida',
      motivo_devolucao: motivo,
      comentario_revisao: comentario || undefined,
    };

    appendAuditLog(
      {
        projeto_id: activeProjeto.id,
        usuario_nome: session.nome,
        usuario_papel: 'Consultor ONA',
        area_nome: areaName,
        acao: 'DEVOLVEU_EVIDENCIA',
        entidade: 'Evidência',
        entidade_codigo: req?.codigo,
        canal: 'Web',
        detalhes: `Devolução estruturada: ${motivo}${comentario ? ` — ${comentario}` : ''}`,
        antes: ev.etapa,
        depois: 'devolvida',
      },
      (prev) => ({
        ...prev,
        evidencias: prev.evidencias.map((item) =>
          item.id === evidenciaId ? updatedEv : item
        ),
      })
    );
    persistEvidenciaRemote(updatedEv, false);
  };

  const handleCreateProjeto = async (input: CreateProjetoInput) => {
    if (!workspace || !session) return;
    const result = await createProjetoDireto(input, workspace, session.nome);
    updateWorkspace((prev) => ({
      ...prev,
      projetos: [result.projeto, ...prev.projetos],
      requisitos: [...result.clonedRequisitos, ...prev.requisitos],
      areas: [...result.clonedAreas, ...prev.areas],
      auditLogs: [result.logEntry, ...prev.auditLogs],
    }));
    setActiveProjetoId(result.projeto.id);
    setActiveView('dashboard');
  };

  if (loadingWorkspace || !workspace) {
    return (
      <div className="min-h-screen bg-[#f8fafc] flex items-center justify-center">
        <div className="text-center space-y-2">
          <div className="w-10 h-10 rounded-lg bg-[#182332] text-[#c7a23a] flex items-center justify-center font-bold text-lg mx-auto">
            E
          </div>
          <div className="text-sm font-medium text-slate-600">
            Carregando Essence Quali...
          </div>
        </div>
      </div>
    );
  }

  if (!session) {
    return (
      <>
        <LoginScreen
          onAuthenticated={handleAuthenticated}
          onEnterMagicToken={handleEnterMagicToken}
        />
        <OfflineBanner />
      </>
    );
  }

  if (!activeProjeto || !activeUnidade || !activeConsultoria) {
    return null;
  }

  return (
    <>
      <AppShell
        session={session}
        lensMode={lensMode}
        onChangeLens={(m) => {
          setLensMode(m);
          if (m !== 'executor') setActiveMagicToken(null);
        }}
        activeView={activeView}
        onChangeView={setActiveView}
        consultoria={activeConsultoria}
        unidades={workspace.unidades}
        projetos={workspace.projetos}
        activeUnidade={activeUnidade}
        activeProjeto={activeProjeto}
        onSelectProjeto={(id) => {
          setActiveProjetoId(id);
          setDrawerReqId(null);
        }}
        onOpenCommandPalette={() => setCommandPaletteOpen(true)}
        onOpenNewProjetoModal={() => setNewProjetoOpen(true)}
        onSignOut={handleSignOut}
        pendingApprovalCount={pendingApprovalCount}
      >
        {lensMode === 'executor' && (
          <ModoZeroAtritoView
            activeMagicLink={activeMagicLink}
            areas={projAreas}
            requisitos={projRequisitos}
            evidencias={projEvidencias}
            onUploadFromField={handleUploadEvidencia}
          />
        )}

        {lensMode === 'avaliador' && (
          <ModoAvaliadorIAC
            unidade={activeUnidade}
            projeto={activeProjeto}
            requisitos={projRequisitos}
            evidencias={projEvidencias}
            areas={projAreas}
          />
        )}

        {lensMode === 'consultor' && activeView === 'dashboard' && (
          <DashboardONA
            projeto={activeProjeto}
            unidade={activeUnidade}
            parametros={activeParametros}
            requisitos={projRequisitos}
            evidencias={projEvidencias}
            areas={projAreas}
            onSaveParametros={handleSaveParametros}
            onOpenRequisito={(reqId) => setDrawerReqId(reqId)}
            onNavigateMatrizSecao={(sec) => {
              setMatrizSecaoFilter(sec);
              setActiveView('matriz');
            }}
            onNavigateAprovacoes={() => setActiveView('aprovacoes')}
          />
        )}

        {lensMode === 'consultor' && activeView === 'matriz' && (
          <MatrizDiagnostico
            requisitos={projRequisitos}
            areas={projAreas}
            searchQuery={globalSearch}
            onSearchChange={setGlobalSearch}
            initialSecaoFilter={matrizSecaoFilter}
            onOpenRequisito={(reqId) => setDrawerReqId(reqId)}
            onQuickChangeSituacao={handleQuickChangeSituacao}
            onMarcarSubsecaoNA={handleMarcarSubsecaoNA}
            onEnterAvaliadorMode={() => setLensMode('avaliador')}
          />
        )}

        {lensMode === 'consultor' && activeView === 'perfis' && (
          <PerfisUnidadeView
            unidade={activeUnidade}
            projeto={activeProjeto}
            perfisONA={workspace.perfisONA}
            requisitos={projRequisitos}
            areas={projAreas}
            onSavePerfis={handleSavePerfis}
            onCreateSetorCustomizado={handleCreateSetorCustomizado}
            onToggleEscopoRequisito={handleToggleEscopoRequisito}
          />
        )}

        {lensMode === 'consultor' && activeView === 'areas' && (
          <AreasDelegacaoView
            areas={projAreas}
            membros={projMembros}
            requisitos={projRequisitos}
            evidencias={projEvidencias}
            magicLinks={projMagicLinks}
            onCreateArea={handleCreateArea}
            onUpdateAreaGestor={handleUpdateAreaGestor}
            onAddMembro={handleAddMembro}
            onDelegateRequisito={handleDelegateRequisito}
            onCreateMagicLink={handleCreateMagicLink}
            onRevokeMagicLink={handleRevokeMagicLink}
            onTestMagicLink={(token) => {
              setActiveMagicToken(token);
              setLensMode('executor');
            }}
          />
        )}

        {lensMode === 'consultor' && activeView === 'aprovacoes' && (
          <CentralAprovacaoView
            evidencias={projEvidencias}
            requisitos={projRequisitos}
            areas={projAreas}
            onAvancarEtapa={handleAvancarEtapaEvidencia}
            onDevolverEvidencia={handleDevolverEvidencia}
          />
        )}

        {lensMode === 'consultor' && activeView === 'log' && (
          <LogImutavelView logs={projLogs} areas={projAreas} />
        )}
      </AppShell>

      {/* Spotlight Ctrl+K Command Palette */}
      <CommandPalette
        open={commandPaletteOpen}
        onClose={() => setCommandPaletteOpen(false)}
        requisitos={projRequisitos}
        areas={projAreas}
        perfisONA={workspace.perfisONA}
        onSelectRequisito={(reqId) => setDrawerReqId(reqId)}
        onNavigateView={(view) => setActiveView(view)}
        onChangeLens={(m) => setLensMode(m)}
        onOpenNewProjeto={() => setNewProjetoOpen(true)}
      />

      {/* Slide-over Drawer for Requirement Evaluation, 5W2H & Evidence Upload */}
      <RequisitoDrawer
        requisito={drawerRequisito}
        areas={projAreas}
        membros={projMembros}
        evidencias={projEvidencias}
        onClose={() => setDrawerReqId(null)}
        onUpdateRequisito={handleUpdateRequisito}
        onUploadEvidencia={handleUploadEvidencia}
      />

      {/* Modal: Direct Project Creation (no RPC) */}
      <NovoProjetoModal
        open={newProjetoOpen}
        onClose={() => setNewProjetoOpen(false)}
        consultoria={activeConsultoria}
        unidades={workspace.unidades}
        frameworks={workspace.frameworks}
        perfisONA={workspace.perfisONA}
        onCreateProjeto={handleCreateProjeto}
      />

      <OfflineBanner />
    </>
  );
}
