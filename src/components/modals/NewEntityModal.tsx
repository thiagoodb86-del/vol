import React, { useState } from 'react';
import { Plus, X, Save } from 'lucide-react';
import { Entity } from '../../types';
import { ToastType } from '../Toast';
import { formatCep, fetchAddressByCep } from '../../utils/helpers';

interface NewEntityModalProps {
  onClose: () => void;
  onSave: (entity: Omit<Entity, 'id'>) => void | Promise<void>;
  addToast: (message: string, type: ToastType) => void;
}

export function NewEntityModal({ onClose, onSave, addToast }: NewEntityModalProps) {
  const [entityForm, setEntityForm] = useState({
    name: '',
    nif: '',
    phone: '',
    address: '',
    cep: '',
    source: 'Cliente' as 'Cliente' | 'Fornecedor',
    brand: 'VOLTIM' as 'VOLTIM' | 'RISSO' | 'NPJ EXPRESS'
  });
  const [isLoadingCep, setIsLoadingCep] = useState(false);

  const handleCepChange = async (value: string) => {
    const newCep = formatCep(value);
    setEntityForm(prev => ({ ...prev, cep: newCep }));
    
    if (newCep.replace(/\D/g, '').length === 8) {
      setIsLoadingCep(true);
      try {
        const result = await fetchAddressByCep(newCep);
        if (result) {
          setEntityForm(prev => ({ ...prev, address: result.address, cep: newCep }));
          addToast('Endereço encontrado e preenchido!', 'success');
        } else {
          addToast('CEP não encontrado.', 'warning');
        }
      } catch (error) {
        console.error("Error fetching address by CEP:", error);
        addToast('Erro ao buscar CEP. Verifique sua conexão.', 'error');
      } finally {
        setIsLoadingCep(false);
      }
    }
  };

  const formatNIF = (value: string) => {
    const numbers = value.replace(/\D/g, '');
    if (numbers.length <= 9) {
      return numbers;
    } else if (numbers.length <= 11) {
      return numbers.replace(/(\d{3})(\d{3})(\d{3})(\d{0,2})/, '$1.$2.$3-$4').replace(/-$/, '');
    } else {
      return numbers.slice(0, 14).replace(/(\d{2})(\d{3})(\d{3})(\d{4})(\d{0,2})/, '$1.$2.$3/$4-$5').replace(/[/-]$/, '');
    }
  };

  const formatPhone = (value: string) => {
    const numbers = value.replace(/\D/g, '');
    if (numbers.length === 9 && numbers[0] !== '0') {
      return numbers.replace(/(\d{3})(\d{3})(\d{0,3})/, '$1 $2 $3').trim();
    } else if (numbers.length <= 10) {
      return numbers.replace(/(\d{2})(\d{4})(\d{0,4})/, '($1) $2-$3').replace(/-$/, '');
    } else {
      return numbers.slice(0, 11).replace(/(\d{2})(\d{5})(\d{0,4})/, '($1) $2-$3').replace(/-$/, '');
    }
  };

  const handleSubmit = async () => {
    if (!entityForm.name || !entityForm.nif) {
      addToast('Por favor, preencha o nome e o NIF.', 'warning');
      return;
    }
    try {
      await onSave(entityForm);
    } catch (err) {
      console.error("Error saving new entity:", err);
      addToast('Erro ao salvar nova entidade.', 'error');
    }
  };

  return (
    <div className="fixed inset-0 bg-slate-900/50 dark:bg-slate-950/80 backdrop-blur-sm z-50 flex items-center justify-center md:p-4">
      <div className="bg-white dark:bg-slate-900 w-full h-full md:h-auto md:max-h-[90vh] md:max-w-2xl md:rounded-3xl overflow-hidden shadow-2xl flex flex-col border border-transparent dark:border-slate-800">
        <div className="p-6 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between bg-slate-50/50 dark:bg-slate-900/50">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-voltim-purple/10 dark:bg-purple-900/20 rounded-xl flex items-center justify-center text-voltim-purple dark:text-purple-400">
              <Plus size={20} />
            </div>
            <div>
              <h3 className="font-black text-slate-800 dark:text-slate-100 text-lg">Nova Entidade</h3>
              <p className="text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-widest">Adicionar cliente ou fornecedor</p>
            </div>
          </div>
          <button onClick={onClose} className="p-2 text-slate-400 dark:text-slate-500 hover:text-slate-600 dark:hover:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl transition-colors">
            <X size={20} />
          </button>
        </div>
        
        <div className="p-6 overflow-y-auto">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="space-y-2">
              <label className="text-[10px] font-black text-slate-400 dark:text-slate-500 uppercase tracking-widest">Nome / Razão Social</label>
              <input 
                type="text" 
                className="w-full px-4 py-3 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl text-sm font-bold text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-voltim-purple/20"
                value={entityForm.name}
                onChange={e => setEntityForm({...entityForm, name: e.target.value})}
              />
            </div>
            <div className="space-y-2">
              <label className="text-[10px] font-black text-slate-400 dark:text-slate-500 uppercase tracking-widest">NIF / CNPJ</label>
              <input 
                type="text" 
                className="w-full px-4 py-3 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl text-sm font-bold text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-voltim-purple/20"
                value={entityForm.nif}
                onChange={e => setEntityForm({...entityForm, nif: formatNIF(e.target.value)})}
              />
            </div>
            <div className="space-y-2">
              <label className="text-[10px] font-black text-slate-400 dark:text-slate-500 uppercase tracking-widest">Telefone</label>
              <input 
                type="text" 
                className="w-full px-4 py-3 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl text-sm font-bold text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-voltim-purple/20"
                value={entityForm.phone}
                onChange={e => setEntityForm({...entityForm, phone: formatPhone(e.target.value)})}
              />
            </div>
            <div className="space-y-2">
              <label className="text-[10px] font-black text-slate-400 dark:text-slate-500 uppercase tracking-widest">Tipo</label>
              <select 
                className="w-full px-4 py-3 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl text-sm font-bold text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-voltim-purple/20"
                value={entityForm.source}
                onChange={e => setEntityForm({...entityForm, source: e.target.value as any})}
              >
                <option value="Cliente">Cliente</option>
                <option value="Fornecedor">Fornecedor</option>
              </select>
            </div>
            <div className="space-y-2">
              <label className="text-[10px] font-black text-slate-400 dark:text-slate-500 uppercase tracking-widest">Marca</label>
              <select 
                className="w-full px-4 py-3 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl text-sm font-bold text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-voltim-purple/20"
                value={entityForm.brand}
                onChange={e => setEntityForm({...entityForm, brand: e.target.value as any})}
              >
                <option value="VOLTIM">VOLTIM</option>
                <option value="RISSO">RISSO</option>
                <option value="NPJ EXPRESS">NPJ EXPRESS</option>
              </select>
            </div>
            <div className="space-y-2">
              <label className="text-[10px] font-black text-slate-400 dark:text-slate-500 uppercase tracking-widest">CEP</label>
              <div className="relative">
                <input 
                  type="text" 
                  className="w-full px-4 py-3 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl text-sm font-bold text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-voltim-purple/20 pr-10"
                  value={entityForm.cep || ''}
                  onChange={e => handleCepChange(e.target.value)}
                  maxLength={9}
                  placeholder="00000-000"
                />
                {isLoadingCep && (
                  <div className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 border-2 border-voltim-purple border-t-transparent rounded-full animate-spin"></div>
                )}
              </div>
            </div>
            <div className="md:col-span-2 space-y-2">
              <label className="text-[10px] font-black text-slate-400 dark:text-slate-500 uppercase tracking-widest">Endereço Completo</label>
              <input 
                type="text" 
                className="w-full px-4 py-3 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl text-sm font-bold text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-voltim-purple/20"
                value={entityForm.address}
                onChange={e => setEntityForm({...entityForm, address: e.target.value})}
              />
            </div>
          </div>
        </div>
        
        <div className="p-6 border-t border-slate-100 dark:border-slate-800 flex justify-end gap-3 bg-slate-50/50 dark:bg-slate-900/50">
          <button 
            onClick={onClose}
            className="px-6 py-3 text-sm font-black text-slate-500 dark:text-slate-400 uppercase tracking-widest hover:bg-slate-200 dark:hover:bg-slate-800 rounded-xl transition-colors"
          >
            Cancelar
          </button>
          <button 
            onClick={handleSubmit}
            className="px-8 py-3 bg-voltim-purple text-white text-sm font-black uppercase tracking-widest rounded-xl hover:bg-purple-700 transition-colors shadow-lg shadow-voltim-purple/20 flex items-center gap-2"
          >
            <Save size={18} /> Salvar Entidade
          </button>
        </div>
      </div>
    </div>
  );
}
