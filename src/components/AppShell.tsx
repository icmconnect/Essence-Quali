import React, { useState } from 'react';
import { motion } from 'motion/react';
import {
  BookOpenCheck,
  Building,
  Building2,
  CalendarClock,
  CheckSquare,
  ChevronDown,
  ClipboardList,
  Eye,
  FileCheck2,
  History,
  LayoutDashboard,
  LogOut,
  Menu,
  Plus,
  Search,
  SlidersHorizontal,
  Smartphone,
  Users,
  X,
} from 'lucide-react';
import type {
  AuthContext,
  Cliente,
  Consultoria,
  LensMode,
  NavView,
  Projeto,
  Unidade,
} from '../types/quali';
import { daysUntilDate } from '../utils/onaMetrics';
import { PWAInstallButton } from './PWAInstallButton';

interface AppShellProps {
  authContext: AuthContext | null;
  lensMode: LensMode;
  onChangeLens: (mode: LensMode) => void;
  activeView: NavView;
  onChangeView: (view: NavView) => void;
  consultoria: Consultoria | null;
  clientes: Cliente[];
  unidades: Unidade[];
  projetos: Projeto[];
  activeCliente: Cliente | null;
  activeUnidade: Unidade | null;
  activeProjeto: Projeto | null;
  onSelectProjeto: (projetoId: string) => void;
  onOpenCommandPalette: () => void;
  onOpenNewProjetoModal: () => void;
  onSignOut: () => void;
  pendingApprovalCount: number;
  children: React.ReactNode;
}

