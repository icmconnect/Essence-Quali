import React, { useMemo, useState } from 'react';
import { CheckCircle2, FileCheck2, FileText, ShieldCheck } from 'lucide-react';
import type { Area, Evidencia, Projeto, ProjetoRequisito, Unidade } from '../types/quali';
import { formatDateBR, formatDateTimeBR } from '../utils/onaMetrics';

interface ModoAvaliadorIACProps {
  unidade: Unidade;
  projeto: Projeto;
  requisitos: ProjetoRequisito[];
  evidencias: Evidencia[];
  areas: Area[];
}

export const ModoAvaliadorIAC: React.FC<ModoAvaliadorIACProps> = ({
  unidade,
  projeto,
  requisitos,
  evidencias,
  areas,
}) => {
  const [secaoSelecionada, setSecaoSelecionada] = useState<string>('todas');
  const [reqAtivoId, setReqAtivoId] = useState<string | null>(null);

  // Only approved evidences are shown to the ONA IAC Evaluator
  const aprovadas = useMemo(
    () => evidencias.filter((e) => e.etapa === 'aprovada'),
    [evidencias]
  );

  const requisitosProntos = useMemo(() => {
    return requisitos.filter((r) => {
      if (secaoSelecionada !== 'todas' && r.secao_codigo !== secaoSelecionada) return false;
      const hasApproved = aprovadas.some((e) => e.projeto_requisito_id === r.id);
      return r.situacao === 'atende' || hasApproved;
    });
  }, [requisitos, aprovadas, secaoSelecionada]);

  const reqSelecionado =
    requisitosProntos.find((r) => r.id === reqAtivoId) ?? requisitosProntos[0] ?? null;

  const evsDoReq = reqSelecionado
    ? aprovadas.filter((e) => e.projeto_requisito_id === reqSelecionado.id)
    : [];

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6 sm:py-8 space-y-6">
      {/* Clean Presentation Banner */}
      <div className="bg-[#182332] text-white rounded-2xl p-6 sm:p-8 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-xs font-medium text-[#c7a23a]">
            <ShieldCheck className="w-4 h-4" />
            <span>Apresentação Oficial · Visita IAC ({formatDateBR(projeto.data_visita_iac)})</span>
          </div>
          <h1 className="text-2xl font-semibold tracking-tight mt-1.5">
            {unidade.cliente_nome} — {unidade.nome}
          </h1>
          <p className="text-xs sm:text-sm text-slate-300 mt-1">
            Exibindo exclusivamente requisitos conformes e evidências homologadas para avaliação ONA OPSS 2026–2029.
          </p>
        </div>

        <div className="flex items-center gap-6 shrink-0 border-t md:border-t-0 md:border-l border-white/15 pt-4 md:pt-0 md:pl-6">
          <div>
            <div className="text-2xl font-semibold font-mono tabular-nums text-[#c7a23a]">
              {requisitosProntos.length}
            </div>
            <div className="text-xs text-slate-300">Requisitos Prontos</div>
          </div>
          <div>
            <div className="text-2xl font-semibold font-mono tabular-nums text-white">
              {aprovadas.length}
            </div>
            <div className="text-xs text-slate-300">Evidências Homologadas</div>
          </div>
        </div>
      </div>

      {/* Section Filter */}
      <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-lg w-fit">
        {[
          { id: 'todas', label: 'Todas Seções' },
          { id: '1', label: '1. Gestão Organizacional' },
          { id: '2', label: '2. Atenção ao Paciente' },
          { id: '3', label: '3. Diagnóstico e Terapêutica' },
          { id: '4', label: '4. Gestão de Apoio' },
        ].map((sec) => (
          <button
            key={sec.id}
            type="button"
            onClick={() => {
              setSecaoSelecionada(sec.id);
              setReqAtivoId(null);
            }}
            className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
              secaoSelecionada === sec.id
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            {sec.label}
          </button>
        ))}
      </div>

      {/* Split Presentation View */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left List */}
        <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl shadow-sm divide-y divide-slate-100 max-h-[640px] overflow-y-auto">
          {requisitosProntos.length === 0 ? (
            <div className="p-8 text-center text-xs text-slate-500">
              Nenhum requisito homologado nesta seção ainda.
            </div>
          ) : (
            requisitosProntos.map((r) => {
              const active = reqSelecionado?.id === r.id;
              const evCount = aprovadas.filter((e) => e.projeto_requisito_id === r.id).length;
              return (
                <button
                  key={r.id}
                  type="button"
                  onClick={() => setReqAtivoId(r.id)}
                  className={`w-full text-left p-4 transition-colors ${
                    active ? 'bg-[#182332] text-white' : 'hover:bg-slate-50'
                  }`}
                >
                  <div className="flex items-center justify-between text-xs">
                    <span className={`font-mono font-semibold ${active ? 'text-[#c7a23a]' : 'text-slate-900'}`}>
                      {r.codigo} · Nível {r.nivel} {r.is_core ? '· CORE' : ''}
                    </span>
                    <span className={`font-mono tabular-nums ${active ? 'text-slate-300' : 'text-slate-500'}`}>
                      {evCount} {evCount === 1 ? 'evidência' : 'evidências'}
                    </span>
                  </div>
                  <div className={`text-sm font-medium mt-1 leading-snug ${active ? 'text-white' : 'text-slate-800'}`}>
                    {r.titulo_humano}
                  </div>
                </button>
              );
            })
          )}
        </div>

        {/* Right Showcase Panel */}
        <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-6 sm:p-8 shadow-sm">
          {!reqSelecionado ? (
            <div className="py-16 text-center text-sm text-slate-500">
              Selecione um requisito à esquerda para apresentar as evidências aprovadas ao avaliador.
            </div>
          ) : (
            <div className="space-y-6">
              <div className="pb-5 border-b border-slate-200">
                <div className="flex items-center justify-between gap-3 text-xs">
                  <span className="font-mono font-semibold text-slate-700">
                    {reqSelecionado.codigo} · Seção {reqSelecionado.secao_codigo} ({reqSelecionado.secao_nome})
                  </span>
                  <span className="inline-flex items-center gap-1 font-semibold text-[#047857]">
                    <CheckCircle2 className="w-4 h-4" />
                    Conforme · Homologado
                  </span>
                </div>
                <h2 className="text-xl font-semibold text-slate-900 mt-2 leading-snug">
                  {reqSelecionado.titulo_humano}
                </h2>
                {reqSelecionado.descricao_normativa && (
                  <p className="text-sm text-slate-600 mt-2 leading-relaxed">
                    {reqSelecionado.descricao_normativa}
                  </p>
                )}
                <div className="mt-3 text-xs text-slate-500">
                  Área responsável:{' '}
                  <strong className="text-slate-800">
                    {areas.find((a) => a.id === reqSelecionado.area_id)?.nome ?? 'Unidade'}
                  </strong>
                  {' · '}
                  {reqSelecionado.escopo === 'rede'
                    ? `Diretriz Corporativa · ${unidade.cliente_nome}`
                    : `Execução Local · ${unidade.nome}`}
                </div>
              </div>

              <div>
                <div className="flex items-center gap-2 text-xs font-semibold text-slate-800 mb-3">
                  <FileCheck2 className="w-4 h-4 text-[#c7a23a]" />
                  <span>Evidências Aprovadas Disponíveis ({evsDoReq.length})</span>
                </div>

                {evsDoReq.length === 0 ? (
                  <div className="p-6 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-500">
                    Requisito validado como conforme pela consultoria Essence; anexo documental físico disponível na pasta da área.
                  </div>
                ) : (
                  <div className="space-y-3">
                    {evsDoReq.map((ev) => (
                      <div
                        key={ev.id}
                        className="p-4 rounded-xl border border-slate-200 bg-slate-50/50 space-y-2"
                      >
                        <div className="flex items-start justify-between gap-3">
                          <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
                            <FileText className="w-4 h-4 text-[#182332] shrink-0" />
                            <span>{ev.titulo}</span>
                          </div>
                          <span className="text-xs font-mono text-slate-500 shrink-0">
                            {ev.arquivo_nome}
                          </span>
                        </div>
                        {ev.observacao && (
                          <p className="text-xs text-slate-600">{ev.observacao}</p>
                        )}
                        <div className="text-[11px] text-slate-500">
                          Aprovado por {ev.aprovado_por ?? 'Consultor ONA'} · Enviado em{' '}
                          <span className="font-mono">{formatDateTimeBR(ev.enviado_em)}</span>
                        </div>
                        {ev.arquivo_url && ev.arquivo_tipo.startsWith('image/') && (
                          <img
                            src={ev.arquivo_url}
                            alt={ev.titulo}
                            className="mt-2 max-h-64 rounded-lg border border-slate-200 object-contain bg-white"
                          />
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
