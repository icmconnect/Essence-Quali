import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  ExternalLink,
  FileText,
  Lock,
  Plus,
  ShieldAlert,
  Upload,
} from 'lucide-react';
import { getEvidenciaSignedUrl } from '../services/qualiService';
import type {
  Evidencia,
  Pendencia,
  Requisito,
  Setor,
  SituacaoRequisito,
  StatusPendencia,
} from '../types/quali';
import { formatDateBR, formatDateTimeBR, getSituacaoMeta } from '../utils/onaMetrics';
import { SlideOverDrawer } from './ui/ModalAndDrawer';

interface RequisitoDrawerProps {
  requisito: Requisito | null;
  setores: Setor[];
  pendencias: Pendencia[];
  evidencias: Evidencia[];
  onClose: () => void;
  onSaveRequisito: (
    reqId: string,
    patch: {
      situacao: SituacaoRequisito;
      aplicavel: boolean;
      justificativa_na: string | null;
      setor_id: string | null;
      observacao: string | null;
    }
  ) => Promise<void>;
  onCreatePendencia: (payload: {
    requisito_id: string;
    setor_id: string | null;
    titulo: string;
    responsavel_nome: string | null;
    responsavel_contato: string | null;
    prazo: string | null;
  }) => Promise<void>;
  onUpdatePendenciaStatus: (pendenciaId: string, status: StatusPendencia) => Promise<void>;
  onUploadEvidencia: (payload: {
    requisito_id: string;
    setor_id: string | null;
    file: File;
    contem_dado_pessoal: boolean;
  }) => Promise<void>;
}

