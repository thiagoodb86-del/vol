import React from 'react';
import { Truck, Printer } from 'lucide-react';
import { Order } from '../../types';

interface LabelPreviewProps {
  order: Order;
  onBack: () => void;
}

export function LabelPreview({ order, onBack }: LabelPreviewProps) {
  return (
    <div className="min-h-screen bg-slate-100 dark:bg-slate-950 flex flex-col items-center justify-center p-6">
      <div className="w-full max-w-md bg-white dark:bg-slate-900 p-12 shadow-2xl rounded-3xl border border-slate-200 dark:border-slate-800 relative overflow-hidden">
        <div className="absolute top-0 right-0 w-32 h-32 bg-voltim-purple/5 dark:bg-voltim-accent/5 rounded-full -translate-y-1/2 translate-x-1/2" />
        
        <div className="flex justify-between items-start mb-12">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-voltim-dark rounded-xl flex items-center justify-center text-voltim-accent">
              <Truck size={24} />
            </div>
            <span className="text-xl font-black text-voltim-dark dark:text-voltim-accent tracking-tighter">{order.brand || 'VOLTIM'}</span>
          </div>
          <div className="flex flex-col items-end gap-2">
            <div className="bg-voltim-purple/10 text-voltim-purple px-4 py-1.5 rounded-full text-[10px] font-black uppercase tracking-widest border border-voltim-purple/20">
              {order.operation}
            </div>
            {order.operationDetails && (
              <p className="text-[9px] font-black text-slate-400 dark:text-slate-500 uppercase tracking-widest text-right max-w-[150px] leading-tight">
                {order.operationDetails}
              </p>
            )}
          </div>
        </div>

        <div className="space-y-8">
          <div>
            <h2 className="text-4xl font-black text-voltim-dark dark:text-slate-100 tracking-tighter leading-none mb-2">
              {order.carrierName ? order.carrierName : order.entityName}
            </h2>
            <p className="text-slate-400 dark:text-slate-500 font-bold uppercase tracking-widest text-[10px]">
              {order.carrierName ? `Transportadora (Destino Final: ${order.entityName})` : 'Destinatário Final'}
            </p>
          </div>

          <div className="p-6 bg-slate-50 dark:bg-slate-950 rounded-2xl border border-slate-100 dark:border-slate-800">
            <p className="text-sm font-bold text-slate-600 dark:text-slate-300 leading-relaxed">
              {order.deliveryAddress || order.entityAddress || 'Endereço não cadastrado'}
            </p>
          </div>

          <div className="grid grid-cols-2 gap-8">
            <div className="space-y-1">
              <p className="text-[10px] font-black text-slate-400 dark:text-slate-500 uppercase tracking-widest">Nº Registo</p>
              <p className="text-2xl font-black text-voltim-dark dark:text-slate-100">{order.regNumber}</p>
            </div>
            <div className="space-y-1">
              <p className="text-[10px] font-black text-slate-400 dark:text-slate-500 uppercase tracking-widest">NF / Vale</p>
              <p className="text-2xl font-black text-voltim-dark dark:text-slate-100">{order.invoice}</p>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-8">
            <div className="space-y-1">
              <p className="text-[10px] font-black text-slate-400 dark:text-slate-500 uppercase tracking-widest">Quantidade</p>
              <p className="text-2xl font-black text-voltim-dark dark:text-slate-100">{order.volume}</p>
            </div>
            <div className="space-y-1">
              <p className="text-[10px] font-black text-slate-400 dark:text-slate-500 uppercase tracking-widest">Data Saída</p>
              <p className="text-2xl font-black text-voltim-dark dark:text-slate-100">{order.date.split('-').reverse().join('/')}</p>
            </div>
          </div>
        </div>

        <div className="mt-12 pt-12 border-t border-dashed border-slate-200 dark:border-slate-800 flex flex-col items-center">
          <div className="w-full h-24 bg-slate-100 dark:bg-slate-950 rounded-xl flex items-center justify-center mb-4">
             {/* Mock Barcode */}
             <div className="flex gap-1 h-12">
               {[2,4,1,3,2,5,1,4,2,3,1,2,4,1,3].map((w, i) => (
                 <div key={i} className="bg-slate-800 dark:bg-slate-200 h-full" style={{ width: `${w}px` }} />
               ))}
             </div>
          </div>
          <p className="text-[10px] font-black text-slate-400 dark:text-slate-500 uppercase tracking-[0.5em]">LOGISTICS ID: {order.id}</p>
        </div>
      </div>

      <div className="mt-8 flex gap-4">
        <button 
          onClick={onBack}
          className="px-8 py-4 bg-white dark:bg-slate-900 text-voltim-dark dark:text-slate-100 rounded-2xl font-black text-sm uppercase tracking-widest hover:bg-slate-50 dark:hover:bg-slate-800 transition-all shadow-xl shadow-slate-200/50 dark:shadow-none"
        >
          Voltar
        </button>
        <button className="px-8 py-4 bg-voltim-dark dark:bg-voltim-accent text-white dark:text-voltim-dark rounded-2xl font-black text-sm uppercase tracking-widest hover:bg-slate-800 dark:hover:bg-voltim-accent/90 transition-all shadow-xl shadow-voltim-dark/20 dark:shadow-none flex items-center gap-3">
          <Printer size={20} /> Imprimir Etiqueta
        </button>
      </div>
    </div>
  );
}
