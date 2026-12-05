import React from 'react';
import {
  LayoutDashboard,
  Briefcase,
  FileEdit,
  Sparkles,
  Layers,
  Settings,
  ChevronRight
} from 'lucide-react';

export type NavTab = 'overview' | 'jobs' | 'resume' | 'tailor' | 'templates' | 'settings';

interface SidebarProps {
  activeTab: NavTab;
  onTabChange: (tab: NavTab) => void;
}

export const Sidebar: React.FC<SidebarProps> = ({ activeTab, onTabChange }) => {
  const navItems = [
    { id: 'overview' as NavTab, label: 'Overview', icon: LayoutDashboard },
    { id: 'jobs' as NavTab, label: 'LinkedIn Jobs', icon: Briefcase },
    { id: 'resume' as NavTab, label: 'Master Resume', icon: FileEdit },
    { id: 'tailor' as NavTab, label: 'Tailor & Review', icon: Sparkles, badge: 'AI Diff' },
    { id: 'templates' as NavTab, label: 'Resume Studio', icon: Layers, badge: 'ATS Preview' },
    { id: 'settings' as NavTab, label: 'Settings', icon: Settings },
  ];

  return (
    <aside className="w-64 bg-white border-r border-[#e2e8f0] flex flex-col h-screen shrink-0 z-30 select-none">
      {/* Brand Header */}
      <div className="p-5 border-b border-[#e2e8f0] flex items-center space-x-3">
        <div className="w-9 h-9 rounded-lg bg-gradient-to-tr from-[#4f46e5] to-[#8b5cf6] flex items-center justify-center shadow-md shadow-indigo-500/20">
          <Sparkles className="w-5 h-5 text-white" />
        </div>
        <div>
          <h1 className="font-display font-bold text-[#0f172a] text-sm tracking-tight flex items-center gap-1.5">
            <span>Curator Studio</span>
            <span className="text-[10px] font-mono font-medium px-1.5 py-0.2 rounded bg-indigo-50 text-[#4f46e5] border border-indigo-200">PRO</span>
          </h1>
          <p className="text-xs text-[#475569] font-normal">Career Narrative Engine</p>
        </div>
      </div>

      {/* Nav Links */}
      <nav className="p-3 space-y-1.5 flex-1 overflow-y-auto">
        <div className="px-3 py-2 text-[11px] font-mono font-semibold text-[#94a3b8] uppercase tracking-wider">
          Workspace
        </div>
        {navItems.map((item) => {
          const Icon = item.icon;
          const isActive = activeTab === item.id;
          return (
            <button
              key={item.id}
              onClick={() => onTabChange(item.id)}
              className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-lg text-sm font-medium transition-all ${
                isActive
                  ? 'bg-[#eef2ff] text-[#4f46e5] border border-[#c7d2fe] shadow-sm font-semibold'
                  : 'text-[#475569] hover:text-[#0f172a] hover:bg-[#f8f9fa] border border-transparent'
              }`}
            >
              <div className="flex items-center space-x-3">
                <Icon className={`w-4 h-4 transition-colors ${isActive ? 'text-[#4f46e5]' : 'text-[#64748b]'}`} />
                <span>{item.label}</span>
              </div>
              {item.badge ? (
                <span className={`text-[10px] font-mono uppercase font-semibold px-2 py-0.5 rounded-full border ${
                  isActive
                    ? 'bg-indigo-100/70 text-[#4f46e5] border-indigo-200'
                    : 'bg-[#f1f5f9] text-[#64748b] border-[#e2e8f0]'
                }`}>
                  {item.badge}
                </span>
              ) : isActive ? (
                <ChevronRight className="w-3.5 h-3.5 text-[#4f46e5]" />
              ) : null}
            </button>
          );
        })}
      </nav>

      {/* User profile pill */}
      <div className="p-4 border-t border-[#e2e8f0] bg-[#faf8ff]">
        <div className="flex items-center space-x-3 p-2 rounded-lg bg-white border border-[#e2e8f0] shadow-sm">
          <div className="w-8 h-8 rounded-full bg-[#eef2ff] border border-indigo-200 flex items-center justify-center font-bold text-xs text-[#4f46e5] shrink-0">
            PV
          </div>
          <div className="overflow-hidden min-w-0">
            <p className="text-xs font-semibold text-[#0f172a] truncate">Pushpit Virmani</p>
            <p className="text-[11px] text-[#64748b] truncate font-mono">Senior PM</p>
          </div>
        </div>
      </div>
    </aside>
  );
};
