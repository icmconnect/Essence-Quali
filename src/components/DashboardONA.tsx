import React, { useState } from 'react';
import { motion } from 'motion/react';
import {
  AlertTriangle,
  ArrowUpRight,
  CheckCircle2,
  Clock,
  ShieldAlert,
  SlidersHorizontal,
} from 'lucide-react';
import type {
  Cliente,
  Evidencia,
  Framework,
  FrameworkParametros,
  Pendencia,
  Projeto,
  Requisito,
  Setor,
  Unidade,
  VwProntidaoNivel,
  VwProntidaoSecao,
} from '../types/quali';
import {
  computeGargalos,
  computeNivelMetrics,
  computeSecaoMetrics,
  formatDateBR,
  getSituacaoMeta,
  normalizeParametros,
} from '../utils/onaMetrics';
import { IacEvolutionChart, SecaoRadarChart } from './charts/OnaAnalyticsCharts';
import { Modal } from './ui/ModalAndDrawer';
import {
  AnimatedCounter,
  GoldAchievementSeal,
  RadialGauge,
  ShimmerProgressBar,
} from './ui/MotionPrimitives';

interface DashboardONAProps {
  cliente: Cliente | null;
  unidade: Unidade | null;
  projeto: Projeto;
  framework: Framework | null;
  requisitos: Requisito[];
  pendencias: Pendencia[];
  evidencias: Evidencia[];
  setores: Setor[];
  vwNivel: VwProntidaoNivel[];
  vwSecao: VwProntidaoSecao[];
  onSaveParametros: (next: FrameworkParametros) => Promise<void>;
  onOpenRequisito: (reqId: string) => void;
  onNavigateMatrizSecao: (secaoLabel: string) => void;
  onNavigateAprovacoes: () => void;
}

const containerVariants = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: {
      staggerChildren: 0.06,
    },
  },
};

const itemVariants = {
  hidden: { opacity: 0, y: 12 },
  visible: {
    opacity: 1,
    y: 0,
    transition: { duration: 0.35, ease: [0.16, 1, 0.3, 1] as const },
  },
};

