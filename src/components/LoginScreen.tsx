import React, { useState } from 'react';
import { motion } from 'motion/react';
import { ArrowRight, KeyRound, Lock, Mail } from 'lucide-react';
import { isSupabaseConfigured } from '../lib/supabase';
import { formatSupabaseError, signInWithSupabase } from '../services/qualiService';
import type { AuthContext } from '../types/quali';
import { useToast } from './ui/ToastProvider';

interface LoginScreenProps {
  onAuthenticated: (ctx: AuthContext) => void;
  onEnterMagicToken: (token: string) => Promise<void>;
}

export const LoginScreen: React.FC<LoginScreenProps> = ({
  onAuthenticated,
  onEnterMagicToken,
}) => {
  const { showToast } = useToast();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [showMagicInput, setShowMagicInput] = useState(false);
  const [magicToken, setMagicToken] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setLoading(true);
    try {
      const ctx = await signInWithSupabase(email, password);
      showToast('success', 'Autenticado com sucesso', `Bem-vindo, ${ctx.membro.nome}`);
      onAuthenticated(ctx);
    } catch (err) {
      const msg = formatSupabaseError(err);
      setErrorMsg(msg);
      showToast('error', 'Falha na autenticação Supabase', msg);
    } finally {
      setLoading(false);
    }
  };

  const handleMagicSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!magicToken.trim()) return;
    setErrorMsg(null);
    setLoading(true);
    try {
      await onEnterMagicToken(magicToken.trim());
    } catch (err) {
      const msg = formatSupabaseError(err);
      setErrorMsg(msg);
      showToast('error', 'Link de Acesso inválido', msg);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen grid grid-cols-1 lg:grid-cols-12 bg-[#f8fafc]">
      {/* Left Institutional Panel with Deep Navy, Gold Radial Glow & Subtle Grid Mesh */}
      <div className="lg:col-span-6 relative bg-[#182332] text-white flex flex-col justify-between p-8 sm:p-12 lg:p-16 overflow-hidden border-r border-white/10">
        <img
          src="/src/assets/images/login_rehab_architecture_1796700081821.jpg"
          alt="Arquitetura hospitalar contemporânea com iluminação natural"
          referrerPolicy="no-referrer"
          className="absolute inset-0 w-full h-full object-cover opacity-20 mix-blend-luminosity"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-[#182332] via-[#182332]/85 to-[#182332]/75" />
        <div className="absolute inset-0 bg-essence-grid opacity-80 pointer-events-none" />
        <div
          className="absolute -top-28 -right-24 w-[440px] h-[440px] rounded-full pointer-events-none"
          style={{
            background:
              'radial-gradient(circle, rgba(199,162,58,0.18) 0%, rgba(199,162,58,0.03) 50%, transparent 72%)',
          }}
        />
        <div
          className="absolute -bottom-32 -left-24 w-[380px] h-[380px] rounded-full pointer-events-none"
          style={{
            background:
              'radial-gradient(circle, rgba(199,162,58,0.14) 0%, transparent 70%)',
          }}
        />

        <motion.div
          initial={{ opacity: 0, y: -10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
          className="relative z-10 flex items-center gap-3"
        >
          <div className="w-10 h-10 rounded-lg bg-[#c7a23a] flex items-center justify-center text-[#182332] font-bold text-lg shadow-lg shadow-[#c7a23a]/20 border border-white/20">
            E
          </div>
          <div>
            <div className="text-lg font-semibold tracking-tight text-white">Essence Quali</div>
            <div className="text-xs text-slate-300">Essence Saúde Corporativa</div>
          </div>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.55, delay: 0.08, ease: [0.16, 1, 0.3, 1] }}
          className="relative z-10 my-12 lg:my-0 max-w-lg"
        >
          <p className="text-xs font-medium text-[#c7a23a] tracking-wide mb-3">
            Acreditação ONA OPSS 2026–2029
          </p>
          <h1 className="text-3xl sm:text-4xl font-semibold tracking-tight leading-tight text-white [text-wrap:balance]">
            Governança clínica e evidências em tempo real para instituições de saúde.
          </h1>
          <p className="mt-4 text-sm sm:text-base text-slate-300 leading-relaxed">
            Plataforma multi-unidade da Essence Saúde Corporativa, unindo diagnóstico normativo, coleta mobile sem atrito e prontidão contínua para auditorias.
          </p>

          <div className="mt-10 pt-8 border-t border-white/10 grid grid-cols-3 gap-6">
            <div className="p-3 rounded-xl bg-white/[0.03] border border-white/10 backdrop-blur-sm">
              <div className="text-sm font-semibold text-[#c7a23a]">Eficácia</div>
              <div className="text-xs text-slate-300 mt-1">Nível 1 · Segurança do Paciente</div>
            </div>
            <div className="p-3 rounded-xl bg-white/[0.03] border border-white/10 backdrop-blur-sm">
              <div className="text-sm font-semibold text-[#c7a23a]">Eficiência</div>
              <div className="text-xs text-slate-300 mt-1">Nível 2 · Gestão Integrada</div>
            </div>
            <div className="p-3 rounded-xl bg-white/[0.03] border border-white/10 backdrop-blur-sm">
              <div className="text-sm font-semibold text-[#c7a23a]">Efetividade</div>
              <div className="text-xs text-slate-300 mt-1">Nível 3 · Excelência Assistencial</div>
            </div>
          </div>
        </motion.div>

        <div className="relative z-10 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-400">
          <span>Essence Saúde Corporativa</span>
          <span aria-hidden="true">·</span>
          <span>Padrão ONA OPSS 2026–2029</span>
          <span aria-hidden="true">·</span>
          <span>Conformidade LGPD</span>
        </div>
      </div>

      {/* Right Clean Login Panel */}
      <div className="lg:col-span-6 flex items-center justify-center p-6 sm:p-12">
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.45, delay: 0.1, ease: [0.16, 1, 0.3, 1] }}
          className="w-full max-w-md bg-white border border-slate-200 rounded-2xl p-8 shadow-sm"
        >
          <div className="mb-8">
            <h2 className="text-2xl font-semibold text-slate-900 tracking-tight">
              Acesso ao Cockpit
            </h2>
            <p className="text-sm text-slate-500 mt-1.5">
              Entre com suas credenciais corporativas do Supabase ou utilize seu Link de Acesso.
            </p>
          </div>

          {!isSupabaseConfigured && (
            <div className="mb-5 p-3.5 rounded-lg bg-[#f59e0b]/10 border border-[#f59e0b]/30 text-xs text-[#92400e] leading-relaxed">
              Configuração pendente: defina <span className="font-mono font-semibold">VITE_SUPABASE_URL</span> e{' '}
              <span className="font-mono font-semibold">VITE_SUPABASE_ANON_KEY</span> no ambiente para autenticar no banco real.
            </div>
          )}

          {!showMagicInput ? (
            <form onSubmit={handleSubmit} className="space-y-5">
              <div>
                <label htmlFor="login-email" className="block text-xs font-medium text-slate-700 mb-1.5">
                  E-mail institucional
                </label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    id="login-email"
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="consultor@essencesaude.com.br"
                    className="w-full pl-10 pr-4 py-2.5 text-sm bg-white border border-slate-200 rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#c7a23a]/40 focus:border-[#c7a23a]"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="login-password" className="block text-xs font-medium text-slate-700 mb-1.5">
                  Senha
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    id="login-password"
                    type="password"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
                    className="w-full pl-10 pr-4 py-2.5 text-sm bg-white border border-slate-200 rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#c7a23a]/40 focus:border-[#c7a23a]"
                  />
                </div>
              </div>

              {errorMsg && (
                <div className="p-3 rounded-lg bg-[#ef4444]/10 border border-[#ef4444]/20 text-xs text-[#b91c1c] break-words">
                  {errorMsg}
                </div>
              )}

              <button
                type="submit"
                disabled={loading}
                className="w-full py-2.5 px-4 rounded-lg bg-[#c7a23a] hover:bg-[#b08d2b] text-[#182332] font-semibold text-sm flex items-center justify-center gap-2 transition-all hover:shadow-md disabled:opacity-60"
              >
                <span>{loading ? 'Autenticando no Supabase...' : 'Entrar no Essence Quali'}</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </form>
          ) : (
            <form onSubmit={handleMagicSubmit} className="space-y-5">
              <div>
                <label htmlFor="magic-token" className="block text-xs font-medium text-slate-700 mb-1.5">
                  Token do Link de Acesso (Equipe Hospitalar)
                </label>
                <div className="relative">
                  <KeyRound className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    id="magic-token"
                    type="text"
                    required
                    value={magicToken}
                    onChange={(e) => setMagicToken(e.target.value)}
                    placeholder="Informe o token recebido pelo gestor"
                    className="w-full pl-10 pr-4 py-2.5 text-sm font-mono bg-white border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#c7a23a]/40 focus:border-[#c7a23a]"
                  />
                </div>
              </div>

              {errorMsg && (
                <div className="p-3 rounded-lg bg-[#ef4444]/10 border border-[#ef4444]/20 text-xs text-[#b91c1c] break-words">
                  {errorMsg}
                </div>
              )}

              <button
                type="submit"
                disabled={loading}
                className="w-full py-2.5 px-4 rounded-lg bg-[#c7a23a] hover:bg-[#b08d2b] text-[#182332] font-semibold text-sm flex items-center justify-center gap-2 transition-colors disabled:opacity-60"
              >
                <span>{loading ? 'Validando link...' : 'Abrir Missões da Minha Área'}</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </form>
          )}

          <div className="mt-6 pt-5 border-t border-slate-100 flex items-center justify-between text-xs">
            <button
              type="button"
              onClick={() => {
                setErrorMsg(null);
                setShowMagicInput((v) => !v);
              }}
              className="text-slate-600 hover:text-[#182332] font-medium underline-offset-4 hover:underline"
            >
              {showMagicInput ? 'Voltar ao login por senha' : 'Entrar com Link de Acesso'}
            </button>
            <span className="text-slate-400">
              {isSupabaseConfigured ? 'Supabase conectado' : 'Sem configuração .env'}
            </span>
          </div>
        </motion.div>
      </div>
    </div>
  );
};
