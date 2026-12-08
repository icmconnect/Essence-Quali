import React, { useEffect, useMemo, useState } from 'react';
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
  OnaNivel,
  Pendencia,
  Requisito,
  Setor,
  SituacaoRequisito,
} from '../types/quali';
import { formatDateBR, getSituacaoMeta } from '../utils/onaMetrics';
import { Modal } from './ui/ModalAndDrawer';

type KanbanColumnId = SituacaoRequisito | 'nao_aplicavel';

interface MatrizDiagnosticoProps {
  requisitos: Requisito[];
  setores: Setor[];
  pendencias: Pendencia[];
  searchQuery: string;
  onSearchChange: (q: string) => void;
  initialSecaoFilter?: string;
  onOpenRequisito: (reqId: string) => void;
  onQuickChangeSituacao: (reqId: string, nextCol: KanbanColumnId) => Promise<void>;
  onMarcarSecaoNA: (secao: string, justificativa: string) => Promise<void>;
  onEnterAvaliadorMode: () => void;
}

const KANBAN_COLUMNS: Array<{
  id: KanbanColumnId;
  title: string;
}> = [
  { id: 'nao_avaliado', title: 'Não Avaliado' },
  { id: 'nao_atende', title: 'Não Atende (Crítico)' },
  { id: 'parcial', title: 'Parcial' },
  { id: 'atende', title: 'Atende (Conforme)' },
  { id: 'nao_aplicavel', title: 'Não Aplicável (N/A)' },
];

