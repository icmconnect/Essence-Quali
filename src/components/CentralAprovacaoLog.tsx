import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  FileText,
  History,
  Lock,
  RotateCcw,
  Search,
} from 'lucide-react';
import type {
  Area,
  AuditLogEntry,
  EtapaEvidencia,
  Evidencia,
  MotivoDevolucao,
  ProjetoRequisito,
} from '../types/quali';
import { formatDateTimeBR } from '../utils/onaMetrics';
import { Modal } from './ui/ModalAndDrawer';

interface CentralAprovacaoProps {
  evidencias: Evidencia[];
  requisitos: ProjetoRequisito[];
  areas: Area[];
  onAvancarEtapa: (evidenciaId: string, nextEtapa: 'aguardando_consultor' | 'aprovada') => void;
  onDevolverEvidencia: (
    evidenciaId: string,
    motivo: MotivoDevolucao,
    comentario: string
  ) => void;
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
  areas,
  onAvancarEtapa,
  onDevolverEvidencia,
}) => {
  const [tab, setTab] = useState<'fila' | 'aprovadas' | 'devolvidas'>('fila');
  const [devolverModalEv, setDevolverModalEv] = useState<Evidencia | null>(null);
  const [motivo, setMotivo] = useState<MotivoDevolucao>('Foto ilegível');
  const [comentario, setComentario] = useState('');

  const filtered = useMemo(() => {
    if (tab === 'fila') {
      return evidencias.filter(
        (e) => e.etapa === 'aguardando_gestor' || e.etapa === 'aguardando_consultor'
      );
    }
    if (tab === 'aprovadas') return evidencias.filter((e) => e.etapa === 'aprovada');
    return evidencias.filter((e) => e.etapa === 'devolvida');
  }, [evidencias, tab]);

  const handleDevolverSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!devolverModalEv) return;
    onDevolverEvidencia(devolverModalEv.id, motivo, comentario.trim());
    setDevolverModalEv(null);
    setComentario('');
  };

  const etapaLabel = (etapa: EtapaEvidencia) => {
    switch (etapa) {
      case 'aguardando_gestor':
        return '1/3 · Conferência do Gestor';
      case 'aguardando_consultor':
        return '2/3 · Aprovação do Consultor';
      case 'aprovada':
        return '3/3 · Aprovada (Pronta para IAC)';
      case 'devolvida':
        return 'Devolvida para Ajuste';
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <div className="text-xs text-slate-500">
            Fluxo em 3 etapas: Executor envia · Gestor confere · Consultor aprova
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
            const req = requisitos.find((r) => r.id === ev.projeto_requisito_id);
            const area = areas.find((a) => a.id === ev.area_id);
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
                    <span className="text-slate-600">{area?.nome ?? 'Área'}</span>
                    <span className="text-slate-400">·</span>
                    <span className="font-medium text-[#182332]">
                      {etapaLabel(ev.etapa)}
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

                  <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
                    <FileText className="w-4 h-4 text-slate-400 shrink-0" />
                    <span>{ev.titulo}</span>
                  </div>

                  <div className="text-xs text-slate-500">
                    Enviado por {ev.enviado_por} via {ev.enviado_canal} em{' '}
                    <span className="font-mono">{formatDateTimeBR(ev.enviado_em)}</span> · Arquivo:{' '}
                    <span className="font-mono">{ev.arquivo_nome}</span>
                  </div>

                  {ev.motivo_devolucao && (
                    <div className="text-xs text-[#b91c1c] pt-1">
                      Motivo: <strong>{ev.motivo_devolucao}</strong>
                      {ev.comentario_revisao ? ` — ${ev.comentario_revisao}` : ''}
                    </div>
                  )}
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  {(ev.etapa === 'aguardando_gestor' ||
                    ev.etapa === 'aguardando_consultor') && (
                    <button
                      type="button"
                      onClick={() => setDevolverModalEv(ev)}
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[#ef4444]/30 text-[#b91c1c] hover:bg-[#ef4444]/10 text-xs font-medium"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      Devolver
                    </button>
                  )}

                  {ev.etapa === 'aguardando_gestor' && (
                    <button
                      type="button"
                      onClick={() => onAvancarEtapa(ev.id, 'aguardando_consultor')}
                      className="px-4 py-2 rounded-lg bg-[#182332] hover:bg-[#223044] text-white text-xs font-semibold"
                    >
                      Conferir (Gestor)
                    </button>
                  )}

                  {ev.etapa === 'aguardando_consultor' && (
                    <button
                      type="button"
                      onClick={() => onAvancarEtapa(ev.id, 'aprovada')}
                      className="px-4 py-2 rounded-lg bg-[#10b981] hover:bg-[#059669] text-white text-xs font-semibold"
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
        subtitle={devolverModalEv?.titulo}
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
              placeholder="Explique objetivamente o que precisa ser corrigido pela ponta..."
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
  areas: Area[];
}

export const LogImutavelView: React.FC<LogImutavelViewProps> = ({ logs, areas }) => {
  const [busca, setBusca] = useState('');
  const [usuarioFilter, setUsuarioFilter] = useState('todos');
  const [areaFilter, setAreaFilter] = useState('todas');
  const [acaoFilter, setAcaoFilter] = useState('todas');
  const [dataInicio, setDataInicio] = useState('');

  const usuarios = useMemo(
    () => Array.from(new Set(logs.map((l) => l.usuario_nome))),
    [logs]
  );
  const acoes = useMemo(() => Array.from(new Set(logs.map((l) => l.acao))), [logs]);

  const filtered = useMemo(() => {
    const q = busca.trim().toLowerCase();
    return logs.filter((l) => {
      if (usuarioFilter !== 'todos' && l.usuario_nome !== usuarioFilter) return false;
      if (areaFilter !== 'todas' && l.area_nome !== areaFilter) return false;
      if (acaoFilter !== 'todas' && l.acao !== acaoFilter) return false;
      if (dataInicio && l.created_at.slice(0, 10) < dataInicio) return false;
      if (q) {
        const hay = `${l.usuario_nome} ${l.acao} ${l.detalhes} ${l.entidade_codigo ?? ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [logs, busca, usuarioFilter, areaFilter, acaoFilter, dataInicio]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <div className="text-xs text-slate-500">
            Registro append-only de auditoria · Sem alteração ou exclusão retroativa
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
            placeholder="Buscar no histórico (código, detalhe, assessor)..."
            className="w-full pl-9 pr-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg"
          />
        </div>

        <select
          value={usuarioFilter}
          onChange={(e) => setUsuarioFilter(e.target.value)}
          aria-label="Filtrar por Assessor ou Usuário"
          className="px-3 py-2 text-xs bg-white border border-slate-200 rounded-lg"
        >
          <option value="todos">Todos Usuários / Assessores</option>
          {usuarios.map((u) => (
            <option key={u} value={u}>
              {u}
            </option>
          ))}
        </select>

        <select
          value={areaFilter}
          onChange={(e) => setAreaFilter(e.target.value)}
          aria-label="Filtrar por Área"
          className="px-3 py-2 text-xs bg-white border border-slate-200 rounded-lg"
        >
          <option value="todas">Todas as Áreas</option>
          {areas.map((a) => (
            <option key={a.id} value={a.nome}>
              {a.nome}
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
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-medium text-slate-500">
                <th className="py-3 px-6">Data / Hora</th>
                <th className="py-3 px-4">Usuário / Canal</th>
                <th className="py-3 px-4">Área</th>
                <th className="py-3 px-4">Ação</th>
                <th className="py-3 px-6">Alteração Registrada</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {filtered.map((entry) => (
                <tr key={entry.id} className="hover:bg-slate-50/60">
                  <td className="py-3.5 px-6 font-mono tabular-nums text-slate-600 whitespace-nowrap">
                    {formatDateTimeBR(entry.created_at)}
                  </td>
                  <td className="py-3.5 px-4 whitespace-nowrap">
                    <div className="font-semibold text-slate-900">{entry.usuario_nome}</div>
                    <div className="text-[11px] text-slate-500">
                      {entry.usuario_papel} · Canal {entry.canal}
                    </div>
                  </td>
                  <td className="py-3.5 px-4 text-slate-700">{entry.area_nome}</td>
                  <td className="py-3.5 px-4 font-mono text-[11px] font-semibold text-[#182332] whitespace-nowrap">
                    {entry.acao}
                    {entry.entidade_codigo ? ` (${entry.entidade_codigo})` : ''}
                  </td>
                  <td className="py-3.5 px-6 text-slate-700">
                    <div>{entry.detalhes}</div>
                    {(entry.antes || entry.depois) && (
                      <div className="text-[11px] font-mono text-slate-500 mt-0.5">
                        {entry.antes ?? '—'} → {entry.depois ?? '—'}
                      </div>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
