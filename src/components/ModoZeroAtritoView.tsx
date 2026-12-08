import React, { useMemo, useState } from 'react';
import {
  Camera,
  CheckCircle2,
  Clock,
  RotateCcw,
  ShieldAlert,
  Upload,
} from 'lucide-react';
import type {
  Evidencia,
  LinkAcesso,
  Pendencia,
  Requisito,
  Setor,
} from '../types/quali';
import { formatDateBR } from '../utils/onaMetrics';
import { Modal } from './ui/ModalAndDrawer';

interface ModoZeroAtritoViewProps {
  activeLinkAcesso: LinkAcesso | null;
  setores: Setor[];
  requisitos: Requisito[];
  pendencias: Pendencia[];
  evidencias: Evidencia[];
  onUploadFromField: (payload: {
    requisito_id: string;
    setor_id: string | null;
    file: File;
    contem_dado_pessoal: boolean;
    enviado_por?: string;
  }) => Promise<void>;
}

export const ModoZeroAtritoView: React.FC<ModoZeroAtritoViewProps> = ({
  activeLinkAcesso,
  setores,
  requisitos,
  pendencias,
  evidencias,
  onUploadFromField,
}) => {
  const [selectedSetorId, setSelectedSetorId] = useState<string>(
    activeLinkAcesso?.setor_id ?? setores[0]?.id ?? ''
  );
  const [captureReq, setCaptureReq] = useState<Requisito | null>(null);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [contemDadoPessoal, setContemDadoPessoal] = useState(false);
  const [lgpdConfirmado, setLgpdConfirmado] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [sentToast, setSentToast] = useState(false);

  const missoes = useMemo(() => {
    return requisitos.filter(
      (r) =>
        r.aplicavel &&
        (!selectedSetorId || r.setor_id === selectedSetorId)
    );
  }, [requisitos, selectedSetorId]);

  const currentSetor = setores.find((s) => s.id === selectedSetorId);

  const openCaptureModal = (req: Requisito) => {
    setCaptureReq(req);
    setSelectedFile(null);
    setContemDadoPessoal(false);
    setLgpdConfirmado(false);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!captureReq || !selectedFile || !lgpdConfirmado) return;
    setUploading(true);
    try {
      await onUploadFromField({
        requisito_id: captureReq.id,
        setor_id: captureReq.setor_id,
        file: selectedFile,
        contem_dado_pessoal: contemDadoPessoal,
        enviado_por:
          activeLinkAcesso?.destinatario ??
          currentSetor?.responsavel_nome ??
          'Equipe de Campo',
      });
      setCaptureReq(null);
      setSentToast(true);
      setTimeout(() => setSentToast(false), 3500);
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-6 sm:py-8 space-y-6">
      {/* Header without technical jargon */}
      <div className="bg-[#182332] text-white rounded-2xl p-6 shadow-sm">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <div className="text-xs font-medium text-[#c7a23a]">
              {activeLinkAcesso
                ? `Acesso Rápido · ${activeLinkAcesso.destinatario ?? 'Equipe do Setor'}`
                : 'Modo Zero Atrito · Equipe Assistencial'}
            </div>
            <h1 className="text-xl sm:text-2xl font-semibold mt-1 tracking-tight">
              Suas Missões de Qualidade
            </h1>
            <p className="text-xs sm:text-sm text-slate-300 mt-1">
              Selecione a tarefa do seu setor, tire uma foto ou anexe o documento solicitado.
            </p>
          </div>

          {!activeLinkAcesso && setores.length > 0 && (
            <select
              value={selectedSetorId}
              onChange={(e) => setSelectedSetorId(e.target.value)}
              aria-label="Selecionar Setor"
              className="min-h-[44px] px-3.5 py-2 text-xs bg-white/10 border border-white/20 rounded-xl text-white focus:outline-none"
            >
              <option value="" className="text-slate-900">
                Todos os Setores
              </option>
              {setores.map((s) => (
                <option key={s.id} value={s.id} className="text-slate-900">
                  {s.nome}
                </option>
              ))}
            </select>
          )}
        </div>
      </div>

      {/* Explicit LGPD Banner */}
      <div className="p-4 rounded-2xl bg-[#ef4444]/10 border border-[#ef4444]/25 flex items-start gap-3">
        <ShieldAlert className="w-5 h-5 text-[#b91c1c] shrink-0 mt-0.5" />
        <div className="text-xs sm:text-sm text-[#991b1b] leading-relaxed">
          <strong>Atenção LGPD:</strong> Proibido fotografar rosto de pacientes, crachás ou prontuários abertos. Foque apenas em equipamentos, etiquetas, planilhas em branco e ambientes.
        </div>
      </div>

      {sentToast && (
        <div className="p-4 rounded-2xl bg-[#10b981]/15 border border-[#10b981]/30 flex items-center gap-2.5 text-sm font-medium text-[#047857]">
          <CheckCircle2 className="w-5 h-5 shrink-0" />
          <span>Registro enviado ao Supabase Storage para conferência.</span>
        </div>
      )}

      {/* Clean Human Mission Cards */}
      {missoes.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-2xl p-10 text-center text-sm text-slate-500">
          Nenhuma missão aplicável encontrada para o setor selecionado.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {missoes.slice(0, 60).map((req) => {
            const reqEvs = evidencias.filter((e) => e.requisito_id === req.id);
            const devolvida = reqEvs.find((e) => e.status === 'devolvida');
            const aprovada = reqEvs.find((e) => e.status === 'aprovada');
            const aguardando = reqEvs.find(
              (e) => e.status === 'pendente' || e.status === 'em_revisao'
            );
            const openPend = pendencias.find(
              (p) =>
                p.requisito_id === req.id &&
                p.status !== 'concluida' &&
                p.status !== 'cancelada'
            );

            return (
              <div
                key={req.id}
                className="bg-white border border-slate-200 rounded-2xl p-5 shadow-sm flex flex-col justify-between gap-4"
              >
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="font-medium text-slate-500">
                      {openPend?.prazo
                        ? `Prazo: ${formatDateBR(openPend.prazo)}`
                        : req.codigo}
                    </span>
                    {aprovada ? (
                      <span className="font-semibold text-[#047857] inline-flex items-center gap-1">
                        <CheckCircle2 className="w-4 h-4" /> Aprovada
                      </span>
                    ) : devolvida ? (
                      <span className="font-semibold text-[#b91c1c] inline-flex items-center gap-1">
                        <RotateCcw className="w-4 h-4" /> Precisa reenviar
                      </span>
                    ) : aguardando ? (
                      <span className="font-semibold text-[#b45309] inline-flex items-center gap-1">
                        <Clock className="w-4 h-4" /> Em revisão
                      </span>
                    ) : (
                      <span className="font-semibold text-slate-600">Aguardando envio</span>
                    )}
                  </div>

                  <h2 className="text-base font-semibold text-slate-900 leading-snug">
                    {req.titulo_humano}
                  </h2>
                  {req.orientacao_evidencia && (
                    <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                      Como comprovar: {req.orientacao_evidencia}
                    </p>
                  )}

                  {devolvida?.motivo_devolucao && (
                    <div className="p-3 rounded-xl bg-[#ef4444]/10 text-xs text-[#b91c1c]">
                      <strong>Ajuste solicitado:</strong> {devolvida.motivo_devolucao}
                    </div>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => openCaptureModal(req)}
                  className="w-full min-h-[48px] px-4 py-3 rounded-xl bg-[#c7a23a] hover:bg-[#b08d2b] text-[#182332] text-sm font-semibold flex items-center justify-center gap-2 transition-colors"
                >
                  <Camera className="w-4 h-4" />
                  {devolvida ? 'Reenviar Foto / Arquivo' : 'Enviar Foto ou Documento'}
                </button>
              </div>
            );
          })}
        </div>
      )}

      {/* Modal: Mobile-First Capture with LGPD Safeguard */}
      <Modal
        open={Boolean(captureReq)}
        onClose={() => setCaptureReq(null)}
        title="Enviar Comprovação de Campo"
        subtitle={captureReq?.titulo_humano}
        maxWidthClass="max-w-md"
        footer={
          <>
            <button
              type="button"
              onClick={() => setCaptureReq(null)}
              className="min-h-[44px] px-4 py-2 rounded-xl border border-slate-200 bg-white text-xs font-medium text-slate-700"
            >
              Cancelar
            </button>
            <button
              type="submit"
              form="form-mobile-capture"
              disabled={uploading || !lgpdConfirmado || !selectedFile}
              className="min-h-[44px] px-5 py-2 rounded-xl bg-[#c7a23a] hover:bg-[#b08d2b] text-[#182332] text-xs font-semibold disabled:opacity-50"
            >
              {uploading ? 'Enviando...' : 'Enviar Agora'}
            </button>
          </>
        }
      >
        <form id="form-mobile-capture" onSubmit={handleSubmit} className="space-y-4">
          <div className="p-3.5 rounded-xl bg-[#ef4444]/10 border border-[#ef4444]/25 flex items-start gap-2.5">
            <ShieldAlert className="w-5 h-5 text-[#b91c1c] shrink-0 mt-0.5" />
            <p className="text-xs text-[#991b1b] leading-snug">
              <strong>Proibido fotografar rosto de pacientes, crachás ou prontuários.</strong> Verifique o enquadramento antes de enviar.
            </p>
          </div>

          <label className="flex flex-col items-center justify-center p-5 border-2 border-dashed border-slate-300 rounded-xl bg-slate-50 hover:bg-slate-100 cursor-pointer text-center min-h-[110px]">
            <Upload className="w-6 h-6 text-[#182332] mb-2" />
            <span className="text-xs font-semibold text-slate-900">
              {selectedFile ? selectedFile.name : 'Toque para abrir a câmera ou escolher arquivo'}
            </span>
            <span className="text-[11px] text-slate-500 mt-0.5">Foto JPG/PNG ou PDF</span>
            <input
              type="file"
              required
              accept="image/*,.pdf,.xlsx,.docx"
              capture="environment"
              onChange={(e) => setSelectedFile(e.target.files?.[0] ?? null)}
              className="sr-only"
            />
          </label>

          <label className="flex items-start gap-3 p-3 rounded-xl border border-slate-200 cursor-pointer min-h-[44px]">
            <input
              type="checkbox"
              checked={contemDadoPessoal}
              onChange={(e) => setContemDadoPessoal(e.target.checked)}
              className="mt-0.5 w-4 h-4 rounded"
            />
            <span className="text-xs text-slate-700">
              Contém dado pessoal (assinatura de profissional ou registro funcional)
            </span>
          </label>

          <label className="flex items-start gap-3 p-3 rounded-xl border border-[#182332]/20 bg-slate-50 cursor-pointer min-h-[44px]">
            <input
              type="checkbox"
              required
              checked={lgpdConfirmado}
              onChange={(e) => setLgpdConfirmado(e.target.checked)}
              className="mt-0.5 w-4 h-4 rounded"
            />
            <span className="text-xs font-semibold text-slate-900">
              Confirmo que não há rosto de pacientes, crachás ou prontuários visíveis nesta evidência.
            </span>
          </label>
        </form>
      </Modal>
    </div>
  );
};