export const RequisitoDrawer: React.FC<RequisitoDrawerProps> = ({
  requisito,
  setores,
  pendencias,
  evidencias,
  onClose,
  onSaveRequisito,
  onCreatePendencia,
  onUpdatePendenciaStatus,
  onUploadEvidencia,
}) => {
  const [situacao, setSituacao] = useState<SituacaoRequisito>('nao_avaliado');
  const [aplicavel, setAplicavel] = useState(true);
  const [justificativaNA, setJustificativaNA] = useState('');
  const [setorId, setSetorId] = useState('');
  const [observacao, setObservacao] = useState('');
  const [savingReq, setSavingReq] = useState(false);

  // 5W2H / Pendencia creation state
  const [showPendForm, setShowPendForm] = useState(false);
  const [pendTitulo, setPendTitulo] = useState('');
  const [pendRespNome, setPendRespNome] = useState('');
  const [pendRespContato, setPendRespContato] = useState('');
  const [pendPrazo, setPendPrazo] = useState('');
  const [savingPend, setSavingPend] = useState(false);

  // Storage Evidence Upload state
  const [showUploadForm, setShowUploadForm] = useState(false);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [contemDadoPessoal, setContemDadoPessoal] = useState(false);
  const [lgpdConfirmado, setLgpdConfirmado] = useState(false);
  const [uploadingEv, setUploadingEv] = useState(false);

  useEffect(() => {
    if (!requisito) return;
    setSituacao(requisito.situacao);
    setAplicavel(requisito.aplicavel);
    setJustificativaNA(requisito.justificativa_na ?? '');
    setSetorId(requisito.setor_id ?? '');
    setObservacao(requisito.observacao ?? '');
    setShowPendForm(false);
    setPendTitulo(`Adequar evidência e rotina para ${requisito.codigo}`);
    const setorObj = setores.find((s) => s.id === requisito.setor_id);
    setPendRespNome(setorObj?.responsavel_nome ?? '');
    setPendRespContato(setorObj?.responsavel_contato ?? '');
    setPendPrazo('');
    setShowUploadForm(false);
    setSelectedFile(null);
    setContemDadoPessoal(false);
    setLgpdConfirmado(false);
  }, [requisito, setores]);

  if (!requisito) return null;

  const reqEvidencias = evidencias.filter((e) => e.requisito_id === requisito.id);
  const reqPendencias = pendencias.filter((p) => p.requisito_id === requisito.id);

  const handleSave = async () => {
    if (!aplicavel && !justificativaNA.trim()) return;
    setSavingReq(true);
    try {
      await onSaveRequisito(requisito.id, {
        situacao,
        aplicavel,
        justificativa_na: aplicavel ? null : justificativaNA.trim(),
        setor_id: setorId || null,
        observacao: observacao.trim() || null,
      });
      onClose();
    } finally {
      setSavingReq(false);
    }
  };

  const handleAddPendencia = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pendTitulo.trim()) return;
    setSavingPend(true);
    try {
      await onCreatePendencia({
        requisito_id: requisito.id,
        setor_id: setorId || requisito.setor_id,
        titulo: pendTitulo.trim(),
        responsavel_nome: pendRespNome.trim() || null,
        responsavel_contato: pendRespContato.trim() || null,
        prazo: pendPrazo || null,
      });
      setShowPendForm(false);
      setPendTitulo('');
    } finally {
      setSavingPend(false);
    }
  };

  const handleSubmitEvidence = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedFile || !lgpdConfirmado) return;
    setUploadingEv(true);
    try {
      await onUploadEvidencia({
        requisito_id: requisito.id,
        setor_id: setorId || requisito.setor_id,
        file: selectedFile,
        contem_dado_pessoal: contemDadoPessoal,
      });
      setShowUploadForm(false);
      setSelectedFile(null);
      setContemDadoPessoal(false);
      setLgpdConfirmado(false);
    } finally {
      setUploadingEv(false);
    }
  };

  const handleOpenSignedFile = async (storagePath: string) => {
    const url = await getEvidenciaSignedUrl(storagePath);
    if (url) {
      window.open(url, '_blank', 'noopener,noreferrer');
    }
  };

  const sitMeta = getSituacaoMeta(situacao, aplicavel);

  return (
    <SlideOverDrawer
      open={Boolean(requisito)}
      onClose={onClose}
      title={`${requisito.codigo} · ${requisito.titulo_humano}`}
      subtitle={`${requisito.secao} · Nível ${requisito.nivel}${
        requisito.core ? ' · Requisito CORE' : ''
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
            onClick={handleSave}
            disabled={savingReq || (!aplicavel && !justificativaNA.trim())}
            className="px-4 py-2 rounded-lg bg-[#c7a23a] hover:bg-[#b08d2b] text-[#182332] text-xs font-semibold disabled:opacity-50"
          >
            {savingReq ? 'Salvando no Supabase...' : 'Salvar Avaliação'}
          </button>
        </>
      }
    >
      <div className="space-y-6">
        {/* Normative Context & Guidance */}
        <div className="space-y-3 pb-5 border-b border-slate-200">
          <div className="flex flex-wrap items-center gap-3 text-xs text-slate-500">
            <span className="font-mono font-semibold text-slate-800">{requisito.codigo}</span>
            <span aria-hidden="true">·</span>
            <span>{requisito.tipo_evidencia ?? 'Evidência documental/campo'}</span>
            <span aria-hidden="true">·</span>
            <span className={`font-semibold ${sitMeta.textClass}`}>{sitMeta.label}</span>
          </div>

          {requisito.orientacao_evidencia && (
            <div className="p-3.5 rounded-lg bg-slate-50 border border-slate-200">
              <div className="text-xs font-semibold text-slate-800 mb-1">
                Orientação de Evidência
              </div>
              <p className="text-xs text-slate-600 leading-relaxed">
                {requisito.orientacao_evidencia}
              </p>
            </div>
          )}
        </div>

        {/* Situation & Applicability Selector */}
        <div className="space-y-3">
          <div className="text-xs font-semibold text-slate-800">
            Avaliação de Conformidade (requisitos.situacao / aplicavel)
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
            {(
              [
                { id: 'atende', label: 'Atende' },
                { id: 'parcial', label: 'Parcial' },
                { id: 'nao_atende', label: 'Não Atende' },
                { id: 'nao_avaliado', label: 'Não Avaliado' },
              ] as const
            ).map((opt) => {
              const active = aplicavel && situacao === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => {
                    setAplicavel(true);
                    setSituacao(opt.id);
                  }}
                  className={`py-2 px-2.5 rounded-lg border text-xs font-semibold transition-colors ${
                    active
                      ? 'bg-[#182332] border-[#182332] text-white'
                      : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
            <button
              type="button"
              onClick={() => setAplicavel(false)}
              className={`py-2 px-2.5 rounded-lg border text-xs font-semibold transition-colors ${
                !aplicavel
                  ? 'bg-[#64748b] border-[#64748b] text-white'
                  : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
              }`}
            >
              N/A
            </button>
          </div>
        </div>

        {/* Mandatory Justification when N/A */}
        {!aplicavel && (
          <div>
            <label className="block text-xs font-semibold text-slate-800 mb-1.5">
              Justificativa Obrigatória para Não Aplicável (justificativa_na) *
            </label>
            <textarea
              rows={2}
              required
              value={justificativaNA}
              onChange={(e) => setJustificativaNA(e.target.value)}
              placeholder="Descreva o motivo técnico que torna este requisito não aplicável..."
              className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#c7a23a]/40"
            />
          </div>
        )}

        {/* Setor & Observação */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold text-slate-800 mb-1.5">
              Setor Responsável (setor_id)
            </label>
            <select
              value={setorId}
              onChange={(e) => setSetorId(e.target.value)}
              className="w-full px-3 py-2 text-xs bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#c7a23a]/40"
            >
              <option value="">Sem setor vinculado</option>
              {setores.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.nome}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-800 mb-1.5">
              Observação do Consultor
            </label>
            <input
              type="text"
              value={observacao}
              onChange={(e) => setObservacao(e.target.value)}
              placeholder="Notas técnicas ou contexto da avaliação"
              className="w-full px-3 py-2 text-xs bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#c7a23a]/40"
            />
          </div>
        </div>

        {/* Pendências / Plano de Ação 5W2H (tabela public.pendencias) */}
        <div className="pt-4 border-t border-slate-200 space-y-3">
          <div className="flex items-center justify-between">
            <div>
              <div className="text-xs font-semibold text-slate-900 flex items-center gap-1.5">
                <AlertCircle className="w-4 h-4 text-[#f59e0b]" />
                Pendências / Ações 5W2H ({reqPendencias.length})
              </div>
              <div className="text-[11px] text-slate-500">
                Registradas na tabela public.pendencias com prazo e responsável
              </div>
            </div>
            <button
              type="button"
              onClick={() => setShowPendForm((v) => !v)}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-medium text-slate-700"
            >
              <Plus className="w-3.5 h-3.5 text-[#c7a23a]" />
              Nova Pendência
            </button>
          </div>

          {showPendForm && (
            <form
              onSubmit={handleAddPendencia}
              className="p-4 rounded-xl border border-[#f59e0b]/40 bg-[#f59e0b]/5 space-y-3"
            >
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Ação Necessária (O quê / Título) *
                </label>
                <input
                  type="text"
                  required
                  value={pendTitulo}
                  onChange={(e) => setPendTitulo(e.target.value)}
                  className="w-full px-3 py-2 text-xs bg-white border border-slate-200 rounded-lg"
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Responsável
                  </label>
                  <input
                    type="text"
                    value={pendRespNome}
                    onChange={(e) => setPendRespNome(e.target.value)}
                    placeholder="Nome"
                    className="w-full px-3 py-2 text-xs bg-white border border-slate-200 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Contato / WhatsApp
                  </label>
                  <input
                    type="text"
                    value={pendRespContato}
                    onChange={(e) => setPendRespContato(e.target.value)}
                    placeholder="E-mail ou telefone"
                    className="w-full px-3 py-2 text-xs bg-white border border-slate-200 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Prazo
                  </label>
                  <input
                    type="date"
                    value={pendPrazo}
                    onChange={(e) => setPendPrazo(e.target.value)}
                    className="w-full px-3 py-2 text-xs font-mono bg-white border border-slate-200 rounded-lg"
                  />
                </div>
              </div>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowPendForm(false)}
                  className="px-3 py-1.5 text-xs text-slate-600"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={savingPend || !pendTitulo.trim()}
                  className="px-3.5 py-1.5 rounded-lg bg-[#182332] text-white text-xs font-semibold disabled:opacity-50"
                >
                  {savingPend ? 'Gravando...' : 'Criar Pendência'}
                </button>
              </div>
            </form>
          )}

          {reqPendencias.length > 0 && (
            <div className="divide-y divide-slate-100 border border-slate-200 rounded-lg bg-white">
              {reqPendencias.map((p) => (
                <div key={p.id} className="p-3 flex items-center justify-between gap-3 text-xs">
                  <div className="min-w-0">
                    <div className="font-semibold text-slate-900">{p.titulo}</div>
                    <div className="text-[11px] text-slate-500 mt-0.5">
                      {p.responsavel_nome ?? 'Sem responsável'} · Prazo:{' '}
                      <span className="font-mono">{formatDateBR(p.prazo)}</span>
                    </div>
                  </div>
                  <select
                    value={p.status}
                    onChange={(e) =>
                      onUpdatePendenciaStatus(p.id, e.target.value as StatusPendencia)
                    }
                    className="px-2 py-1 text-xs bg-slate-50 border border-slate-200 rounded-md"
                  >
                    <option value="aberta">Aberta</option>
                    <option value="em_andamento">Em andamento</option>
                    <option value="concluida">Concluída</option>
                    <option value="cancelada">Cancelada</option>
                  </select>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Evidências & Supabase Storage Upload */}
        <div className="pt-4 border-t border-slate-200 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <div className="text-xs font-semibold text-slate-900">
                Evidências (Bucket &quot;evidencias&quot;) · {reqEvidencias.length}
              </div>
              <div className="text-[11px] text-slate-500">
                Upload real com hash SHA-256 e trava LGPD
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
                  <strong>Aviso LGPD:</strong> Proibido fotografar rosto de pacientes, crachás ou prontuários abertos.
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Arquivo (PDF, Foto ou Planilha) *
                </label>
                <input
                  type="file"
                  required
                  accept="image/*,.pdf,.xlsx,.docx"
                  onChange={(e) => setSelectedFile(e.target.files?.[0] ?? null)}
                  className="w-full text-xs text-slate-600 file:mr-3 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:text-xs file:font-medium file:bg-[#182332] file:text-white hover:file:bg-[#223044]"
                />
              </div>

              <label className="flex items-start gap-2 text-xs text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={contemDadoPessoal}
                  onChange={(e) => setContemDadoPessoal(e.target.checked)}
                  className="mt-0.5 rounded border-slate-300"
                />
                <span>
                  Contém dado pessoal (marque caso haja assinatura/identificação funcional)
                </span>
              </label>

              <label className="flex items-start gap-2 text-xs text-slate-900 font-medium cursor-pointer">
                <input
                  type="checkbox"
                  required
                  checked={lgpdConfirmado}
                  onChange={(e) => setLgpdConfirmado(e.target.checked)}
                  className="mt-0.5 rounded border-slate-300"
                />
                <span>
                  Confirmo que esta evidência não expõe rosto de pacientes, crachás ou prontuários.
                </span>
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
                  disabled={uploadingEv || !lgpdConfirmado || !selectedFile}
                  className="px-4 py-1.5 rounded-lg bg-[#c7a23a] hover:bg-[#b08d2b] text-[#182332] text-xs font-semibold disabled:opacity-50"
                >
                  {uploadingEv ? 'Enviando ao Storage...' : 'Enviar Evidência'}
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
              {reqEvidencias.map((ev) => {
                const fileName = ev.storage_path.split('/').pop() ?? ev.storage_path;
                return (
                  <div key={ev.id} className="p-3.5 flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <button
                        type="button"
                        onClick={() => handleOpenSignedFile(ev.storage_path)}
                        className="flex items-center gap-2 text-xs font-semibold text-slate-900 hover:text-[#9a7b22] text-left"
                      >
                        <FileText className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                        <span className="truncate">{fileName}</span>
                        <ExternalLink className="w-3 h-3 text-slate-400 shrink-0" />
                      </button>
                      <div className="text-[11px] text-slate-500 mt-1 flex flex-wrap items-center gap-x-2">
                        <span>{ev.enviado_por ?? 'Equipe'}</span>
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
                          Devolvida: {ev.motivo_devolucao}
                        </div>
                      )}
                    </div>
                    <div className="text-[11px] font-semibold shrink-0">
                      {ev.status === 'aprovada' && (
                        <span className="text-[#047857] inline-flex items-center gap-1">
                          <CheckCircle2 className="w-3.5 h-3.5" /> Aprovada
                        </span>
                      )}
                      {ev.status === 'em_revisao' && (
                        <span className="text-[#b45309]">Em Revisão</span>
                      )}
                      {ev.status === 'pendente' && (
                        <span className="text-slate-600">Pendente</span>
                      )}
                      {ev.status === 'devolvida' && (
                        <span className="text-[#b91c1c]">Devolvida</span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </SlideOverDrawer>
  );
};
