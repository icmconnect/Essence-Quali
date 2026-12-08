import React, { useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  ExternalLink,
  FileCheck2,
  FileText,
  ShieldCheck,
} from 'lucide-react';
import { getEvidenciaSignedUrl } from '../services/qualiService';
import type {
  Cliente,
  Evidencia,
  Projeto,
  Requisito,
  Setor,
  Unidade,
} from '../types/quali';
import { formatDateBR, formatDateTimeBR } from '../utils/onaMetrics';

interface ModoAvaliadorIACProps {
  cliente: Cliente | null;
  unidade: Unidade | null;
  projeto: Projeto;
  requisitos: Requisito[];
  evidencias: Evidencia[];
  setores: Setor[];
}

export const ModoAvaliadorIAC: React.FC<ModoAvaliadorIACProps> = ({
  cliente,
  unidade,
  projeto,
  requisitos,
  evidencias,
  setores,
}) => {
  const [secaoSelecionada, setSecaoSelecionada] = useState<string>('todas');
  const [reqAtivoId, setReqAtivoId] = useState<string | null>(null);
  const [signedUrls, setSignedUrls] = useState<Record<string, string>>({});

  // Only approved evidences are shown to the IAC Evaluator
  const aprovadas = useMemo(
    () => evidencias.filter((e) => e.status === 'aprovada'),
    [evidencias]
  );

  const distinctSecoes = useMemo(() => {
    return Array.from(new Set(requisitos.map((r) => r.secao)))
      .filter(Boolean)
      .sort((a, b) => a.localeCompare(b, 'pt-BR', { numeric: true }));
  }, [requisitos]);

  const requisitosProntos = useMemo(() => {
    return requisitos.filter((r) => {
      if (!r.aplicavel) return false;
      if (secaoSelecionada !== 'todas' && r.secao !== secaoSelecionada) return false;
      const hasApproved = aprovadas.some((e) => e.requisito_id === r.id);
      return r.situacao === 'atende' || hasApproved;
    });
  }, [requisitos, aprovadas, secaoSelecionada]);

  const reqSelecionado =
    requisitosProntos.find((r) => r.id === reqAtivoId) ?? requisitosProntos[0] ?? null;

  const evsDoReq = useMemo(
    () =>
      reqSelecionado
        ? aprovadas.filter((e) => e.requisito_id === reqSelecionado.id)
        : [],
    [reqSelecionado, aprovadas]
  );

  useEffect(() => {
    let active = true;
    async function loadUrls() {
      for (const ev of evsDoReq) {
        if (!signedUrls[ev.id] && ev.storage_path) {
          const url = await getEvidenciaSignedUrl(ev.storage_path);
          if (url && active) {
            setSignedUrls((prev) => ({ ...prev, [ev.id]: url }));
          }
        }
      }
    }
    loadUrls();
    return () => {
      active = false;
    };
  }, [evsDoReq, signedUrls]);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6 sm:py-8 space-y-6">
      {/* Clean Presentation Banner */}
      <div className="bg-[#182332] text-white rounded-2xl p-6 sm:p-8 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-xs font-medium text-[#c7a23a]">
            <ShieldCheck className="w-4 h-4" />
            <span>
              Apresentação Oficial · Visita IAC{' '}
              {projeto.data_alvo ? `(${formatDateBR(projeto.data_alvo)})` : ''}
            </span>
          </div>
          <h1 className="text-2xl font-semibold tracking-tight mt-1.5">
            {cliente?.nome ?? 'Cliente'} — {unidade?.nome ?? 'Unidade'}
          </h1>
          <p className="text-xs sm:text-sm text-slate-300 mt-1">
            Exibindo exclusivamente requisitos conformes e evidências aprovadas ({projeto.titulo}).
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
            <div className="text-xs text-slate-300">Evidências Aprovadas</div>
          </div>
        </div>
      </div>

      {/* Section Filter */}
      <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-lg w-fit">
        <button
          type="button"
          onClick={() => {
            setSecaoSelecionada('todas');
            setReqAtivoId(null);
          }}
          className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
            secaoSelecionada === 'todas'
              ? 'bg-white text-slate-900 shadow-sm'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          Todas Seções
        </button>
        {distinctSecoes.map((sec) => (
          <button
            key={sec}
            type="button"
            onClick={() => {
              setSecaoSelecionada(sec);
              setReqAtivoId(null);
            }}
            className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
              secaoSelecionada === sec
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            {sec}
          </button>
        ))}
      </div>

      {/* Split Presentation View */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left List */}
        <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl shadow-sm divide-y divide-slate-100 max-h-[640px] overflow-y-auto">
          {requisitosProntos.length === 0 ? (
            <div className="p-8 text-center text-xs text-slate-500">
              Nenhum requisito conforme ou evidência aprovada nesta seção ainda.
            </div>
          ) : (
            requisitosProntos.map((r) => {
              const active = reqSelecionado?.id === r.id;
              const evCount = aprovadas.filter((e) => e.requisito_id === r.id).length;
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
                    <span
                      className={`font-mono font-semibold ${
                        active ? 'text-[#c7a23a]' : 'text-slate-900'
                      }`}
                    >
                      {r.codigo} · Nível {r.nivel} {r.core ? '· CORE' : ''}
                    </span>
                    <span
                      className={`font-mono tabular-nums ${
                        active ? 'text-slate-300' : 'text-slate-500'
                      }`}
                    >
                      {evCount} {evCount === 1 ? 'evidência' : 'evidências'}
                    </span>
                  </div>
                  <div
                    className={`text-sm font-medium mt-1 leading-snug ${
                      active ? 'text-white' : 'text-slate-800'
                    }`}
                  >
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
                    {reqSelecionado.codigo} · {reqSelecionado.secao}
                  </span>
                  <span className="inline-flex items-center gap-1 font-semibold text-[#047857]">
                    <CheckCircle2 className="w-4 h-4" />
                    Conforme · Homologado
                  </span>
                </div>
                <h2 className="text-xl font-semibold text-slate-900 mt-2 leading-snug">
                  {reqSelecionado.titulo_humano}
                </h2>
                {reqSelecionado.orientacao_evidencia && (
                  <p className="text-sm text-slate-600 mt-2 leading-relaxed">
                    {reqSelecionado.orientacao_evidencia}
                  </p>
                )}
                <div className="mt-3 text-xs text-slate-500">
                  Setor responsável:{' '}
                  <strong className="text-slate-800">
                    {setores.find((s) => s.id === reqSelecionado.setor_id)?.nome ??
                      unidade?.nome ??
                      'Unidade'}
                  </strong>
                </div>
              </div>

              <div>
                <div className="flex items-center gap-2 text-xs font-semibold text-slate-800 mb-3">
                  <FileCheck2 className="w-4 h-4 text-[#c7a23a]" />
                  <span>Evidências Aprovadas Disponíveis ({evsDoReq.length})</span>
                </div>

                {evsDoReq.length === 0 ? (
                  <div className="p-6 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-500">
                    Requisito validado como conforme; nenhuma evidência digital anexada ainda.
                  </div>
                ) : (
                  <div className="space-y-3">
                    {evsDoReq.map((ev) => {
                      const fileName = ev.storage_path.split('/').pop() ?? ev.storage_path;
                      const url = signedUrls[ev.id];
                      const isImg = (ev.mime ?? '').startsWith('image/');
                      return (
                        <div
                          key={ev.id}
                          className="p-4 rounded-xl border border-slate-200 bg-slate-50/50 space-y-2"
                        >
                          <div className="flex items-start justify-between gap-3">
                            <div className="flex items-center gap-2 text-sm font-semibold text-slate-900 min-w-0">
                              <FileText className="w-4 h-4 text-[#182332] shrink-0" />
                              <span className="truncate">{fileName}</span>
                            </div>
                            {url && (
                              <a
                                href={url}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1 text-xs font-medium text-[#182332] hover:text-[#9a7b22] shrink-0"
                              >
                                Abrir arquivo
                                <ExternalLink className="w-3.5 h-3.5" />
                              </a>
                            )}
                          </div>
                          <div className="text-[11px] text-slate-500">
                            Aprovado por {ev.revisado_por ?? 'Consultor'} · Enviado por{' '}
                            {ev.enviado_por ?? 'Equipe'} em{' '}
                            <span className="font-mono">{formatDateTimeBR(ev.enviado_em)}</span>
                          </div>
                          {url && isImg && (
                            <img
                              src={url}
                              alt={fileName}
                              className="mt-2 max-h-64 rounded-lg border border-slate-200 object-contain bg-white"
                            />
                          )}
                        </div>
                      );
                    })}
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
