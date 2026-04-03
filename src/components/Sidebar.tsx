import React from 'react';
import { 
  LayoutDashboard, 
  Truck, 
  MapPin, 
  Package, 
  Database, 
  History, 
  Settings, 
  Sparkles,
  LogOut
} from 'lucide-react';
import { motion } from 'motion/react';

import { Logo } from './Logo';
import { UserRoles } from '../types';

interface SidebarProps {
  activeTab: string;
  setActiveTab: (tab: string) => void;
  userRole: string;
  onLogout: () => void;
}

export function Sidebar({ activeTab, setActiveTab, userRole, onLogout }: SidebarProps) {
  const allTabs = [
    { name: 'Visão Geral', icon: LayoutDashboard, roles: [UserRoles.ADMIN] },
    { name: 'Rastreamento', icon: MapPin, roles: [UserRoles.ADMIN] },
    { name: 'Expedição', icon: Truck, roles: [UserRoles.ADMIN, UserRoles.SALES] },
    { name: 'Roteiro', icon: MapPin, roles: [UserRoles.ADMIN, UserRoles.DRIVER] },
    { name: 'Carga', icon: Package, roles: [UserRoles.ADMIN, UserRoles.DRIVER] },
    { name: 'Bases de Dados', icon: Database, roles: [UserRoles.ADMIN] },
    { name: 'Histórico', icon: History, roles: [UserRoles.ADMIN] },
    { name: 'Ajustes', icon: Settings, roles: [UserRoles.ADMIN] },
    { name: 'IA', icon: Sparkles, roles: [UserRoles.ADMIN] },
  ];

  const tabs = allTabs.filter(tab => !tab.roles || tab.roles.includes(userRole as UserRoles));

  return (
    <aside className="w-64 bg-voltim-dark dark:bg-slate-950 text-white flex flex-col h-full border-r border-white/5 dark:border-slate-800">
      <div className="p-6 flex flex-col items-center border-b border-white/5 dark:border-slate-800">
        <Logo className="w-48" />
        <p className="text-[10px] font-black text-slate-500 dark:text-slate-600 uppercase tracking-[0.3em] mt-4">Logística Inteligente</p>
      </div>

      <nav className="flex-1 p-4 space-y-1">
        {tabs.map((tab) => (
          <button
            key={tab.name}
            onClick={() => setActiveTab(tab.name)}
            className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-bold transition-all ${
              activeTab === tab.name 
                ? 'bg-voltim-accent text-voltim-dark shadow-lg shadow-voltim-accent/20' 
                : 'text-slate-400 dark:text-slate-500 hover:bg-white/5 dark:hover:bg-slate-900 hover:text-white dark:hover:text-slate-200'
            }`}
          >
            <tab.icon size={20} />
            {tab.name}
          </button>
        ))}
      </nav>

      <div className="p-4 border-t border-white/5 dark:border-slate-800">
        <div className="bg-white/5 dark:bg-slate-900/50 rounded-2xl p-4 mb-4">
          <p className="text-[10px] font-black text-slate-500 dark:text-slate-600 uppercase tracking-widest mb-1">Utilizador</p>
          <p className="text-sm font-bold text-white dark:text-slate-200 truncate">{userRole || 'Administrador'}</p>
        </div>
        <button 
          onClick={onLogout}
          className="w-full flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-bold text-red-400 hover:bg-red-500/10 transition-all"
        >
          <LogOut size={20} />
          Sair do Sistema
        </button>
      </div>
    </aside>
  );
}