export const DashboardONA: React.FC<DashboardONAProps> = ({
  cliente,
  unidade,
  projeto,
  framework,
  requisitos,
  pendencias,
  evidencias,
  setores,
  vwNivel,
  vwSecao,
  onSaveParametros,
  onOpenRequisito,
  onNavigateMatrizSecao,
  onNavigateAprovacoes,
}) => {
  const parametros = normalizeParametros(framework?.parametros);
  const [paramModalOpen, setParamModalOpen] = useState(false);
  const [draftParams, setDraftParams] = useState<FrameworkParametros>(parametros);
  const [savingParams, setSavingParams] = useState(false);

  const nivelMetrics = computeNivelMetrics(requisitos, parametros, vwNivel);
  const secaoMetrics = computeSecaoMetrics(requisitos, vwSecao);
  const gargalos = computeGargalos(pendencias, evidencias);

  const targetMetric =
    nivelMetrics.find((n) => n.nivel === projeto.nivel_alvo) ?? nivelMetrics[2];

  const todayStr = new Date().toISOString().slice(0, 10);

  const corePendentes = requisitos
    .filter((r) => r.aplicavel && r.core && r.situacao !== 'atende')
    .map((r) => {
      const reqPends = pendencias.filter(
        (p) =>
          p.requisito_id === r.id &&
          p.status !== 'concluida' &&
          p.status !== 'cancelada'
      );
      const nextPrazo =
        reqPends
          .map((p) => p.prazo)
          .filter((d): d is string => Boolean(d))
          .sort()[0] ?? null;
      const atrasado = Boolean(nextPrazo && nextPrazo < todayStr);
      return { req: r, nextPrazo, atrasado, openPendCount: reqPends.length };
    })
    .sort((a, b) => {
      if (a.atrasado && !b.atrasado) return -1;
      if (!a.atrasado && b.atrasado) return 1;
      return a.req.nivel - b.req.nivel;
    });

  const openParamModal = () => {
    setDraftParams(parametros);
    setParamModalOpen(true);
  };

  const handleSaveParams = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingParams(true);
    try {
      await onSaveParametros(draftParams);
      setParamModalOpen(false);
    } finally {
      setSavingParams(false);
    }
  };

  return (
    <div className="space-y-8">
      {/* Header Row */}
      <motion.div
        initial={{ opacity: 0, y: -8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
        className="flex flex-col sm:flex-row sm:items-end justify-between gap-4"
      >
        <div>
          <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
            <span>{cliente?.nome ?? 'Cliente'}</span>
            <span aria-hidden="true">·</span>
            <span>{unidade?.nome ?? 'Unidade'}</span>
            <span aria-hidden="true">·</span>
            <span>
              {framework ? `${framework.nome} (${framework.versao})` : 'Framework'}
            </span>
            {projeto.data_alvo && (
              <>
                <span aria-hidden="true">·</span>
                <span>Data alvo: {formatDateBR(projeto.data_alvo)}</span>
              </>
            )}
          </div>
          <h1 className="text-2xl font-semibold text-slate-900 tracking-tight mt-1 [text-wrap:balance]">
            {projeto.titulo} — Prontidão ONA
          </h1>
        </div>

        <button
          type="button"
          onClick={openParamModal}
          className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-medium text-slate-700 transition-all hover:shadow-sm whitespace-nowrap shrink-0 self-start sm:self-auto"
        >
          <SlidersHorizontal className="w-3.5 h-3.5 text-[#c7a23a]" />
          Parâmetros de Corte ({framework?.nome ?? 'ONA'})
        </button>
      </motion.div>

      {/* 4 KPI Cards with Radial Gauges, Animated Counters & Hover Lift */}
      <motion.section
        variants={containerVariants}
        initial="hidden"
        animate="visible"
        aria-label="Indicadores de Prontidão por Nível e Gargalos"
        className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4"
      >
        {nivelMetrics.map((m) => (
          <motion.div
            key={m.nivel}
            variants={itemVariants}
            className={`bg-white rounded-xl p-5 shadow-sm hover:-translate-y-1 hover:shadow-xl transition-all duration-200 flex flex-col justify-between border ${
              m.atingiuCorte
                ? 'border-[#c7a23a]/55 ring-1 ring-[#c7a23a]/20'
                : 'border-slate-200'
            }`}
          >
            <div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-slate-500">
                  {m.label} · {m.pilar}
                </span>
                {m.atingiuCorte ? (
                  <GoldAchievementSeal label="Meta Atingida" />
                ) : (
                  <span className="inline-flex items-center gap-1 text-xs font-medium text-[#b45309]">
                    <Clock className="w-3.5 h-3.5" />
                    Em preparo
                  </span>
                )}
              </div>

              <div className="mt-4 flex items-center justify-between gap-4">
                <RadialGauge
                  percentage={m.pctTotal}
                  corePercentage={m.pctCore}
                  achieved={m.atingiuCorte}
                  label={m.label}
                />

                <div className="flex-1 min-w-0 space-y-2 text-right">
                  <div>
                    <div className="text-[11px] text-slate-500">
                      Geral (Corte {m.corteTotal}%)
                    </div>
                    <div className="text-sm font-semibold font-mono tabular-nums text-slate-900">
                      {m.totalAtende}/{m.totalAtivos} itens
                    </div>
                  </div>
                  <div>
                    <div className="text-[11px] text-[#9a7b22] font-medium">
                      CORE (Corte {m.corteCore}%)
                    </div>
                    <div className="text-sm font-semibold font-mono tabular-nums text-[#182332]">
                      <AnimatedCounter value={m.pctCore} /> ({m.coreAtende}/{m.coreAtivos})
                    </div>
                  </div>
                </div>
              </div>
            </div>

            <div className="mt-4 pt-3 border-t border-slate-100">
              <ShimmerProgressBar
                percentage={m.pctTotal}
                color={m.atingiuCorte ? '#10b981' : '#c7a23a'}
                heightClass="h-1.5"
              />
            </div>
          </motion.div>
        ))}

        {/* Card 4: Gargalos */}
        <motion.div
          variants={itemVariants}
          className="bg-white border border-slate-200 rounded-xl p-5 shadow-sm hover:-translate-y-1 hover:shadow-xl transition-all duration-200 flex flex-col justify-between"
        >
          <div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-slate-500">Visão de Gargalos</span>
              <ShieldAlert className="w-4 h-4 text-[#ef4444]" />
            </div>

            <div className="mt-4 space-y-3">
              <div className="flex items-center justify-between text-xs">
                <span className="text-slate-600">Pendências atrasadas</span>
                <AnimatedCounter
                  value={gargalos.atrasadas}
                  suffix=""
                  className="text-base font-bold text-[#b91c1c]"
                />
              </div>
              <div className="flex items-center justify-between text-xs">
                <span className="text-slate-600">Evidências devolvidas</span>
                <AnimatedCounter
                  value={gargalos.devolvidas}
                  suffix=""
                  className="text-base font-bold text-[#b45309]"
                />
              </div>
              <div className="flex items-center justify-between text-xs">
                <span className="text-slate-600">Aguardando aprovação</span>
                <AnimatedCounter
                  value={gargalos.aguardandoAprovacao}
                  suffix=""
                  className="text-base font-bold text-[#182332]"
                />
              </div>
            </div>
          </div>

          <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between">
            <span className="text-[11px] text-slate-500 tabular-nums">
              {gargalos.aguardandoPendente} pend. · {gargalos.aguardandoRevisao} em revisão
            </span>
            <button
              type="button"
              onClick={onNavigateAprovacoes}
              className="text-xs font-semibold text-[#182332] hover:text-[#c7a23a] inline-flex items-center gap-1 transition-colors"
            >
              Tratar fila
              <ArrowUpRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </motion.div>
      </motion.section>

      {/* Interactive Analytics Charts Row */}
      <motion.section
        initial={{ opacity: 0, y: 14 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.45, delay: 0.15, ease: [0.16, 1, 0.3, 1] }}
        aria-label="Análise Gráfica de Evolução e Seções"
        className="grid grid-cols-1 lg:grid-cols-12 gap-4"
      >
        <div className="lg:col-span-7">
          <IacEvolutionChart
            currentTotalPct={targetMetric.pctTotal}
            currentCorePct={targetMetric.pctCore}
            targetPct={targetMetric.corteTotal}
            visitLabel={formatDateBR(projeto.data_alvo)}
          />
        </div>
        <div className="lg:col-span-5">
          <SecaoRadarChart secoes={secaoMetrics} metaPct={targetMetric.corteTotal} />
        </div>
      </motion.section>

      {/* Progresso por Seção */}
      <section aria-label="Progresso por Seção ONA">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900">Progresso por Seção</h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Comparativo de conformidade e itens CORE pendentes por seção do projeto
            </p>
          </div>
        </div>

        <motion.div
          variants={containerVariants}
          initial="hidden"
          animate="visible"
          className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4"
        >
          {secaoMetrics.map((sec) => (
            <motion.button
              key={sec.secao}
              variants={itemVariants}
              type="button"
              onClick={() => onNavigateMatrizSecao(sec.secao)}
              className="text-left bg-white border border-slate-200 hover:border-[#c7a23a]/60 rounded-xl p-5 shadow-sm hover:-translate-y-1 hover:shadow-xl transition-all duration-200 group"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="text-xs font-semibold text-slate-500">Seção {sec.codigo}</div>
                <ArrowUpRight className="w-4 h-4 text-slate-300 group-hover:text-[#c7a23a] transition-colors shrink-0" />
              </div>
              <div className="text-sm font-semibold text-slate-900 mt-1 truncate">
                {sec.nome}
              </div>

              <div className="mt-4 flex items-baseline justify-between">
                <AnimatedCounter
                  value={sec.pctConforme}
                  className="text-2xl font-semibold text-slate-900"
                />
                <span className="text-xs text-slate-500 tabular-nums">
                  {sec.atende}/{sec.totalAtivos} conformes
                </span>
              </div>

              <div className="mt-2.5">
                <ShimmerProgressBar
                  percentage={sec.pctConforme}
                  color={sec.pctConforme >= targetMetric.corteTotal ? '#10b981' : '#182332'}
                  heightClass="h-1.5"
                />
              </div>

              <div className="mt-3 pt-3 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500 tabular-nums">
                <span>Parcial/Não atende: {sec.parcial + sec.naoAtende}</span>
                <span
                  className={
                    sec.corePendentes > 0
                      ? 'text-[#b91c1c] font-semibold'
                      : 'text-[#047857] font-medium'
                  }
                >
                  {sec.corePendentes > 0 ? `${sec.corePendentes} CORE` : 'CORE OK'}
                </span>
              </div>
            </motion.button>
          ))}
        </motion.div>
      </section>

      {/* Radar de Requisitos CORE Pendentes */}
      <motion.section
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4, delay: 0.22 }}
        aria-label="Radar de Requisitos CORE Pendentes"
        className="bg-white border border-[#c7a23a]/40 rounded-xl shadow-sm overflow-hidden"
      >
        <div className="px-6 py-4 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2 bg-gradient-to-r from-[#c7a23a]/[0.06] to-transparent">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Radar de Requisitos CORE Pendentes
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Itens eliminatórios obrigatórios para homologação · {unidade?.nome ?? 'Unidade'}
            </p>
          </div>
          <span className="text-xs font-mono tabular-nums font-semibold text-[#8f6f17]">
            {corePendentes.length} itens prioritários
          </span>
        </div>

        {corePendentes.length === 0 ? (
          <div className="p-10 text-center">
            <CheckCircle2 className="w-8 h-8 text-[#10b981] mx-auto mb-2" />
            <div className="text-sm font-semibold text-slate-900">
              Todos os requisitos CORE aplicáveis estão conformes
            </div>
            <p className="text-xs text-slate-500 mt-1">
              A unidade atingiu 100% de atendimento nos critérios eliminatórios CORE avaliados.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-medium text-slate-500">
                  <th className="py-3 px-6">Código</th>
                  <th className="py-3 px-4">Requisito (Linguagem Humana)</th>
                  <th className="py-3 px-4">Setor</th>
                  <th className="py-3 px-4">Situação</th>
                  <th className="py-3 px-4">Prazo (Pendência)</th>
                  <th className="py-3 px-6 text-right">Ação</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {corePendentes.slice(0, 40).map(({ req, nextPrazo, atrasado, openPendCount }) => {
                  const setor = setores.find((s) => s.id === req.setor_id);
                  const sit = getSituacaoMeta(req.situacao, req.aplicavel);
                  return (
                    <tr key={req.id} className="hover:bg-slate-50/80 transition-colors">
                      <td className="py-3.5 px-6 font-mono tabular-nums font-semibold text-slate-900 whitespace-nowrap">
                        {req.codigo} · N{req.nivel}
                      </td>
                      <td className="py-3.5 px-4 max-w-md">
                        <div className="font-medium text-slate-900 leading-snug">
                          {req.titulo_humano}
                        </div>
                        <div className="text-[11px] text-slate-500 mt-0.5 truncate">
                          {req.secao}
                        </div>
                      </td>
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <div className="text-slate-700 font-medium">
                          {setor ? setor.nome : 'Sem setor vinculado'}
                        </div>
                        {openPendCount > 0 && (
                          <div className="text-[11px] text-[#b45309]">
                            {openPendCount} {openPendCount === 1 ? 'pendência aberta' : 'pendências abertas'}
                          </div>
                        )}
                      </td>
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <span className={`font-medium ${sit.textClass}`}>{sit.label}</span>
                      </td>
                      <td className="py-3.5 px-4 font-mono tabular-nums whitespace-nowrap">
                        {nextPrazo ? (
                          <span
                            className={
                              atrasado
                                ? 'text-[#b91c1c] font-semibold inline-flex items-center gap-1'
                                : 'text-slate-600'
                            }
                          >
                            {atrasado && <AlertTriangle className="w-3.5 h-3.5" />}
                            {formatDateBR(nextPrazo)}
                          </span>
                        ) : (
                          <span className="text-slate-400">—</span>
                        )}
                      </td>
                      <td className="py-3.5 px-6 text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => onOpenRequisito(req.id)}
                          className="px-3 py-1.5 rounded-lg bg-[#182332] hover:bg-[#223044] text-white text-xs font-medium transition-colors"
                        >
                          Avaliar / Resolver
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </motion.section>

      {/* Modal: Editar Parâmetros de Corte Dinâmicos (frameworks.parametros) */}
      <Modal
        open={paramModalOpen}
        onClose={() => setParamModalOpen(false)}
        title="Parâmetros de Corte (frameworks.parametros)"
        subtitle="Percentuais dinâmicos gravados no Supabase e aplicados aos cálculos de Nível 1, 2 e 3"
        maxWidthClass="max-w-lg"
        footer={
          <>
            <button
              type="button"
              onClick={() => setParamModalOpen(false)}
              className="px-4 py-2 rounded-lg border border-slate-200 bg-white text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              Cancelar
            </button>
            <button
              type="submit"
              form="form-parametros-ona"
              disabled={savingParams}
              className="px-4 py-2 rounded-lg bg-[#c7a23a] hover:bg-[#b08d2b] text-[#182332] text-xs font-semibold disabled:opacity-50"
            >
              {savingParams ? 'Salvando...' : 'Salvar Parâmetros'}
            </button>
          </>
        }
      >
        <form id="form-parametros-ona" onSubmit={handleSaveParams} className="space-y-4">
          {[
            {
              title: 'Nível 1 — Acreditado (Eficácia)',
              totalKey: 'corte_n1_total' as const,
              coreKey: 'corte_n1_core' as const,
            },
            {
              title: 'Nível 2 — Acreditado Pleno (Eficiência)',
              totalKey: 'corte_n2_total' as const,
              coreKey: 'corte_n2_core' as const,
            },
            {
              title: 'Nível 3 — Acreditado com Excelência (Efetividade)',
              totalKey: 'corte_n3_total' as const,
              coreKey: 'corte_n3_core' as const,
            },
          ].map((row) => (
            <div key={row.totalKey} className="p-4 rounded-lg border border-slate-200 bg-slate-50/50">
              <div className="text-xs font-semibold text-slate-900 mb-3">{row.title}</div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs text-slate-600 mb-1">Corte Geral (%)</label>
                  <input
                    type="number"
                    min={0}
                    max={100}
                    value={Number(draftParams[row.totalKey] ?? 80)}
                    onChange={(e) =>
                      setDraftParams((p) => ({
                        ...p,
                        [row.totalKey]: Math.min(100, Math.max(0, Number(e.target.value))),
                      }))
                    }
                    className="w-full px-3 py-2 text-sm font-mono tabular-nums bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#c7a23a]/40"
                  />
                </div>
                <div>
                  <label className="block text-xs text-slate-600 mb-1">Corte CORE (%)</label>
                  <input
                    type="number"
                    min={0}
                    max={100}
                    value={Number(draftParams[row.coreKey] ?? 100)}
                    onChange={(e) =>
                      setDraftParams((p) => ({
                        ...p,
                        [row.coreKey]: Math.min(100, Math.max(0, Number(e.target.value))),
                      }))
                    }
                    className="w-full px-3 py-2 text-sm font-mono tabular-nums bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#c7a23a]/40"
                  />
                </div>
              </div>
            </div>
          ))}
        </form>
      </Modal>
    </div>
  );
};
