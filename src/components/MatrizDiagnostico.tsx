import React, { useMemo, useState } from 'react';
import { motion } from 'motion/react';
import {
  ChevronDown,
  ChevronRight,
  Columns3,
  Eye,
  ListTree,
  Search,
  SlidersHorizontal,
} from 'lucide-react';
import type {
  Area,
  EscopoRequisito,
  OnaNivel,
  ProjetoRequisito,
  SituacaoRequisito,
} from '../types/quali';
import { formatDateBR, getSituacaoMeta } from '../utils/onaMetrics';
import { Modal } from './ui/ModalAndDrawer';

interface MatrizDiagnosticoProps {
  requisitos: ProjetoRequisito[];
  areas: Area[];
  searchQuery: string;
  onSearchChange: (q: string) => void;
  initialSecaoFilter?: string;
  onOpenRequisito: (reqId: string) => void;
  onQuickChangeSituacao: (reqId: string, nextSituacao: SituacaoRequisito) => void;
  onMarcarSubsecaoNA: (subsecaoCodigo: string, justificativa: string) => void;
  onEnterAvaliadorMode: () => void;
}

const KANBAN_COLUMNS: Array<{
  id: SituacaoRequisito;
  title: string;
  dotColor: string;
}> = [
  { id: 'pendente', title: 'Em Avaliação', dotColor: '#94a3b8' },
  { id: 'nao_atende', title: 'Não Atende (Crítico)', dotColor: '#ef4444' },
  { id: 'parcial', title: 'Parcial · Plano 5W2H', dotColor: '#f59e0b' },
  { id: 'atende', title: 'Conforme', dotColor: '#10b981' },
  { id: 'nao_aplicavel', title: 'Não Aplicável (N/A)', dotColor: '#64748b' },
];

