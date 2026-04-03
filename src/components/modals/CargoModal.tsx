import React, { useState } from 'react';
import { Package, X } from 'lucide-react';
import { motion } from 'motion/react';
import { Order, CargoItemData, CARGO_ITEMS } from '../../types';
import { ToastType } from '../Toast';

interface CargoModalProps {
  order: Order;
  onClose: () => void;
  onSave: (updated: Order) => void | Promise<void>;
  addToast: (message: string, type: ToastType) => void;
}

export function CargoModal({ order, onClose, onSave, addToast }: CargoModalProps) {
  const [cargoItems, setCargoItems] = useState<CargoItemData[]>(order.cargoItems || []);

  const handleQuantityChange = (itemId: string, delta: number) => {
    setCargoItems(prev => {
      const existing = prev.find(i => i.itemId === itemId);
      const currentQty = existing ? existing.quantity : 0;
      const newQty = Math.max(0, currentQty + delta);
      
      if (newQty === 0) {
        return prev.filter(i => i.itemId !== itemId);
      }
      
      if (existing) {
        return prev.map(i => i.itemId === itemId ? { ...i, quantity: newQty } : i);
      }
      
      return [...prev, { itemId, quantity: newQty }];
    });
  };

  const getQuantity = (itemId: string) => {
    return cargoItems.find(i => i.itemId === itemId)?.quantity || 0;
  };

  const handleSave = async () => {
    // Calculate total cubic meters
    let totalCubicMeters = 0;
    cargoItems.forEach(item => {
      const cargoDef = CARGO_ITEMS.find(c => c.id === item.itemId);
      if (cargoDef) {
        totalCubicMeters += cargoDef.volume * item.quantity;
      }
    });

    try {
      await onSave({
        ...order,
        cargoItems,
        cubicMeters: totalCubicMeters,
        volume: cargoItems.reduce((acc, item) => acc + item.quantity, 0)
      });
      addToast('Carga salva com sucesso!', 'success');
      onClose();
    } catch (err) {
      console.error("Error saving cargo:", err);
      addToast('Erro ao salvar carga.', 'error');
    }
  };

  return (
    <div className="fixed inset-0 bg-voltim-dark/60 dark:bg-slate-950/80 backdrop-blur-sm z-50 flex items-center justify-center md:p-6">
      <motion.div 
        initial={{ opacity: 0, scale: 0.9, y: 20 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        className="bg-white dark:bg-slate-900 w-full h-full md:h-auto md:max-h-[90vh] md:max-w-lg md:rounded-[2.5rem] shadow-2xl overflow-hidden flex flex-col border border-transparent dark:border-slate-800"
      >
        <div className="p-6 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between bg-white dark:bg-slate-900 sticky top-0 z-10">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-slate-100 dark:bg-slate-800 rounded-xl flex items-center justify-center text-slate-600 dark:text-slate-400">
              <Package size={20} />
            </div>
            <div>
              <h3 className="text-lg font-black text-voltim-dark dark:text-slate-100 tracking-tight">Gerir Carga: {order.entityName}</h3>
            </div>
          </div>
          <button onClick={onClose} className="w-10 h-10 rounded-full hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center justify-center text-slate-400 dark:text-slate-500 transition-colors">
            <X size={20} />
          </button>
        </div>

        <div className="p-6 overflow-y-auto space-y-3 flex-1">
          {CARGO_ITEMS.map((item) => (
            <div key={item.id} className="flex items-center justify-between p-4 border border-slate-200 dark:border-slate-800 rounded-2xl hover:border-slate-300 dark:hover:border-slate-700 transition-colors">
              <span className="font-bold text-slate-700 dark:text-slate-300 text-sm">{item.name}</span>
              <div className="flex items-center gap-4">
                <button 
                  onClick={() => handleQuantityChange(item.id, -1)}
                  className="w-8 h-8 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 flex items-center justify-center hover:bg-slate-200 dark:hover:bg-slate-700 font-bold"
                >
                  -
                </button>
                <span className="w-8 text-center font-black text-lg text-voltim-dark dark:text-slate-100">
                  {getQuantity(item.id)}
                </span>
                <button 
                  onClick={() => handleQuantityChange(item.id, 1)}
                  className="w-8 h-8 rounded-lg bg-voltim-dark dark:bg-slate-700 text-white flex items-center justify-center hover:bg-slate-800 dark:hover:bg-slate-600 font-bold"
                >
                  +
                </button>
              </div>
            </div>
          ))}
        </div>

        <div className="p-6 border-t border-slate-100 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/50 flex justify-end">
          <button 
            onClick={handleSave}
            className="px-8 py-4 bg-[#F2C94C] text-voltim-dark rounded-2xl font-black text-sm uppercase tracking-widest hover:bg-[#E2B93C] transition-all shadow-xl shadow-[#F2C94C]/20"
          >
            Concluir Lançamento
          </button>
        </div>
      </motion.div>
    </div>
  );
}
