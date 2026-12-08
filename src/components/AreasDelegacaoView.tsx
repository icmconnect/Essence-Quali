import React, { useState } from 'react';
import {
  Ban,
  Copy,
  Link2,
  Plus,
  Send,
  UserPlus,
  Users,
} from 'lucide-react';
import type {
  Area,
  EscopoRequisito,
  Evidencia,
  MagicLink,
  Membro,
  ProjetoRequisito,
} from '../types/quali';
import { formatDateBR } from '../utils/onaMetrics';
import { Modal } from './ui/ModalAndDrawer';

interface AreasDelegacaoViewProps {
  areas: Area[];
  membros: Membro[];
  requisitos: ProjetoRequisito[];
  evidencias: Evidencia[];
  magicLinks: MagicLink[];
  onCreateArea: (payload: {
    nome: string;
    gestor_nome: string | null;
    gestor_email: string | null;
    escopo_padrao: EscopoRequisito;
  }) => void;
  onUpdateAreaGestor: (areaId: string, gestorNome: string, gestorEmail: string) => void;
  onAddMembro: (payload: {
    area_id: string;
    nome: string;
    cargo: string;
    email: string;
    papel: Membro['papel'];
  }) => void;
  onDelegateRequisito: (
    reqId: string,
    areaId: string,
    membroId: string,
    prazo: string
  ) => void;
  onCreateMagicLink: (payload: {
    area_id: string;
    membro_id: string | null;
    titulo: string;
    expira_em: string;
  }) => void;
  onRevokeMagicLink: (linkId: string) => void;
  onTestMagicLink: (token: string) => void;
}

