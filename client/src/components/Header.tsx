import React, { useEffect, useState } from 'react';
import { RefreshCw, AlertCircle, CheckCircle2 } from 'lucide-react';
import { api } from '../services/api';
import { AIStatusResponse } from '../types';

interface HeaderProps {
  title: string;
  subtitle: string;
}

export const Header: React.FC<HeaderProps> = ({ title, subtitle }) => {
  const [aiStatus, setAiStatus] = useState<AIStatusResponse | null>(null);
  const [loading, setLoading] = useState(false);

  const fetchStatus = async () => {
    try {
      setLoading(true);
      const res = await api.getAIStatus();
      setAiStatus(res);
    } catch (e) {
      console.error('Failed to load AI status', e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchStatus();
    const interval = setInterval(fetchStatus, 30000);
    return () => clearInterval(interval);
  }, []);

  const activeProvider = aiStatus?.activeProvider || 'gemini';
  const providerInfo = aiStatus?.providers[activeProvider];
  const isConnected = providerInfo?.connected;

  return (
    <header className="h-16 border-b border-[#e2e8f0] bg-white/90 backdrop-blur-md px-6 flex items-center justify-between shrink-0 z-20">
      <div>
        <h2 className="font-display text-base font-bold text-[#0f172a] tracking-tight">{title}</h2>
        <p className="text-xs text-[#475569]">{subtitle}</p>
      </div>

      <div className="flex items-center space-x-3">
        {/* Dynamic AI Status Badge (Curator Studio pill) */}
        <div
          className={`flex items-center space-x-2 px-3 py-1.5 rounded-full border text-xs font-mono font-medium transition-all shadow-sm ${
            isConnected
              ? 'bg-[#ecfdf5] border-[#a7f3d0] text-[#065f46]'
              : providerInfo?.configured
              ? 'bg-[#fef3c7] border-[#fde68a] text-[#92400e]'
              : 'bg-[#fef2f2] border-[#fecaca] text-[#991b1b]'
          }`}
        >
          {loading ? (
            <RefreshCw className="w-3.5 h-3.5 animate-spin text-[#64748b]" />
          ) : isConnected ? (
            <CheckCircle2 className="w-3.5 h-3.5 text-[#10b981]" />
          ) : (
            <AlertCircle className="w-3.5 h-3.5 text-[#f59e0b]" />
          )}

          <span>
            {activeProvider.toUpperCase()}:{' '}
            {isConnected ? (
              <span>
                Connected{' '}
                <span className="opacity-75 text-[11px]">
                  ({providerInfo?.model} {providerInfo?.latencyMs ? `• ${providerInfo.latencyMs}ms` : ''})
                </span>
              </span>
            ) : providerInfo?.configured ? (
              <span>Connecting...</span>
            ) : (
              <span>Key Missing</span>
            )}
          </span>
        </div>

        <button
          onClick={fetchStatus}
          title="Refresh AI Connection"
          className="p-1.5 rounded-lg hover:bg-[#f1f5f9] text-[#64748b] hover:text-[#0f172a] border border-transparent hover:border-[#e2e8f0] transition-colors"
        >
          <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
        </button>
      </div>
    </header>
  );
};
