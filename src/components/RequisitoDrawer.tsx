import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  FileText,
  Lock,
  ShieldAlert,
  Upload,
} from 'lucide-react';
import type {
  Area,
  EscopoRequisito,
  Evidencia,
  Membro,
  PlanoAcao5W2H,
  ProjetoRequisito,
  SituacaoRequisito,
} from '../types/quali';
import { formatDateTimeBR, getSituacaoMeta } from '../utils/onaMetrics';
import { SlideOverDrawer } from './ui/ModalAndDrawer';

interface RequisitoDrawerProps {
  requisito: ProjetoRequisito | null;
  areas: Area[];
  membros: Membro[];
  evidencias: Evidencia[];
  onClose: () => void;
  onUpdateRequisito: (updated: ProjetoRequisito, actionLabel: string) => void;
  onUploadEvidencia: (payload: {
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
  }) => void;
}

export const RequisitoDrawer: React.FC<RequisitoDrawerProps> = ({
  requisito,
  areas,
  membros,
  evidencias,
  onClose,
  onUpdateRequisito,
  onUploadEvidencia,
}) => {
  const [situacao, setSituacao] = useState<SituacaoRequisito>('pendente');
  const [escopo, setEscopo] = useState<EscopoRequisito>('unidade');
  const [areaId, setAreaId] = useState<string>('');
  const [responsavelId, setResponsavelId] = useState<string>('');
  const [justificativaNA, setJustificativaNA] = useState('');
  const [plano, setPlano] = useState<PlanoAcao5W2H>({
    what: '',
    why: '',
    where: '',
    when: '',
    who: '',
    how: '',
    how_much: 'Sem custo adicional',
    status: 'aberto',
  });

  // Upload Evidence state
  const [showUploadForm, setShowUploadForm] = useState(false);
  const [evTitulo, setEvTitulo] = useState('');
  const [evObs, setEvObs] = useState('');
  const [evArquivoNome, setEvArquivoNome] = useState('');
  const [evArquivoTipo, setEvArquivoTipo] = useState('application/pdf');
  const [evArquivoUrl, setEvArquivoUrl] = useState('');
  const [contemDadoPessoal, setContemDadoPessoal] = useState(false);
  const [lgpdConfirmado, setLgpdConfirmado] = useState(false);

  useEffect(() => {
    if (!requisito) return;
    setSituacao(requisito.situacao);
    setEscopo(requisito.escopo);
    setAreaId(requisito.area_id ?? '');
    setResponsavelId(requisito.responsavel_id ?? '');
    setJustificativaNA(requisito.justificativa_na ?? '');
    setPlano(
      requisito.plano_5w2h ?? {
        what: `Adequar evidência e rotina assistencial para o item ${requisito.codigo}`,
        why: requisito.is_core
          ? 'Requisito CORE obrigatório para certificação ONA'
          : 'Adequação ao padrão OPSS 2026–2029',
        where:
          areas.find((a) => a.id === requisito.area_id)?.nome ??
          'Unidade Operacional',
        when: requisito.prazo ?? '2026-12-28',
        who:
          membros.find((m) => m.id === requisito.responsavel_id)?.nome ??
          'Gestor da área',
        how: requisito.orientacao_evidencia,
        how_much: 'Sem custo adicional',
        status: 'aberto',
      }
    );
    setShowUploadForm(false);
    setEvTitulo('');
    setEvObs('');
    setEvArquivoNome('');
    setEvArquivoUrl('');
    setContemDadoPessoal(false);
    setLgpdConfirmado(false);
  }, [requisito, areas, membros]);

  if (!requisito) return null;

  const reqEvidencias = evidencias.filter(
    (e) => e.projeto_requisito_id === requisito.id
  );
  const needs5W2H = situacao === 'parcial' || situacao === 'nao_atende';
  const needsNAJust = situacao === 'nao_aplicavel';

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setEvArquivoNome(file.name);
    setEvArquivoTipo(file.type || 'application/octet-stream');
    if (!evTitulo) {
      setEvTitulo(file.name.replace(/\.[^.]+$/, ''));
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setEvArquivoUrl(reader.result);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleSaveRequisito = () => {
    if (needsNAJust && !justificativaNA.trim()) return;
    const updated: ProjetoRequisito = {
      ...requisito,
      situacao,
      escopo,
      area_id: areaId || null,
      responsavel_id: responsavelId || null,
      justificativa_na: needsNAJust ? justificativaNA.trim() : undefined,
      plano_5w2h: needs5W2H ? plano : null,
      updated_at: new Date().toISOString(),
    };
    onUpdateRequisito(updated, 'ATUALIZOU_REQUISITO');
    onClose();
  };

  const handleSubmitEvidence = (e: React.FormEvent) => {
    e.preventDefault();
    if (!lgpdConfirmado || !evTitulo.trim()) return;
    onUploadEvidencia({
      projeto_requisito_id: requisito.id,
      area_id: areaId || requisito.area_id,
      titulo: evTitulo.trim(),
      observacao: evObs.trim(),
      arquivo_nome: evArquivoNome || `${requisito.codigo}_evidencia.pdf`,
      arquivo_tipo: evArquivoTipo,
      arquivo_url: evArquivoUrl,
      contem_dado_pessoal: contemDadoPessoal,
      lgpd_confirmado: lgpdConfirmado,
      canal: 'Web',
    });
    setShowUploadForm(false);
    setEvTitulo('');
    setEvObs('');
    setEvArquivoNome('');
    setEvArquivoUrl('');
    setLgpdConfirmado(false);
  };

  const sitMeta = getSituacaoMeta(situacao);

  return (
    <SlideOverDrawer
      open={Boolean(requisito)}
      onClose={onClose}
      title={`${requisito.codigo} · ${requisito.titulo_humano}`}
      subtitle={`Seção ${requisito.secao_codigo} (${requisito.secao_nome}) · Nível ${requisito.nivel}${
        requisito.is_core ? ' · Requisito CORE' : ''
      }`}
      footer={
        <>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-lg border border-slate-200 bg-white text-xs font-medium text-slate-700 hover:bg-slate-50"
          >
            Cancelar
          </button>
          <button
            type="button"
            onClick={handleSaveRequisito}
            disabled={needsNAJust && !justificativaNA.trim()}
            className="px-4 py-2 rounded-lg bg-[#c7a23a] hover:bg-[#b08d2b] text-[#182332] text-xs font-semibold disabled:opacity-50"
          >
            Salvar Avaliação & Plano
          </button>
        </>
      }
    >
      <div className="space-y-6">
        {/* Normative context & Evidence Guidance */}
        <div className="space-y-3 pb-5 border-b border-slate-200">
          <div className="flex flex-wrap items-center gap-3 text-xs text-slate-500">
            <span className="font-mono font-semibold text-slate-800">{requisito.codigo}</span>
            <span aria-hidden="true">·</span>
            <span>{requisito.subsecao_nome}</span>
            <span aria-hidden="true">·</span>
            <span className={`font-semibold ${sitMeta.textClass}`}>{sitMeta.label}</span>
          </div>
          {requisito.descricao_normativa && (
            <p className="text-sm text-slate-700 leading-relaxed">
              {requisito.descricao_normativa}
            </p>
          )}
          <div className="p-3.5 rounded-lg bg-slate-50 border border-slate-200">
            <div className="text-xs font-semibold text-slate-800 mb-1">
              Orientação de Evidência (Padrão Essence)
            </div>
            <p className="text-xs text-slate-600 leading-relaxed">
              {requisito.orientacao_evidencia}
            </p>
          </div>
        </div>

        {/* Situation Selector */}
        <div>
          <div className="text-xs font-semibold text-slate-800 mb-2">
            Situação do Requisito
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {(
              [
                { id: 'atende', label: 'Atende' },
                { id: 'parcial', label: 'Parcial' },
                { id: 'nao_atende', label: 'Não Atende' },
                { id: 'nao_aplicavel', label: 'N/A' },
              ] as const
            ).map((opt) => {
              const active = situacao === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setSituacao(opt.id)}
                  className={`py-2.5 px-3 rounded-lg border text-xs font-semibold transition-colors ${
                    active
                      ? 'bg-[#182332] border-[#182332] text-white'
                      : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* N/A Justification */}
        {needsNAJust && (
          <div>
            <label className="block text-xs font-semibold text-slate-800 mb-1.5">
              Justificativa Obrigatória para Não Aplicável (N/A)
            </label>
            <textarea
              rows={2}
              required
              value={justificativaNA}
              onChange={(e) => setJustificativaNA(e.target.value)}
              placeholder="Descreva o motivo técnico ou perfil assistencial que torna este item não aplicável a esta unidade..."
              className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#c7a23a]/40"
            />
          </div>
        )}

        {/* Scope (Herdado da Rede vs Execução Local) + Area & Responsible */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div>
            <label className="block text-xs font-semibold text-slate-800 mb-1.5">
              Escopo na Rede
            </label>
            <select
              value={escopo}
              onChange={(e) => setEscopo(e.target.value as EscopoRequisito)}
              className="w-full px-3 py-2 text-xs bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#c7a23a]/40"
            >
              <option value="unidade">Execução Local da Unidade</option>
              <option value="rede">Herdado da Rede / Corporativo</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-800 mb-1.5">
              Área / Setor
            </label>
            <select
              value={areaId}
              onChange={(e) => setAreaId(e.target.value)}
              className="w-full px-3 py-2 text-xs bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#c7a23a]/40"
            >
              <option value="">Sem área vinculada</option>
              {areas.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.nome}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-800 mb-1.5">
              Responsável
            </label>
            <select
              value={responsavelId}
              onChange={(e) => setResponsavelId(e.target.value)}
              className="w-full px-3 py-2 text-xs bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#c7a23a]/40"
            >
              <option value="">A definir</option>
              {membros.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.nome}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Auto-Generated 5W2H Action Plan when Parcial or Não Atende */}
        {needs5W2H && (
          <div className="p-4 rounded-xl border border-[#f59e0b]/40 bg-[#f59e0b]/5 space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-xs font-semibold text-[#b45309]">
                <AlertCircle className="w-4 h-4" />
                Plano de Ação 5W2H (Gerado Automaticamente)
              </div>
              <select
                value={plano.status}
                onChange={(e) =>
                  setPlano((p) => ({
                    ...p,
                    status: e.target.value as PlanoAcao5W2H['status'],
                  }))
                }
                className="px-2.5 py-1 text-xs bg-white border border-slate-200 rounded-md"
              >
                <option value="aberto">Aberto</option>
                <option value="em_andamento">Em andamento</option>
                <option value="concluido">Concluído</option>
              </select>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div className="sm:col-span-2">
                <label className="block font-medium text-slate-700 mb-1">O quê (What)</label>
                <input
                  type="text"
                  value={plano.what}
                  onChange={(e) => setPlano((p) => ({ ...p, what: e.target.value }))}
                  className="w-full px-3 py-1.5 bg-white border border-slate-200 rounded-lg"
                />
              </div>
              <div>
                <label className="block font-medium text-slate-700 mb-1">Por quê (Why)</label>
                <input
                  type="text"
                  value={plano.why}
                  onChange={(e) => setPlano((p) => ({ ...p, why: e.target.value }))}
                  className="w-full px-3 py-1.5 bg-white border border-slate-200 rounded-lg"
                />
              </div>
              <div>
                <label className="block font-medium text-slate-700 mb-1">Onde (Where)</label>
                <input
                  type="text"
                  value={plano.where}
                  onChange={(e) => setPlano((p) => ({ ...p, where: e.target.value }))}
                  className="w-full px-3 py-1.5 bg-white border border-slate-200 rounded-lg"
                />
              </div>
              <div>
                <label className="block font-medium text-slate-700 mb-1">Quem (Who)</label>
                <input
                  type="text"
                  value={plano.who}
                  onChange={(e) => setPlano((p) => ({ ...p, who: e.target.value }))}
                  className="w-full px-3 py-1.5 bg-white border border-slate-200 rounded-lg"
                />
              </div>
              <div>
                <label className="block font-medium text-slate-700 mb-1">Quando (When)</label>
                <input
                  type="date"
                  value={plano.when}
                  onChange={(e) => setPlano((p) => ({ ...p, when: e.target.value }))}
                  className="w-full px-3 py-1.5 bg-white border border-slate-200 rounded-lg font-mono"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block font-medium text-slate-700 mb-1">Como (How)</label>
                <input
                  type="text"
                  value={plano.how}
                  onChange={(e) => setPlano((p) => ({ ...p, how: e.target.value }))}
                  className="w-full px-3 py-1.5 bg-white border border-slate-200 rounded-lg"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block font-medium text-slate-700 mb-1">Quanto (How Much)</label>
                <input
                  type="text"
                  value={plano.how_much}
                  onChange={(e) => setPlano((p) => ({ ...p, how_much: e.target.value }))}
                  className="w-full px-3 py-1.5 bg-white border border-slate-200 rounded-lg"
                />
              </div>
            </div>
          </div>
        )}

        {/* Evidências & LGPD Upload */}
        <div className="pt-4 border-t border-slate-200 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <div className="text-xs font-semibold text-slate-900">
                Evidências Vinculadas ({reqEvidencias.length})
              </div>
              <div className="text-[11px] text-slate-500">
                Fluxo: Executor envia · Gestor confere · Consultor aprova
              </div>
            </div>
            <button
              type="button"
              onClick={() => setShowUploadForm((v) => !v)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#182332] text-white text-xs font-medium hover:bg-[#223044] transition-colors"
            >
              <Upload className="w-3.5 h-3.5 text-[#c7a23a]" />
              Anexar Evidência
            </button>
          </div>

          {showUploadForm && (
            <form
              onSubmit={handleSubmitEvidence}
              className="p-4 rounded-xl border border-slate-200 bg-slate-50 space-y-3"
            >
              <div className="p-3 rounded-lg bg-[#ef4444]/10 border border-[#ef4444]/25 flex items-start gap-2.5">
                <ShieldAlert className="w-4 h-4 text-[#b91c1c] shrink-0 mt-0.5" />
                <div className="text-xs text-[#991b1b] leading-snug">
                  <strong>Aviso LGPD (Reabilitação):</strong> Proibido fotografar rosto de pacientes, crachás ou prontuários abertos.
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Título da Evidência
                </label>
                <input
                  type="text"
                  required
                  value={evTitulo}
                  onChange={(e) => setEvTitulo(e.target.value)}
                  placeholder="Ex: Foto da etiqueta de calibração do equipamento"
                  className="w-full px-3 py-2 text-xs bg-white border border-slate-200 rounded-lg"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Arquivo (PDF, Foto ou Planilha)
                </label>
                <input
                  type="file"
                  accept="image/*,.pdf,.xlsx,.docx"
                  onChange={handleFileChange}
                  className="w-full text-xs text-slate-600 file:mr-3 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:text-xs file:font-medium file:bg-[#182332] file:text-white hover:file:bg-[#223044]"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Observação Técnica
                </label>
                <input
                  type="text"
                  value={evObs}
                  onChange={(e) => setEvObs(e.target.value)}
                  placeholder="Contexto ou data de vigência"
                  className="w-full px-3 py-2 text-xs bg-white border border-slate-200 rounded-lg"
                />
              </div>

              <label className="flex items-start gap-2 text-xs text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={contemDadoPessoal}
                  onChange={(e) => setContemDadoPessoal(e.target.checked)}
                  className="mt-0.5 rounded border-slate-300"
                />
                <span>Contém dado pessoal (marque caso haja identificação de profissional/documento para revisão restrita)</span>
              </label>

              <label className="flex items-start gap-2 text-xs text-slate-900 font-medium cursor-pointer">
                <input
                  type="checkbox"
                  required
                  checked={lgpdConfirmado}
                  onChange={(e) => setLgpdConfirmado(e.target.checked)}
                  className="mt-0.5 rounded border-slate-300"
                />
                <span>Confirmo que esta evidência não expõe rosto de pacientes, crachás ou prontuários.</span>
              </label>

              <div className="flex justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setShowUploadForm(false)}
                  className="px-3 py-1.5 text-xs text-slate-600 hover:text-slate-900"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={!lgpdConfirmado || !evTitulo.trim()}
                  className="px-4 py-1.5 rounded-lg bg-[#c7a23a] hover:bg-[#b08d2b] text-[#182332] text-xs font-semibold disabled:opacity-50"
                >
                  Enviar para Conferência
                </button>
              </div>
            </form>
          )}

          {reqEvidencias.length === 0 ? (
            <div className="py-6 text-center text-xs text-slate-400 border border-dashed border-slate-200 rounded-lg">
              Nenhuma evidência anexada a este requisito ainda.
            </div>
          ) : (
            <div className="divide-y divide-slate-100 border border-slate-200 rounded-lg bg-white">
              {reqEvidencias.map((ev) => (
                <div key={ev.id} className="p-3.5 flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 text-xs font-semibold text-slate-900">
                      <FileText className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                      <span className="truncate">{ev.titulo}</span>
                    </div>
                    <div className="text-[11px] text-slate-500 mt-1 flex flex-wrap items-center gap-x-2">
                      <span>{ev.enviado_por}</span>
                      <span>·</span>
                      <span>{ev.enviado_canal}</span>
                      <span>·</span>
                      <span className="font-mono">{formatDateTimeBR(ev.enviado_em)}</span>
                      {ev.contem_dado_pessoal && (
                        <>
                          <span>·</span>
                          <span className="text-[#b45309] inline-flex items-center gap-1">
                            <Lock className="w-3 h-3" /> Dado Pessoal
                          </span>
                        </>
                      )}
                    </div>
                    {ev.motivo_devolucao && (
                      <div className="mt-1.5 text-[11px] text-[#b91c1c]">
                        Devolvida: {ev.motivo_devolucao} — {ev.comentario_revisao}
                      </div>
                    )}
                  </div>
                  <div className="text-[11px] font-semibold shrink-0">
                    {ev.etapa === 'aprovada' && (
                      <span className="text-[#047857] inline-flex items-center gap-1">
                        <CheckCircle2 className="w-3.5 h-3.5" /> Aprovada
                      </span>
                    )}
                    {ev.etapa === 'aguardando_consultor' && (
                      <span className="text-[#b45309]">Aguardando Consultor</span>
                    )}
                    {ev.etapa === 'aguardando_gestor' && (
                      <span className="text-slate-600">Aguardando Gestor</span>
                    )}
                    {ev.etapa === 'devolvida' && (
                      <span className="text-[#b91c1c]">Devolvida</span>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </SlideOverDrawer>
  );
};
