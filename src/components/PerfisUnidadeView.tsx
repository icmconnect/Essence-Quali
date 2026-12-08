import React, { useMemo, useState } from 'react';
import { Building, Check, Plus, Search } from 'lucide-react';
import type {
  Area,
  EscopoRequisito,
  PerfilONA,
  Projeto,
  ProjetoRequisito,
  Unidade,
} from '../types/quali';
import { Modal } from './ui/ModalAndDrawer';

interface PerfisUnidadeViewProps {
  unidade: Unidade;
  projeto: Projeto;
  perfisONA: PerfilONA[];
  requisitos: ProjetoRequisito[];
  areas: Area[];
  onSavePerfis: (perfisIds: string[]) => void;
  onCreateSetorCustomizado: (nome: string, escopo: EscopoRequisito) => void;
  onToggleEscopoRequisito: (reqId: string, nextEscopo: EscopoRequisito) => void;
}

export const PerfisUnidadeView: React.FC<PerfisUnidadeViewProps> = ({
  unidade,
  projeto,
  perfisONA,
  requisitos,
  areas,
  onSavePerfis,
  onCreateSetorCustomizado,
  onToggleEscopoRequisito,
}) => {
  const [selectedPerfis, setSelectedPerfis] = useState<string[]>(projeto.perfis_selecionados);
  const [searchPerfil, setSearchPerfil] = useState('');
  const [savedNotice, setSavedNotice] = useState(false);

  const [setorModalOpen, setSetorModalOpen] = useState(false);
  const [novoSetorNome, setNovoSetorNome] = useState('');
  const [novoSetorEscopo, setNovoSetorEscopo] = useState<EscopoRequisito>('unidade');

  const filteredPerfis = useMemo(() => {
    const q = searchPerfil.trim().toLowerCase();
    if (!q) return perfisONA;
    return perfisONA.filter(
      (p) =>
        p.nome.toLowerCase().includes(q) ||
        p.categoria.toLowerCase().includes(q) ||
        p.codigo.toLowerCase().includes(q)
    );
  }, [perfisONA, searchPerfil]);

  const togglePerfil = (id: string) => {
    setSavedNotice(false);
    setSelectedPerfis((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleApplyPerfis = () => {
    onSavePerfis(selectedPerfis);
    setSavedNotice(true);
    setTimeout(() => setSavedNotice(false), 3000);
  };

  const handleCreateSetor = (e: React.FormEvent) => {
    e.preventDefault();
    if (!novoSetorNome.trim()) return;
    onCreateSetorCustomizado(novoSetorNome.trim(), novoSetorEscopo);
    setNovoSetorNome('');
    setSetorModalOpen(false);
  };

  const redeCount = requisitos.filter((r) => r.escopo === 'rede').length;
  const localCount = requisitos.filter((r) => r.escopo === 'unidade').length;

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <div className="text-xs text-slate-500">
            {unidade.cliente_nome} · {unidade.nome} · {unidade.cidade_uf}
          </div>
          <h1 className="text-2xl font-semibold text-slate-900 tracking-tight mt-1">
            Configuração Dinâmica & 26 Perfis ONA
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            Tabela de Obrigatoriedade do Manual OPSS 2026–2029. Alterações preservam integralmente o histórico de evidências.
          </p>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={() => setSetorModalOpen(true)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-medium text-slate-700"
          >
            <Plus className="w-3.5 h-3.5 text-[#182332]" />
            Setor Customizado
          </button>
          <button
            type="button"
            onClick={handleApplyPerfis}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#c7a23a] hover:bg-[#b08d2b] text-[#182332] text-xs font-semibold shadow-sm"
          >
            <Check className="w-3.5 h-3.5" />
            {savedNotice ? 'Perfis Atualizados' : `Aplicar ${selectedPerfis.length} Perfis`}
          </button>
        </div>
      </div>

      {/* Summary Strip: Rede vs Local */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-sm">
          <div className="text-xs font-semibold text-slate-500">Perfis Habilitados na Unidade</div>
          <div className="text-2xl font-semibold font-mono tabular-nums text-slate-900 mt-2">
            {selectedPerfis.length} / 26
          </div>
          <div className="text-xs text-slate-500 mt-1">Editável sem travamento de escopo</div>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-sm">
          <div className="text-xs font-semibold text-slate-500">Requisitos Herdados da Rede</div>
          <div className="text-2xl font-semibold font-mono tabular-nums text-[#182332] mt-2">
            {redeCount}
          </div>
          <div className="text-xs text-slate-500 mt-1">Governança corporativa · {unidade.cliente_nome}</div>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-sm">
          <div className="text-xs font-semibold text-slate-500">Execução Local · {unidade.nome}</div>
          <div className="text-2xl font-semibold font-mono tabular-nums text-[#047857] mt-2">
            {localCount}
          </div>
          <div className="text-xs text-slate-500 mt-1">Setores ativos: {areas.length}</div>
        </div>
      </div>

      {/* 26 Official ONA Profiles Multi-Select Grid */}
      <section className="bg-white border border-slate-200 rounded-xl p-6 shadow-sm space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Tabela Oficial de 26 Perfis Assistenciais (OPSS 2026–2029)
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Clique nos perfis ofertados por {unidade.nome} para habilitar ou ajustar aplicabilidade
            </p>
          </div>
          <div className="relative w-full sm:w-72">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              value={searchPerfil}
              onChange={(e) => setSearchPerfil(e.target.value)}
              placeholder="Buscar entre os 26 perfis..."
              className="w-full pl-9 pr-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:bg-white focus:ring-2 focus:ring-[#c7a23a]/35"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {filteredPerfis.map((perfil) => {
            const active = selectedPerfis.includes(perfil.id);
            return (
              <button
                key={perfil.id}
                type="button"
                onClick={() => togglePerfil(perfil.id)}
                className={`text-left p-4 rounded-xl border transition-colors flex items-start justify-between gap-3 ${
                  active
                    ? 'bg-[#182332] border-[#182332] text-white'
                    : 'bg-white border-slate-200 text-slate-800 hover:border-slate-300 hover:bg-slate-50'
                }`}
              >
                <div className="min-w-0">
                  <div
                    className={`text-[11px] font-mono ${
                      active ? 'text-[#c7a23a]' : 'text-slate-400'
                    }`}
                  >
                    {perfil.codigo} · {perfil.categoria}
                  </div>
                  <div className="text-sm font-semibold mt-0.5 leading-snug">
                    {perfil.nome}
                  </div>
                  <p
                    className={`text-xs mt-1 leading-relaxed line-clamp-2 ${
                      active ? 'text-slate-300' : 'text-slate-500'
                    }`}
                  >
                    {perfil.descricao}
                  </p>
                </div>
                <div
                  className={`w-5 h-5 rounded-md flex items-center justify-center shrink-0 mt-0.5 border ${
                    active
                      ? 'bg-[#c7a23a] border-[#c7a23a] text-[#182332]'
                      : 'border-slate-300 bg-white'
                  }`}
                >
                  {active && <Check className="w-3.5 h-3.5 stroke-[2.5]" />}
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Distinção Rede vs Execução Local da Unidade */}
      <section className="bg-white border border-slate-200 rounded-xl shadow-sm overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Governança de Escopo: Herdado da Rede vs. Execução Local
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Defina quais requisitos são mantidos corporativamente ({unidade.cliente_nome}) e quais são executados localmente ({unidade.nome})
            </p>
          </div>
          <Building className="w-4 h-4 text-slate-400 shrink-0" />
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-medium text-slate-500">
                <th className="py-3 px-6">Código</th>
                <th className="py-3 px-4">Requisito</th>
                <th className="py-3 px-6 text-right">Responsabilidade</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {requisitos.slice(0, 8).map((r) => (
                <tr key={r.id} className="hover:bg-slate-50/70">
                  <td className="py-3 px-6 font-mono tabular-nums font-semibold text-slate-900 whitespace-nowrap">
                    {r.codigo}
                  </td>
                  <td className="py-3 px-4 text-slate-700">{r.titulo_humano}</td>
                  <td className="py-3 px-6 text-right whitespace-nowrap">
                    <div className="inline-flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
                      <button
                        type="button"
                        onClick={() => onToggleEscopoRequisito(r.id, 'rede')}
                        className={`px-2.5 py-1 rounded-md text-xs font-medium transition-colors ${
                          r.escopo === 'rede'
                            ? 'bg-[#182332] text-white shadow-sm'
                            : 'text-slate-600 hover:text-slate-900'
                        }`}
                      >
                        Herdado da Rede
                      </button>
                      <button
                        type="button"
                        onClick={() => onToggleEscopoRequisito(r.id, 'unidade')}
                        className={`px-2.5 py-1 rounded-md text-xs font-medium transition-colors ${
                          r.escopo === 'unidade'
                            ? 'bg-white text-slate-900 shadow-sm'
                            : 'text-slate-600 hover:text-slate-900'
                        }`}
                      >
                        Execução Local
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Modal: Criar Setor Customizado */}
      <Modal
        open={setorModalOpen}
        onClose={() => setSetorModalOpen(false)}
        title="Novo Setor Customizado"
        subtitle={`Adicione um setor específico em ${unidade.nome}`}
        maxWidthClass="max-w-md"
        footer={
          <>
            <button
              type="button"
              onClick={() => setSetorModalOpen(false)}
              className="px-4 py-2 rounded-lg border border-slate-200 bg-white text-xs font-medium text-slate-700"
            >
              Cancelar
            </button>
            <button
              type="submit"
              form="form-setor-custom"
              className="px-4 py-2 rounded-lg bg-[#c7a23a] hover:bg-[#b08d2b] text-[#182332] text-xs font-semibold"
            >
              Criar Setor
            </button>
          </>
        }
      >
        <form id="form-setor-custom" onSubmit={handleCreateSetor} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Nome do Setor / Serviço
            </label>
            <input
              type="text"
              required
              value={novoSetorNome}
              onChange={(e) => setNovoSetorNome(e.target.value)}
              placeholder="Ex: Oficina Ortopédica & Próteses"
              className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Escopo Padrão
            </label>
            <select
              value={novoSetorEscopo}
              onChange={(e) => setNovoSetorEscopo(e.target.value as EscopoRequisito)}
              className="w-full px-3 py-2 text-xs bg-white border border-slate-200 rounded-lg"
            >
              <option value="unidade">Execução Local da Unidade</option>
              <option value="rede">Governança Herdada da Rede</option>
            </select>
          </div>
        </form>
      </Modal>
    </div>
  );
};