export const MatrizDiagnostico: React.FC<MatrizDiagnosticoProps> = ({
  requisitos,
  areas,
  searchQuery,
  onSearchChange,
  initialSecaoFilter = 'todas',
  onOpenRequisito,
  onQuickChangeSituacao,
  onMarcarSubsecaoNA,
  onEnterAvaliadorMode,
}) => {
  const [viewMode, setViewMode] = useState<'lista' | 'kanban'>('lista');
  const [nivelFilter, setNivelFilter] = useState<'todos' | OnaNivel>('todos');
  const [onlyCore, setOnlyCore] = useState(false);
  const [statusFilter, setStatusFilter] = useState<'todos' | SituacaoRequisito>('todos');
  const [areaFilter, setAreaFilter] = useState<string>('todas');
  const [escopoFilter, setEscopoFilter] = useState<'todos' | EscopoRequisito>('todos');
  const [secaoFilter, setSecaoFilter] = useState<string>(initialSecaoFilter);

  const [collapsedSecoes, setCollapsedSecoes] = useState<Record<string, boolean>>({});
  const [collapsedSubsecoes, setCollapsedSubsecoes] = useState<Record<string, boolean>>({});

  // Kanban Drag & Drop state
  const [draggedReqId, setDraggedReqId] = useState<string | null>(null);
  const [dragOverCol, setDragOverCol] = useState<SituacaoRequisito | null>(null);

  // Subsection N/A modal
  const [naSubModal, setNaSubModal] = useState<{ codigo: string; nome: string } | null>(null);
  const [naJustificativa, setNaJustificativa] = useState('');

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return requisitos.filter((r) => {
      if (secaoFilter !== 'todas' && r.secao_codigo !== secaoFilter) return false;
      if (nivelFilter !== 'todos' && r.nivel !== nivelFilter) return false;
      if (onlyCore && !r.is_core) return false;
      if (statusFilter !== 'todos' && r.situacao !== statusFilter) return false;
      if (areaFilter !== 'todas' && r.area_id !== areaFilter) return false;
      if (escopoFilter !== 'todos' && r.escopo !== escopoFilter) return false;
      if (q) {
        const hay = `${r.codigo} ${r.titulo_humano} ${r.subsecao_nome} ${r.grupo_nome}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [
    requisitos,
    searchQuery,
    secaoFilter,
    nivelFilter,
    onlyCore,
    statusFilter,
    areaFilter,
    escopoFilter,
  ]);

  const tree = useMemo(() => {
    const secoesMap = new Map<
      string,
      {
        codigo: string;
        nome: string;
        subsecoes: Map<
          string,
          {
            codigo: string;
            nome: string;
            grupos: Map<string, ProjetoRequisito[]>;
          }
        >;
      }
    >();

    for (const r of filtered) {
      if (!secoesMap.has(r.secao_codigo)) {
        secoesMap.set(r.secao_codigo, {
          codigo: r.secao_codigo,
          nome: r.secao_nome,
          subsecoes: new Map(),
        });
      }
      const sec = secoesMap.get(r.secao_codigo)!;
      if (!sec.subsecoes.has(r.subsecao_codigo)) {
        sec.subsecoes.set(r.subsecao_codigo, {
          codigo: r.subsecao_codigo,
          nome: r.subsecao_nome,
          grupos: new Map(),
        });
      }
      const sub = sec.subsecoes.get(r.subsecao_codigo)!;
      if (!sub.grupos.has(r.grupo_nome)) {
        sub.grupos.set(r.grupo_nome, []);
      }
      sub.grupos.get(r.grupo_nome)!.push(r);
    }

    return Array.from(secoesMap.values()).sort((a, b) => a.codigo.localeCompare(b.codigo));
  }, [filtered]);

  const handleConfirmSubsecaoNA = (e: React.FormEvent) => {
    e.preventDefault();
    if (!naSubModal || !naJustificativa.trim()) return;
    onMarcarSubsecaoNA(naSubModal.codigo, naJustificativa.trim());
    setNaSubModal(null);
    setNaJustificativa('');
  };

  return (
    <div className="space-y-6">
      {/* Header with View Mode Switcher */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div>
          <div className="text-xs text-slate-500">
            Manual OPSS ONA 2026–2029 · {filtered.length} de {requisitos.length} requisitos exibidos
          </div>
          <h1 className="text-2xl font-semibold text-slate-900 tracking-tight mt-1">
            Matriz de Diagnóstico & Planos 5W2H
          </h1>
        </div>

        {/* View Switcher: Lista Hierárquica / Kanban Interativo / Apresentação Avaliador */}
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg border border-slate-200/70">
            <button
              type="button"
              onClick={() => setViewMode('lista')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                viewMode === 'lista'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <ListTree className="w-3.5 h-3.5" />
              Lista Hierárquica
            </button>
            <button
              type="button"
              onClick={() => setViewMode('kanban')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                viewMode === 'kanban'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Columns3 className="w-3.5 h-3.5" />
              Quadro Kanban
            </button>
          </div>

          <button
            type="button"
            onClick={onEnterAvaliadorMode}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#182332] hover:bg-[#223044] text-white text-xs font-medium transition-colors whitespace-nowrap shrink-0"
          >
            <Eye className="w-3.5 h-3.5 text-[#c7a23a]" />
            Apresentação Avaliador
          </button>
        </div>
      </div>

      {/* Filter Bar */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-sm space-y-3">
        <div className="flex flex-col lg:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder="Filtrar por código (ex: 2.1.01), palavra-chave ou grupo..."
              className="w-full pl-9 pr-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:bg-white focus:ring-2 focus:ring-[#c7a23a]/35"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
              {(['todos', 1, 2, 3] as const).map((lvl) => (
                <button
                  key={String(lvl)}
                  type="button"
                  onClick={() => setNivelFilter(lvl)}
                  className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                    nivelFilter === lvl
                      ? 'bg-white text-slate-900 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {lvl === 'todos' ? 'Todos Níveis' : `Nível ${lvl}`}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={() => setOnlyCore((c) => !c)}
              className={`px-3 py-2 text-xs font-semibold rounded-lg border transition-colors whitespace-nowrap shrink-0 ${
                onlyCore
                  ? 'bg-[#c7a23a]/15 border-[#c7a23a] text-[#8f6f17]'
                  : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
              }`}
            >
              Apenas CORE
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 pt-2 border-t border-slate-100">
          <select
            value={secaoFilter}
            onChange={(e) => setSecaoFilter(e.target.value)}
            aria-label="Filtrar por Seção ONA"
            className="px-3 py-2 text-xs bg-white border border-slate-200 rounded-lg text-slate-700"
          >
            <option value="todas">Todas as Seções (1 a 4)</option>
            <option value="1">1. Gestão Organizacional</option>
            <option value="2">2. Atenção ao Paciente</option>
            <option value="3">3. Diagnóstico e Terapêutica</option>
            <option value="4">4. Gestão de Apoio</option>
          </select>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as 'todos' | SituacaoRequisito)}
            aria-label="Filtrar por Situação"
            className="px-3 py-2 text-xs bg-white border border-slate-200 rounded-lg text-slate-700"
          >
            <option value="todos">Todas as Situações</option>
            <option value="pendente">Em Avaliação</option>
            <option value="atende">Conforme</option>
            <option value="parcial">Parcial</option>
            <option value="nao_atende">Não Atende</option>
            <option value="nao_aplicavel">Não Aplicável (N/A)</option>
          </select>

          <select
            value={areaFilter}
            onChange={(e) => setAreaFilter(e.target.value)}
            aria-label="Filtrar por Área"
            className="px-3 py-2 text-xs bg-white border border-slate-200 rounded-lg text-slate-700"
          >
            <option value="todas">Todas as Áreas / Setores</option>
            {areas.map((a) => (
              <option key={a.id} value={a.id}>
                {a.nome}
              </option>
            ))}
          </select>

          <select
            value={escopoFilter}
            onChange={(e) => setEscopoFilter(e.target.value as 'todos' | EscopoRequisito)}
            aria-label="Filtrar por Escopo Rede vs Unidade"
            className="px-3 py-2 text-xs bg-white border border-slate-200 rounded-lg text-slate-700"
          >
            <option value="todos">Todos os Escopos (Rede + Unidade)</option>
            <option value="rede">Herdado da Rede</option>
            <option value="unidade">Execução Local da Unidade</option>
          </select>
        </div>
      </div>

      {/* Empty State */}
      {filtered.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl p-12 text-center shadow-sm">
          <SlidersHorizontal className="w-8 h-8 text-slate-300 mx-auto mb-2" />
          <div className="text-sm font-semibold text-slate-900">
            Nenhum requisito encontrado com os filtros atuais
          </div>
          <p className="text-xs text-slate-500 mt-1">
            Limpe a busca ou ajuste o filtro de Nível, CORE ou Escopo.
          </p>
        </div>
      ) : viewMode === 'kanban' ? (
        /* INTERACTIVE KANBAN BOARD */
        <div className="overflow-x-auto pb-2">
          <div className="grid grid-cols-1 md:grid-cols-3 xl:grid-cols-5 gap-4 min-w-[1050px]">
            {KANBAN_COLUMNS.map((col) => {
              const colItems = filtered.filter((r) => r.situacao === col.id);
              const isDropTarget = dragOverCol === col.id;
              return (
                <div
                  key={col.id}
                  onDragOver={(e) => {
                    e.preventDefault();
                    setDragOverCol(col.id);
                  }}
                  onDragLeave={() => setDragOverCol(null)}
                  onDrop={(e) => {
                    e.preventDefault();
                    setDragOverCol(null);
                    if (draggedReqId) {
                      onQuickChangeSituacao(draggedReqId, col.id);
                      setDraggedReqId(null);
                    }
                  }}
                  className={`rounded-xl border p-3 flex flex-col gap-3 min-h-[420px] transition-colors ${
                    isDropTarget
                      ? 'bg-[#c7a23a]/10 border-[#c7a23a]'
                      : 'bg-slate-100/75 border-slate-200'
                  }`}
                >
                  <div className="flex items-center justify-between px-1 pb-2 border-b border-slate-200">
                    <span className="text-xs font-semibold text-slate-800">{col.title}</span>
                    <span className="text-xs font-mono tabular-nums font-semibold text-slate-500">
                      {colItems.length}
                    </span>
                  </div>

                  <div className="space-y-2.5 flex-1">
                    {colItems.map((req) => {
                      const area = areas.find((a) => a.id === req.area_id);
                      return (
                        <motion.div
                          layout
                          key={req.id}
                          draggable
                          onDragStart={() => setDraggedReqId(req.id)}
                          onDragEnd={() => {
                            setDraggedReqId(null);
                            setDragOverCol(null);
                          }}
                          onClick={() => onOpenRequisito(req.id)}
                          className={`bg-white rounded-lg p-3.5 border shadow-xs cursor-grab active:cursor-grabbing hover:-translate-y-0.5 hover:shadow-md transition-all space-y-2 ${
                            req.is_core ? 'border-[#c7a23a]/50' : 'border-slate-200'
                          }`}
                        >
                          <div className="flex items-center justify-between text-[11px]">
                            <span className="font-mono font-semibold text-slate-900">
                              {req.codigo} · N{req.nivel}
                            </span>
                            {req.is_core && (
                              <span className="font-semibold text-[#9a7b22]">CORE</span>
                            )}
                          </div>

                          <div className="text-xs font-semibold text-slate-900 leading-snug line-clamp-3">
                            {req.titulo_humano}
                          </div>

                          <div className="text-[11px] text-slate-500 flex items-center justify-between gap-2 pt-1 border-t border-slate-100">
                            <span className="truncate">{area?.nome ?? 'Sem área'}</span>
                            {req.prazo && (
                              <span className="font-mono tabular-nums shrink-0">
                                {formatDateBR(req.prazo)}
                              </span>
                            )}
                          </div>

                          {req.plano_5w2h && (
                            <div className="text-[10px] font-medium text-[#b45309] truncate">
                              5W2H: {req.plano_5w2h.what}
                            </div>
                          )}
                        </motion.div>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      ) : (
        /* HIERARCHICAL LIST VIEW */
        <div className="space-y-4">
          {tree.map((secao) => {
            const isSecCollapsed = Boolean(collapsedSecoes[secao.codigo]);
            const subsecoesArr = Array.from(secao.subsecoes.values());
            return (
              <div
                key={secao.codigo}
                className="bg-white border border-slate-200 rounded-xl shadow-sm overflow-hidden"
              >
                <button
                  type="button"
                  onClick={() =>
                    setCollapsedSecoes((prev) => ({
                      ...prev,
                      [secao.codigo]: !prev[secao.codigo],
                    }))
                  }
                  className="w-full px-6 py-4 bg-[#182332] text-white flex items-center justify-between gap-4 text-left"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    {isSecCollapsed ? (
                      <ChevronRight className="w-4 h-4 text-[#c7a23a] shrink-0" />
                    ) : (
                      <ChevronDown className="w-4 h-4 text-[#c7a23a] shrink-0" />
                    )}
                    <span className="text-sm font-semibold truncate">
                      Seção {secao.codigo}. {secao.nome}
                    </span>
                  </div>
                  <span className="text-xs font-mono tabular-nums text-slate-300 shrink-0">
                    {subsecoesArr.length} subseções
                  </span>
                </button>

                {!isSecCollapsed && (
                  <div className="divide-y divide-slate-200">
                    {subsecoesArr.map((sub) => {
                      const isSubCollapsed = Boolean(collapsedSubsecoes[sub.codigo]);
                      const gruposArr = Array.from(sub.grupos.entries());
                      return (
                        <div key={sub.codigo}>
                          <div className="px-6 py-3 bg-slate-50/80 flex flex-wrap items-center justify-between gap-2">
                            <button
                              type="button"
                              onClick={() =>
                                setCollapsedSubsecoes((prev) => ({
                                  ...prev,
                                  [sub.codigo]: !prev[sub.codigo],
                                }))
                              }
                              className="flex items-center gap-2 text-xs font-semibold text-slate-800 hover:text-[#182332]"
                            >
                              {isSubCollapsed ? (
                                <ChevronRight className="w-3.5 h-3.5 text-slate-400" />
                              ) : (
                                <ChevronDown className="w-3.5 h-3.5 text-slate-400" />
                              )}
                              <span className="font-mono">{sub.codigo}</span>
                              <span>{sub.nome}</span>
                            </button>

                            <button
                              type="button"
                              onClick={() =>
                                setNaSubModal({ codigo: sub.codigo, nome: sub.nome })
                              }
                              className="text-[11px] font-medium text-slate-500 hover:text-slate-900 underline-offset-4 hover:underline"
                            >
                              Marcar subseção como N/A
                            </button>
                          </div>

                          {!isSubCollapsed && (
                            <div className="divide-y divide-slate-100">
                              {gruposArr.map(([grupoNome, items]) => (
                                <div key={grupoNome}>
                                  <div className="px-6 py-2 text-[11px] font-medium text-slate-500 bg-white">
                                    Grupo: {grupoNome}
                                  </div>
                                  <div className="divide-y divide-slate-100">
                                    {items.map((req) => {
                                      const area = areas.find((a) => a.id === req.area_id);
                                      const sit = getSituacaoMeta(req.situacao);
                                      return (
                                        <button
                                          key={req.id}
                                          type="button"
                                          onClick={() => onOpenRequisito(req.id)}
                                          className="w-full px-6 py-3.5 text-left hover:bg-slate-50 transition-colors flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                                        >
                                          <div className="min-w-0 flex-1">
                                            <div className="flex flex-wrap items-center gap-2 text-xs">
                                              <span className="font-mono tabular-nums font-semibold text-slate-900">
                                                {req.codigo}
                                              </span>
                                              <span className="text-slate-400">·</span>
                                              <span className="font-mono text-slate-600">
                                                Nível {req.nivel}
                                              </span>
                                              {req.is_core && (
                                                <>
                                                  <span className="text-slate-400">·</span>
                                                  <span className="font-semibold text-[#9a7b22]">
                                                    CORE
                                                  </span>
                                                </>
                                              )}
                                              <span className="text-slate-400">·</span>
                                              <span className="text-slate-500">
                                                {req.escopo === 'rede'
                                                  ? 'Herdado da Rede'
                                                  : 'Execução Local'}
                                              </span>
                                            </div>
                                            <div className="text-sm font-medium text-slate-900 mt-1 leading-snug">
                                              {req.titulo_humano}
                                            </div>
                                          </div>

                                          <div className="flex items-center gap-5 shrink-0 text-xs">
                                            <span className="text-slate-500 hidden md:inline max-w-[180px] truncate">
                                              {area ? area.nome : 'Sem área'}
                                            </span>
                                            <span className={`font-semibold whitespace-nowrap ${sit.textClass}`}>
                                              {sit.label}
                                            </span>
                                          </div>
                                        </button>
                                      );
                                    })}
                                  </div>
                                </div>
                              ))}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Modal: Marcar Subseção N/A sem apagar histórico */}
      <Modal
        open={Boolean(naSubModal)}
        onClose={() => setNaSubModal(null)}
        title={`Marcar Subseção ${naSubModal?.codigo ?? ''} como Não Aplicável`}
        subtitle="O histórico anterior e evidências permanecem preservados na trilha de auditoria"
        maxWidthClass="max-w-md"
        footer={
          <>
            <button
              type="button"
              onClick={() => setNaSubModal(null)}
              className="px-4 py-2 rounded-lg border border-slate-200 bg-white text-xs font-medium text-slate-700"
            >
              Cancelar
            </button>
            <button
              type="submit"
              form="form-na-subsecao"
              disabled={!naJustificativa.trim()}
              className="px-4 py-2 rounded-lg bg-[#182332] text-white text-xs font-semibold disabled:opacity-50"
            >
              Confirmar N/A na Subseção
            </button>
          </>
        }
      >
        <form id="form-na-subsecao" onSubmit={handleConfirmSubsecaoNA} className="space-y-3">
          <p className="text-xs text-slate-600">
            Subseção: <strong>{naSubModal?.nome}</strong>
          </p>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Justificativa Técnica
            </label>
            <textarea
              rows={3}
              required
              value={naJustificativa}
              onChange={(e) => setNaJustificativa(e.target.value)}
              placeholder="Ex: Serviço não ofertado nesta unidade ambulatorial de reabilitação."
              className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg"
            />
          </div>
        </form>
      </Modal>
    </div>
  );
};