export const AppShell: React.FC<AppShellProps> = ({
  authContext,
  lensMode,
  onChangeLens,
  activeView,
  onChangeView,
  consultoria,
  clientes,
  unidades,
  projetos,
  activeCliente,
  activeUnidade,
  activeProjeto,
  onSelectProjeto,
  onOpenCommandPalette,
  onOpenNewProjetoModal,
  onSignOut,
  pendingApprovalCount,
  children,
}) => {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [contextDropdownOpen, setContextDropdownOpen] = useState(false);

  const diasIAC = activeProjeto ? daysUntilDate(activeProjeto.data_alvo) : null;

  const navItems: Array<{
    id: NavView;
    label: string;
    icon: React.FC<{ className?: string }>;
    counter?: number;
  }> = [
    { id: 'dashboard', label: 'Dashboard ONA', icon: LayoutDashboard },
    { id: 'matriz', label: 'Matriz de Diagnóstico', icon: ClipboardList },
    { id: 'clientes', label: 'Clientes & Unidades', icon: Building },
    { id: 'perfis', label: 'Unidade & Perfis', icon: SlidersHorizontal },
    { id: 'areas', label: 'Setores, Equipe & Links', icon: Users },
    { id: 'aprovacoes', label: 'Central de Aprovação', icon: CheckSquare, counter: pendingApprovalCount },
    { id: 'frameworks', label: 'Frameworks & Normas', icon: BookOpenCheck },
    { id: 'log', label: 'LOG Imutável', icon: History },
  ];

  // Dedicated Clean Shell for Executor (Zero Atrito) & Avaliador IAC
  if (lensMode !== 'consultor') {
    return (
      <div className="min-h-screen bg-[#f8fafc] flex flex-col">
        <header className="sticky top-0 z-30 h-14 sm:h-16 bg-white/85 backdrop-blur-xl border-b border-slate-200/80 px-4 sm:px-6 flex items-center justify-between gap-4 no-print">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-8 h-8 rounded-lg bg-[#182332] text-[#c7a23a] flex items-center justify-center font-bold text-sm shrink-0">
              E
            </div>
            <div className="min-w-0">
              <div className="text-sm font-semibold text-slate-900 truncate">
                {lensMode === 'executor'
                  ? 'Essence Quali · Modo Campo'
                  : 'Essence Quali · Modo Avaliador IAC'}
              </div>
              <div className="text-xs text-slate-500 truncate">
                {activeCliente?.nome ?? consultoria?.nome ?? 'Essence Quali'} ·{' '}
                {activeUnidade?.nome ?? 'Unidade'}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <PWAInstallButton />
            {authContext && (
              <>
                <div className="hidden sm:flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
                  <button
                    type="button"
                    onClick={() => onChangeLens('consultor')}
                    className="px-3 py-1.5 text-xs font-medium rounded-md text-slate-600 hover:text-slate-900 whitespace-nowrap shrink-0"
                  >
                    Cockpit Consultor
                  </button>
                  <button
                    type="button"
                    onClick={() => onChangeLens('executor')}
                    className={`px-3 py-1.5 text-xs font-medium rounded-md whitespace-nowrap shrink-0 transition-colors ${
                      lensMode === 'executor'
                        ? 'bg-white text-slate-900 shadow-sm'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    Zero Atrito
                  </button>
                  <button
                    type="button"
                    onClick={() => onChangeLens('avaliador')}
                    className={`px-3 py-1.5 text-xs font-medium rounded-md whitespace-nowrap shrink-0 transition-colors ${
                      lensMode === 'avaliador'
                        ? 'bg-[#182332] text-white shadow-sm'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    Avaliador IAC
                  </button>
                </div>
                <button
                  type="button"
                  onClick={() => onChangeLens('consultor')}
                  className="sm:hidden px-3 py-2 text-xs font-medium rounded-lg bg-[#182332] text-white whitespace-nowrap shrink-0"
                >
                  Voltar ao Cockpit
                </button>
              </>
            )}
          </div>
        </header>

        <main className="flex-1">{children}</main>
      </div>
    );
  }

  const sidebarContent = (
    <div className="relative flex flex-col h-full bg-[#182332] text-white overflow-hidden border-r border-white/10">
      <div className="absolute inset-0 bg-essence-grid opacity-70 pointer-events-none" />
      <div
        className="absolute -top-20 -right-16 w-64 h-64 rounded-full pointer-events-none"
        style={{
          background:
            'radial-gradient(circle, rgba(199,162,58,0.16) 0%, rgba(199,162,58,0.02) 55%, transparent 75%)',
        }}
      />
      <div
        className="absolute bottom-8 -left-16 w-56 h-56 rounded-full pointer-events-none"
        style={{
          background:
            'radial-gradient(circle, rgba(199,162,58,0.1) 0%, transparent 70%)',
        }}
      />

      {/* Brand Header */}
      <div className="relative z-10 h-16 px-5 flex items-center justify-between border-b border-white/10 shrink-0">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-8 h-8 rounded-lg bg-[#c7a23a] text-[#182332] flex items-center justify-center font-bold text-base shrink-0 shadow-md shadow-[#c7a23a]/20 border border-white/20">
            E
          </div>
          <div className="min-w-0">
            <div className="text-sm font-semibold tracking-tight text-white truncate">
              Essence Quali
            </div>
            <div className="text-[11px] text-slate-400 truncate">
              {consultoria?.nome ?? 'Consultoria'}
            </div>
          </div>
        </div>
        <button
          type="button"
          onClick={() => setMobileMenuOpen(false)}
          className="lg:hidden p-1.5 text-slate-400 hover:text-white"
          aria-label="Fechar menu"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      {/* Navigation */}
      <nav className="relative z-10 flex-1 px-3 py-4 space-y-1 overflow-y-auto">
        <div className="px-3 pb-2 text-[11px] font-medium text-slate-400">
          Gestão da Qualidade
        </div>
        {navItems.map((item) => {
          const Icon = item.icon;
          const active = activeView === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                onChangeView(item.id);
                setMobileMenuOpen(false);
              }}
              className={`relative w-full flex items-center justify-between px-3 py-2.5 rounded-lg text-sm font-medium transition-colors ${
                active ? 'text-white' : 'text-slate-300 hover:bg-white/5 hover:text-white'
              }`}
            >
              {active && (
                <motion.div
                  layoutId="sidebar-active-bg"
                  transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
                  className="absolute inset-0 rounded-lg bg-white/10 border border-white/10 shadow-sm"
                />
              )}
              <span className="relative z-10 flex items-center gap-3 min-w-0">
                <Icon
                  className={`w-4 h-4 shrink-0 ${
                    active ? 'text-[#c7a23a]' : 'text-slate-400'
                  }`}
                />
                <span className="truncate">{item.label}</span>
              </span>
              {typeof item.counter === 'number' && item.counter > 0 && (
                <span className="relative z-10 text-xs font-mono tabular-nums text-[#c7a23a] font-semibold">
                  {item.counter}
                </span>
              )}
            </button>
          );
        })}

        {/* Dual-Lens Switcher */}
        <div className="pt-5 mt-5 border-t border-white/10">
          <div className="px-3 pb-2 text-[11px] font-medium text-slate-400">
            Lentes Operacionais
          </div>
          <button
            type="button"
            onClick={() => onChangeLens('executor')}
            className="w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium text-slate-300 hover:bg-white/5 hover:text-white transition-colors"
          >
            <Smartphone className="w-4 h-4 text-slate-400 shrink-0" />
            <span className="truncate">Modo Zero Atrito (Ponta)</span>
          </button>
          <button
            type="button"
            onClick={() => onChangeLens('avaliador')}
            className="w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium text-slate-300 hover:bg-white/5 hover:text-white transition-colors"
          >
            <Eye className="w-4 h-4 text-[#c7a23a] shrink-0" />
            <span className="truncate">Modo Avaliador (Dia IAC)</span>
          </button>
        </div>
      </nav>

      {/* Account Footer */}
      <div className="relative z-10 p-4 border-t border-white/10 bg-black/15 backdrop-blur-sm shrink-0">
        <div className="flex items-center justify-between gap-2">
          <div className="min-w-0">
            <div className="text-xs font-semibold text-white truncate">
              {authContext?.membro.nome ?? 'Usuário'}
            </div>
            <div className="text-[11px] text-slate-400 truncate">
              {authContext?.membro.papel ?? ''} · {authContext?.email ?? ''}
            </div>
          </div>
          <button
            type="button"
            onClick={onSignOut}
            title="Encerrar sessão"
            aria-label="Encerrar sessão"
            className="p-2 rounded-lg text-slate-400 hover:text-white hover:bg-white/10 transition-colors shrink-0"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex bg-[#f8fafc]">
      <aside className="hidden lg:block w-[264px] shrink-0 sticky top-0 h-screen">
        {sidebarContent}
      </aside>

      {mobileMenuOpen && (
        <div
          className="fixed inset-0 z-50 lg:hidden flex bg-[#182332]/65 backdrop-blur-sm"
          onClick={() => setMobileMenuOpen(false)}
        >
          <div className="w-72 h-full" onClick={(e) => e.stopPropagation()}>
            {sidebarContent}
          </div>
        </div>
      )}

      <div className="flex-1 flex flex-col min-w-0">
        {/* Frosted Glass Topbar (64px) */}
        <header className="sticky top-0 z-30 h-16 bg-white/80 backdrop-blur-xl border-b border-slate-200/80 px-4 sm:px-6 flex items-center justify-between gap-4 no-print">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Abrir navegação"
              className="lg:hidden min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg text-slate-600 hover:bg-slate-100"
            >
              <Menu className="w-5 h-5" />
            </button>

            {/* Quick Context Selector: Cliente > Unidade > Projeto */}
            <div className="relative min-w-0">
              <button
                type="button"
                onClick={() => setContextDropdownOpen((o) => !o)}
                className="flex items-center gap-2 px-3 py-1.5 rounded-lg border border-slate-200 bg-white/90 hover:bg-white text-left transition-colors max-w-[340px] sm:max-w-[480px] shadow-2xs"
              >
                <Building2 className="w-4 h-4 text-[#182332] shrink-0" />
                {activeProjeto && activeUnidade ? (
                  <div className="min-w-0 flex items-center gap-1.5 text-xs">
                    <span className="font-semibold text-slate-900 truncate">
                      {activeCliente?.nome ?? 'Cliente'}
                    </span>
                    <span className="text-slate-400 shrink-0">/</span>
                    <span className="text-slate-600 truncate hidden sm:inline">
                      {activeUnidade.nome}
                    </span>
                    <span className="text-slate-400 shrink-0 hidden md:inline">/</span>
                    <span className="text-slate-500 truncate hidden md:inline">
                      {activeProjeto.titulo} (N{activeProjeto.nivel_alvo})
                    </span>
                  </div>
                ) : (
                  <span className="text-xs font-medium text-slate-600 truncate">
                    {projetos.length === 0
                      ? 'Nenhum projeto criado ainda'
                      : 'Selecionar Projeto'}
                  </span>
                )}
                <ChevronDown className="w-3.5 h-3.5 text-slate-400 shrink-0" />
              </button>

              {contextDropdownOpen && (
                <>
                  <div
                    className="fixed inset-0 z-40"
                    onClick={() => setContextDropdownOpen(false)}
                  />
                  <div className="absolute left-0 mt-2 w-80 sm:w-96 bg-white border border-slate-200 rounded-xl shadow-xl z-50 p-2">
                    <div className="px-3 py-2 text-xs font-semibold text-slate-500 border-b border-slate-100 flex items-center justify-between">
                      <span>Projetos da Consultoria</span>
                      <button
                        type="button"
                        onClick={() => {
                          setContextDropdownOpen(false);
                          onChangeView('clientes');
                        }}
                        className="text-[11px] text-[#9a7b22] hover:underline"
                      >
                        Gerenciar Clientes
                      </button>
                    </div>
                    <div className="py-1 max-h-72 overflow-y-auto">
                      {projetos.length === 0 ? (
                        <div className="px-3 py-4 text-xs text-slate-500 text-center">
                          Nenhum projeto cadastrado. Clique em "+ Novo Projeto".
                        </div>
                      ) : (
                        projetos.map((proj) => {
                          const uni = unidades.find((u) => u.id === proj.unidade_id);
                          const cli = clientes.find((c) => c.id === uni?.cliente_id);
                          const isSelected = proj.id === activeProjeto?.id;
                          return (
                            <button
                              key={proj.id}
                              type="button"
                              onClick={() => {
                                onSelectProjeto(proj.id);
                                setContextDropdownOpen(false);
                              }}
                              className={`w-full text-left px-3 py-2.5 rounded-lg transition-colors flex items-start justify-between gap-3 ${
                                isSelected ? 'bg-slate-100' : 'hover:bg-slate-50'
                              }`}
                            >
                              <div className="min-w-0">
                                <div className="text-xs font-semibold text-slate-900 truncate">
                                  {cli?.nome ?? 'Cliente'} · {uni?.nome ?? 'Unidade'}
                                </div>
                                <div className="text-xs text-slate-500 truncate mt-0.5">
                                  {proj.titulo}
                                </div>
                              </div>
                              <span className="text-[11px] font-mono tabular-nums text-slate-600 shrink-0">
                                N{proj.nivel_alvo}
                              </span>
                            </button>
                          );
                        })
                      )}
                    </div>
                  </div>
                </>
              )}
            </div>

            {/* IAC Countdown */}
            {diasIAC !== null && (
              <div className="hidden xl:flex items-center gap-2 text-xs text-slate-600 pl-2 border-l border-slate-200 whitespace-nowrap shrink-0">
                <CalendarClock className="w-4 h-4 text-[#c7a23a]" />
                <span>Data alvo</span>
                <span className="font-mono tabular-nums font-semibold text-slate-900">
                  {diasIAC >= 0 ? `${diasIAC} dias` : 'Alcançada'}
                </span>
              </div>
            )}
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={onOpenCommandPalette}
              className="hidden md:flex items-center justify-between gap-4 w-56 lg:w-64 px-3 py-1.5 text-xs bg-slate-50/90 hover:bg-white border border-slate-200 rounded-lg text-slate-500 transition-colors"
            >
              <span className="flex items-center gap-2 truncate">
                <Search className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                <span className="truncate">Buscar requisito, setor...</span>
              </span>
              <kbd className="px-1.5 py-0.5 text-[10px] font-mono text-slate-500 bg-white border border-slate-200 rounded shrink-0">
                Ctrl K
              </kbd>
            </button>

            <button
              type="button"
              onClick={onOpenCommandPalette}
              aria-label="Abrir busca rápida"
              className="md:hidden min-h-[38px] min-w-[38px] flex items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600"
            >
              <Search className="w-4 h-4" />
            </button>

            <PWAInstallButton />

            <button
              type="button"
              onClick={() => onChangeLens('avaliador')}
              className="hidden sm:inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-medium text-slate-700 transition-colors whitespace-nowrap shrink-0"
            >
              <FileCheck2 className="w-3.5 h-3.5 text-[#182332]" />
              Modo IAC
            </button>

            <button
              type="button"
              onClick={onOpenNewProjetoModal}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#c7a23a] hover:bg-[#b08d2b] text-[#182332] text-xs font-semibold transition-all hover:shadow-md whitespace-nowrap shrink-0 shadow-sm"
            >
              <Plus className="w-4 h-4" />
              Novo Projeto
            </button>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-[1440px] w-full mx-auto">
          {children}
        </main>
      </div>
    </div>
  );
};