export const MatrizDiagnostico: React.FC<MatrizDiagnosticoProps> = ({
  requisitos,
  setores,
  pendencias,
  searchQuery,
  onSearchChange,
  initialSecaoFilter = 'todas',
  onOpenRequisito,
  onQuickChangeSituacao,
  onMarcarSecaoNA,
  onEnterAvaliadorMode,
}) => {
  const [viewMode, setViewMode] = useState<'lista' | 'kanban'>('lista');
  const [nivelFilter, setNivelFilter] = useState<'todos' | OnaNivel>('todos');
  const [onlyCore, setOnlyCore] = useState(false);
  const [statusFilter, setStatusFilter] = useState<'todos' | KanbanColumnId>('todos');
  const [setorFilter, setSetorFilter] = useState<string>('todas');
  const [secaoFilter, setSecaoFilter] = useState<string>(initialSecaoFilter);

  useEffect(() => {
    setSecaoFilter(initialSecaoFilter);
  }, [initialSecaoFilter]);

  const [collapsedSecoes, setCollapsedSecoes] = useState<Record<string, boolean>>({});

  // Kanban Drag & Drop state
  const [draggedReqId, setDraggedReqId] = useState<string | null>(null);
  const [dragOverCol, setDragOverCol] = useState<KanbanColumnId | null>(null);

  // Secao N/A Modal
  const [naSecaoModal, setNaSecaoModal] = useState<string | null>(null);
  const [naJustificativa, setNaJustificativa] = useState('');
  const [savingNa, setSavingNa] = useState(false);

  const distinctSecoes = useMemo(() => {
    return Array.from(new Set(requisitos.map((r) => r.secao)))
      .filter(Boolean)
      .sort((a, b) => a.localeCompare(b, 'pt-BR', { numeric: true }));
  }, [requisitos]);

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return requisitos.filter((r) => {
      if (secaoFilter !== 'todas' && r.secao !== secaoFilter) return false;
      if (nivelFilter !== 'todos' && r.nivel !== nivelFilter) return false;
      if (onlyCore && !r.core) return false;
      if (statusFilter === 'nao_aplicavel') {
        if (r.aplicavel) return false;
      } else if (statusFilter !== 'todos') {
        if (!r.aplicavel || r.situacao !== statusFilter) return false;
      }
      if (setorFilter !== 'todas') {
        if (setorFilter === 'sem_setor') {
          if (r.setor_id) return false;
        } else if (r.setor_id !== setorFilter) {
          return false;
        }
      }
      if (q) {
        const hay = `${r.codigo} ${r.titulo_humano} ${r.secao} ${r.orientacao_evidencia ?? ''}`.toLowerCase();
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
    setorFilter,
  ]);

  const groupedBySecao = useMemo(() => {
    const map = new Map<string, Requisito[]>();
    for (const r of filtered) {
      const arr = map.get(r.secao) ?? [];
      arr.push(r);
      map.set(r.secao, arr);
    }
    return Array.from(map.entries()).sort(([a], [b]) =>
      a.localeCompare(b, 'pt-BR', { numeric: true })
    );
  }, [filtered]);

  const handleConfirmSecaoNA = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!naSecaoModal || !naJustificativa.trim()) return;
    setSavingNa(true);
    try {
      await onMarcarSecaoNA(naSecaoModal, naJustificativa.trim());
      setNaSecaoModal(null);
      setNaJustificativa('');
    } finally {
      setSavingNa(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header with View Mode Switcher */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div>
          <div className="text-xs text-slate-500">
            Requisitos clonados no Supabase · {filtered.length} de {requisitos.length} exibidos
          </div>
          <h1 className="text-2xl font-semibold text-slate-900 tracking-tight mt-1">
            Matriz de Diagnóstico & Planos de Ação
          </h1>
        </div>

        {/* View Switcher */}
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
              placeholder="Filtrar por código, palavra-chave ou orientação de evidência..."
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

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2 border-t border-slate-100">
          <select
            value={secaoFilter}
            onChange={(e) => setSecaoFilter(e.target.value)}
            aria-label="Filtrar por Seção"
            className="px-3 py-2 text-xs bg-white border border-slate-200 rounded-lg text-slate-700"
          >
            <option value="todas">Todas as Seções ({distinctSecoes.length})</option>
            {distinctSecoes.map((sec) => (
              <option key={sec} value={sec}>
                {sec}
              </option>
            ))}
          </select>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as 'todos' | KanbanColumnId)}
            aria-label="Filtrar por Situação"
            className="px-3 py-2 text-xs bg-white border border-slate-200 rounded-lg text-slate-700"
          >
            <option value="todos">Todas as Situações</option>
            <option value="nao_avaliado">Não Avaliado</option>
            <option value="atende">Atende (Conforme)</option>
            <option value="parcial">Parcial</option>
            <option value="nao_atende">Não Atende</option>
            <option value="nao_aplicavel">Não Aplicável (N/A)</option>
          </select>

          <select
            value={setorFilter}
            onChange={(e) => setSetorFilter(e.target.value)}
            aria-label="Filtrar por Setor"
            className="px-3 py-2 text-xs bg-white border border-slate-200 rounded-lg text-slate-700"
          >
            <option value="todas">Todos os Setores</option>
            <option value="sem_setor">Sem setor vinculado</option>
            {setores.map((s) => (
              <option key={s.id} value={s.id}>
                {s.nome}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Empty State */}
      {filtered.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl p-12 text-center shadow-sm">
          <SlidersHorizontal className="w-8 h-8 text-slate-300 mx-auto mb-2" />
          <div className="text-sm font-semibold text-slate-900">
            Nenhum requisito encontrado
          </div>
          <p className="text-xs text-slate-500 mt-1">
            {requisitos.length === 0
              ? 'Este projeto ainda não possui requisitos clonados na tabela requisitos.'
              : 'Limpe a busca ou ajuste os filtros de Seção, Nível, CORE ou Setor.'}
          </p>
        </div>
      ) : viewMode === 'kanban' ? (
        /* INTERACTIVE KANBAN BOARD */
        <div className="overflow-x-auto pb-2">
          <div className="grid grid-cols-1 md:grid-cols-3 xl:grid-cols-5 gap-4 min-w-[1050px]">
            {KANBAN_COLUMNS.map((col) => {
              const colItems = filtered.filter((r) =>
                col.id === 'nao_aplicavel'
                  ? !r.aplicavel
                  : r.aplicavel && r.situacao === col.id
              );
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

                  <div className="space-y-2.5 flex-1 max-h-[680px] overflow-y-auto pr-0.5">
                    {colItems.slice(0, 120).map((req) => {
                      const setor = setores.find((s) => s.id === req.setor_id);
                      const openPend = pendencias.find(
                        (p) =>
                          p.requisito_id === req.id &&
                          p.status !== 'concluida' &&
                          p.status !== 'cancelada'
                      );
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
                            req.core ? 'border-[#c7a23a]/50' : 'border-slate-200'
                          }`}
                        >
                          <div className="flex items-center justify-between text-[11px]">
                            <span className="font-mono font-semibold text-slate-900">
                              {req.codigo} · N{req.nivel}
                            </span>
                            {req.core && (
                              <span className="font-semibold text-[#9a7b22]">CORE</span>
                            )}
                          </div>

                          <div className="text-xs font-semibold text-slate-900 leading-snug line-clamp-3">
                            {req.titulo_humano}
                          </div>

                          <div className="text-[11px] text-slate-500 flex items-center justify-between gap-2 pt-1 border-t border-slate-100">
                            <span className="truncate">{setor?.nome ?? 'Sem setor'}</span>
                            {openPend?.prazo && (
                              <span className="font-mono tabular-nums shrink-0">
                                {formatDateBR(openPend.prazo)}
                              </span>
                            )}
                          </div>

                          {openPend && (
                            <div className="text-[10px] font-medium text-[#b45309] truncate">
                              Pendência: {openPend.titulo}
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
        /* HIERARCHICAL LIST VIEW GROUPED BY SECAO */
        <div className="space-y-4">
          {groupedBySecao.map(([secaoNome, items]) => {
            const isSecCollapsed = Boolean(collapsedSecoes[secaoNome]);
            return (
              <div
                key={secaoNome}
                className="bg-white border border-slate-200 rounded-xl shadow-sm overflow-hidden"
              >
                <div className="px-6 py-4 bg-[#182332] text-white flex flex-wrap items-center justify-between gap-3">
                  <button
                    type="button"
                    onClick={() =>
                      setCollapsedSecoes((prev) => ({
                        ...prev,
                        [secaoNome]: !prev[secaoNome],
                      }))
                    }
                    className="flex items-center gap-3 min-w-0 text-left flex-1"
                  >
                    {isSecCollapsed ? (
                      <ChevronRight className="w-4 h-4 text-[#c7a23a] shrink-0" />
                    ) : (
                      <ChevronDown className="w-4 h-4 text-[#c7a23a] shrink-0" />
                    )}
                    <span className="text-sm font-semibold truncate">{secaoNome}</span>
                  </button>

                  <div className="flex items-center gap-4 shrink-0">
                    <button
                      type="button"
                      onClick={() => setNaSecaoModal(secaoNome)}
                      className="text-[11px] font-medium text-slate-300 hover:text-[#c7a23a] underline-offset-4 hover:underline"
                    >
                      Marcar seção N/A
                    </button>
                    <span className="text-xs font-mono tabular-nums text-slate-300">
                      {items.length} requisitos
                    </span>
                  </div>
                </div>

                {!isSecCollapsed && (
                  <div className="divide-y divide-slate-100">
                    {items.map((req) => {
                      const setor = setores.find((s) => s.id === req.setor_id);
                      const sit = getSituacaoMeta(req.situacao, req.aplicavel);
                      const reqPendCount = pendencias.filter(
                        (p) =>
                          p.requisito_id === req.id &&
                          p.status !== 'concluida' &&
                          p.status !== 'cancelada'
                      ).length;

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
                              {req.core && (
                                <>
                                  <span className="text-slate-400">·</span>
                                  <span className="font-semibold text-[#9a7b22]">CORE</span>
                                </>
                              )}
                              {req.tipo_evidencia && (
                                <>
                                  <span className="text-slate-400">·</span>
                                  <span className="text-slate-500">{req.tipo_evidencia}</span>
                                </>
                              )}
                              {reqPendCount > 0 && (
                                <>
                                  <span className="text-slate-400">·</span>
                                  <span className="text-[#b45309] font-medium">
                                    {reqPendCount} pendência(s)
                                  </span>
                                </>
                              )}
                            </div>
                            <div className="text-sm font-medium text-slate-900 mt-1 leading-snug">
                              {req.titulo_humano}
                            </div>
                          </div>

                          <div className="flex items-center gap-5 shrink-0 text-xs">
                            <span className="text-slate-500 hidden md:inline max-w-[180px] truncate">
                              {setor ? setor.nome : 'Sem setor'}
                            </span>
                            <span className={`font-semibold whitespace-nowrap ${sit.textClass}`}>
                              {sit.label}
                            </span>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Modal: Marcar Seção N/A */}
      <Modal
        open={Boolean(naSecaoModal)}
        onClose={() => setNaSecaoModal(null)}
        title="Marcar Seção como Não Aplicável (N/A)"
        subtitle="Define aplicavel = false no Supabase preservando o histórico no audit_log"
        maxWidthClass="max-w-md"
        footer={
          <>
            <button
              type="button"
              onClick={() => setNaSecaoModal(null)}
              className="px-4 py-2 rounded-lg border border-slate-200 bg-white text-xs font-medium text-slate-700"
            >
              Cancelar
            </button>
            <button
              type="submit"
              form="form-na-secao"
              disabled={savingNa || !naJustificativa.trim()}
              className="px-4 py-2 rounded-lg bg-[#182332] text-white text-xs font-semibold disabled:opacity-50"
            >
              {savingNa ? 'Gravando...' : 'Confirmar N/A'}
            </button>
          </>
        }
      >
        <form id="form-na-secao" onSubmit={handleConfirmSecaoNA} className="space-y-3">
          <p className="text-xs text-slate-600">
            Seção: <strong>{naSecaoModal}</strong>
          </p>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Justificativa Técnica (justificativa_na) *
            </label>
            <textarea
              rows={3}
              required
              value={naJustificativa}
              onChange={(e) => setNaJustificativa(e.target.value)}
              placeholder="Ex: Serviço não ofertado nesta unidade assistencial."
              className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg"
            />
          </div>
        </form>
      </Modal>
    </div>
  );
};