export const AreasDelegacaoView: React.FC<AreasDelegacaoViewProps> = ({
  areas,
  membros,
  requisitos,
  evidencias,
  magicLinks,
  onCreateArea,
  onUpdateAreaGestor,
  onAddMembro,
  onDelegateRequisito,
  onCreateMagicLink,
  onRevokeMagicLink,
  onTestMagicLink,
}) => {
  // Modals
  const [novaAreaOpen, setNovaAreaOpen] = useState(false);
  const [areaNome, setAreaNome] = useState('');
  const [areaGestorNome, setAreaGestorNome] = useState('');
  const [areaGestorEmail, setAreaGestorEmail] = useState('');
  const [areaEscopo, setAreaEscopo] = useState<EscopoRequisito>('unidade');

  const [vincularGestorArea, setVincularGestorArea] = useState<Area | null>(null);
  const [gestorNomeInput, setGestorNomeInput] = useState('');
  const [gestorEmailInput, setGestorEmailInput] = useState('');

  const [novoMembroArea, setNovoMembroArea] = useState<Area | null>(null);
  const [membroNome, setMembroNome] = useState('');
  const [membroCargo, setMembroCargo] = useState('');
  const [membroEmail, setMembroEmail] = useState('');
  const [membroPapel, setMembroPapel] = useState<Membro['papel']>('executor');

  const [delegarOpen, setDelegarOpen] = useState(false);
  const [delReqId, setDelReqId] = useState(requisitos[0]?.id ?? '');
  const [delAreaId, setDelAreaId] = useState(areas[0]?.id ?? '');
  const [delMembroId, setDelMembroId] = useState(membros[0]?.id ?? '');
  const [delPrazo, setDelPrazo] = useState('2026-12-20');

  const [magicModalArea, setMagicModalArea] = useState<Area | null>(null);
  const [mlTitulo, setMlTitulo] = useState('');
  const [mlMembroId, setMlMembroId] = useState('');
  const [mlExpiraEm, setMlExpiraEm] = useState('2027-01-31');
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const handleCreateAreaSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!areaNome.trim()) return;
    onCreateArea({
      nome: areaNome.trim(),
      gestor_nome: areaGestorNome.trim() || null,
      gestor_email: areaGestorEmail.trim() || null,
      escopo_padrao: areaEscopo,
    });
    setAreaNome('');
    setAreaGestorNome('');
    setAreaGestorEmail('');
    setNovaAreaOpen(false);
  };

  const handleVincularGestorSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!vincularGestorArea || !gestorNomeInput.trim()) return;
    onUpdateAreaGestor(
      vincularGestorArea.id,
      gestorNomeInput.trim(),
      gestorEmailInput.trim()
    );
    setVincularGestorArea(null);
    setGestorNomeInput('');
    setGestorEmailInput('');
  };

  const handleAddMembroSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!novoMembroArea || !membroNome.trim()) return;
    onAddMembro({
      area_id: novoMembroArea.id,
      nome: membroNome.trim(),
      cargo: membroCargo.trim() || 'Profissional Assistencial',
      email: membroEmail.trim(),
      papel: membroPapel,
    });
    setNovoMembroArea(null);
    setMembroNome('');
    setMembroCargo('');
    setMembroEmail('');
  };

  const handleDelegarSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!delReqId || !delAreaId) return;
    onDelegateRequisito(delReqId, delAreaId, delMembroId, delPrazo);
    setDelegarOpen(false);
  };

  const handleMagicSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!magicModalArea || !mlTitulo.trim()) return;
    onCreateMagicLink({
      area_id: magicModalArea.id,
      membro_id: mlMembroId || null,
      titulo: mlTitulo.trim(),
      expira_em: mlExpiraEm,
    });
    setMagicModalArea(null);
    setMlTitulo('');
  };

  const copyMagicUrl = (link: MagicLink) => {
    const url = `${window.location.origin}/?magic=${link.token}`;
    navigator.clipboard?.writeText(url);
    setCopiedId(link.id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <div className="text-xs text-slate-500">
            Cadastro progressivo de setores · Delegação granular · Links Mágicos
          </div>
          <h1 className="text-2xl font-semibold text-slate-900 tracking-tight mt-1">
            Áreas, Equipe & Delegação
          </h1>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={() => setDelegarOpen(true)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-medium text-slate-700"
          >
            <Send className="w-3.5 h-3.5 text-[#182332]" />
            Delegar Requisito
          </button>
          <button
            type="button"
            onClick={() => setNovaAreaOpen(true)}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#c7a23a] hover:bg-[#b08d2b] text-[#182332] text-xs font-semibold shadow-sm"
          >
            <Plus className="w-4 h-4" />
            Nova Área / Setor
          </button>
        </div>
      </div>

      {/* Areas Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {areas.map((area) => {
          const areaReqs = requisitos.filter(
            (r) => r.area_id === area.id && r.situacao !== 'nao_aplicavel'
          );
          const abertas = areaReqs.filter((r) => r.situacao !== 'atende').length;
          const atrasadas = areaReqs.filter(
            (r) => r.atrasado && r.situacao !== 'atende'
          ).length;
          const emRevisao = evidencias.filter(
            (e) =>
              e.area_id === area.id &&
              (e.etapa === 'aguardando_gestor' || e.etapa === 'aguardando_consultor')
          ).length;
          const concluidas = areaReqs.filter((r) => r.situacao === 'atende').length;
          const equipe = membros.filter((m) => m.area_id === area.id);

          return (
            <div
              key={area.id}
              className="bg-white border border-slate-200 rounded-xl p-5 shadow-sm flex flex-col justify-between space-y-4"
            >
              <div>
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="text-xs text-slate-500">
                      {area.escopo_padrao === 'rede'
                        ? 'Governança de Rede'
                        : 'Execução Local da Unidade'}
                    </div>
                    <h2 className="text-base font-semibold text-slate-900 mt-0.5">
                      {area.nome}
                    </h2>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setMagicModalArea(area);
                      setMlTitulo(`Missões ${area.nome}`);
                      setMlMembroId(equipe[0]?.id ?? '');
                    }}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 text-xs font-medium text-slate-700 shrink-0"
                  >
                    <Link2 className="w-3.5 h-3.5 text-[#c7a23a]" />
                    Link Mágico
                  </button>
                </div>

                {/* Gestor Principal & Team */}
                <div className="mt-4 pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2 text-xs">
                  <div>
                    <span className="text-slate-500">Gestor Principal: </span>
                    {area.gestor_nome ? (
                      <span className="font-semibold text-slate-900">{area.gestor_nome}</span>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setVincularGestorArea(area)}
                        className="font-semibold text-[#b45309] underline-offset-2 hover:underline"
                      >
                        A definir (Vincular agora)
                      </button>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={() => setNovoMembroArea(area)}
                    className="inline-flex items-center gap-1 text-slate-600 hover:text-[#182332] font-medium"
                  >
                    <UserPlus className="w-3.5 h-3.5" />
                    Equipe ({equipe.length})
                  </button>
                </div>

                {equipe.length > 0 && (
                  <div className="mt-2 text-xs text-slate-500 truncate">
                    Apoio: {equipe.map((m) => m.nome).join(' · ')}
                  </div>
                )}
              </div>

              {/* Workload Metrics */}
              <div className="pt-3 border-t border-slate-100 grid grid-cols-4 gap-2 text-center">
                <div>
                  <div className="text-lg font-semibold font-mono tabular-nums text-slate-900">
                    {abertas}
                  </div>
                  <div className="text-[11px] text-slate-500">Abertas</div>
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
                  <div className="text-[11px] text-slate-500">Concluídas</div>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Links Mágicos Ativos e Expiração */}
      <section className="bg-white border border-slate-200 rounded-xl shadow-sm overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Links Mágicos Emitidos (Acesso Zero Atrito via Celular)
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Acesso direto sem senha para envio de evidências na ponta com controle de validade e revogação imediata
            </p>
          </div>
          <Users className="w-4 h-4 text-slate-400" />
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-medium text-slate-500">
                <th className="py-3 px-6">Missão / Área</th>
                <th className="py-3 px-4">Token</th>
                <th className="py-3 px-4">Validade</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-6 text-right">Ações</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {magicLinks.map((link) => {
                const area = areas.find((a) => a.id === link.area_id);
                return (
                  <tr key={link.id} className="hover:bg-slate-50/70">
                    <td className="py-3.5 px-6">
                      <div className="font-semibold text-slate-900">{link.titulo}</div>
                      <div className="text-[11px] text-slate-500">{area?.nome ?? 'Área'}</div>
                    </td>
                    <td className="py-3.5 px-4 font-mono text-slate-700">{link.token}</td>
                    <td className="py-3.5 px-4 font-mono tabular-nums text-slate-600">
                      {formatDateBR(link.expira_em)}
                    </td>
                    <td className="py-3.5 px-4">
                      <span
                        className={`font-semibold ${
                          link.ativo ? 'text-[#047857]' : 'text-slate-400'
                        }`}
                      >
                        {link.ativo ? 'Ativo' : 'Revogado'}
                      </span>
                    </td>
                    <td className="py-3.5 px-6 text-right whitespace-nowrap space-x-2">
                      {link.ativo && (
                        <>
                          <button
                            type="button"
                            onClick={() => onTestMagicLink(link.token)}
                            className="px-2.5 py-1.5 rounded-lg bg-[#182332] text-white text-xs font-medium hover:bg-[#223044]"
                          >
                            Abrir Tela Ponta
                          </button>
                          <button
                            type="button"
                            onClick={() => copyMagicUrl(link)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-50"
                          >
                            <Copy className="w-3 h-3" />
                            {copiedId === link.id ? 'Copiado' : 'Copiar URL'}
                          </button>
                          <button
                            type="button"
                            onClick={() => onRevokeMagicLink(link.id)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[#ef4444]/30 text-[#b91c1c] hover:bg-[#ef4444]/10"
                          >
                            <Ban className="w-3 h-3" />
                            Revogar
                          </button>
                        </>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      {/* Modal: Nova Área (Progressive: allows without manager) */}
      <Modal
        open={novaAreaOpen}
        onClose={() => setNovaAreaOpen(false)}
        title="Cadastrar Nova Área ou Setor"
        subtitle="Você pode iniciar a área sem gestor definido e vincular posteriormente"
        maxWidthClass="max-w-md"
        footer={
          <>
            <button
              type="button"
              onClick={() => setNovaAreaOpen(false)}
              className="px-4 py-2 rounded-lg border border-slate-200 bg-white text-xs font-medium text-slate-700"
            >
              Cancelar
            </button>
            <button
              type="submit"
              form="form-nova-area"
              className="px-4 py-2 rounded-lg bg-[#c7a23a] hover:bg-[#b08d2b] text-[#182332] text-xs font-semibold"
            >
              Salvar Área
            </button>
          </>
        }
      >
        <form id="form-nova-area" onSubmit={handleCreateAreaSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Nome da Área / Setor *
            </label>
            <input
              type="text"
              required
              value={areaNome}
              onChange={(e) => setAreaNome(e.target.value)}
              placeholder="Ex: Hidroterapia & Piscina Terapêutica"
              className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Gestor Principal (Opcional agora)
            </label>
            <input
              type="text"
              value={areaGestorNome}
              onChange={(e) => setAreaGestorNome(e.target.value)}
              placeholder="Deixe vazio para vincular depois"
              className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              E-mail do Gestor (Opcional)
            </label>
            <input
              type="email"
              value={areaGestorEmail}
              onChange={(e) => setAreaGestorEmail(e.target.value)}
              placeholder="gestor@instituicao.org.br"
              className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Escopo Padrão
            </label>
            <select
              value={areaEscopo}
              onChange={(e) => setAreaEscopo(e.target.value as EscopoRequisito)}
              className="w-full px-3 py-2 text-xs bg-white border border-slate-200 rounded-lg"
            >
              <option value="unidade">Execução Local da Unidade</option>
              <option value="rede">Governança de Rede</option>
            </select>
          </div>
        </form>
      </Modal>

      {/* Modal: Vincular Gestor a Área */}
      <Modal
        open={Boolean(vincularGestorArea)}
        onClose={() => setVincularGestorArea(null)}
        title={`Vincular Gestor · ${vincularGestorArea?.nome ?? ''}`}
        maxWidthClass="max-w-md"
        footer={
          <>
            <button
              type="button"
              onClick={() => setVincularGestorArea(null)}
              className="px-4 py-2 rounded-lg border border-slate-200 bg-white text-xs font-medium text-slate-700"
            >
              Cancelar
            </button>
            <button
              type="submit"
              form="form-vincular-gestor"
              className="px-4 py-2 rounded-lg bg-[#182332] text-white text-xs font-semibold"
            >
              Vincular Gestor
            </button>
          </>
        }
      >
        <form id="form-vincular-gestor" onSubmit={handleVincularGestorSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Nome do Gestor Principal
            </label>
            <input
              type="text"
              required
              value={gestorNomeInput}
              onChange={(e) => setGestorNomeInput(e.target.value)}
              placeholder="Ex: Ana Paula Ribeiro (DPO / TI)"
              className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              E-mail Institucional
            </label>
            <input
              type="email"
              value={gestorEmailInput}
              onChange={(e) => setGestorEmailInput(e.target.value)}
              placeholder="ti.lgpd@instituicao.org.br"
              className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg"
            />
          </div>
        </form>
      </Modal>

      {/* Modal: Adicionar Membro à Equipe */}
      <Modal
        open={Boolean(novoMembroArea)}
        onClose={() => setNovoMembroArea(null)}
        title={`Adicionar Profissional · ${novoMembroArea?.nome ?? ''}`}
        maxWidthClass="max-w-md"
        footer={
          <>
            <button
              type="button"
              onClick={() => setNovoMembroArea(null)}
              className="px-4 py-2 rounded-lg border border-slate-200 bg-white text-xs font-medium text-slate-700"
            >
              Cancelar
            </button>
            <button
              type="submit"
              form="form-novo-membro"
              className="px-4 py-2 rounded-lg bg-[#182332] text-white text-xs font-semibold"
            >
              Adicionar à Equipe
            </button>
          </>
        }
      >
        <form id="form-novo-membro" onSubmit={handleAddMembroSubmit} className="space-y-3">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Nome Completo</label>
            <input
              type="text"
              required
              value={membroNome}
              onChange={(e) => setMembroNome(e.target.value)}
              className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Cargo / Função</label>
            <input
              type="text"
              value={membroCargo}
              onChange={(e) => setMembroCargo(e.target.value)}
              placeholder="Ex: Fisioterapeuta Neurofuncional"
              className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">E-mail</label>
            <input
              type="email"
              value={membroEmail}
              onChange={(e) => setMembroEmail(e.target.value)}
              className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Papel no Fluxo</label>
            <select
              value={membroPapel}
              onChange={(e) => setMembroPapel(e.target.value as Membro['papel'])}
              className="w-full px-3 py-2 text-xs bg-white border border-slate-200 rounded-lg"
            >
              <option value="executor">Executor (Ponta / Coleta)</option>
              <option value="gestor">Gestor da Área (Conferência)</option>
              <option value="consultor">Consultor (Aprovação Final)</option>
            </select>
          </div>
        </form>
      </Modal>

      {/* Modal: Delegar Requisito */}
      <Modal
        open={delegarOpen}
        onClose={() => setDelegarOpen(false)}
        title="Delegar Requisito ONA"
        subtitle="Atribua setor, profissional responsável e prazo de entrega"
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
              className="px-4 py-2 rounded-lg bg-[#c7a23a] hover:bg-[#b08d2b] text-[#182332] text-xs font-semibold"
            >
              Confirmar Delegação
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
              {requisitos.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.codigo} · {r.titulo_humano}
                </option>
              ))}
            </select>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Área Destino</label>
              <select
                value={delAreaId}
                onChange={(e) => setDelAreaId(e.target.value)}
                className="w-full px-3 py-2 text-xs bg-white border border-slate-200 rounded-lg"
              >
                {areas.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.nome}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Profissional</label>
              <select
                value={delMembroId}
                onChange={(e) => setDelMembroId(e.target.value)}
                className="w-full px-3 py-2 text-xs bg-white border border-slate-200 rounded-lg"
              >
                <option value="">Qualquer membro da área</option>
                {membros.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.nome}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Prazo Limite</label>
            <input
              type="date"
              value={delPrazo}
              onChange={(e) => setDelPrazo(e.target.value)}
              className="w-full px-3 py-2 text-xs font-mono border border-slate-200 rounded-lg"
            />
          </div>
        </form>
      </Modal>

      {/* Modal: Gerar Link Mágico */}
      <Modal
        open={Boolean(magicModalArea)}
        onClose={() => setMagicModalArea(null)}
        title={`Gerar Link Mágico · ${magicModalArea?.nome ?? ''}`}
        subtitle="Link direto mobile-first para envio de evidências sem login complexo"
        maxWidthClass="max-w-md"
        footer={
          <>
            <button
              type="button"
              onClick={() => setMagicModalArea(null)}
              className="px-4 py-2 rounded-lg border border-slate-200 bg-white text-xs font-medium text-slate-700"
            >
              Cancelar
            </button>
            <button
              type="submit"
              form="form-magic-link"
              className="px-4 py-2 rounded-lg bg-[#c7a23a] hover:bg-[#b08d2b] text-[#182332] text-xs font-semibold"
            >
              Emitir Link Mágico
            </button>
          </>
        }
      >
        <form id="form-magic-link" onSubmit={handleMagicSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Título da Missão / Pacote
            </label>
            <input
              type="text"
              required
              value={mlTitulo}
              onChange={(e) => setMlTitulo(e.target.value)}
              className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Profissional Destinatário (Opcional)
            </label>
            <select
              value={mlMembroId}
              onChange={(e) => setMlMembroId(e.target.value)}
              className="w-full px-3 py-2 text-xs bg-white border border-slate-200 rounded-lg"
            >
              <option value="">Toda a equipe da área</option>
              {membros
                .filter((m) => m.area_id === magicModalArea?.id)
                .map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.nome}
                  </option>
                ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Data de Expiração
            </label>
            <input
              type="date"
              required
              value={mlExpiraEm}
              onChange={(e) => setMlExpiraEm(e.target.value)}
              className="w-full px-3 py-2 text-xs font-mono border border-slate-200 rounded-lg"
            />
          </div>
        </form>
      </Modal>
    </div>
  );
};
