import React, { useEffect, useState } from 'react';
import { Check } from 'lucide-react';
import type {
  Cliente,
  Consultoria,
  Framework,
  OnaNivel,
  Perfil,
  Unidade,
} from '../types/quali';
import { Modal } from './ui/ModalAndDrawer';

interface NovoProjetoModalProps {
  open: boolean;
  onClose: () => void;
  consultoria: Consultoria | null;
  clientes: Cliente[];
  unidades: Unidade[];
  frameworks: Framework[];
  perfis: Perfil[];
  initialUnidadeId?: string;
  onCreateProjeto: (payload: {
    unidade_id: string;
    framework_id: string;
    titulo: string;
    nivel_alvo: OnaNivel;
    data_alvo: string;
    perfil_ids: string[];
  }) => Promise<void>;
}

export const NovoProjetoModal: React.FC<NovoProjetoModalProps> = ({
  open,
  onClose,
  consultoria,
  clientes,
  unidades,
  frameworks,
  perfis,
  initialUnidadeId,
  onCreateProjeto,
}) => {
  const [unidadeId, setUnidadeId] = useState(initialUnidadeId || unidades[0]?.id || '');
  const [frameworkId, setFrameworkId] = useState(frameworks[0]?.id ?? '');
  const [titulo, setTitulo] = useState('Ciclo Acreditação ONA 2026–2029');
  const [nivelAlvo, setNivelAlvo] = useState<OnaNivel>(3);
  const [dataAlvo, setDataAlvo] = useState('');
  const [perfisSel, setPerfisSel] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (open) {
      setUnidadeId((prev) => initialUnidadeId || prev || unidades[0]?.id || '');
      setFrameworkId((prev) => prev || frameworks[0]?.id || '');
    }
  }, [open, initialUnidadeId, unidades, frameworks]);

  const togglePerfil = (id: string) => {
    setPerfisSel((prev) =>
      prev.includes(id) ? prev.filter((p) => p !== id) : [...prev, id]
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const targetUni = unidadeId || unidades[0]?.id;
    const targetFw = frameworkId || frameworks[0]?.id;
    if (!titulo.trim() || !targetUni || !targetFw) return;
    setSaving(true);
    try {
      await onCreateProjeto({
        unidade_id: targetUni,
        framework_id: targetFw,
        titulo: titulo.trim(),
        nivel_alvo: nivelAlvo,
        data_alvo: dataAlvo,
        perfil_ids: perfisSel,
      });
      onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Novo Projeto + Clonagem dos Requisitos"
      subtitle={`${consultoria?.nome ?? 'Consultoria'} · Grava em projetos, unidade_perfis e clona framework_requisitos em requisitos`}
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
            disabled={
              saving ||
              !titulo.trim() ||
              unidades.length === 0 ||
              frameworks.length === 0
            }
            className="px-4 py-2 rounded-lg bg-[#c7a23a] hover:bg-[#b08d2b] text-[#182332] text-xs font-semibold disabled:opacity-50"
          >
            {saving
              ? 'Clonando framework_requisitos em lotes...'
              : 'Criar Projeto & Clonar Requisitos'}
          </button>
        </>
      }
    >
      <form id="form-novo-projeto" onSubmit={handleSubmit} className="space-y-5">
        {unidades.length === 0 && (
          <div className="p-3 rounded-lg bg-[#f59e0b]/10 border border-[#f59e0b]/30 text-xs text-[#92400e]">
            Cadastre primeiro um Cliente e uma Unidade na aba &quot;Clientes & Unidades&quot;.
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Cliente / Unidade *
            </label>
            <select
              value={unidadeId}
              onChange={(e) => setUnidadeId(e.target.value)}
              required
              className="w-full px-3 py-2 text-xs bg-white border border-slate-200 rounded-lg"
            >
              {unidades.map((u) => {
                const cli = clientes.find((c) => c.id === u.cliente_id);
                return (
                  <option key={u.id} value={u.id}>
                    {cli?.nome ?? 'Cliente'} · {u.nome}
                  </option>
                );
              })}
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Framework / Norma *
            </label>
            <select
              value={frameworkId}
              onChange={(e) => setFrameworkId(e.target.value)}
              required
              className="w-full px-3 py-2 text-xs bg-white border border-slate-200 rounded-lg"
            >
              {frameworks.map((f) => (
                <option key={f.id} value={f.id}>
                  {f.nome} ({f.versao})
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="sm:col-span-2">
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Título do Projeto (projetos.titulo) *
            </label>
            <input
              type="text"
              required
              value={titulo}
              onChange={(e) => setTitulo(e.target.value)}
              className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Data Alvo (data_alvo)
            </label>
            <input
              type="date"
              value={dataAlvo}
              onChange={(e) => setDataAlvo(e.target.value)}
              className="w-full px-3 py-2 text-xs font-mono border border-slate-200 rounded-lg"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-medium text-slate-700 mb-2">
            Nível Alvo da Acreditação (nivel_alvo)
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
            Perfis ONA da Unidade ({perfisSel.length} de {perfis.length})
          </label>
          <div className="max-h-48 overflow-y-auto border border-slate-200 rounded-xl p-2.5 grid grid-cols-1 sm:grid-cols-2 gap-1.5 bg-slate-50">
            {perfis.map((p) => {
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
