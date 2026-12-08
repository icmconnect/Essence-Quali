import React, { useState } from 'react';
import { Download, Smartphone, WifiOff } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';
import { Modal } from './ui/ModalAndDrawer';

export const PWAInstallButton: React.FC = () => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled) return null;

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={install}
        className="inline-flex items-center gap-2 px-3 py-2 rounded-lg border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 text-xs font-medium transition-colors whitespace-nowrap shrink-0"
      >
        <Download className="w-3.5 h-3.5 text-[#c7a23a]" />
        Instalar App
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowIOSGuide(true)}
          className="inline-flex items-center gap-2 px-3 py-2 rounded-lg border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 text-xs font-medium transition-colors whitespace-nowrap shrink-0"
        >
          <Smartphone className="w-3.5 h-3.5 text-[#c7a23a]" />
          Instalar no iOS
        </button>

        <Modal
          open={showIOSGuide}
          onClose={() => setShowIOSGuide(false)}
          title="Instalar Essence Quali no iPhone ou iPad"
          subtitle="Acesso rápido em tela cheia para registros em campo"
          maxWidthClass="max-w-sm"
          footer={
            <button
              type="button"
              onClick={() => setShowIOSGuide(false)}
              className="px-4 py-2 rounded-lg bg-[#182332] text-white text-xs font-medium hover:bg-[#223044] transition-colors"
            >
              Entendi
            </button>
          }
        >
          <ol className="space-y-3 text-sm text-slate-600">
            <li>1. Toque no botão Compartilhar na barra inferior do Safari.</li>
            <li>2. Role a lista e toque em Adicionar à Tela de Início.</li>
            <li>3. Confirme tocando em Adicionar no canto superior direito.</li>
          </ol>
        </Modal>
      </>
    );
  }

  return null;
};

export const OfflineBanner: React.FC = () => {
  const { isOnline } = usePWAInstall();
  if (isOnline) return null;

  return (
    <div className="fixed bottom-4 left-4 z-50 flex items-center gap-2 rounded-lg bg-[#182332] text-white px-3.5 py-2 text-xs font-medium shadow-lg border border-slate-700">
      <WifiOff className="w-3.5 h-3.5 text-[#f59e0b]" />
      <span>Modo offline — alterações salvas localmente para sincronização.</span>
    </div>
  );
};
