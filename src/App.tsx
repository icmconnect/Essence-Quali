/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useCallback, useEffect, useMemo, useState } from 'react';
import { FolderPlus } from 'lucide-react';
import { AppShell } from './components/AppShell';
import { AreasDelegacaoView } from './components/AreasDelegacaoView';
import {
  CentralAprovacaoView,
  LogImutavelView,
} from './components/CentralAprovacaoLog';
import { ClientesUnidadesView } from './components/ClientesUnidadesView';
import { CommandPalette } from './components/CommandPalette';
import { DashboardONA } from './components/DashboardONA';
import { FrameworksView } from './components/FrameworksView';
import { LoginScreen } from './components/LoginScreen';
import { MatrizDiagnostico } from './components/MatrizDiagnostico';
import { ModoAvaliadorIAC } from './components/ModoAvaliadorIAC';
import { ModoZeroAtritoView } from './components/ModoZeroAtritoView';
import { NovoProjetoModal } from './components/NovoProjetoModal';
import { PerfisUnidadeView } from './components/PerfisUnidadeView';
import { OfflineBanner } from './components/PWAInstallButton';
import { RequisitoDrawer } from './components/RequisitoDrawer';
import { useToast } from './components/ui/ToastProvider';
import {
  type ConsultoriaCatalog,
  type CsvFrameworkRow,
  type ProjetoWorkspaceData,
  createCliente,
  createLinkAcessoReal,
  createMembroReal,
  createPendenciaReal,
  createProjetoWithClone,
  createSetorReal,
  createUnidade,
  fetchConsultoriaCatalog,
  fetchFrameworkRequisitos,
  fetchProjetoData,
  formatSupabaseError,
  importFrameworkFromCsvReal,
  marcarSecaoNaoAplicavelReal,
  resolveMagicLinkReal,
  restoreAuthSession,
  revisarEvidenciaReal,
  revogarLinkAcessoReal,
  saveUnidadePerfis,
  signOutSupabase,
  updateFrameworkParametrosReal,
  updatePendenciaStatusReal,
  updateRequisitoReal,
  updateSetorResponsavelReal,
  uploadEvidenciaReal,
} from './services/qualiService';
import type {
  AuthContext,
  FrameworkParametros,
  LensMode,
  LinkAcesso,
  MotivoDevolucao,
  NavView,
  OnaNivel,
  SituacaoRequisito,
  StatusEvidencia,
  StatusPendencia,
  Unidade,
} from './types/quali';

interface MagicSessionState {
  link: LinkAcesso;
  unidade: Unidade;
}

