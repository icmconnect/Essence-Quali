import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  ExternalLink,
  FileText,
  History,
  Lock,
  RotateCcw,
  Search,
} from 'lucide-react';
import { getEvidenciaSignedUrl } from '../services/qualiService';
import type {
  AuditLogEntry,
  Evidencia,
  MotivoDevolucao,
  Requisito,
  Setor,
  StatusEvidencia,
} from '../types/quali';
import { formatDateTimeBR } from '../utils/onaMetrics';
import { Modal } from './ui/ModalAndDrawer';

interface CentralAprovacaoProps {
  evidencias: Evidencia[];
  requisitos: Requisito[];
  setores: Setor[];
  onRevisarEvidencia: (payload: {
    evidencia_id: string;
    status: StatusEvidencia;
    motivo_devolucao?: MotivoDevolucao | string | null;
  }) => Promise<void>;
}

const MOTIVOS_DEVOLUCAO: MotivoDevolucao[] = [
  'Foto ilegível',
  'Falta data/assinatura',
  'Exposição de dado sensível/LGPD',
  'Evidência incompleta',
];

export const CentralAprovacaoView: React.FC<CentralAprovacaoProps> = ({
  evidencias,
  requisitos,
  setores,
  onRevisarEvidencia,
}) => {
  const [tab, setTab] = useState<'fila' | 'aprovadas' | 'devolvidas'>('fila');
  const [devolverModalEv, setDevolverModalEv] = useState<Evidencia | null>(null);
  const [motivo, setMotivo] = useState<MotivoDevolucao>('Foto ilegível');
  const [comentario, setComentario] = useState('');
  const [busyId, setBusyId] = useState<string | null>(null);

  const filtered = useMemo(() => {
    if (tab === 'fila') {
      return evidencias.filter(
        (e) => e.status === 'pendente' || e.status === 'em_revisao'
      );
    }
    if (tab === 'aprovadas') return evidencias.filter((e) => e.status === 'aprovada');
    return evidencias.filter((e) => e.status === 'devolvida');
  }, [evidencias, tab]);

  const handleStatusChange = async (
    evId: string,
    status: StatusEvidencia,
    motivoStr?: string | null
  ) => {
    setBusyId(evId);
    try {
      await onRevisarEvidencia({
        evidencia_id: evId,
        status,
        motivo_devolucao: motivoStr ?? null,
      });
    } finally {
      setBusyId(null);
    }
  };

  const handleDevolverSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!devolverModalEv) return;
    const fullMotivo = comentario.trim() ? `${motivo} — ${comentario.trim()}` : motivo;
    await handleStatusChange(devolverModalEv.id, 'devolvida', fullMotivo);
    setDevolverModalEv(null);
    setComentario('');
  };

  const handleOpenFile = async (storagePath: string) => {
    const url = await getEvidenciaSignedUrl(storagePath);
    if (url) {
      window.open(url, '_blank', 'noopener,noreferrer');
    }
  };

  const statusLabel = (status: string) => {
    switch (status) {
      case 'pendente':
        return 'Pendente de Conferência';
      case 'em_revisao':
        return 'Em Revisão do Consultor';
      case 'aprovada':
        return 'Aprovada (Pronta para IAC)';
      case 'devolvida':
        return 'Devolvida para Ajuste';
      default:
        return status;
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <div className="text-xs text-slate-500">
            Fluxo de Curadoria (public.evidencias): Pendente · Em Revisão · Aprovada / Devolvida
          </div>
          <h1 className="text-2xl font-semibold text-slate-900 tracking-tight mt-1">
            Central de Aprovação de Evidências
          </h1>
        </div>

        <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg self-start sm:self-auto">
          <button
            type="button"
            onClick={() => setTab('fila')}
            className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
              tab === 'fila' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
            }`}
          >
            Fila Pendente
          </button>
          <button
            type="button"
            onClick={() => setTab('aprovadas')}
            className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
              tab === 'aprovadas' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
            }`}
          >
            Aprovadas
          </button>
          <button
            type="button"
            onClick={() => setTab('devolvidas')}
            className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
              tab === 'devolvidas' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
            }`}
          >
            Devolvidas
          </button>
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl p-12 text-center shadow-sm">
          <CheckCircle2 className="w-8 h-8 text-[#10b981] mx-auto mb-2" />
          <div className="text-sm font-semibold text-slate-900">
            Nenhuma evidência nesta fila no momento
          </div>
        </div>
      ) : (
        <div className="bg-white border border-slate-200 rounded-xl shadow-sm divide-y divide-slate-100">
          {filtered.map((ev) => {
            const req = requisitos.find((r) => r.id === ev.requisito_id);
            const setor = setores.find((s) => s.id === ev.setor_id);
            const fileName = ev.storage_path.split('/').pop() ?? ev.storage_path;
            const isBusy = busyId === ev.id;

            return (
              <div
                key={ev.id}
                className="p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
              >
                <div className="min-w-0 space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <span className="font-mono font-semibold text-slate-900">
                      {req?.codigo ?? 'REQ'}
                    </span>
                    <span className="text-slate-400">·</span>
                    <span className="text-slate-600">{setor?.nome ?? 'Setor'}</span>
                    <span className="text-slate-400">·</span>
                    <span className="font-medium text-[#182332]">
                      {statusLabel(ev.status)}
                    </span>
                    {ev.contem_dado_pessoal && (
                      <>
                        <span className="text-slate-400">·</span>
                        <span className="text-[#b45309] inline-flex items-center gap-1 font-medium">
                          <Lock className="w-3 h-3" /> Contém dado pessoal
                        </span>
                      </>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={() => handleOpenFile(ev.storage_path)}
                    className="flex items-center gap-2 text-sm font-semibold text-slate-900 hover:text-[#9a7b22] text-left"
                  >
                    <FileText className="w-4 h-4 text-slate-400 shrink-0" />
                    <span className="truncate">{fileName}</span>
                    <ExternalLink className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                  </button>

                  {req && (
                    <div className="text-xs text-slate-600 truncate max-w-2xl">
                      {req.titulo_humano}
                    </div>
                  )}

                  <div className="text-xs text-slate-500">
                    Enviado por {ev.enviado_por ?? 'Equipe'} em{' '}
                    <span className="font-mono">{formatDateTimeBR(ev.enviado_em)}</span>
                    {ev.sha256 ? ` · SHA-256 ${ev.sha256.slice(0, 10)}…` : ''}
                  </div>

                  {ev.motivo_devolucao && (
                    <div className="text-xs text-[#b91c1c] pt-1">
                      Motivo: <strong>{ev.motivo_devolucao}</strong>
                    </div>
                  )}
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  {(ev.status === 'pendente' || ev.status === 'em_revisao') && (
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => setDevolverModalEv(ev)}
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[#ef4444]/30 text-[#b91c1c] hover:bg-[#ef4444]/10 text-xs font-medium disabled:opacity-50"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      Devolver
                    </button>
                  )}

                  {ev.status === 'pendente' && (
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => handleStatusChange(ev.id, 'em_revisao')}
                      className="px-3.5 py-2 rounded-lg bg-[#182332] hover:bg-[#223044] text-white text-xs font-semibold disabled:opacity-50"
                    >
                      Marcar Em Revisão
                    </button>
                  )}

                  {(ev.status === 'pendente' || ev.status === 'em_revisao') && (
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => handleStatusChange(ev.id, 'aprovada')}
                      className="px-4 py-2 rounded-lg bg-[#10b981] hover:bg-[#059669] text-white text-xs font-semibold disabled:opacity-50"
                    >
                      Aprovar para IAC
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Modal: Devolução Estruturada */}
      <Modal
        open={Boolean(devolverModalEv)}
        onClose={() => setDevolverModalEv(null)}
        title="Devolver Evidência com Motivo Estruturado"
        subtitle={devolverModalEv?.storage_path.split('/').pop()}
        maxWidthClass="max-w-md"
        footer={
          <>
            <button
              type="button"
              onClick={() => setDevolverModalEv(null)}
              className="px-4 py-2 rounded-lg border border-slate-200 bg-white text-xs font-medium text-slate-700"
            >
              Cancelar
            </button>
            <button
              type="submit"
              form="form-devolver-ev"
              className="px-4 py-2 rounded-lg bg-[#ef4444] hover:bg-[#dc2626] text-white text-xs font-semibold"
            >
              Confirmar Devolução
            </button>
          </>
        }
      >
        <form id="form-devolver-ev" onSubmit={handleDevolverSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-2">
              Motivo Estruturado
            </label>
            <div className="space-y-2">
              {MOTIVOS_DEVOLUCAO.map((m) => (
                <label
                  key={m}
                  className={`flex items-center gap-2.5 p-2.5 rounded-lg border text-xs cursor-pointer ${
                    motivo === m
                      ? 'border-[#ef4444] bg-[#ef4444]/5 font-semibold text-slate-900'
                      : 'border-slate-200 text-slate-700'
                  }`}
                >
                  <input
                    type="radio"
                    name="motivo_devolucao"
                    checked={motivo === m}
                    onChange={() => setMotivo(m)}
                  />
                  <span>{m}</span>
                </label>
              ))}
            </div>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Orientação para Reenvio
            </label>
            <textarea
              rows={3}
              value={comentario}
              onChange={(e) => setComentario(e.target.value)}
              placeholder="Explique objetivamente o que precisa ser corrigido..."
              className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg"
            />
          </div>
        </form>
      </Modal>
    </div>
  );
};

interface LogImutavelViewProps {
  logs: AuditLogEntry[];
}

export const LogImutavelView: React.FC<LogImutavelViewProps> = ({ logs }) => {
  const [busca, setBusca] = useState('');
  const [atorFilter, setAtorFilter] = useState('todos');
  const [acaoFilter, setAcaoFilter] = useState('todas');
  const [entidadeFilter, setEntidadeFilter] = useState('todas');
  const [dataInicio, setDataInicio] = useState('');

  const atores = useMemo(() => Array.from(new Set(logs.map((l) => l.ator))), [logs]);
  const acoes = useMemo(() => Array.from(new Set(logs.map((l) => l.acao))), [logs]);
  const entidades = useMemo(() => Array.from(new Set(logs.map((l) => l.entidade))), [logs]);

  const filtered = useMemo(() => {
    const q = busca.trim().toLowerCase();
    return logs.filter((l) => {
      if (atorFilter !== 'todos' && l.ator !== atorFilter) return false;
      if (acaoFilter !== 'todas' && l.acao !== acaoFilter) return false;
      if (entidadeFilter !== 'todas' && l.entidade !== entidadeFilter) return false;
      if (dataInicio && l.criado_em.slice(0, 10) < dataInicio) return false;
      if (q) {
        const hay = `${l.ator} ${l.acao} ${l.entidade} ${l.entidade_id ?? ''} ${JSON.stringify(
          l.depois ?? ''
        )}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [logs, busca, atorFilter, acaoFilter, entidadeFilter, dataInicio]);

  const formatJsonShort = (val: unknown): string => {
    if (val === null || val === undefined) return '—';
    if (typeof val === 'string') return val;
    try {
      const s = JSON.stringify(val);
      return s.length > 140 ? `${s.slice(0, 140)}…` : s;
    } catch {
      return String(val);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <div className="text-xs text-slate-500">
            Tabela public.audit_log · Trilha imutável de conformidade
          </div>
          <h1 className="text-2xl font-semibold text-slate-900 tracking-tight mt-1">
            LOG Imutável de Auditoria
          </h1>
        </div>
        <div className="flex items-center gap-2 text-xs text-slate-500 font-mono tabular-nums">
          <History className="w-4 h-4 text-[#182332]" />
          {filtered.length} eventos registrados
        </div>
      </div>

      {/* Filters */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-sm grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
        <div className="relative lg:col-span-2">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={busca}
            onChange={(e) => setBusca(e.target.value)}
            placeholder="Buscar no audit_log (ator, ação, entidade, payload)..."
            className="w-full pl-9 pr-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg"
          />
        </div>

        <select
          value={atorFilter}
          onChange={(e) => setAtorFilter(e.target.value)}
          aria-label="Filtrar por Ator"
          className="px-3 py-2 text-xs bg-white border border-slate-200 rounded-lg"
        >
          <option value="todos">Todos os Atores</option>
          {atores.map((u) => (
            <option key={u} value={u}>
              {u}
            </option>
          ))}
        </select>

        <select
          value={entidadeFilter}
          onChange={(e) => setEntidadeFilter(e.target.value)}
          aria-label="Filtrar por Entidade"
          className="px-3 py-2 text-xs bg-white border border-slate-200 rounded-lg"
        >
          <option value="todas">Todas Entidades</option>
          {entidades.map((e) => (
            <option key={e} value={e}>
              {e}
            </option>
          ))}
        </select>

        <div className="flex gap-2">
          <select
            value={acaoFilter}
            onChange={(e) => setAcaoFilter(e.target.value)}
            aria-label="Filtrar por Ação"
            className="flex-1 px-2.5 py-2 text-xs bg-white border border-slate-200 rounded-lg"
          >
            <option value="todas">Todas Ações</option>
            {acoes.map((a) => (
              <option key={a} value={a}>
                {a}
              </option>
            ))}
          </select>
          <input
            type="date"
            value={dataInicio}
            onChange={(e) => setDataInicio(e.target.value)}
            aria-label="Filtrar a partir da data"
            className="px-2 py-2 text-xs font-mono bg-white border border-slate-200 rounded-lg"
          />
        </div>
      </div>

      {/* Audit Table */}
      <div className="bg-white border border-slate-200 rounded-xl shadow-sm overflow-hidden">
        {filtered.length === 0 ? (
          <div className="p-10 text-center text-xs text-slate-500">
            Nenhum evento registrado em audit_log para este projeto ainda.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-medium text-slate-500">
                  <th className="py-3 px-6">Data / Hora</th>
                  <th className="py-3 px-4">Ator</th>
                  <th className="py-3 px-4">Entidade</th>
                  <th className="py-3 px-4">Ação</th>
                  <th className="py-3 px-6">Antes / Depois</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {filtered.map((entry) => (
                  <tr key={entry.id} className="hover:bg-slate-50/60">
                    <td className="py-3.5 px-6 font-mono tabular-nums text-slate-600 whitespace-nowrap">
                      {formatDateTimeBR(entry.criado_em)}
                    </td>
                    <td className="py-3.5 px-4 font-semibold text-slate-900 whitespace-nowrap">
                      {entry.ator}
                    </td>
                    <td className="py-3.5 px-4 text-slate-700 whitespace-nowrap">
                      {entry.entidade}
                      {entry.entidade_id ? (
                        <span className="text-[11px] font-mono text-slate-400 ml-1">
                          ({entry.entidade_id.slice(0, 8)})
                        </span>
                      ) : null}
                    </td>
                    <td className="py-3.5 px-4 font-mono text-[11px] font-semibold text-[#182332] whitespace-nowrap">
                      {entry.acao}
                    </td>
                    <td className="py-3.5 px-6 font-mono text-[11px] text-slate-600">
                      {entry.antes !== null && entry.antes !== undefined
                        ? `${formatJsonShort(entry.antes)} → `
                        : ''}
                      {formatJsonShort(entry.depois)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};
