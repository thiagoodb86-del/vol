import React from 'react';
import { Sparkles } from 'lucide-react';
import { Order, CARGO_ITEMS, OrderStatus } from '../../types';

interface LoadViewProps {
  orders: Order[];
}

export function LoadView({ orders }: LoadViewProps) {
  const aggregatedCargo = orders.reduce((acc, order) => {
    if (order.cargoItems) {
      order.cargoItems.forEach(item => {
        if (!acc[item.itemId]) {
          acc[item.itemId] = 0;
        }
        acc[item.itemId] += item.quantity;
      });
    }
    return acc;
  }, {} as Record<string, number>);

  const cargoList = Object.entries(aggregatedCargo).map(([itemId, quantity]) => {
    const cargoDef = CARGO_ITEMS.find(c => c.id === itemId);
    return {
      id: itemId,
      name: cargoDef?.name || 'Item Desconhecido',
      volume: cargoDef?.volume || 0,
      stock: cargoDef?.stock || 0,
      quantity,
      totalVolume: (cargoDef?.volume || 0) * quantity
    };
  }).filter(item => item.quantity > 0);

  const totalVolume = cargoList.reduce((acc, item) => acc + item.totalVolume, 0);
  const fiorinoCapacity = 3.3;
  const bongoCapacity = 9.6;
  
  const fiorinoPercentage = Math.min(Math.round((totalVolume / fiorinoCapacity) * 100), 100);
  const bongoPercentage = Math.min(Math.round((totalVolume / bongoCapacity) * 100), 100);

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
      <div className="glass-card p-8">
        <div className="flex items-center justify-between mb-12">
          <h3 className="font-bold text-lg text-slate-800 dark:text-slate-100">Carga Consolidada <span className="text-slate-400 dark:text-slate-500 font-normal">(Dia: )</span></h3>
        </div>
        
        {cargoList.length > 0 ? (
          <div className="space-y-4">
            {cargoList.map(item => (
              <div key={item.id} className="flex items-center justify-between p-4 bg-slate-50 dark:bg-slate-900 rounded-xl border border-slate-100 dark:border-slate-800">
                <div className="flex items-center gap-4">
                  <div>
                    <h4 className="font-bold text-slate-800 dark:text-slate-100 text-sm">{item.name}</h4>
                  </div>
                </div>
                <div className="flex items-center gap-4">
                  <div className="flex flex-col items-end mr-4">
                    <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">{item.totalVolume.toFixed(3)}m³</span>
                    <span className={`text-[8px] font-black uppercase tracking-tighter ${item.quantity > item.stock ? 'text-red-500' : 'text-slate-300 dark:text-slate-700'}`}>
                      Stock: {item.stock} un
                    </span>
                  </div>
                  <span className={`px-3 py-1 border rounded-lg text-xs font-black shadow-sm ${item.quantity > item.stock ? 'bg-red-50 dark:bg-red-900/20 border-red-200 dark:border-red-900/30 text-red-600 dark:text-red-400' : 'bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200'}`}>
                    {item.quantity} un
                  </span>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="flex flex-col items-center justify-center py-12 text-slate-300 dark:text-slate-700">
            <p className="text-sm">Nenhum item de carga associado ao roteiro para esta data.</p>
          </div>
        )}
      </div>

      <div className="glass-card p-8 flex flex-col items-center justify-center text-center">
        <div className="mb-8">
          <h2 className="text-7xl font-black text-voltim-dark dark:text-slate-100">{totalVolume.toFixed(3)}</h2>
          <p className="text-sm font-bold text-slate-400 dark:text-slate-500 uppercase tracking-widest mt-2">Metros Cúbicos Totais</p>
        </div>
        <div className={`px-6 py-2 rounded-full text-sm font-black uppercase tracking-wider mb-12 border ${totalVolume <= fiorinoCapacity ? 'bg-voltim-green/10 text-voltim-green border-voltim-green/20' : 'bg-orange-100 text-orange-600 border-orange-200'}`}>
          {totalVolume <= fiorinoCapacity ? '✓ Ideal para Fiorino' : '⚠ Necessário Bongo ou Maior'}
        </div>
        <div className="w-full max-w-sm space-y-6">
          <div className="space-y-2">
            <div className="flex justify-between text-[10px] font-bold text-slate-400 uppercase">
              <span>Lotação Fiorino ({fiorinoCapacity}m³)</span>
              <span>{fiorinoPercentage}%</span>
            </div>
            <div className="h-2 bg-slate-100 rounded-full overflow-hidden">
              <div 
                className={`h-full transition-all duration-500 ${fiorinoPercentage > 90 ? 'bg-red-500' : 'bg-voltim-green'}`} 
                style={{ width: `${fiorinoPercentage}%` }}
              ></div>
            </div>
          </div>
          <div className="space-y-2">
            <div className="flex justify-between text-[10px] font-bold text-slate-400 uppercase">
              <span>Lotação Bongo ({bongoCapacity}m³)</span>
              <span>{bongoPercentage}%</span>
            </div>
            <div className="h-2 bg-slate-100 dark:bg-slate-900 rounded-full overflow-hidden">
              <div 
                className={`h-full transition-all duration-500 ${bongoPercentage > 90 ? 'bg-red-500' : 'bg-blue-500'}`} 
                style={{ width: `${bongoPercentage}%` }}
              ></div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
