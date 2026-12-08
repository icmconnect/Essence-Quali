import React, { useMemo, useState } from 'react';
import {
  Camera,
  CheckCircle2,
  Clock,
  RotateCcw,
  ShieldAlert,
  Upload,
} from 'lucide-react';
import type { Area, Evidencia, MagicLink, ProjetoRequisito } from '../types/quali';
import { formatDateBR } from '../utils/onaMetrics';
import { Modal } from './ui/ModalAndDrawer';

interface ModoZeroAtritoViewProps {
  activeMagicLink: MagicLink | null;
  areas: Area[];
  requisitos: ProjetoRequisito[];
  evidencias: Evidencia[];
  onUploadFromField: (payload: {
    projeto_requisito_id: string;
    area_id: string | null;
    titulo: string;
    observacao: string;
    arquivo_nome: string;
    arquivo_tipo: string;
    arquivo_url: string;
    contem_dado_pessoal: boolean;
    lgpd_confirmado: boolean;
    canal: 'Link Mágico' | 'Web';
    enviado_por?: string;
  }) => void;
}

export const ModoZeroAtritoView: React.FC<ModoZeroAtritoViewProps> = ({
  activeMagicLink,
  areas,
  requisitos,
  evidencias,
  onUploadFromField,
}) => {
  const [selectedAreaId, setSelectedAreaId] = useState<string>(
    activeMagicLink?.area_id ?? areas[2]?.id ?? areas[0]?.id ?? ''
  );
  const [captureReq, setCaptureReq] = useState<ProjetoRequisito | null>(null);
  const [titulo, setTitulo] = useState('');
  const [obs, setObs] = useState('');
  const [arquivoNome, setArquivoNome] = useState('');
  const [arquivoTipo, setArquivoTipo] = useState('image/jpeg');
  const [arquivoUrl, setArquivoUrl] = useState('');
  const [contemDadoPessoal, setContemDadoPessoal] = useState(false);
  const [lgpdConfirmado, setLgpdConfirmado] = useState(false);
  const [sentToast, setSentToast] = useState(false);

  const missoes = useMemo(() => {
    return requisitos.filter(
      (r) =>
        r.situacao !== 'nao_aplicavel' &&
        (!selectedAreaId || r.area_id === selectedAreaId)
    );
  }, [requisitos, selectedAreaId]);

  const currentArea = areas.find((a) => a.id === selectedAreaId);

  const openCaptureModal = (req: ProjetoRequisito) => {
    setCaptureReq(req);
    setTitulo(`Registro · ${req.titulo_humano.slice(0, 48)}`);
    setObs('');
    setArquivoNome('');
    setArquivoUrl('');
    setContemDadoPessoal(false);
    setLgpdConfirmado(false);
  };

  const handleFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setArquivoNome(file.name);
    setArquivoTipo(file.type || 'image/jpeg');
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') setArquivoUrl(reader.result);
    };
    reader.readAsDataURL(file);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!captureReq || !lgpdConfirmado) return;
    onUploadFromField({
      projeto_requisito_id: captureReq.id,
      area_id: captureReq.area_id,
      titulo: titulo.trim() || captureReq.titulo_humano,
      observacao: obs.trim(),
      arquivo_nome: arquivoNome || `foto_campo_${Date.now()}.jpg`,
      arquivo_tipo: arquivoTipo,
      arquivo_url: arquivoUrl,
      contem_dado_pessoal: contemDadoPessoal,
      lgpd_confirmado: lgpdConfirmado,
      canal: activeMagicLink ? 'Link Mágico' : 'Web',
      enviado_por: currentArea?.gestor_nome ?? 'Equipe da Ponta',
    });
    setCaptureReq(null);
    setSentToast(true);
    setTimeout(() => setSentToast(false), 3500);
  };

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-6 sm:py-8 space-y-6">
      {/* Header without technical ONA jargon */}
      <div className="bg-[#182332] text-white rounded-2xl p-6 shadow-sm">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <div className="text-xs font-medium text-[#c7a23a]">
              {activeMagicLink
                ? `Acesso Rápido · ${activeMagicLink.titulo}`
                : 'Modo Zero Atrito · Equipe Hospitalar'}
            </div>
            <h1 className="text-xl sm:text-2xl font-semibold mt-1 tracking-tight">
              Suas Missões de Qualidade
            </h1>
            <p className="text-xs sm:text-sm text-slate-300 mt-1">
              Selecione a tarefa do seu setor, tire uma foto ou anexe o documento solicitado.
            </p>
          </div>

          {!activeMagicLink && (
            <select
              value={selectedAreaId}
              onChange={(e) => setSelectedAreaId(e.target.value)}
              aria-label="Selecionar Setor"
              className="min-h-[44px] px-3.5 py-2 text-xs bg-white/10 border border-white/20 rounded-xl text-white focus:outline-none"
            >
              {areas.map((a) => (
                <option key={a.id} value={a.id} className="text-slate-900">
                  {a.nome}
                </option>
              ))}
            </select>
          )}
        </div>
      </div>

      {/* Explicit LGPD Rehabilitation Banner */}
      <div className="p-4 rounded-2xl bg-[#ef4444]/10 border border-[#ef4444]/25 flex items-start gap-3">
        <ShieldAlert className="w-5 h-5 text-[#b91c1c] shrink-0 mt-0.5" />
        <div className="text-xs sm:text-sm text-[#991b1b] leading-relaxed">
          <strong>Atenção LGPD (Reabilitação):</strong> Proibido fotografar rosto de pacientes, crachás ou prontuários abertos. Foque apenas em equipamentos, etiquetas, planilhas em branco e ambientes.
        </div>
      </div>

      {sentToast && (
        <div className="p-4 rounded-2xl bg-[#10b981]/15 border border-[#10b981]/30 flex items-center gap-2.5 text-sm font-medium text-[#047857]">
          <CheckCircle2 className="w-5 h-5 shrink-0" />
          <span>Registro enviado com sucesso para conferência do gestor da área.</span>
        </div>
      )}

      {/* Clean Human Mission Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {missoes.map((req) => {
          const reqEvs = evidencias.filter((e) => e.projeto_requisito_id === req.id);
          const devolvida = reqEvs.find((e) => e.etapa === 'devolvida');
          const aprovada = reqEvs.find((e) => e.etapa === 'aprovada');
          const aguardando = reqEvs.find(
            (e) => e.etapa === 'aguardando_gestor' || e.etapa === 'aguardando_consultor'
          );

          return (
            <div
              key={req.id}
              className="bg-white border border-slate-200 rounded-2xl p-5 shadow-sm flex flex-col justify-between gap-4"
            >
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="font-medium text-slate-500">
                    {req.prazo ? `Prazo: ${formatDateBR(req.prazo)}` : 'Sem prazo crítico'}
                  </span>
                  {aprovada ? (
                    <span className="font-semibold text-[#047857] inline-flex items-center gap-1">
                      <CheckCircle2 className="w-4 h-4" /> Concluída
                    </span>
                  ) : devolvida ? (
                    <span className="font-semibold text-[#b91c1c] inline-flex items-center gap-1">
                      <RotateCcw className="w-4 h-4" /> Precisa reenviar
                    </span>
                  ) : aguardando ? (
                    <span className="font-semibold text-[#b45309] inline-flex items-center gap-1">
                      <Clock className="w-4 h-4" /> Em conferência
                    </span>
                  ) : (
                    <span className="font-semibold text-slate-600">Aguardando envio</span>
                  )}
                </div>

                <h2 className="text-base font-semibold text-slate-900 leading-snug">
                  {req.titulo_humano}
                </h2>
                <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                  Como comprovar: {req.orientacao_evidencia}
                </p>

                {devolvida && (
                  <div className="p-3 rounded-xl bg-[#ef4444]/10 text-xs text-[#b91c1c]">
                    <strong>Ajuste solicitado:</strong> {devolvida.motivo_devolucao}
                    {devolvida.comentario_revisao ? ` — ${devolvida.comentario_revisao}` : ''}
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
              disabled={!lgpdConfirmado}
              className="min-h-[44px] px-5 py-2 rounded-xl bg-[#c7a23a] hover:bg-[#b08d2b] text-[#182332] text-xs font-semibold disabled:opacity-50"
            >
              Enviar Agora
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
              {arquivoNome ? arquivoNome : 'Toque para abrir a câmera ou escolher arquivo'}
            </span>
            <span className="text-[11px] text-slate-500 mt-0.5">Foto JPG/PNG ou PDF</span>
            <input
              type="file"
              accept="image/*,.pdf"
              capture="environment"
              onChange={handleFile}
              className="sr-only"
            />
          </label>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              O que você está enviando?
            </label>
            <input
              type="text"
              required
              value={titulo}
              onChange={(e) => setTitulo(e.target.value)}
              className="w-full min-h-[44px] px-3 py-2 text-xs border border-slate-200 rounded-xl"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Observação rápida (opcional)
            </label>
            <input
              type="text"
              value={obs}
              onChange={(e) => setObs(e.target.value)}
              placeholder="Ex: Conferido hoje no turno da manhã"
              className="w-full min-h-[44px] px-3 py-2 text-xs border border-slate-200 rounded-xl"
            />
          </div>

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
