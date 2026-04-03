import React, { useState } from 'react';
import { Truck, X, Calendar, User, Hash, Clock, DollarSign } from 'lucide-react';
import { motion } from 'motion/react';
import { Order, RouteConfig, VEHICLES } from '../../types';
import { getLocalDateString } from '../../utils/dateUtils';
import { ToastType } from '../Toast';

interface RouteRegistrationModalProps {
  order: Order;
  onClose: () => void;
  onSave: (routeConfig: RouteConfig) => void | Promise<void>;
  addToast: (message: string, type: ToastType) => void;
}

export function RouteRegistrationModal({ order, onClose, onSave, addToast }: RouteRegistrationModalProps) {
  const [formData, setFormData] = useState<RouteConfig>({
    date: getLocalDateString(),
    driver: '',
    vehicleType: VEHICLES[0].name,
    plate: '',
    departureTime: '',
    arrivalTime: '',
    departureKm: '',
    arrivalKm: '',
    valFuel: '',
    valToll: '',
    valLunch: '',
  });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await onSave(formData);
    } catch (err) {
      console.error("Error saving route registration:", err);
      addToast('Erro ao salvar roteiro.', 'error');
    }
  };

  return (
    <div className="fixed inset-0 bg-voltim-dark/60 dark:bg-slate-950/80 backdrop-blur-sm z-50 flex items-center justify-center md:p-6">
      <motion.div 
        initial={{ opacity: 0, scale: 0.9, y: 20 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        className="bg-white dark:bg-slate-900 w-full h-full md:h-auto md:max-w-lg md:rounded-[2.5rem] shadow-2xl overflow-hidden flex flex-col border border-transparent dark:border-slate-800"
      >
        <div className="p-8 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between bg-slate-50/50 dark:bg-slate-900/50">
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 bg-voltim-purple/10 dark:bg-purple-900/20 rounded-2xl flex items-center justify-center text-voltim-purple dark:text-purple-400">
              <Truck size={24} />
            </div>
            <div>
              <h3 className="text-xl font-black text-voltim-dark dark:text-slate-100 tracking-tight">Registrar Roteiro</h3>
              <p className="text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-widest mt-1">Pedido: {order.entityName}</p>
            </div>
          </div>
          <button onClick={onClose} className="w-10 h-10 rounded-full hover:bg-slate-200 dark:hover:bg-slate-800 flex items-center justify-center text-slate-400 dark:text-slate-500 transition-colors">
            <X size={20} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-8 space-y-6 overflow-y-auto">
          <div className="space-y-4">
            <div className="space-y-2">
              <label className="text-[10px] font-black text-slate-400 dark:text-slate-500 uppercase tracking-widest flex items-center gap-2">
                <Calendar size={12} /> Data do Roteiro
              </label>
              <input 
                type="date" 
                required
                className="w-full px-4 py-3 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl font-bold text-slate-700 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-voltim-purple/20"
                value={formData.date}
                onChange={(e) => setFormData({ ...formData, date: e.target.value })}
              />
            </div>

            <div className="space-y-2">
              <label className="text-[10px] font-black text-slate-400 dark:text-slate-500 uppercase tracking-widest flex items-center gap-2">
                <User size={12} /> Motorista
              </label>
              <input 
                type="text" 
                required
                placeholder="Nome do motorista"
                className="w-full px-4 py-3 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl font-bold text-slate-700 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-voltim-purple/20"
                value={formData.driver}
                onChange={(e) => setFormData({ ...formData, driver: e.target.value })}
              />
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <label className="text-[10px] font-black text-slate-400 dark:text-slate-500 uppercase tracking-widest flex items-center gap-2">
                  <Truck size={12} /> Veículo
                </label>
                <select 
                  className="w-full px-4 py-3 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl font-bold text-slate-700 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-voltim-purple/20"
                  value={formData.vehicleType}
                  onChange={(e) => setFormData({ ...formData, vehicleType: e.target.value })}
                >
                  {VEHICLES.map(v => (
                    <option key={v.id} value={v.name}>{v.name}</option>
                  ))}
                </select>
              </div>
              <div className="space-y-2">
                <label className="text-[10px] font-black text-slate-400 dark:text-slate-500 uppercase tracking-widest flex items-center gap-2">
                  <Hash size={12} /> Placa
                </label>
                <input 
                  type="text" 
                  placeholder="ABC-1234"
                  className="w-full px-4 py-3 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl font-bold text-slate-700 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-voltim-purple/20 uppercase"
                  value={formData.plate}
                  onChange={(e) => setFormData({ ...formData, plate: e.target.value })}
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <label className="text-[10px] font-black text-slate-400 dark:text-slate-500 uppercase tracking-widest flex items-center gap-2">
                  <Clock size={12} /> Hora Início
                </label>
                <input 
                  type="time" 
                  className="w-full px-4 py-3 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl font-bold text-slate-700 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-voltim-purple/20"
                  value={formData.departureTime || ''}
                  onChange={(e) => setFormData({ ...formData, departureTime: e.target.value })}
                />
              </div>
              <div className="space-y-2">
                <label className="text-[10px] font-black text-slate-400 dark:text-slate-500 uppercase tracking-widest flex items-center gap-2">
                  <Clock size={12} /> Hora Fim
                </label>
                <input 
                  type="time" 
                  className="w-full px-4 py-3 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl font-bold text-slate-700 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-voltim-purple/20"
                  value={formData.arrivalTime || ''}
                  onChange={(e) => setFormData({ ...formData, arrivalTime: e.target.value })}
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <label className="text-[10px] font-black text-slate-400 dark:text-slate-500 uppercase tracking-widest flex items-center gap-2">
                  <Hash size={12} /> KM Inicial
                </label>
                <input 
                  type="number" 
                  placeholder="0"
                  className="w-full px-4 py-3 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl font-bold text-slate-700 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-voltim-purple/20"
                  value={formData.departureKm || ''}
                  onChange={(e) => setFormData({ ...formData, departureKm: e.target.value })}
                />
              </div>
              <div className="space-y-2">
                <label className="text-[10px] font-black text-slate-400 dark:text-slate-500 uppercase tracking-widest flex items-center gap-2">
                  <Hash size={12} /> KM Final
                </label>
                <input 
                  type="number" 
                  placeholder="0"
                  className="w-full px-4 py-3 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl font-bold text-slate-700 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-voltim-purple/20"
                  value={formData.arrivalKm || ''}
                  onChange={(e) => setFormData({ ...formData, arrivalKm: e.target.value })}
                />
              </div>
            </div>

            <div className="grid grid-cols-3 gap-4">
              <div className="space-y-2">
                <label className="text-[10px] font-black text-slate-400 dark:text-slate-500 uppercase tracking-widest flex items-center gap-2">
                  <DollarSign size={12} /> Combustível
                </label>
                <input 
                  type="number" 
                  placeholder="0.00"
                  step="0.01"
                  className="w-full px-4 py-3 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl font-bold text-slate-700 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-voltim-purple/20"
                  value={formData.valFuel || ''}
                  onChange={(e) => setFormData({ ...formData, valFuel: e.target.value })}
                />
              </div>
              <div className="space-y-2">
                <label className="text-[10px] font-black text-slate-400 dark:text-slate-500 uppercase tracking-widest flex items-center gap-2">
                  <DollarSign size={12} /> Pedágio
                </label>
                <input 
                  type="number" 
                  placeholder="0.00"
                  step="0.01"
                  className="w-full px-4 py-3 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl font-bold text-slate-700 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-voltim-purple/20"
                  value={formData.valToll || ''}
                  onChange={(e) => setFormData({ ...formData, valToll: e.target.value })}
                />
              </div>
              <div className="space-y-2">
                <label className="text-[10px] font-black text-slate-400 dark:text-slate-500 uppercase tracking-widest flex items-center gap-2">
                  <DollarSign size={12} /> Almoço
                </label>
                <input 
                  type="number" 
                  placeholder="0.00"
                  step="0.01"
                  className="w-full px-4 py-3 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl font-bold text-slate-700 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-voltim-purple/20"
                  value={formData.valLunch || ''}
                  onChange={(e) => setFormData({ ...formData, valLunch: e.target.value })}
                />
              </div>
            </div>
          </div>

          <div className="pt-6 border-t border-slate-100 dark:border-slate-800 flex gap-4">
            <button 
              type="button"
              onClick={onClose}
              className="flex-1 py-4 bg-slate-50 dark:bg-slate-800 text-slate-500 dark:text-slate-400 rounded-2xl font-black text-[10px] uppercase tracking-widest hover:bg-slate-100 dark:hover:bg-slate-700 transition-all"
            >
              Cancelar
            </button>
            <button 
              type="submit"
              className="flex-1 py-4 bg-voltim-purple text-white rounded-2xl font-black text-[10px] uppercase tracking-widest hover:bg-purple-700 transition-all shadow-lg shadow-voltim-purple/20"
            >
              Salvar Registro
            </button>
          </div>
        </form>
      </motion.div>
    </div>
  );
}
