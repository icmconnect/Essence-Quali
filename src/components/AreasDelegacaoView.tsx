import React, { useState } from 'react';
import {
  Ban,
  CheckCircle2,
  Copy,
  Link2,
  MessageCircle,
  Plus,
  Send,
  UserPlus,
  Users,
} from 'lucide-react';
import type {
  LinkAcesso,
  Membro,
  Pendencia,
  Requisito,
  Setor,
} from '../types/quali';
import { formatDateBR } from '../utils/onaMetrics';
import { Modal } from './ui/ModalAndDrawer';

interface AreasDelegacaoViewProps {
  unidadeId: string;
  setores: Setor[];
  membros: Membro[];
  requisitos: Requisito[];
  pendencias: Pendencia[];
  evidencias: Array<{
    id: string;
    setor_id: string | null;
    status: string;
  }>;
  linksAcesso: LinkAcesso[];
  onCreateSetor: (payload: {
    nome: string;
    responsavel_nome: string | null;
    responsavel_contato: string | null;
  }) => Promise<void>;
  onUpdateSetorResponsavel: (
    setorId: string,
    responsavelNome: string,
    responsavelContato: string
  ) => Promise<void>;
  onAddMembro: (payload: {
    nome: string;
    papel: string;
    setor_id: string | null;
  }) => Promise<void>;
  onDelegateRequisito: (payload: {
    requisito_id: string;
    setor_id: string;
    responsavel_nome: string | null;
    responsavel_contato: string | null;
    prazo: string | null;
  }) => Promise<void>;
  onCreateLinkAcesso: (payload: {
    setor_id: string | null;
    destinatario: string;
    expira_em: string;
  }) => Promise<{ link: LinkAcesso; rawToken: string }>;
  onRevokeLinkAcesso: (linkId: string) => Promise<void>;
  onTestMagicLink: (rawToken: string) => Promise<void>;
}

