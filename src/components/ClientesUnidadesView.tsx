import React, { useState } from 'react';
import { motion } from 'motion/react';
import {
  Building,
  Building2,
  FolderPlus,
  MapPin,
  Plus,
  Search,
} from 'lucide-react';
import type { Cliente, Projeto, Unidade } from '../types/quali';
import { formatDateBR } from '../utils/onaMetrics';
import { Modal } from './ui/ModalAndDrawer';

interface ClientesUnidadesViewProps {
  clientes: Cliente[];
  unidades: Unidade[];
  projetos: Projeto[];
  onCreateCliente: (nome: string) => Promise<void>;
  onCreateUnidade: (payload: {
    cliente_id: string;
    nome: string;
    cidade_uf: string;
  }) => Promise<void>;
  onSelectProjeto: (projetoId: string) => void;
  onStartProjetoForUnidade: (unidadeId: string) => void;
}

export const ClientesUnidadesView: React.FC<ClientesUnidadesViewProps> = ({
  clientes,
  unidades,
  projetos,
  onCreateCliente,
  onCreateUnidade,
  onSelectProjeto,
  onStartProjetoForUnidade,
}) => {
  const [search, setSearch] = useState('');

  // Modal: Novo Cliente
  const [clienteModalOpen, setClienteModalOpen] = useState(false);
  const [clienteNome, setClienteNome] = useState('');
  const [savingCliente, setSavingCliente] = useState(false);

  // Modal: Nova Unidade
  const [unidadeModalOpen, setUnidadeModalOpen] = useState(false);
  const [uniClienteId, setUniClienteId] = useState(clientes[0]?.id ?? '');
  const [uniNome, setUniNome] = useState('');
  const [uniCidadeUf, setUniCidadeUf] = useState('');
  const [savingUnidade, setSavingUnidade] = useState(false);

  const filteredClientes = clientes.filter((c) => {
    const q = search.trim().toLowerCase();
    if (!q) return true;
    if (c.nome.toLowerCase().includes(q)) return true;
    const cliUnis = unidades.filter((u) => u.cliente_id === c.id);
    return cliUnis.some(
      (u) =>
        u.nome.toLowerCase().includes(q) ||
        u.cidade_uf.toLowerCase().includes(q)
    );
  });

  const handleCreateCliente = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!clienteNome.trim()) return;
    setSavingCliente(true);
    try {
      await onCreateCliente(clienteNome.trim());
      setClienteNome('');
      setClienteModalOpen(false);
    } finally {
      setSavingCliente(false);
    }
  };

  const handleCreateUnidade = async (e: React.FormEvent) => {
    e.preventDefault();
    const targetCli = uniClienteId || clientes[0]?.id;
    if (!targetCli || !uniNome.trim() || !uniCidadeUf.trim()) return;
    setSavingUnidade(true);
    try {
      await onCreateUnidade({
        cliente_id: targetCli,
        nome: uniNome.trim(),
        cidade_uf: uniCidadeUf.trim(),
      });
      setUniNome('');
      setUniCidadeUf('');
      setUnidadeModalOpen(false);
    } finally {
      setSavingUnidade(false);
    }
  };

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <div className="text-xs text-slate-500">
            Estrutura Multi-Tenant Essence · Clientes, Hospitais e Unidades
          </div>
          <h1 className="text-2xl font-semibold text-slate-900 tracking-tight mt-1">
            Clientes & Unidades Assistenciais
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            disabled={clientes.length === 0}
            onClick={() => {
              setUniClienteId(clientes[0]?.id ?? '');
              setUnidadeModalOpen(true);
            }}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-medium text-slate-700 disabled:opacity-50"
          >
            <Building2 className="w-3.5 h-3.5 text-[#182332]" />
            Nova Unidade
          </button>
          <button
            type="button"
            onClick={() => setClienteModalOpen(true)}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#c7a23a] hover:bg-[#b08d2b] text-[#182332] text-xs font-semibold shadow-sm"
          >
            <Plus className="w-4 h-4" />
            Novo Cliente
          </button>
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-sm">
          <div className="text-xs font-semibold text-slate-500">Clientes Ativos</div>
          <div className="text-2xl font-semibold font-mono tabular-nums text-slate-900 mt-2">
            {clientes.length}
          </div>
          <div className="text-xs text-slate-500 mt-1">Organizações / Redes de Saúde</div>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-sm">
          <div className="text-xs font-semibold text-slate-500">Unidades Cadastradas</div>
          <div className="text-2xl font-semibold font-mono tabular-nums text-[#182332] mt-2">
            {unidades.length}
          </div>
          <div className="text-xs text-slate-500 mt-1">Hospitais, Clínicas e Centros</div>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-sm">
          <div className="text-xs font-semibold text-slate-500">Projetos em Acompanhamento</div>
          <div className="text-2xl font-semibold font-mono tabular-nums text-[#047857] mt-2">
            {projetos.length}
          </div>
          <div className="text-xs text-slate-500 mt-1">Ciclos ativos no Supabase</div>
        </div>
      </div>

      {/* Filter */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-sm">
        <div className="relative max-w-md">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar cliente, unidade ou cidade/UF..."
            className="w-full pl-9 pr-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:bg-white focus:ring-2 focus:ring-[#c7a23a]/35"
          />
        </div>
      </div>

      {/* Client Cards with Units */}
      {filteredClientes.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl p-12 text-center shadow-sm">
          <Building className="w-8 h-8 text-slate-300 mx-auto mb-2" />
          <div className="text-sm font-semibold text-slate-900">
            {clientes.length === 0
              ? 'Nenhum cliente cadastrado nesta consultoria'
              : 'Nenhum cliente encontrado na busca'}
          </div>
          <p className="text-xs text-slate-500 mt-1">
            Clique em &quot;Novo Cliente&quot; para iniciar o cadastro de redes e unidades hospitalares.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {filteredClientes.map((cli) => {
            const cliUnidades = unidades.filter((u) => u.cliente_id === cli.id);
            return (
              <motion.section
                key={cli.id}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.28 }}
                className="bg-white border border-slate-200 rounded-xl shadow-sm overflow-hidden"
              >
                <div className="px-6 py-4 border-b border-slate-200 bg-slate-50/70 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <div className="w-9 h-9 rounded-lg bg-[#182332] text-[#c7a23a] flex items-center justify-center shrink-0">
                      <Building className="w-4 h-4" />
                    </div>
                    <div>
                      <h2 className="text-base font-semibold text-slate-900">{cli.nome}</h2>
                      <div className="text-xs text-slate-500">
                        {cliUnidades.length}{' '}
                        {cliUnidades.length === 1 ? 'unidade vinculada' : 'unidades vinculadas'} ·
                        Desde {formatDateBR(cli.criado_em)}
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setUniClienteId(cli.id);
                      setUnidadeModalOpen(true);
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-medium text-slate-700 self-start sm:self-auto"
                  >
                    <Plus className="w-3.5 h-3.5 text-[#c7a23a]" />
                    Adicionar Unidade
                  </button>
                </div>

                {cliUnidades.length === 0 ? (
                  <div className="p-6 text-xs text-slate-500 text-center">
                    Nenhuma unidade cadastrada para {cli.nome} ainda.
                  </div>
                ) : (
                  <div className="divide-y divide-slate-100">
                    {cliUnidades.map((uni) => {
                      const uniProjetos = projetos.filter((p) => p.unidade_id === uni.id);
                      return (
                        <div
                          key={uni.id}
                          className="px-6 py-4 flex flex-col md:flex-row md:items-center justify-between gap-4 hover:bg-slate-50/60 transition-colors"
                        >
                          <div className="min-w-0">
                            <div className="flex items-center gap-2">
                              <span className="text-sm font-semibold text-slate-900">
                                {uni.nome}
                              </span>
                              <span className="inline-flex items-center gap-1 text-xs text-slate-500">
                                <MapPin className="w-3 h-3" />
                                {uni.cidade_uf}
                              </span>
                            </div>
                            <div className="text-xs text-slate-500 mt-1 flex flex-wrap items-center gap-2">
                              {uniProjetos.length === 0 ? (
                                <span>Sem projetos vinculados ainda</span>
                              ) : (
                                uniProjetos.map((proj) => (
                                  <button
                                    key={proj.id}
                                    type="button"
                                    onClick={() => onSelectProjeto(proj.id)}
                                    className="text-xs font-medium text-[#182332] hover:text-[#9a7b22] underline underline-offset-4"
                                  >
                                    {proj.titulo} (Nível {proj.nivel_alvo})
                                  </button>
                                ))
                              )}
                            </div>
                          </div>

                          <div className="flex items-center gap-2 shrink-0">
                            <button
                              type="button"
                              onClick={() => onStartProjetoForUnidade(uni.id)}
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#182332] hover:bg-[#223044] text-white text-xs font-medium transition-colors"
                            >
                              <FolderPlus className="w-3.5 h-3.5 text-[#c7a23a]" />
                              Novo Projeto nesta Unidade
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </motion.section>
            );
          })}
        </div>
      )}

      {/* Modal: Novo Cliente */}
      <Modal
        open={clienteModalOpen}
        onClose={() => setClienteModalOpen(false)}
        title="Cadastrar Novo Cliente"
        subtitle="Organização, rede hospitalar ou instituição de saúde"
        maxWidthClass="max-w-md"
        footer={
          <>
            <button
              type="button"
              onClick={() => setClienteModalOpen(false)}
              className="px-4 py-2 rounded-lg border border-slate-200 bg-white text-xs font-medium text-slate-700"
            >
              Cancelar
            </button>
            <button
              type="submit"
              form="form-novo-cliente"
              disabled={savingCliente || !clienteNome.trim()}
              className="px-4 py-2 rounded-lg bg-[#c7a23a] hover:bg-[#b08d2b] text-[#182332] text-xs font-semibold disabled:opacity-50"
            >
              {savingCliente ? 'Salvando...' : 'Salvar Cliente'}
            </button>
          </>
        }
      >
        <form id="form-novo-cliente" onSubmit={handleCreateCliente} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Nome do Cliente / Rede *
            </label>
            <input
              type="text"
              required
              value={clienteNome}
              onChange={(e) => setClienteNome(e.target.value)}
              placeholder="Ex: Hospital Santa Casa / Rede Corporativa"
              className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#c7a23a]/40"
            />
          </div>
        </form>
      </Modal>

      {/* Modal: Nova Unidade */}
      <Modal
        open={unidadeModalOpen}
        onClose={() => setUnidadeModalOpen(false)}
        title="Cadastrar Nova Unidade"
        subtitle="Vincule uma unidade física ao cliente selecionado"
        maxWidthClass="max-w-md"
        footer={
          <>
            <button
              type="button"
              onClick={() => setUnidadeModalOpen(false)}
              className="px-4 py-2 rounded-lg border border-slate-200 bg-white text-xs font-medium text-slate-700"
            >
              Cancelar
            </button>
            <button
              type="submit"
              form="form-nova-unidade"
              disabled={savingUnidade || !uniNome.trim() || !uniCidadeUf.trim()}
              className="px-4 py-2 rounded-lg bg-[#c7a23a] hover:bg-[#b08d2b] text-[#182332] text-xs font-semibold disabled:opacity-50"
            >
              {savingUnidade ? 'Salvando...' : 'Salvar Unidade'}
            </button>
          </>
        }
      >
        <form id="form-nova-unidade" onSubmit={handleCreateUnidade} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Cliente *
            </label>
            <select
              value={uniClienteId}
              onChange={(e) => setUniClienteId(e.target.value)}
              required
              className="w-full px-3 py-2 text-xs bg-white border border-slate-200 rounded-lg"
            >
              {clientes.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.nome}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Nome da Unidade *
            </label>
            <input
              type="text"
              required
              value={uniNome}
              onChange={(e) => setUniNome(e.target.value)}
              placeholder="Ex: Unidade Centro / Ambulatório Sul"
              className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Cidade / UF *
            </label>
            <input
              type="text"
              required
              value={uniCidadeUf}
              onChange={(e) => setUniCidadeUf(e.target.value)}
              placeholder="Ex: Presidente Prudente / SP"
              className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg"
            />
          </div>
        </form>
      </Modal>
    </div>
  );
};
