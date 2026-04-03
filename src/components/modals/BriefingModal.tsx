import React, { useState, useEffect } from 'react';
import { Sparkles, X, Send } from 'lucide-react';
import { motion } from 'motion/react';
import { Order, OrderStatus } from '../../types';

interface BriefingModalProps {
  orders: Order[];
  onClose: () => void;
}

export function BriefingModal({ orders, onClose }: BriefingModalProps) {
  const [isGenerating, setIsGenerating] = useState(true);
  const [briefingText, setBriefingText] = useState('');

  useEffect(() => {
    const timer = setTimeout(() => {
      const stops = orders.filter(o => o.status === OrderStatus.ROTEIRO).map(o => o.entityName).join('\n- ');
      setBriefingText(`Bom dia, Eduardo!

Temos um dia pronto para mais um dia de sucesso! Hoje você tem um "excelente volume de entregas" esperando por você.

Aqui estão suas paradas de hoje:
- ${stops}

Lembre-se: segurança em primeiro lugar, sempre! 🚛 Volte com tudo pronto e um excelente trabalho! Conte conosco!

Tenha um dia produtivo e tranquilo! Conte conosco!

Um abraço,
Voltim Logística`);
      setIsGenerating(false);
    }, 1500);
    return () => clearTimeout(timer);
  }, [orders]);

  const handleWhatsApp = () => {
    const encoded = encodeURIComponent(briefingText);
    window.open(`https://wa.me/?text=${encoded}`, '_blank');
  };

  return (
    <div className="fixed inset-0 bg-voltim-dark/60 dark:bg-slate-950/80 backdrop-blur-sm z-50 flex items-center justify-center md:p-6">
      <motion.div 
        initial={{ opacity: 0, scale: 0.9 }}
        animate={{ opacity: 1, scale: 1 }}
        className="bg-white dark:bg-slate-900 w-full h-full md:h-auto md:max-h-[90vh] md:max-w-lg md:rounded-[2.5rem] shadow-2xl overflow-hidden flex flex-col border border-transparent dark:border-slate-800"
      >
        <div className="p-8 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between bg-slate-50/50 dark:bg-slate-900/50">
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 bg-voltim-purple/10 dark:bg-purple-900/20 rounded-2xl flex items-center justify-center text-voltim-purple dark:text-purple-400">
              <Sparkles size={24} />
            </div>
            <h3 className="text-xl font-black text-voltim-dark dark:text-slate-100 tracking-tight">Resumo e Briefing (IA)</h3>
          </div>
          <button onClick={onClose} className="w-10 h-10 rounded-full hover:bg-slate-200 dark:hover:bg-slate-800 flex items-center justify-center text-slate-400 dark:text-slate-500 transition-colors">
            <X size={20} />
          </button>
        </div>

        <div className="p-8">
          {isGenerating ? (
            <div className="py-20 flex flex-col items-center justify-center text-center">
               <div className="w-12 h-12 border-4 border-voltim-purple border-t-transparent rounded-full animate-spin mb-6" />
               <p className="text-sm font-bold text-slate-400 dark:text-slate-500 uppercase tracking-widest">A preparar resumo para o motorista...</p>
            </div>
          ) : (
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-6">
               <div className="bg-slate-50 dark:bg-slate-950 p-6 rounded-2xl border border-slate-200 dark:border-slate-800 max-h-80 overflow-y-auto">
                 <pre className="text-xs font-bold text-slate-600 dark:text-slate-400 leading-relaxed whitespace-pre-wrap font-sans">
                   {briefingText}
                 </pre>
               </div>
               <div className="flex gap-4">
                 <button 
                   onClick={onClose}
                   className="flex-1 py-4 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-2xl font-black text-sm uppercase tracking-widest text-slate-400 dark:text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-700 transition-all"
                 >
                   Fechar Janela
                 </button>
                 <button 
                   onClick={handleWhatsApp}
                   className="flex-1 py-4 bg-voltim-green text-white rounded-2xl font-black text-sm uppercase tracking-widest hover:bg-emerald-600 transition-all shadow-xl shadow-voltim-green/20 flex items-center justify-center gap-3"
                 >
                   <Send size={20} /> Enviar no WhatsApp
                 </button>
               </div>
            </motion.div>
          )}
        </div>
      </motion.div>
    </div>
  );
}