export default function App() {
  const { showToast } = useToast();

  const [authContext, setAuthContext] = useState<AuthContext | null>(null);
  const [catalog, setCatalog] = useState<ConsultoriaCatalog | null>(null);
  const [projData, setProjData] = useState<ProjetoWorkspaceData | null>(null);
  const [magicSession, setMagicSession] = useState<MagicSessionState | null>(null);
  const [booting, setBooting] = useState(true);
  const [loadingProjeto, setLoadingProjeto] = useState(false);

  const [lensMode, setLensMode] = useState<LensMode>('consultor');
  const [activeView, setActiveView] = useState<NavView>('dashboard');
  const [activeProjetoId, setActiveProjetoId] = useState<string>('');
  const [globalSearch, setGlobalSearch] = useState('');
  const [matrizSecaoFilter, setMatrizSecaoFilter] = useState<string>('todas');

  const [drawerReqId, setDrawerReqId] = useState<string | null>(null);
  const [newProjetoOpen, setNewProjetoOpen] = useState(false);
  const [newProjetoUnidadeId, setNewProjetoUnidadeId] = useState<string | undefined>(
    undefined
  );
  const [commandPaletteOpen, setCommandPaletteOpen] = useState(false);

  // Global Ctrl+K / Cmd+K shortcut for Spotlight Command Palette
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        if (authContext) {
          setCommandPaletteOpen((prev) => !prev);
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [authContext]);

  const loadProjetoWorkspace = useCallback(
    async (projetoId: string) => {
      if (!projetoId) {
        setProjData(null);
        return;
      }
      setLoadingProjeto(true);
      try {
        const data = await fetchProjetoData(projetoId);
        setProjData(data);
      } catch (err) {
        showToast(
          'error',
          'Erro ao carregar dados do projeto no Supabase',
          formatSupabaseError(err)
        );
      } finally {
        setLoadingProjeto(false);
      }
    },
    [showToast]
  );

  const loadConsultoriaAndInitialProjeto = useCallback(
    async (ctx: AuthContext, preferredProjetoId?: string) => {
      const cat = await fetchConsultoriaCatalog(ctx.membro.consultoria_id);
      setCatalog(cat);
      const targetProjId = preferredProjetoId || cat.projetos[0]?.id || '';
      setActiveProjetoId(targetProjId);
      if (targetProjId) {
        await loadProjetoWorkspace(targetProjId);
      } else {
        setProjData(null);
      }
    },
    [loadProjetoWorkspace]
  );

  const handleEnterMagicToken = useCallback(
    async (rawToken: string) => {
      const res = await resolveMagicLinkReal(rawToken);
      setMagicSession({ link: res.link, unidade: res.unidade });
      setCatalog({
        consultoria: {
          id: res.projeto.consultoria_id,
          nome: 'Essence Saúde Corporativa',
          criado_em: '',
        },
        clientes: [],
        unidades: [res.unidade],
        projetos: [res.projeto],
        frameworks: [],
        perfis: [],
        unidadePerfis: [],
        setores: res.setor ? [res.setor] : [],
        membros: [],
      });
      setActiveProjetoId(res.projeto.id);
      setProjData({
        requisitos: res.requisitos,
        pendencias: res.pendencias,
        evidencias: res.evidencias,
        linksAcesso: [res.link],
        auditLogs: [],
        vwProntidao: [],
        vwProntidaoNivel: [],
        vwProntidaoSecao: [],
        vwRequisitoPronto: [],
      });
      setLensMode('executor');
      showToast(
        'success',
        'Acesso rápido liberado',
        res.setor ? `Setor: ${res.setor.nome}` : res.unidade.nome
      );
    },
    [showToast]
  );

  // Boot: resolve ?magic=token or restore Supabase auth session
  useEffect(() => {
    let mounted = true;
    async function boot() {
      try {
        const params = new URLSearchParams(window.location.search);
        const magicParam = params.get('magic');
        if (magicParam) {
          await handleEnterMagicToken(magicParam);
          return;
        }

        const ctx = await restoreAuthSession();
        if (ctx && mounted) {
          setAuthContext(ctx);
          await loadConsultoriaAndInitialProjeto(ctx);
        }
      } catch (err) {
        if (mounted) {
          showToast(
            'error',
            'Falha ao restaurar sessão do Supabase',
            formatSupabaseError(err)
          );
        }
      } finally {
        if (mounted) setBooting(false);
      }
    }
    boot();
    return () => {
      mounted = false;
    };
  }, [handleEnterMagicToken, loadConsultoriaAndInitialProjeto, showToast]);

  const handleAuthenticated = async (ctx: AuthContext) => {
    setAuthContext(ctx);
    setMagicSession(null);
    setLensMode('consultor');
    setBooting(true);
    try {
      await loadConsultoriaAndInitialProjeto(ctx);
    } catch (err) {
      showToast(
        'error',
        'Erro ao carregar catálogo da consultoria (verifique RLS)',
        formatSupabaseError(err)
      );
    } finally {
      setBooting(false);
    }
  };

  const handleSignOut = async () => {
    try {
      await signOutSupabase();
    } catch (err) {
      showToast('error', 'Erro ao encerrar sessão', formatSupabaseError(err));
    }
    setAuthContext(null);
    setCatalog(null);
    setProjData(null);
    setMagicSession(null);
    setActiveProjetoId('');
    setLensMode('consultor');
  };

  // Derived active entities
  const activeProjeto = useMemo(() => {
    if (!catalog) return null;
    return (
      catalog.projetos.find((p) => p.id === activeProjetoId) ??
      catalog.projetos[0] ??
      null
    );
  }, [catalog, activeProjetoId]);

  const activeUnidade = useMemo(() => {
    if (!catalog || !activeProjeto) return null;
    return catalog.unidades.find((u) => u.id === activeProjeto.unidade_id) ?? null;
  }, [catalog, activeProjeto]);

  const activeCliente = useMemo(() => {
    if (!catalog || !activeUnidade) return null;
    return catalog.clientes.find((c) => c.id === activeUnidade.cliente_id) ?? null;
  }, [catalog, activeUnidade]);

  const activeFramework = useMemo(() => {
    if (!catalog || !activeProjeto) return null;
    return catalog.frameworks.find((f) => f.id === activeProjeto.framework_id) ?? null;
  }, [catalog, activeProjeto]);

  const unitSetores = useMemo(() => {
    if (!catalog) return [];
    if (!activeUnidade) return catalog.setores;
    return catalog.setores.filter((s) => s.unidade_id === activeUnidade.id);
  }, [catalog, activeUnidade]);

  const pendingApprovalCount = useMemo(
    () =>
      (projData?.evidencias ?? []).filter(
        (e) => e.status === 'pendente' || e.status === 'em_revisao'
      ).length,
    [projData]
  );

  const drawerRequisito = useMemo(
    () => (projData?.requisitos ?? []).find((r) => r.id === drawerReqId) ?? null,
    [projData, drawerReqId]
  );

  const actorName =
    authContext?.membro.nome ?? magicSession?.link.destinatario ?? 'Usuário';

  // --- MUTATION HANDLERS (ALL REAL SUPABASE) ---

  const handleCreateCliente = async (nome: string) => {
    if (!authContext) return;
    try {
      const cli = await createCliente(
        authContext.membro.consultoria_id,
        nome,
        actorName
      );
      setCatalog((prev) =>
        prev ? { ...prev, clientes: [...prev.clientes, cli] } : prev
      );
      showToast('success', 'Cliente cadastrado', cli.nome);
    } catch (err) {
      showToast('error', 'Erro ao cadastrar cliente', formatSupabaseError(err));
      throw err;
    }
  };

  const handleCreateUnidade = async (payload: {
    cliente_id: string;
    nome: string;
    cidade_uf: string;
  }) => {
    if (!authContext) return;
    try {
      const uni = await createUnidade(
        {
          consultoria_id: authContext.membro.consultoria_id,
          ...payload,
        },
        actorName
      );
      setCatalog((prev) =>
        prev ? { ...prev, unidades: [...prev.unidades, uni] } : prev
      );
      showToast('success', 'Unidade cadastrada', `${uni.nome} (${uni.cidade_uf})`);
    } catch (err) {
      showToast('error', 'Erro ao cadastrar unidade', formatSupabaseError(err));
      throw err;
    }
  };

  const handleCreateProjeto = async (payload: {
    unidade_id: string;
    framework_id: string;
    titulo: string;
    nivel_alvo: OnaNivel;
    data_alvo: string;
    perfil_ids: string[];
  }) => {
    if (!authContext || !catalog) return;
    try {
      const uniSetores = catalog.setores.filter(
        (s) => s.unidade_id === payload.unidade_id
      );
      const res = await createProjetoWithClone(
        {
          consultoria_id: authContext.membro.consultoria_id,
          ...payload,
        },
        uniSetores,
        actorName
      );
      setCatalog((prev) =>
        prev
          ? {
              ...prev,
              projetos: [res.projeto, ...prev.projetos],
              unidadePerfis: res.unidadePerfis,
            }
          : prev
      );
      setActiveProjetoId(res.projeto.id);
      setActiveView('dashboard');
      await loadProjetoWorkspace(res.projeto.id);
      showToast(
        'success',
        'Projeto criado com sucesso',
        `${res.clonedCount} requisitos clonados de framework_requisitos.`
      );
    } catch (err) {
      showToast(
        'error',
        'Erro ao criar projeto ou clonar requisitos',
        formatSupabaseError(err)
      );
      throw err;
    }
  };

  const handleUpdateFrameworkParametros = async (
    frameworkId: string,
    parametros: FrameworkParametros
  ) => {
    if (!authContext) return;
    try {
      const updatedFw = await updateFrameworkParametrosReal(
        frameworkId,
        authContext.membro.consultoria_id,
        parametros,
        actorName,
        activeProjeto?.id ?? null
      );
      setCatalog((prev) =>
        prev
          ? {
              ...prev,
              frameworks: prev.frameworks.map((f) =>
                f.id === frameworkId ? updatedFw : f
              ),
            }
          : prev
      );
      showToast('success', 'Parâmetros atualizados', 'Cortes salvos em frameworks.parametros.');
    } catch (err) {
      showToast('error', 'Erro ao atualizar parâmetros', formatSupabaseError(err));
      throw err;
    }
  };

  const handleImportFrameworkCsv = async (payload: {
    nome: string;
    versao: string;
    parametros: FrameworkParametros;
    rows: CsvFrameworkRow[];
  }) => {
    if (!authContext) return;
    try {
      const res = await importFrameworkFromCsvReal(
        {
          consultoria_id: authContext.membro.consultoria_id,
          ...payload,
        },
        actorName
      );
      setCatalog((prev) =>
        prev
          ? { ...prev, frameworks: [res.framework, ...prev.frameworks] }
          : prev
      );
      showToast(
        'success',
        'Framework importado via CSV',
        `${res.importedCount} requisitos inseridos em framework_requisitos.`
      );
    } catch (err) {
      showToast('error', 'Erro ao importar CSV', formatSupabaseError(err));
      throw err;
    }
  };

  const handleSaveRequisito = async (
    reqId: string,
    patch: {
      situacao: SituacaoRequisito;
      aplicavel: boolean;
      justificativa_na: string | null;
      setor_id: string | null;
      observacao: string | null;
    }
  ) => {
    if (!activeProjeto || !projData) return;
    const prevReq = projData.requisitos.find((r) => r.id === reqId);
    try {
      const updated = await updateRequisitoReal(
        reqId,
        activeProjeto.consultoria_id,
        activeProjeto.id,
        patch,
        prevReq
          ? { situacao: prevReq.situacao, aplicavel: prevReq.aplicavel }
          : null,
        actorName
      );
      setProjData((prev) =>
        prev
          ? {
              ...prev,
              requisitos: prev.requisitos.map((r) => (r.id === reqId ? updated : r)),
            }
          : prev
      );
      await loadProjetoWorkspace(activeProjeto.id);
      showToast('success', 'Requisito salvo', `${updated.codigo} atualizado no Supabase.`);
    } catch (err) {
      showToast('error', 'Erro ao atualizar requisito', formatSupabaseError(err));
      throw err;
    }
  };

  const handleQuickChangeSituacao = async (
    reqId: string,
    nextCol: SituacaoRequisito | 'nao_aplicavel'
  ) => {
    if (!activeProjeto || !projData) return;
    const req = projData.requisitos.find((r) => r.id === reqId);
    if (!req) return;

    const patch =
      nextCol === 'nao_aplicavel'
        ? {
            aplicavel: false,
            justificativa_na:
              req.justificativa_na ?? 'Marcado como N/A no quadro Kanban',
          }
        : {
            aplicavel: true,
            situacao: nextCol,
            justificativa_na: null,
          };

    try {
      const updated = await updateRequisitoReal(
        req.id,
        activeProjeto.consultoria_id,
        activeProjeto.id,
        patch,
        { situacao: req.situacao, aplicavel: req.aplicavel },
        actorName,
        'MOVEU_KANBAN_REQUISITO'
      );
      setProjData((prev) =>
        prev
          ? {
              ...prev,
              requisitos: prev.requisitos.map((r) => (r.id === req.id ? updated : r)),
            }
          : prev
      );
      await loadProjetoWorkspace(activeProjeto.id);
    } catch (err) {
      showToast('error', 'Erro ao mover requisito no Kanban', formatSupabaseError(err));
    }
  };

  const handleMarcarSecaoNA = async (secao: string, justificativa: string) => {
    if (!activeProjeto) return;
    try {
      await marcarSecaoNaoAplicavelReal(
        activeProjeto.consultoria_id,
        activeProjeto.id,
        secao,
        justificativa,
        actorName
      );
      await loadProjetoWorkspace(activeProjeto.id);
      showToast('success', 'Seção marcada como N/A', secao);
    } catch (err) {
      showToast('error', 'Erro ao marcar seção como N/A', formatSupabaseError(err));
      throw err;
    }
  };

  const handleCreatePendencia = async (payload: {
    requisito_id: string | null;
    setor_id: string | null;
    titulo: string;
    responsavel_nome: string | null;
    responsavel_contato: string | null;
    prazo: string | null;
  }) => {
    if (!activeProjeto) return;
    try {
      const pend = await createPendenciaReal(
        {
          consultoria_id: activeProjeto.consultoria_id,
          projeto_id: activeProjeto.id,
          unidade_id: activeProjeto.unidade_id,
          setor_id: payload.setor_id,
          requisito_id: payload.requisito_id,
          titulo: payload.titulo,
          responsavel_nome: payload.responsavel_nome,
          responsavel_contato: payload.responsavel_contato,
          prazo: payload.prazo,
          origem: 'cockpit',
        },
        actorName
      );
      setProjData((prev) =>
        prev ? { ...prev, pendencias: [pend, ...prev.pendencias] } : prev
      );
      showToast('success', 'Pendência criada', pend.titulo);
    } catch (err) {
      showToast('error', 'Erro ao criar pendência', formatSupabaseError(err));
      throw err;
    }
  };

  const handleUpdatePendenciaStatus = async (
    pendenciaId: string,
    status: StatusPendencia
  ) => {
    if (!activeProjeto) return;
    try {
      const updated = await updatePendenciaStatusReal(
        pendenciaId,
        activeProjeto.consultoria_id,
        activeProjeto.id,
        status,
        actorName
      );
      setProjData((prev) =>
        prev
          ? {
              ...prev,
              pendencias: prev.pendencias.map((p) =>
                p.id === pendenciaId ? updated : p
              ),
            }
          : prev
      );
    } catch (err) {
      showToast('error', 'Erro ao atualizar pendência', formatSupabaseError(err));
    }
  };

  const handleUploadEvidencia = async (payload: {
    requisito_id: string;
    setor_id: string | null;
    file: File;
    contem_dado_pessoal: boolean;
    enviado_por?: string;
  }) => {
    if (!activeProjeto) return;
    try {
      const ev = await uploadEvidenciaReal({
        consultoria_id: activeProjeto.consultoria_id,
        projeto_id: activeProjeto.id,
        unidade_id: activeProjeto.unidade_id,
        setor_id: payload.setor_id,
        requisito_id: payload.requisito_id,
        file: payload.file,
        enviado_por: payload.enviado_por ?? actorName,
        contem_dado_pessoal: payload.contem_dado_pessoal,
      });
      setProjData((prev) =>
        prev ? { ...prev, evidencias: [ev, ...prev.evidencias] } : prev
      );
      showToast('success', 'Evidência enviada', 'Arquivo gravado no Storage e tabela evidencias.');
    } catch (err) {
      showToast('error', 'Erro ao enviar evidência', formatSupabaseError(err));
      throw err;
    }
  };

  const handleRevisarEvidencia = async (payload: {
    evidencia_id: string;
    status: StatusEvidencia;
    motivo_devolucao?: MotivoDevolucao | string | null;
  }) => {
    if (!activeProjeto) return;
    try {
      const updated = await revisarEvidenciaReal({
        evidencia_id: payload.evidencia_id,
        consultoria_id: activeProjeto.consultoria_id,
        projeto_id: activeProjeto.id,
        status: payload.status,
        motivo_devolucao: payload.motivo_devolucao,
        revisado_por: actorName,
      });
      setProjData((prev) =>
        prev
          ? {
              ...prev,
              evidencias: prev.evidencias.map((e) =>
                e.id === payload.evidencia_id ? updated : e
              ),
            }
          : prev
      );
      await loadProjetoWorkspace(activeProjeto.id);
      showToast('success', 'Evidência atualizada', `Status: ${updated.status}`);
    } catch (err) {
      showToast('error', 'Erro ao revisar evidência', formatSupabaseError(err));
      throw err;
    }
  };

  const handleSavePerfis = async (perfilIds: string[]) => {
    if (!authContext || !activeUnidade) return;
    try {
      const updatedPerfis = await saveUnidadePerfis(
        authContext.membro.consultoria_id,
        activeUnidade.id,
        perfilIds,
        actorName,
        activeProjeto?.id ?? null
      );
      setCatalog((prev) =>
        prev ? { ...prev, unidadePerfis: updatedPerfis } : prev
      );
      showToast(
        'success',
        'Perfis salvos',
        `${perfilIds.length} perfis atualizados em unidade_perfis.`
      );
    } catch (err) {
      showToast('error', 'Erro ao salvar perfis da unidade', formatSupabaseError(err));
      throw err;
    }
  };

  const handleCreateSetor = async (payload: {
    nome: string;
    responsavel_nome: string | null;
    responsavel_contato: string | null;
  }) => {
    if (!authContext || !activeUnidade) return;
    try {
      const setor = await createSetorReal(
        {
          consultoria_id: authContext.membro.consultoria_id,
          unidade_id: activeUnidade.id,
          ...payload,
        },
        actorName,
        activeProjeto?.id ?? null
      );
      setCatalog((prev) =>
        prev ? { ...prev, setores: [...prev.setores, setor] } : prev
      );
      showToast('success', 'Setor criado', setor.nome);
    } catch (err) {
      showToast('error', 'Erro ao criar setor', formatSupabaseError(err));
      throw err;
    }
  };

  const handleUpdateSetorResponsavel = async (
    setorId: string,
    responsavelNome: string,
    responsavelContato: string
  ) => {
    if (!authContext) return;
    try {
      const updated = await updateSetorResponsavelReal(
        setorId,
        authContext.membro.consultoria_id,
        responsavelNome,
        responsavelContato,
        actorName,
        activeProjeto?.id ?? null
      );
      setCatalog((prev) =>
        prev
          ? {
              ...prev,
              setores: prev.setores.map((s) => (s.id === setorId ? updated : s)),
            }
          : prev
      );
      showToast('success', 'Responsável vinculado', updated.nome);
    } catch (err) {
      showToast('error', 'Erro ao atualizar setor', formatSupabaseError(err));
      throw err;
    }
  };

  const handleAddMembro = async (payload: {
    nome: string;
    papel: string;
    setor_id: string | null;
  }) => {
    if (!authContext) return;
    try {
      const mem = await createMembroReal(
        {
          consultoria_id: authContext.membro.consultoria_id,
          nome: payload.nome,
          papel: payload.papel,
          unidade_id: activeUnidade?.id ?? null,
          setor_id: payload.setor_id,
        },
        actorName,
        activeProjeto?.id ?? null
      );
      setCatalog((prev) =>
        prev ? { ...prev, membros: [...prev.membros, mem] } : prev
      );
      showToast('success', 'Membro adicionado', `${mem.nome} (${mem.papel})`);
    } catch (err) {
      showToast('error', 'Erro ao adicionar membro', formatSupabaseError(err));
      throw err;
    }
  };

  const handleDelegateRequisito = async (payload: {
    requisito_id: string;
    setor_id: string;
    responsavel_nome: string | null;
    responsavel_contato: string | null;
    prazo: string | null;
  }) => {
    if (!activeProjeto || !projData) return;
    const req = projData.requisitos.find((r) => r.id === payload.requisito_id);
    if (!req) return;
    try {
      await updateRequisitoReal(
        req.id,
        activeProjeto.consultoria_id,
        activeProjeto.id,
        { setor_id: payload.setor_id },
        { setor_id: req.setor_id },
        actorName,
        'DELEGOU_REQUISITO_SETOR'
      );
      await createPendenciaReal(
        {
          consultoria_id: activeProjeto.consultoria_id,
          projeto_id: activeProjeto.id,
          unidade_id: activeProjeto.unidade_id,
          setor_id: payload.setor_id,
          requisito_id: req.id,
          titulo: `Entrega ${req.codigo}: ${req.titulo_humano}`,
          responsavel_nome: payload.responsavel_nome,
          responsavel_contato: payload.responsavel_contato,
          prazo: payload.prazo,
          origem: 'delegacao',
        },
        actorName
      );
      await loadProjetoWorkspace(activeProjeto.id);
      showToast('success', 'Requisito delegado', `${req.codigo} atribuído com pendência.`);
    } catch (err) {
      showToast('error', 'Erro ao delegar requisito', formatSupabaseError(err));
      throw err;
    }
  };

  const handleCreateLinkAcesso = async (payload: {
    setor_id: string | null;
    destinatario: string;
    expira_em: string;
  }) => {
    if (!activeProjeto) {
      throw new Error('Selecione um projeto ativo antes de gerar o Link de Acesso.');
    }
    try {
      const res = await createLinkAcessoReal(
        {
          consultoria_id: activeProjeto.consultoria_id,
          projeto_id: activeProjeto.id,
          ...payload,
        },
        actorName
      );
      setProjData((prev) =>
        prev ? { ...prev, linksAcesso: [res.link, ...prev.linksAcesso] } : prev
      );
      showToast('success', 'Link de acesso criado', payload.destinatario);
      return res;
    } catch (err) {
      showToast('error', 'Erro ao gerar link de acesso', formatSupabaseError(err));
      throw err;
    }
  };

  const handleRevokeLinkAcesso = async (linkId: string) => {
    if (!activeProjeto) return;
    try {
      const updated = await revogarLinkAcessoReal(
        linkId,
        activeProjeto.consultoria_id,
        activeProjeto.id,
        actorName
      );
      setProjData((prev) =>
        prev
          ? {
              ...prev,
              linksAcesso: prev.linksAcesso.map((l) =>
                l.id === linkId ? updated : l
              ),
            }
          : prev
      );
      showToast('info', 'Link revogado', 'O token foi invalidado imediatamente.');
    } catch (err) {
      showToast('error', 'Erro ao revogar link', formatSupabaseError(err));
    }
  };

  if (booting) {
    return (
      <div className="min-h-screen bg-[#f8fafc] flex items-center justify-center">
        <div className="text-center space-y-2">
          <div className="w-10 h-10 rounded-lg bg-[#182332] text-[#c7a23a] flex items-center justify-center font-bold text-lg mx-auto">
            E
          </div>
          <div className="text-sm font-medium text-slate-600">
            Conectando ao Essence Quali...
          </div>
        </div>
      </div>
    );
  }

  if (!authContext && !magicSession) {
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

  if (!catalog) {
    return null;
  }

  return (
    <>
      <AppShell
        authContext={authContext}
        lensMode={lensMode}
        onChangeLens={(m) => {
          setLensMode(m);
          if (m !== 'executor') setMagicSession(null);
        }}
        activeView={activeView}
        onChangeView={setActiveView}
        consultoria={catalog.consultoria}
        clientes={catalog.clientes}
        unidades={catalog.unidades}
        projetos={catalog.projetos}
        activeCliente={activeCliente}
        activeUnidade={activeUnidade}
        activeProjeto={activeProjeto}
        onSelectProjeto={(id) => {
          setActiveProjetoId(id);
          setDrawerReqId(null);
          loadProjetoWorkspace(id);
        }}
        onOpenCommandPalette={() => setCommandPaletteOpen(true)}
        onOpenNewProjetoModal={() => {
          setNewProjetoUnidadeId(activeUnidade?.id);
          setNewProjetoOpen(true);
        }}
        onSignOut={handleSignOut}
        pendingApprovalCount={pendingApprovalCount}
      >
        {/* Lens: Modo Zero Atrito (Ponta / Magic Link) */}
        {lensMode === 'executor' && activeProjeto && (
          <ModoZeroAtritoView
            activeLinkAcesso={magicSession?.link ?? null}
            setores={unitSetores}
            requisitos={projData?.requisitos ?? []}
            pendencias={projData?.pendencias ?? []}
            evidencias={projData?.evidencias ?? []}
            onUploadFromField={handleUploadEvidencia}
          />
        )}

        {/* Lens: Modo Avaliador IAC */}
        {lensMode === 'avaliador' && activeProjeto && (
          <ModoAvaliadorIAC
            cliente={activeCliente}
            unidade={activeUnidade}
            projeto={activeProjeto}
            requisitos={projData?.requisitos ?? []}
            evidencias={projData?.evidencias ?? []}
            setores={unitSetores}
          />
        )}

        {/* Lens: Cockpit Consultor */}
        {lensMode === 'consultor' && activeView === 'clientes' && (
          <ClientesUnidadesView
            clientes={catalog.clientes}
            unidades={catalog.unidades}
            projetos={catalog.projetos}
            onCreateCliente={handleCreateCliente}
            onCreateUnidade={handleCreateUnidade}
            onSelectProjeto={(projId) => {
              setActiveProjetoId(projId);
              setActiveView('dashboard');
              loadProjetoWorkspace(projId);
            }}
            onStartProjetoForUnidade={(uniId) => {
              setNewProjetoUnidadeId(uniId);
              setNewProjetoOpen(true);
            }}
          />
        )}

        {lensMode === 'consultor' && activeView === 'frameworks' && (
          <FrameworksView
            frameworks={catalog.frameworks}
            onUpdateParametros={handleUpdateFrameworkParametros}
            onImportFrameworkCsv={handleImportFrameworkCsv}
            onLoadFrameworkRequisitos={async (fwId) => {
              try {
                return await fetchFrameworkRequisitos(fwId);
              } catch (err) {
                showToast(
                  'error',
                  'Erro ao buscar framework_requisitos',
                  formatSupabaseError(err)
                );
                return [];
              }
            }}
          />
        )}

        {lensMode === 'consultor' &&
          activeView !== 'clientes' &&
          activeView !== 'frameworks' &&
          !activeProjeto && (
            <div className="bg-white border border-slate-200 rounded-2xl p-12 text-center shadow-sm max-w-xl mx-auto mt-10 space-y-4">
              <div className="w-12 h-12 rounded-xl bg-[#182332] text-[#c7a23a] flex items-center justify-center mx-auto">
                <FolderPlus className="w-6 h-6" />
              </div>
              <h2 className="text-lg font-semibold text-slate-900">
                Nenhum projeto selecionado nesta consultoria
              </h2>
              <p className="text-xs text-slate-500 leading-relaxed">
                Cadastre um Cliente/Unidade ou clique em &quot;Novo Projeto&quot; para clonar os requisitos do framework diretamente para o projeto.
              </p>
              <div className="flex items-center justify-center gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setActiveView('clientes')}
                  className="px-4 py-2 rounded-lg border border-slate-200 bg-white text-xs font-medium text-slate-700 hover:bg-slate-50"
                >
                  Clientes & Unidades
                </button>
                <button
                  type="button"
                  onClick={() => setNewProjetoOpen(true)}
                  className="px-4 py-2 rounded-lg bg-[#c7a23a] hover:bg-[#b08d2b] text-[#182332] text-xs font-semibold"
                >
                  Criar Primeiro Projeto
                </button>
              </div>
            </div>
          )}

        {lensMode === 'consultor' &&
          activeProjeto &&
          loadingProjeto &&
          activeView !== 'clientes' &&
          activeView !== 'frameworks' && (
            <div className="py-16 text-center text-xs text-slate-500">
              Carregando requisitos, pendências e evidências do Supabase...
            </div>
          )}

        {lensMode === 'consultor' && activeProjeto && !loadingProjeto && projData && (
          <>
            {activeView === 'dashboard' && (
              <DashboardONA
                cliente={activeCliente}
                unidade={activeUnidade}
                projeto={activeProjeto}
                framework={activeFramework}
                requisitos={projData.requisitos}
                pendencias={projData.pendencias}
                evidencias={projData.evidencias}
                setores={unitSetores}
                vwNivel={projData.vwProntidaoNivel}
                vwSecao={projData.vwProntidaoSecao}
                onSaveParametros={async (next) => {
                  if (activeFramework) {
                    await handleUpdateFrameworkParametros(activeFramework.id, next);
                  }
                }}
                onOpenRequisito={(reqId) => setDrawerReqId(reqId)}
                onNavigateMatrizSecao={(sec) => {
                  setMatrizSecaoFilter(sec);
                  setActiveView('matriz');
                }}
                onNavigateAprovacoes={() => setActiveView('aprovacoes')}
              />
            )}

            {activeView === 'matriz' && (
              <MatrizDiagnostico
                requisitos={projData.requisitos}
                setores={unitSetores}
                pendencias={projData.pendencias}
                searchQuery={globalSearch}
                onSearchChange={setGlobalSearch}
                initialSecaoFilter={matrizSecaoFilter}
                onOpenRequisito={(reqId) => setDrawerReqId(reqId)}
                onQuickChangeSituacao={handleQuickChangeSituacao}
                onMarcarSecaoNA={handleMarcarSecaoNA}
                onEnterAvaliadorMode={() => setLensMode('avaliador')}
              />
            )}

            {activeView === 'perfis' && activeUnidade && (
              <PerfisUnidadeView
                cliente={activeCliente}
                unidade={activeUnidade}
                perfis={catalog.perfis}
                unidadePerfis={catalog.unidadePerfis}
                setores={unitSetores}
                requisitos={projData.requisitos}
                onSavePerfis={handleSavePerfis}
                onCreateSetor={handleCreateSetor}
              />
            )}

            {activeView === 'areas' && activeUnidade && (
              <AreasDelegacaoView
                unidadeId={activeUnidade.id}
                setores={unitSetores}
                membros={catalog.membros}
                requisitos={projData.requisitos}
                pendencias={projData.pendencias}
                evidencias={projData.evidencias}
                linksAcesso={projData.linksAcesso}
                onCreateSetor={handleCreateSetor}
                onUpdateSetorResponsavel={handleUpdateSetorResponsavel}
                onAddMembro={handleAddMembro}
                onDelegateRequisito={handleDelegateRequisito}
                onCreateLinkAcesso={handleCreateLinkAcesso}
                onRevokeLinkAcesso={handleRevokeLinkAcesso}
                onTestMagicLink={handleEnterMagicToken}
              />
            )}

            {activeView === 'aprovacoes' && (
              <CentralAprovacaoView
                evidencias={projData.evidencias}
                requisitos={projData.requisitos}
                setores={unitSetores}
                onRevisarEvidencia={handleRevisarEvidencia}
              />
            )}

            {activeView === 'log' && (
              <LogImutavelView logs={projData.auditLogs} />
            )}
          </>
        )}
      </AppShell>

      {/* Spotlight Ctrl+K Command Palette */}
      <CommandPalette
        open={commandPaletteOpen}
        onClose={() => setCommandPaletteOpen(false)}
        requisitos={projData?.requisitos ?? []}
        setores={unitSetores}
        perfis={catalog.perfis}
        clientes={catalog.clientes}
        unidades={catalog.unidades}
        frameworks={catalog.frameworks}
        onSelectRequisito={(reqId) => setDrawerReqId(reqId)}
        onNavigateView={(view) => setActiveView(view)}
        onChangeLens={(m) => setLensMode(m)}
        onOpenNewProjeto={() => setNewProjetoOpen(true)}
      />

      {/* Slide-over Drawer */}
      <RequisitoDrawer
        requisito={drawerRequisito}
        setores={unitSetores}
        pendencias={projData?.pendencias ?? []}
        evidencias={projData?.evidencias ?? []}
        onClose={() => setDrawerReqId(null)}
        onSaveRequisito={handleSaveRequisito}
        onCreatePendencia={handleCreatePendencia}
        onUpdatePendenciaStatus={handleUpdatePendenciaStatus}
        onUploadEvidencia={handleUploadEvidencia}
      />

      {/* Modal: Novo Projeto + Clone 780 Requisitos */}
      <NovoProjetoModal
        open={newProjetoOpen}
        onClose={() => setNewProjetoOpen(false)}
        consultoria={catalog.consultoria}
        clientes={catalog.clientes}
        unidades={catalog.unidades}
        frameworks={catalog.frameworks}
        perfis={catalog.perfis}
        initialUnidadeId={newProjetoUnidadeId}
        onCreateProjeto={handleCreateProjeto}
      />

      <OfflineBanner />
    </>
  );
}