export const AreasDelegacaoView: React.FC<AreasDelegacaoViewProps> = ({
  setores,
  membros,
  requisitos,
  pendencias,
  evidencias,
  linksAcesso,
  onCreateSetor,
  onUpdateSetorResponsavel,
  onAddMembro,
  onDelegateRequisito,
  onCreateLinkAcesso,
  onRevokeLinkAcesso,
  onTestMagicLink,
}) => {
  // Modal: Novo Setor
  const [novoSetorOpen, setNovoSetorOpen] = useState(false);
  const [setorNome, setSetorNome] = useState('');
  const [setorRespNome, setSetorRespNome] = useState('');
  const [setorRespContato, setSetorRespContato] = useState('');
  const [savingSetor, setSavingSetor] = useState(false);

  // Modal: Vincular Responsável
  const [editSetorResp, setEditSetorResp] = useState<Setor | null>(null);
  const [respNomeInput, setRespNomeInput] = useState('');
  const [respContatoInput, setRespContatoInput] = useState('');
  const [savingResp, setSavingResp] = useState(false);

  // Modal: Novo Membro
  const [novoMembroSetor, setNovoMembroSetor] = useState<Setor | null>(null);
  const [membroNome, setMembroNome] = useState('');
  const [membroPapel, setMembroPapel] = useState('executor');
  const [savingMembro, setSavingMembro] = useState(false);

  // Modal: Delegar Requisito
  const [delegarOpen, setDelegarOpen] = useState(false);
  const [delReqId, setDelReqId] = useState(requisitos[0]?.id ?? '');
  const [delSetorId, setDelSetorId] = useState(setores[0]?.id ?? '');
  const [delRespNome, setDelRespNome] = useState('');
  const [delRespContato, setDelRespContato] = useState('');
  const [delPrazo, setDelPrazo] = useState('');
  const [savingDel, setSavingDel] = useState(false);

  // Modal: Gerar Link de Acesso + Immediate Generated URL Modal
  const [linkModalSetor, setLinkModalSetor] = useState<Setor | null>(null);
  const [linkDestinatario, setLinkDestinatario] = useState('');
  const [linkExpiraEm, setLinkExpiraEm] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() + 30);
    return d.toISOString().slice(0, 10);
  });
  const [savingLink, setSavingLink] = useState(false);

  const [generatedTokenInfo, setGeneratedTokenInfo] = useState<{
    rawToken: string;
    destinatario: string;
    setorNome: string;
  } | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const handleCreateSetorSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!setorNome.trim()) return;
    setSavingSetor(true);
    try {
      await onCreateSetor({
        nome: setorNome.trim(),
        responsavel_nome: setorRespNome.trim() || null,
        responsavel_contato: setorRespContato.trim() || null,
      });
      setSetorNome('');
      setSetorRespNome('');
      setSetorRespContato('');
      setNovoSetorOpen(false);
    } finally {
      setSavingSetor(false);
    }
  };

  const handleEditRespSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editSetorResp || !respNomeInput.trim()) return;
    setSavingResp(true);
    try {
      await onUpdateSetorResponsavel(
        editSetorResp.id,
        respNomeInput.trim(),
        respContatoInput.trim()
      );
      setEditSetorResp(null);
      setRespNomeInput('');
      setRespContatoInput('');
    } finally {
      setSavingResp(false);
    }
  };

  const handleAddMembroSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!novoMembroSetor || !membroNome.trim()) return;
    setSavingMembro(true);
    try {
      await onAddMembro({
        nome: membroNome.trim(),
        papel: membroPapel,
        setor_id: novoMembroSetor.id,
      });
      setNovoMembroSetor(null);
      setMembroNome('');
    } finally {
      setSavingMembro(false);
    }
  };

  const handleDelegarSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const targetReq = delReqId || requisitos[0]?.id;
    const targetSetor = delSetorId || setores[0]?.id;
    if (!targetReq || !targetSetor) return;
    setSavingDel(true);
    try {
      await onDelegateRequisito({
        requisito_id: targetReq,
        setor_id: targetSetor,
        responsavel_nome: delRespNome.trim() || null,
        responsavel_contato: delRespContato.trim() || null,
        prazo: delPrazo || null,
      });
      setDelegarOpen(false);
    } finally {
      setSavingDel(false);
    }
  };

  const handleCreateLinkSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!linkModalSetor || !linkDestinatario.trim()) return;
    setSavingLink(true);
    try {
      const isoExpira = `${linkExpiraEm}T23:59:59Z`;
      const result = await onCreateLinkAcesso({
        setor_id: linkModalSetor.id,
        destinatario: linkDestinatario.trim(),
        expira_em: isoExpira,
      });
      setGeneratedTokenInfo({
        rawToken: result.rawToken,
        destinatario: linkDestinatario.trim(),
        setorNome: linkModalSetor.nome,
      });
      setLinkModalSetor(null);
      setLinkDestinatario('');
    } finally {
      setSavingLink(false);
    }
  };

  const copyText = (text: string, key: string) => {
    navigator.clipboard?.writeText(text);
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 2400);
  };

  const todayStr = new Date().toISOString().slice(0, 10);

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <div className="text-xs text-slate-500">
            Setores da Unidade · Equipe (public.membros) · Links Mágicos (public.links_acesso)
          </div>
          <h1 className="text-2xl font-semibold text-slate-900 tracking-tight mt-1">
            Setores, Equipe & Links de Acesso
          </h1>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            disabled={requisitos.length === 0 || setores.length === 0}
            onClick={() => {
              setDelReqId(requisitos[0]?.id ?? '');
              setDelSetorId(setores[0]?.id ?? '');
              setDelegarOpen(true);
            }}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-medium text-slate-700 disabled:opacity-50"
          >
            <Send className="w-3.5 h-3.5 text-[#182332]" />
            Delegar Requisito
          </button>
          <button
            type="button"
            onClick={() => setNovoSetorOpen(true)}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#c7a23a] hover:bg-[#b08d2b] text-[#182332] text-xs font-semibold shadow-sm"
          >
            <Plus className="w-4 h-4" />
            Novo Setor
          </button>
        </div>
      </div>

      {/* Setores Grid */}
      {setores.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl p-12 text-center shadow-sm">
          <Users className="w-8 h-8 text-slate-300 mx-auto mb-2" />
          <div className="text-sm font-semibold text-slate-900">
            Nenhum setor cadastrado nesta unidade
          </div>
          <p className="text-xs text-slate-500 mt-1">
            Crie o primeiro setor para delegar requisitos e emitir links de acesso rápido via WhatsApp.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {setores.map((setor) => {
            const setorReqs = requisitos.filter(
              (r) => r.setor_id === setor.id && r.aplicavel
            );
            const abertas = setorReqs.filter((r) => r.situacao !== 'atende').length;
            const atrasadas = pendencias.filter(
              (p) =>
                p.setor_id === setor.id &&
                p.status !== 'concluida' &&
                p.status !== 'cancelada' &&
                p.prazo &&
                p.prazo < todayStr
            ).length;
            const emRevisao = evidencias.filter(
              (e) =>
                e.setor_id === setor.id &&
                (e.status === 'pendente' || e.status === 'em_revisao')
            ).length;
            const concluidas = setorReqs.filter((r) => r.situacao === 'atende').length;
            const equipe = membros.filter((m) => m.setor_id === setor.id && m.ativo);

            return (
              <div
                key={setor.id}
                className="bg-white border border-slate-200 rounded-xl p-5 shadow-sm flex flex-col justify-between space-y-4"
              >
                <div>
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <div className="text-xs font-mono text-slate-400">{setor.slug}</div>
                      <h2 className="text-base font-semibold text-slate-900 mt-0.5">
                        {setor.nome}
                      </h2>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setLinkModalSetor(setor);
                        setLinkDestinatario(
                          setor.responsavel_nome ?? `Equipe ${setor.nome}`
                        );
                      }}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 text-xs font-medium text-slate-700 shrink-0"
                    >
                      <Link2 className="w-3.5 h-3.5 text-[#c7a23a]" />
                      Gerar Link Mágico
                    </button>
                  </div>

                  {/* Responsável & Team */}
                  <div className="mt-4 pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2 text-xs">
                    <div>
                      <span className="text-slate-500">Responsável: </span>
                      {setor.responsavel_nome ? (
                        <button
                          type="button"
                          onClick={() => {
                            setEditSetorResp(setor);
                            setRespNomeInput(setor.responsavel_nome ?? '');
                            setRespContatoInput(setor.responsavel_contato ?? '');
                          }}
                          className="font-semibold text-slate-900 hover:text-[#9a7b22]"
                        >
                          {setor.responsavel_nome}
                          {setor.responsavel_contato ? ` (${setor.responsavel_contato})` : ''}
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => {
                            setEditSetorResp(setor);
                            setRespNomeInput('');
                            setRespContatoInput('');
                          }}
                          className="font-semibold text-[#b45309] underline-offset-2 hover:underline"
                        >
                          A definir (Vincular agora)
                        </button>
                      )}
                    </div>

                    <button
                      type="button"
                      onClick={() => setNovoMembroSetor(setor)}
                      className="inline-flex items-center gap-1 text-slate-600 hover:text-[#182332] font-medium"
                    >
                      <UserPlus className="w-3.5 h-3.5" />
                      Equipe ({equipe.length})
                    </button>
                  </div>

                  {equipe.length > 0 && (
                    <div className="mt-2 text-xs text-slate-500 truncate">
                      Membros: {equipe.map((m) => `${m.nome} (${m.papel})`).join(' · ')}
                    </div>
                  )}
                </div>

                {/* Workload Metrics */}
                <div className="pt-3 border-t border-slate-100 grid grid-cols-4 gap-2 text-center">
                  <div>
                    <div className="text-lg font-semibold font-mono tabular-nums text-slate-900">
                      {abertas}
                    </div>
                    <div className="text-[11px] text-slate-500">Pendentes</div>
                  </div>
                  <div>
                    <div className="text-lg font-semibold font-mono tabular-nums text-[#b91c1c]">
                      {atrasadas}
                    </div>
                    <div className="text-[11px] text-slate-500">Atrasadas</div>
                  </div>
                  <div>
                    <div className="text-lg font-semibold font-mono tabular-nums text-[#b45309]">
                      {emRevisao}
                    </div>
                    <div className="text-[11px] text-slate-500">Em Revisão</div>
                  </div>
                  <div>
                    <div className="text-lg font-semibold font-mono tabular-nums text-[#047857]">
                      {concluidas}
                    </div>
                    <div className="text-[11px] text-slate-500">Conformes</div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Links de Acesso Emitidos (public.links_acesso) */}
      <section className="bg-white border border-slate-200 rounded-xl shadow-sm overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Links de Acesso Emitidos (links_acesso)
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Tokens protegidos por SHA-256 (token_hash) para envio de evidências na ponta via celular
            </p>
          </div>
          <Users className="w-4 h-4 text-slate-400" />
        </div>

        {linksAcesso.length === 0 ? (
          <div className="p-8 text-center text-xs text-slate-500">
            Nenhum link de acesso emitido para este projeto ainda.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-medium text-slate-500">
                  <th className="py-3 px-6">Destinatário / Setor</th>
                  <th className="py-3 px-4">Hash (token_hash)</th>
                  <th className="py-3 px-4">Expira em</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-6 text-right">Ações</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {linksAcesso.map((link) => {
                  const setor = setores.find((s) => s.id === link.setor_id);
                  const expired = new Date(link.expira_em) < new Date();
                  const active = !link.revogado && !expired;
                  return (
                    <tr key={link.id} className="hover:bg-slate-50/70">
                      <td className="py-3.5 px-6">
                        <div className="font-semibold text-slate-900">
                          {link.destinatario ?? 'Equipe do Setor'}
                        </div>
                        <div className="text-[11px] text-slate-500">
                          {setor?.nome ?? 'Todos setores'}
                        </div>
                      </td>
                      <td className="py-3.5 px-4 font-mono text-slate-500">
                        {link.token_hash.slice(0, 14)}…
                      </td>
                      <td className="py-3.5 px-4 font-mono tabular-nums text-slate-600">
                        {formatDateBR(link.expira_em)}
                      </td>
                      <td className="py-3.5 px-4">
                        <span
                          className={`font-semibold ${
                            active ? 'text-[#047857]' : 'text-slate-400'
                          }`}
                        >
                          {link.revogado ? 'Revogado' : expired ? 'Expirado' : 'Ativo'}
                        </span>
                      </td>
                      <td className="py-3.5 px-6 text-right whitespace-nowrap space-x-2">
                        {active && (
                          <button
                            type="button"
                            onClick={() => onRevokeLinkAcesso(link.id)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[#ef4444]/30 text-[#b91c1c] hover:bg-[#ef4444]/10"
                          >
                            <Ban className="w-3 h-3" />
                            Revogar
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Modal: Novo Setor */}
      <Modal
        open={novoSetorOpen}
        onClose={() => setNovoSetorOpen(false)}
        title="Cadastrar Novo Setor"
        subtitle="Salvo diretamente em public.setores para a unidade atual"
        maxWidthClass="max-w-md"
        footer={
          <>
            <button
              type="button"
              onClick={() => setNovoSetorOpen(false)}
              className="px-4 py-2 rounded-lg border border-slate-200 bg-white text-xs font-medium text-slate-700"
            >
              Cancelar
            </button>
            <button
              type="submit"
              form="form-novo-setor"
              disabled={savingSetor || !setorNome.trim()}
              className="px-4 py-2 rounded-lg bg-[#c7a23a] hover:bg-[#b08d2b] text-[#182332] text-xs font-semibold disabled:opacity-50"
            >
              {savingSetor ? 'Salvando...' : 'Salvar Setor'}
            </button>
          </>
        }
      >
        <form id="form-novo-setor" onSubmit={handleCreateSetorSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Nome do Setor *
            </label>
            <input
              type="text"
              required
              value={setorNome}
              onChange={(e) => setSetorNome(e.target.value)}
              placeholder="Ex: Enfermagem / CME / Farmácia"
              className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Responsável (Opcional)
            </label>
            <input
              type="text"
              value={setorRespNome}
              onChange={(e) => setSetorRespNome(e.target.value)}
              placeholder="Nome do responsável pelo setor"
              className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Contato / WhatsApp (Opcional)
            </label>
            <input
              type="text"
              value={setorRespContato}
              onChange={(e) => setSetorRespContato(e.target.value)}
              placeholder="(18) 99999-0000 ou e-mail"
              className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg"
            />
          </div>
        </form>
      </Modal>

      {/* Modal: Vincular Responsável ao Setor */}
      <Modal
        open={Boolean(editSetorResp)}
        onClose={() => setEditSetorResp(null)}
        title={`Responsável · ${editSetorResp?.nome ?? ''}`}
        maxWidthClass="max-w-md"
        footer={
          <>
            <button
              type="button"
              onClick={() => setEditSetorResp(null)}
              className="px-4 py-2 rounded-lg border border-slate-200 bg-white text-xs font-medium text-slate-700"
            >
              Cancelar
            </button>
            <button
              type="submit"
              form="form-edit-resp"
              disabled={savingResp || !respNomeInput.trim()}
              className="px-4 py-2 rounded-lg bg-[#182332] text-white text-xs font-semibold disabled:opacity-50"
            >
              {savingResp ? 'Salvando...' : 'Salvar Responsável'}
            </button>
          </>
        }
      >
        <form id="form-edit-resp" onSubmit={handleEditRespSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Nome do Responsável *
            </label>
            <input
              type="text"
              required
              value={respNomeInput}
              onChange={(e) => setRespNomeInput(e.target.value)}
              className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Contato / WhatsApp / E-mail
            </label>
            <input
              type="text"
              value={respContatoInput}
              onChange={(e) => setRespContatoInput(e.target.value)}
              className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg"
            />
          </div>
        </form>
      </Modal>

      {/* Modal: Adicionar Membro */}
      <Modal
        open={Boolean(novoMembroSetor)}
        onClose={() => setNovoMembroSetor(null)}
        title={`Adicionar Membro · ${novoMembroSetor?.nome ?? ''}`}
        maxWidthClass="max-w-md"
        footer={
          <>
            <button
              type="button"
              onClick={() => setNovoMembroSetor(null)}
              className="px-4 py-2 rounded-lg border border-slate-200 bg-white text-xs font-medium text-slate-700"
            >
              Cancelar
            </button>
            <button
              type="submit"
              form="form-novo-membro"
              disabled={savingMembro || !membroNome.trim()}
              className="px-4 py-2 rounded-lg bg-[#182332] text-white text-xs font-semibold disabled:opacity-50"
            >
              {savingMembro ? 'Adicionando...' : 'Adicionar Membro'}
            </button>
          </>
        }
      >
        <form id="form-novo-membro" onSubmit={handleAddMembroSubmit} className="space-y-3">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Nome Completo *
            </label>
            <input
              type="text"
              required
              value={membroNome}
              onChange={(e) => setMembroNome(e.target.value)}
              className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Papel (membros.papel)
            </label>
            <select
              value={membroPapel}
              onChange={(e) => setMembroPapel(e.target.value)}
              className="w-full px-3 py-2 text-xs bg-white border border-slate-200 rounded-lg"
            >
              <option value="executor">Executor (Ponta / Coleta)</option>
              <option value="gestor">Gestor de Setor</option>
              <option value="consultor">Consultor ONA</option>
              <option value="admin">Administrador</option>
            </select>
          </div>
        </form>
      </Modal>

      {/* Modal: Delegar Requisito */}
      <Modal
        open={delegarOpen}
        onClose={() => setDelegarOpen(false)}
        title="Delegar Requisito & Criar Pendência"
        subtitle="Vincula o requisito ao setor e registra pendência com prazo em public.pendencias"
        maxWidthClass="max-w-lg"
        footer={
          <>
            <button
              type="button"
              onClick={() => setDelegarOpen(false)}
              className="px-4 py-2 rounded-lg border border-slate-200 bg-white text-xs font-medium text-slate-700"
            >
              Cancelar
            </button>
            <button
              type="submit"
              form="form-delegar-req"
              disabled={savingDel}
              className="px-4 py-2 rounded-lg bg-[#c7a23a] hover:bg-[#b08d2b] text-[#182332] text-xs font-semibold disabled:opacity-50"
            >
              {savingDel ? 'Delegando...' : 'Confirmar Delegação'}
            </button>
          </>
        }
      >
        <form id="form-delegar-req" onSubmit={handleDelegarSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Requisito</label>
            <select
              value={delReqId}
              onChange={(e) => setDelReqId(e.target.value)}
              className="w-full px-3 py-2 text-xs bg-white border border-slate-200 rounded-lg"
            >
              {requisitos.slice(0, 250).map((r) => (
                <option key={r.id} value={r.id}>
                  {r.codigo} · {r.titulo_humano}
                </option>
              ))}
            </select>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Setor Destino
              </label>
              <select
                value={delSetorId}
                onChange={(e) => setDelSetorId(e.target.value)}
                className="w-full px-3 py-2 text-xs bg-white border border-slate-200 rounded-lg"
              >
                {setores.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.nome}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Prazo Limite
              </label>
              <input
                type="date"
                value={delPrazo}
                onChange={(e) => setDelPrazo(e.target.value)}
                className="w-full px-3 py-2 text-xs font-mono border border-slate-200 rounded-lg"
              />
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Nome do Responsável (Opcional)
              </label>
              <input
                type="text"
                value={delRespNome}
                onChange={(e) => setDelRespNome(e.target.value)}
                className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Contato / WhatsApp (Opcional)
              </label>
              <input
                type="text"
                value={delRespContato}
                onChange={(e) => setDelRespContato(e.target.value)}
                className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg"
              />
            </div>
          </div>
        </form>
      </Modal>

      {/* Modal: Gerar Link de Acesso */}
      <Modal
        open={Boolean(linkModalSetor)}
        onClose={() => setLinkModalSetor(null)}
        title={`Gerar Link de Acesso · ${linkModalSetor?.nome ?? ''}`}
        subtitle="Emite token SHA-256 em links_acesso pronto para envio no WhatsApp"
        maxWidthClass="max-w-md"
        footer={
          <>
            <button
              type="button"
              onClick={() => setLinkModalSetor(null)}
              className="px-4 py-2 rounded-lg border border-slate-200 bg-white text-xs font-medium text-slate-700"
            >
              Cancelar
            </button>
            <button
              type="submit"
              form="form-magic-link"
              disabled={savingLink || !linkDestinatario.trim()}
              className="px-4 py-2 rounded-lg bg-[#c7a23a] hover:bg-[#b08d2b] text-[#182332] text-xs font-semibold disabled:opacity-50"
            >
              {savingLink ? 'Emitindo...' : 'Gerar Link Mágico'}
            </button>
          </>
        }
      >
        <form id="form-magic-link" onSubmit={handleCreateLinkSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Destinatário (destinatario) *
            </label>
            <input
              type="text"
              required
              value={linkDestinatario}
              onChange={(e) => setLinkDestinatario(e.target.value)}
              placeholder="Ex: Enf. Maria Clara — Coord. Assistencial"
              className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Data de Expiração *
            </label>
            <input
              type="date"
              required
              value={linkExpiraEm}
              onChange={(e) => setLinkExpiraEm(e.target.value)}
              className="w-full px-3 py-2 text-xs font-mono border border-slate-200 rounded-lg"
            />
          </div>
        </form>
      </Modal>

      {/* Modal: Link Gerado com Sucesso (Copiar URL + WhatsApp) */}
      <Modal
        open={Boolean(generatedTokenInfo)}
        onClose={() => setGeneratedTokenInfo(null)}
        title="Link de Acesso Emitido com Sucesso"
        subtitle="Copie agora a URL ou a mensagem para WhatsApp (o token bruto não é armazenado em texto claro no banco)"
        maxWidthClass="max-w-lg"
        footer={
          <button
            type="button"
            onClick={() => setGeneratedTokenInfo(null)}
            className="px-4 py-2 rounded-lg bg-[#182332] text-white text-xs font-semibold"
          >
            Concluir
          </button>
        }
      >
        {generatedTokenInfo && (
          <div className="space-y-4">
            <div className="p-3.5 rounded-xl bg-[#10b981]/10 border border-[#10b981]/25 flex items-start gap-2.5 text-xs text-[#047857]">
              <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
              <div>
                Link criado para <strong>{generatedTokenInfo.destinatario}</strong> (Setor:{' '}
                <strong>{generatedTokenInfo.setorNome}</strong>).
              </div>
            </div>

            <div>
              <div className="text-xs font-medium text-slate-700 mb-1">URL Direta</div>
              <div className="p-3 rounded-lg bg-slate-50 border border-slate-200 font-mono text-xs text-slate-800 break-all">
                {`${window.location.origin}/?magic=${generatedTokenInfo.rawToken}`}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() =>
                  copyText(
                    `${window.location.origin}/?magic=${generatedTokenInfo.rawToken}`,
                    'url'
                  )
                }
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-medium text-slate-700"
              >
                <Copy className="w-3.5 h-3.5" />
                {copiedKey === 'url' ? 'URL Copiada!' : 'Copiar URL'}
              </button>

              <button
                type="button"
                onClick={() =>
                  copyText(
                    `Olá ${generatedTokenInfo.destinatario}! Segue o seu link de acesso ao Essence Quali para envio de evidências do setor ${generatedTokenInfo.setorNome}:\n${window.location.origin}/?magic=${generatedTokenInfo.rawToken}`,
                    'wpp'
                  )
                }
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#10b981] hover:bg-[#059669] text-white text-xs font-semibold"
              >
                <MessageCircle className="w-3.5 h-3.5" />
                {copiedKey === 'wpp' ? 'Texto Copiado!' : 'Copiar p/ WhatsApp'}
              </button>

              <button
                type="button"
                onClick={() => {
                  const tok = generatedTokenInfo.rawToken;
                  setGeneratedTokenInfo(null);
                  onTestMagicLink(tok);
                }}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#c7a23a] hover:bg-[#b08d2b] text-[#182332] text-xs font-semibold"
              >
                Testar Tela Ponta
              </button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
};
