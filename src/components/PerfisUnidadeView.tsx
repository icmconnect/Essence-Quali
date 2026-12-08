import React, { useEffect, useMemo, useState } from 'react';
import { Building, Check, Plus, Search } from 'lucide-react';
import type {
  Cliente,
  Perfil,
  Requisito,
  Setor,
  Unidade,
  UnidadePerfil,
} from '../types/quali';
import { Modal } from './ui/ModalAndDrawer';

interface PerfisUnidadeViewProps {
  cliente: Cliente | null;
  unidade: Unidade;
  perfis: Perfil[];
  unidadePerfis: UnidadePerfil[];
  setores: Setor[];
  requisitos: Requisito[];
  onSavePerfis: (perfilIds: string[]) => Promise<void>;
  onCreateSetor: (payload: {
    nome: string;
    responsavel_nome: string | null;
    responsavel_contato: string | null;
  }) => Promise<void>;
}

export const PerfisUnidadeView: React.FC<PerfisUnidadeViewProps> = ({
  cliente,
  unidade,
  perfis,
  unidadePerfis,
  setores,
  requisitos,
  onSavePerfis,
  onCreateSetor,
}) => {
  const activePerfilIdsFromDb = useMemo(
    () =>
      unidadePerfis
        .filter((up) => up.unidade_id === unidade.id && up.ativo)
        .map((up) => up.perfil_id),
    [unidadePerfis, unidade.id]
  );

  const [selectedPerfis, setSelectedPerfis] = useState<string[]>(activePerfilIdsFromDb);
  const [searchPerfil, setSearchPerfil] = useState('');
  const [savingPerfis, setSavingPerfis] = useState(false);

  const [setorModalOpen, setSetorModalOpen] = useState(false);
  const [novoSetorNome, setNovoSetorNome] = useState('');
  const [novoSetorResp, setNovoSetorResp] = useState('');
  const [novoSetorContato, setNovoSetorContato] = useState('');
  const [savingSetor, setSavingSetor] = useState(false);

  useEffect(() => {
    setSelectedPerfis(activePerfilIdsFromDb);
  }, [activePerfilIdsFromDb]);

  const filteredPerfis = useMemo(() => {
    const q = searchPerfil.trim().toLowerCase();
    if (!q) return perfis;
    return perfis.filter(
      (p) =>
        p.nome.toLowerCase().includes(q) ||
        p.codigo.toLowerCase().includes(q) ||
        (p.descricao ?? '').toLowerCase().includes(q)
    );
  }, [perfis, searchPerfil]);

  const togglePerfil = (id: string) => {
    setSelectedPerfis((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleApplyPerfis = async () => {
    setSavingPerfis(true);
    try {
      await onSavePerfis(selectedPerfis);
    } finally {
      setSavingPerfis(false);
    }
  };

  const handleCreateSetor = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!novoSetorNome.trim()) return;
    setSavingSetor(true);
    try {
      await onCreateSetor({
        nome: novoSetorNome.trim(),
        responsavel_nome: novoSetorResp.trim() || null,
        responsavel_contato: novoSetorContato.trim() || null,
      });
      setNovoSetorNome('');
      setNovoSetorResp('');
      setNovoSetorContato('');
      setSetorModalOpen(false);
    } finally {
      setSavingSetor(false);
    }
  };

  const aplicaveisCount = requisitos.filter((r) => r.aplicavel).length;
  const naCount = requisitos.filter((r) => !r.aplicavel).length;

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <div className="text-xs text-slate-500">
            {cliente?.nome ?? 'Cliente'} · {unidade.nome} · {unidade.cidade_uf}
          </div>
          <h1 className="text-2xl font-semibold text-slate-900 tracking-tight mt-1">
            Unidade & {perfis.length} Perfis ONA
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            Habilite os perfis assistenciais em unidade_perfis preservando o histórico de evidências.
          </p>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={() => setSetorModalOpen(true)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-medium text-slate-700"
          >
            <Plus className="w-3.5 h-3.5 text-[#182332]" />
            Novo Setor na Unidade
          </button>
          <button
            type="button"
            disabled={savingPerfis}
            onClick={handleApplyPerfis}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#c7a23a] hover:bg-[#b08d2b] text-[#182332] text-xs font-semibold shadow-sm disabled:opacity-50"
          >
            <Check className="w-3.5 h-3.5" />
            {savingPerfis ? 'Salvando...' : `Salvar ${selectedPerfis.length} Perfis`}
          </button>
        </div>
      </div>

      {/* Summary Strip */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-sm">
          <div className="text-xs font-semibold text-slate-500">Perfis Habilitados na Unidade</div>
          <div className="text-2xl font-semibold font-mono tabular-nums text-slate-900 mt-2">
            {selectedPerfis.length} / {perfis.length}
          </div>
          <div className="text-xs text-slate-500 mt-1">Gravados em public.unidade_perfis</div>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-sm">
          <div className="text-xs font-semibold text-slate-500">Requisitos Aplicáveis</div>
          <div className="text-2xl font-semibold font-mono tabular-nums text-[#182332] mt-2">
            {aplicaveisCount}
          </div>
          <div className="text-xs text-slate-500 mt-1">{naCount} marcados como N/A</div>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-sm">
          <div className="text-xs font-semibold text-slate-500">Setores da Unidade</div>
          <div className="text-2xl font-semibold font-mono tabular-nums text-[#047857] mt-2">
            {setores.length}
          </div>
          <div className="text-xs text-slate-500 mt-1">Cadastrados em public.setores</div>
        </div>
      </div>

      {/* Profiles Multi-Select Grid */}
      <section className="bg-white border border-slate-200 rounded-xl p-6 shadow-sm space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Tabela Oficial de Perfis Assistenciais (public.perfis)
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Selecione os perfis ofertados por {unidade.nome}
            </p>
          </div>
          <div className="relative w-full sm:w-72">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              value={searchPerfil}
              onChange={(e) => setSearchPerfil(e.target.value)}
              placeholder="Buscar entre os perfis..."
              className="w-full pl-9 pr-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:bg-white focus:ring-2 focus:ring-[#c7a23a]/35"
            />
          </div>
        </div>

        {filteredPerfis.length === 0 ? (
          <div className="py-8 text-center text-xs text-slate-500">
            Nenhum perfil retornado da tabela public.perfis para esta consultoria.
          </div>
        ) : (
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
                      {perfil.codigo} · #{perfil.ordem}
                    </div>
                    <div className="text-sm font-semibold mt-0.5 leading-snug">
                      {perfil.nome}
                    </div>
                    {perfil.descricao && (
                      <p
                        className={`text-xs mt-1 leading-relaxed line-clamp-2 ${
                          active ? 'text-slate-300' : 'text-slate-500'
                        }`}
                      >
                        {perfil.descricao}
                      </p>
                    )}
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
        )}
      </section>

      {/* Setores da Unidade Overview */}
      <section className="bg-white border border-slate-200 rounded-xl shadow-sm overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Setores Vinculados a {unidade.nome}
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Distribuição dos requisitos do projeto por setor
            </p>
          </div>
          <Building className="w-4 h-4 text-slate-400 shrink-0" />
        </div>

        {setores.length === 0 ? (
          <div className="p-8 text-center text-xs text-slate-500">
            Nenhum setor cadastrado nesta unidade ainda.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-medium text-slate-500">
                  <th className="py-3 px-6">Setor</th>
                  <th className="py-3 px-4">Responsável</th>
                  <th className="py-3 px-4">Requisitos</th>
                  <th className="py-3 px-6 text-right">Conformes</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {setores.map((s) => {
                  const sReqs = requisitos.filter((r) => r.setor_id === s.id && r.aplicavel);
                  const sAtende = sReqs.filter((r) => r.situacao === 'atende').length;
                  return (
                    <tr key={s.id} className="hover:bg-slate-50/70">
                      <td className="py-3 px-6 font-semibold text-slate-900">{s.nome}</td>
                      <td className="py-3 px-4 text-slate-600">
                        {s.responsavel_nome ?? 'A definir'}
                      </td>
                      <td className="py-3 px-4 font-mono tabular-nums text-slate-700">
                        {sReqs.length}
                      </td>
                      <td className="py-3 px-6 text-right font-mono tabular-nums font-semibold text-[#047857]">
                        {sAtende}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Modal: Criar Setor */}
      <Modal
        open={setorModalOpen}
        onClose={() => setSetorModalOpen(false)}
        title="Novo Setor na Unidade"
        subtitle={`Adicione um setor em ${unidade.nome} (public.setores)`}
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
              disabled={savingSetor || !novoSetorNome.trim()}
              className="px-4 py-2 rounded-lg bg-[#c7a23a] hover:bg-[#b08d2b] text-[#182332] text-xs font-semibold disabled:opacity-50"
            >
              {savingSetor ? 'Criando...' : 'Criar Setor'}
            </button>
          </>
        }
      >
        <form id="form-setor-custom" onSubmit={handleCreateSetor} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Nome do Setor / Serviço *
            </label>
            <input
              type="text"
              required
              value={novoSetorNome}
              onChange={(e) => setNovoSetorNome(e.target.value)}
              placeholder="Ex: Fisioterapia & Reabilitação"
              className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Responsável (Opcional)
            </label>
            <input
              type="text"
              value={novoSetorResp}
              onChange={(e) => setNovoSetorResp(e.target.value)}
              placeholder="Nome do gestor ou coordenador"
              className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Contato / WhatsApp ou E-mail (Opcional)
            </label>
            <input
              type="text"
              value={novoSetorContato}
              onChange={(e) => setNovoSetorContato(e.target.value)}
              placeholder="(18) 99999-0000 ou gestor@instituicao.org.br"
              className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg"
            />
          </div>
        </form>
      </Modal>
    </div>
  );
};
