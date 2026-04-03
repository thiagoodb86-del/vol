import React from 'react';
import { Database, Download, Upload, Settings, History, Moon, Sun } from 'lucide-react';
import { useDarkMode } from '../../hooks/useDarkMode';

interface SettingsViewProps {
  addToast: (message: string, type: any) => void;
  onBackup: () => void;
  onRestore: (file: File) => void;
}

export function SettingsView({ addToast, onBackup, onRestore }: SettingsViewProps) {
  const [isDarkMode, toggleDarkMode] = useDarkMode();
  const fileInputRef = React.useRef<HTMLInputElement>(null);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      onRestore(file);
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
      <div className="space-y-8">
        <div className="glass-card p-8">
          <div className="flex items-center gap-4 mb-8">
            <Settings size={24} className="text-voltim-purple" />
            <h3 className="font-bold text-xl text-slate-800 dark:text-slate-100">Preferências de Interface</h3>
          </div>
          <div className="space-y-6">
            <div className="flex items-center justify-between p-4 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl">
              <div>
                <h4 className="font-bold text-slate-800 dark:text-slate-100">Modo Escuro (Dark Mode)</h4>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">Reduz o cansaço visual em ambientes escuros.</p>
              </div>
              <button 
                onClick={toggleDarkMode}
                className={`relative inline-flex h-8 w-14 items-center rounded-full transition-colors ${isDarkMode ? 'bg-voltim-purple' : 'bg-slate-300'}`}
              >
                <span className={`inline-block h-6 w-6 transform rounded-full bg-white transition-transform flex items-center justify-center ${isDarkMode ? 'translate-x-7' : 'translate-x-1'}`}>
                  {isDarkMode ? <Moon size={12} className="text-voltim-purple" /> : <Sun size={12} className="text-slate-400" />}
                </span>
              </button>
            </div>
          </div>
        </div>

        <div className="glass-card p-8">
          <div className="flex items-center gap-4 mb-8">
            <Database size={24} className="text-indigo-600" />
            <h3 className="font-bold text-xl text-slate-800 dark:text-slate-100">Segurança e Retenção de Dados</h3>
          </div>
          <div className="space-y-12">
            <button 
              onClick={onBackup}
              className="w-full py-4 bg-voltim-accent text-voltim-dark rounded-xl font-bold flex items-center justify-center gap-3 hover:bg-yellow-500 transition-all shadow-lg shadow-voltim-accent/20"
            >
              <Download size={20} /> Fazer Download da Cópia Geral
            </button>
            <div className="space-y-6">
              <h4 className="text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-widest">Recuperação de Falhas (Restore)</h4>
              <input 
                type="file" 
                ref={fileInputRef} 
                onChange={handleFileChange} 
                accept=".json" 
                className="hidden" 
              />
              <button 
                onClick={() => fileInputRef.current?.click()}
                className="w-full py-4 border-2 border-dashed border-slate-200 dark:border-slate-800 rounded-2xl text-slate-400 dark:text-slate-500 font-bold flex items-center justify-center gap-3 hover:bg-slate-50 dark:hover:bg-slate-800 transition-all"
              >
                <Upload size={20} /> Enviar Ficheiro JSON
              </button>
            </div>
          </div>
        </div>
      </div>

      <div className="glass-card p-8">
        <div className="flex items-center gap-4 mb-8">
          <Settings size={24} className="text-slate-400" />
          <h3 className="font-bold text-xl text-slate-800 dark:text-slate-100">Parâmetros de Impressão e Faturação</h3>
        </div>
        <div className="space-y-6">
          <div className="space-y-1">
            <label className="text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase">Designação Social da Empresa</label>
            <input type="text" defaultValue="Voltim Soluções Elétricas" className="w-full px-4 py-2 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg dark:text-slate-100" />
          </div>
          <div className="space-y-1">
            <label className="text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase">Documento Empresarial (NIF/CNPJ)</label>
            <input type="text" defaultValue="16.632.574/0001-12" className="w-full px-4 py-2 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg dark:text-slate-100" />
          </div>
          <div className="space-y-1">
            <label className="text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase">Sede Fiscal e Administrativa</label>
            <input type="text" defaultValue="Estrada da Lagoa, 1951 – Bairro da Lagoa – Vargem Grande Paulista/SP" className="w-full px-4 py-2 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg dark:text-slate-100" />
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-1">
              <label className="text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase">Nº Contacto</label>
              <input type="text" defaultValue="(11) 4145-2195" className="w-full px-4 py-2 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg dark:text-slate-100" />
            </div>
            <div className="space-y-1">
              <label className="text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase">Correio Eletrónico</label>
              <input type="text" defaultValue="contato@voltim.com.br" className="w-full px-4 py-2 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg dark:text-slate-100" />
            </div>
          </div>
          <button 
            onClick={() => addToast('Informações atualizadas com sucesso!', 'success')}
            className="w-full py-4 bg-voltim-dark dark:bg-voltim-purple text-white rounded-xl font-bold flex items-center justify-center gap-3 hover:bg-slate-800 dark:hover:bg-indigo-700 transition-all shadow-lg shadow-voltim-dark/20 dark:shadow-none"
          >
            <History size={20} /> Atualizar Informações Institucionais
          </button>
        </div>
      </div>
    </div>
  );
}
