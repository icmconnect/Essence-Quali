import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowRight,
  BookOpenCheck,
  Building,
  ClipboardList,
  Eye,
  LayoutDashboard,
  Search,
  SlidersHorizontal,
  Smartphone,
  Users,
} from 'lucide-react';
import type {
  Cliente,
  Framework,
  LensMode,
  NavView,
  Perfil,
  Requisito,
  Setor,
  Unidade,
} from '../types/quali';
import { getSituacaoMeta } from '../utils/onaMetrics';

interface CommandPaletteProps {
  open: boolean;
  onClose: () => void;
  requisitos: Requisito[];
  setores: Setor[];
  perfis: Perfil[];
  clientes: Cliente[];
  unidades: Unidade[];
  frameworks: Framework[];
  onSelectRequisito: (reqId: string) => void;
  onNavigateView: (view: NavView) => void;
  onChangeLens: (lens: LensMode) => void;
  onOpenNewProjeto: () => void;
}

interface CommandItem {
  id: string;
  group: string;
  title: string;
  subtitle: string;
  meta?: string;
  icon: React.FC<{ className?: string }>;
  onExecute: () => void;
}

export const CommandPalette: React.FC<CommandPaletteProps> = ({
  open,
  onClose,
  requisitos,
  setores,
  perfis,
  clientes,
  unidades,
  frameworks,
  onSelectRequisito,
  onNavigateView,
  onChangeLens,
  onOpenNewProjeto,
}) => {
  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (open) {
      setQuery('');
      setActiveIndex(0);
      setTimeout(() => inputRef.current?.focus(), 30);
    }
  }, [open]);

  const items = useMemo<CommandItem[]>(() => {
    const q = query.trim().toLowerCase();

    const quickActions: CommandItem[] = [
      {
        id: 'act-dash',
        group: 'Ações Rápidas',
        title: 'Ir para Dashboard Executivo ONA',
        subtitle: 'Prontidão por nível, gráficos e radar CORE',
        icon: LayoutDashboard,
        onExecute: () => {
          onChangeLens('consultor');
          onNavigateView('dashboard');
        },
      },
      {
        id: 'act-matriz',
        group: 'Ações Rápidas',
        title: 'Abrir Matriz de Diagnóstico & Kanban',
        subtitle: 'Todos os requisitos do projeto selecionado',
        icon: ClipboardList,
        onExecute: () => {
          onChangeLens('consultor');
          onNavigateView('matriz');
        },
      },
      {
        id: 'act-clientes',
        group: 'Ações Rápidas',
        title: 'Gerenciar Clientes & Unidades',
        subtitle: 'Cadastrar clientes e unidades hospitalares',
        icon: Building,
        onExecute: () => {
          onChangeLens('consultor');
          onNavigateView('clientes');
        },
      },
      {
        id: 'act-frameworks',
        group: 'Ações Rápidas',
        title: 'Frameworks & Normas (Importar CSV)',
        subtitle: 'Motor multi-consultoria e parâmetros de corte',
        icon: BookOpenCheck,
        onExecute: () => {
          onChangeLens('consultor');
          onNavigateView('frameworks');
        },
      },
      {
        id: 'act-iac',
        group: 'Ações Rápidas',
        title: 'Ativar Modo Avaliador (Dia da Visita IAC)',
        subtitle: 'Exibir somente evidências aprovadas',
        icon: Eye,
        onExecute: () => onChangeLens('avaliador'),
      },
      {
        id: 'act-campo',
        group: 'Ações Rápidas',
        title: 'Abrir Modo Zero Atrito (Ponta / Celular)',
        subtitle: 'Missões em linguagem humana com trava LGPD',
        icon: Smartphone,
        onExecute: () => onChangeLens('executor'),
      },
      {
        id: 'act-newproj',
        group: 'Ações Rápidas',
        title: 'Criar Novo Projeto + Clonar Requisitos',
        subtitle: 'Clonagem direta de framework_requisitos em requisitos',
        icon: SlidersHorizontal,
        onExecute: () => onOpenNewProjeto(),
      },
    ];

    const reqItems: CommandItem[] = requisitos.map((r) => {
      const sit = getSituacaoMeta(r.situacao, r.aplicavel);
      return {
        id: `req-${r.id}`,
        group: 'Requisitos do Projeto',
        title: `${r.codigo} · ${r.titulo_humano}`,
        subtitle: `${r.secao}`,
        meta: `N${r.nivel}${r.core ? ' · CORE' : ''} · ${sit.label}`,
        icon: ClipboardList,
        onExecute: () => {
          onChangeLens('consultor');
          onSelectRequisito(r.id);
        },
      };
    });

    const setorItems: CommandItem[] = setores.map((s) => ({
      id: `setor-${s.id}`,
      group: 'Setores',
      title: s.nome,
      subtitle: s.responsavel_nome
        ? `Responsável: ${s.responsavel_nome}`
        : 'Responsável pendente',
      icon: Users,
      onExecute: () => {
        onChangeLens('consultor');
        onNavigateView('areas');
      },
    }));

    const cliItems: CommandItem[] = [
      ...clientes.map((c) => ({
        id: `cli-${c.id}`,
        group: 'Clientes',
        title: c.nome,
        subtitle: 'Cliente cadastrado',
        icon: Building,
        onExecute: () => {
          onChangeLens('consultor');
          onNavigateView('clientes');
        },
      })),
      ...unidades.map((u) => ({
        id: `uni-${u.id}`,
        group: 'Unidades',
        title: u.nome,
        subtitle: u.cidade_uf,
        icon: Building,
        onExecute: () => {
          onChangeLens('consultor');
          onNavigateView('clientes');
        },
      })),
    ];

    const fwItems: CommandItem[] = frameworks.map((f) => ({
      id: `fw-${f.id}`,
      group: 'Frameworks',
      title: `${f.nome} (${f.versao})`,
      subtitle: f.ativo ? 'Ativo' : 'Inativo',
      icon: BookOpenCheck,
      onExecute: () => {
        onChangeLens('consultor');
        onNavigateView('frameworks');
      },
    }));

    const perfilItems: CommandItem[] = perfis.map((p) => ({
      id: `perf-${p.id}`,
      group: 'Perfis ONA',
      title: `${p.codigo} · ${p.nome}`,
      subtitle: p.descricao ?? 'Perfil assistencial',
      icon: SlidersHorizontal,
      onExecute: () => {
        onChangeLens('consultor');
        onNavigateView('perfis');
      },
    }));

    const all = [
      ...quickActions,
      ...reqItems,
      ...setorItems,
      ...cliItems,
      ...fwItems,
      ...perfilItems,
    ];
    if (!q) {
      return [...quickActions, ...reqItems.slice(0, 5), ...setorItems.slice(0, 3)];
    }
    return all
      .filter((item) => {
        const hay = `${item.title} ${item.subtitle} ${item.meta ?? ''}`.toLowerCase();
        return hay.includes(q);
      })
      .slice(0, 16);
  }, [
    query,
    requisitos,
    setores,
    perfis,
    clientes,
    unidades,
    frameworks,
    onSelectRequisito,
    onNavigateView,
    onChangeLens,
    onOpenNewProjeto,
  ]);

  useEffect(() => {
    setActiveIndex(0);
  }, [query]);

  useEffect(() => {
    if (!open) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        setActiveIndex((i) => Math.min(items.length - 1, i + 1));
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        setActiveIndex((i) => Math.max(0, i - 1));
      } else if (e.key === 'Enter' && items[activeIndex]) {
        e.preventDefault();
        items[activeIndex].onExecute();
        onClose();
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [open, items, activeIndex, onClose]);

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.16 }}
          className="fixed inset-0 z-50 flex items-start justify-center pt-[12vh] px-4 bg-[#182332]/60 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-label="Barra de Comando Rápido"
          onClick={onClose}
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: -10 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.97, y: -8 }}
            transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
            className="w-full max-w-2xl bg-white rounded-2xl border border-slate-200 shadow-2xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center gap-3 px-5 py-4 border-b border-slate-200">
              <Search className="w-4 h-4 text-[#c7a23a] shrink-0" />
              <input
                ref={inputRef}
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Buscar requisitos, setores, clientes, frameworks ou perfis ONA..."
                className="flex-1 text-sm text-slate-900 placeholder:text-slate-400 bg-transparent focus:outline-none"
              />
              <kbd className="px-2 py-0.5 text-[11px] font-mono text-slate-500 bg-slate-100 border border-slate-200 rounded">
                ESC
              </kbd>
            </div>

            <div className="max-h-[55vh] overflow-y-auto p-2 divide-y divide-slate-100">
              {items.length === 0 ? (
                <div className="py-10 text-center text-xs text-slate-500">
                  Nenhum resultado encontrado para "{query}".
                </div>
              ) : (
                items.map((item, idx) => {
                  const Icon = item.icon;
                  const active = idx === activeIndex;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onMouseEnter={() => setActiveIndex(idx)}
                      onClick={() => {
                        item.onExecute();
                        onClose();
                      }}
                      className={`w-full text-left px-3.5 py-2.5 rounded-xl flex items-center justify-between gap-3 transition-colors ${
                        active ? 'bg-[#182332] text-white' : 'text-slate-800 hover:bg-slate-50'
                      }`}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <Icon
                          className={`w-4 h-4 shrink-0 ${
                            active ? 'text-[#c7a23a]' : 'text-slate-400'
                          }`}
                        />
                        <div className="min-w-0">
                          <div className="text-xs font-semibold truncate">{item.title}</div>
                          <div
                            className={`text-[11px] truncate mt-0.5 ${
                              active ? 'text-slate-300' : 'text-slate-500'
                            }`}
                          >
                            {item.group} · {item.subtitle}
                          </div>
                        </div>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        {item.meta && (
                          <span
                            className={`text-[11px] font-mono hidden sm:inline ${
                              active ? 'text-[#c7a23a]' : 'text-slate-500'
                            }`}
                          >
                            {item.meta}
                          </span>
                        )}
                        <ArrowRight
                          className={`w-3.5 h-3.5 ${
                            active ? 'text-[#c7a23a]' : 'text-slate-300'
                          }`}
                        />
                      </div>
                    </button>
                  );
                })
              )}
            </div>

            <div className="px-4 py-2.5 bg-slate-50 border-t border-slate-200 flex items-center justify-between text-[11px] text-slate-500">
              <span>Navegue com ↑ ↓ e pressione Enter para abrir</span>
              <span className="font-mono">Ctrl + K</span>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
