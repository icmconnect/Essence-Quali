import React, { useState } from 'react';
import { Check } from 'lucide-react';
import type {
  Consultoria,
  Framework,
  OnaNivel,
  PerfilONA,
  Unidade,
} from '../types/quali';
import type { CreateProjetoInput } from '../services/qualiService';
import { Modal } from './ui/ModalAndDrawer';

interface NovoProjetoModalProps {
  open: boolean;
  onClose: () => void;
  consultoria: Consultoria;
  unidades: Unidade[];
  frameworks: Framework[];
  perfisONA: PerfilONA[];
  onCreateProjeto: (input: CreateProjetoInput) => Promise<void>;
}

export const NovoProjetoModal: React.FC<NovoProjetoModalProps> = ({
  open,
  onClose,
  consultoria,
  unidades,
  frameworks,
  perfisONA,
  onCreateProjeto,
}) => {
  const [unidadeId, setUnidadeId] = useState(unidades[0]?.id ?? '');
  const [frameworkId, setFrameworkId] = useState(frameworks[0]?.id ?? '');
  const [nome, setNome] = useState('Ciclo Acreditação ONA 2026–2029');
  const [nivelAlvo, setNivelAlvo] = useState<OnaNivel>(3);
  const [dataVisita, setDataVisita] = useState('2027-04-20');
  const [perfisSel, setPerfisSel] = useState<string[]>([
    'servicos_ambulatoriais',
    'transtorno_neurodesenvolvimento',
    'telemedicina_telessaude',
  ]);
  const [saving, setSaving] = useState(false);

  const selectedFramework = frameworks.find((f) => f.id === frameworkId) ?? frameworks[0];

  const togglePerfil = (id: string) => {
    setPerfisSel((prev) =>
      prev.includes(id) ? prev.filter((p) => p !== id) : [...prev, id]
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!nome.trim() || !selectedFramework) return;
    setSaving(true);
    await onCreateProjeto({
      consultoria_id: consultoria.id,
      unidade_id: unidadeId || unidades[0].id,
      framework_id: selectedFramework.id,
      nome: nome.trim(),
      nivel_alvo: nivelAlvo,
      data_visita_iac: dataVisita,
      perfis_selecionados: perfisSel,
      parametros: selectedFramework.parametros,
    });
    setSaving(false);
    onClose();
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Novo Projeto de Acreditação ONA"
      subtitle="Inserção direta em projetos + snapshot automático de framework_requisitos em projeto_requisitos"
      maxWidthClass="max-w-2xl"
      footer={
        <>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-lg border border-slate-200 bg-white text-xs font-medium text-slate-700"
          >
            Cancelar
          </button>
          <button
            type="submit"
            form="form-novo-projeto"
            disabled={saving || !nome.trim()}
            className="px-4 py-2 rounded-lg bg-[#c7a23a] hover:bg-[#b08d2b] text-[#182332] text-xs font-semibold disabled:opacity-50"
          >
            {saving ? 'Clonando Requisitos...' : 'Criar Projeto & Gerar Matriz'}
          </button>
        </>
      }
    >
      <form id="form-novo-projeto" onSubmit={handleSubmit} className="space-y-5">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Cliente / Unidade
            </label>
            <select
              value={unidadeId}
              onChange={(e) => setUnidadeId(e.target.value)}
              className="w-full px-3 py-2 text-xs bg-white border border-slate-200 rounded-lg"
            >
              {unidades.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.cliente_nome} · {u.nome}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Manual / Framework
            </label>
            <select
              value={frameworkId}
              onChange={(e) => setFrameworkId(e.target.value)}
              className="w-full px-3 py-2 text-xs bg-white border border-slate-200 rounded-lg"
            >
              {frameworks.map((f) => (
                <option key={f.id} value={f.id}>
                  {f.nome} ({f.total_requisitos} itens)
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="sm:col-span-2">
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Nome do Projeto
            </label>
            <input
              type="text"
              required
              value={nome}
              onChange={(e) => setNome(e.target.value)}
              className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Data Prevista da IAC
            </label>
            <input
              type="date"
              required
              value={dataVisita}
              onChange={(e) => setDataVisita(e.target.value)}
              className="w-full px-3 py-2 text-xs font-mono border border-slate-200 rounded-lg"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-medium text-slate-700 mb-2">
            Nível Alvo da Acreditação
          </label>
          <div className="grid grid-cols-3 gap-2">
            {([
              { n: 1 as OnaNivel, label: 'Nível 1 · Eficácia' },
              { n: 2 as OnaNivel, label: 'Nível 2 · Eficiência' },
              { n: 3 as OnaNivel, label: 'Nível 3 · Efetividade' },
            ]).map((item) => (
              <button
                key={item.n}
                type="button"
                onClick={() => setNivelAlvo(item.n)}
                className={`py-2 px-3 rounded-lg border text-xs font-semibold transition-colors ${
                  nivelAlvo === item.n
                    ? 'bg-[#182332] border-[#182332] text-white'
                    : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>
        </div>

        <div>
          <label className="block text-xs font-medium text-slate-700 mb-2">
            Perfis ONA Selecionados ({perfisSel.length} de 26)
          </label>
          <div className="max-h-48 overflow-y-auto border border-slate-200 rounded-xl p-2.5 grid grid-cols-1 sm:grid-cols-2 gap-1.5 bg-slate-50">
            {perfisONA.map((p) => {
              const active = perfisSel.includes(p.id);
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => togglePerfil(p.id)}
                  className={`text-left px-2.5 py-2 rounded-lg text-xs flex items-center justify-between gap-2 transition-colors ${
                    active
                      ? 'bg-[#182332] text-white font-medium'
                      : 'bg-white text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  <span className="truncate">{p.nome}</span>
                  {active && <Check className="w-3.5 h-3.5 text-[#c7a23a] shrink-0" />}
                </button>
              );
            })}
          </div>
        </div>
      </form>
    </Modal>
  );
};
