import React, { useState } from 'react';
import { MapPin, Trash2, Plus, Flame, Sparkles } from 'lucide-react';
import { OptimizationResult } from '../types';
import { optimizeRoute } from '../services/geminiService';

interface RouteOptimizerProps {
  onResult: (result: OptimizationResult) => void;
  initialAddresses?: string[];
}

export function RouteOptimizer({ onResult, initialAddresses = [''] }: RouteOptimizerProps) {
  const [addresses, setAddresses] = useState<string[]>(initialAddresses.length > 0 ? initialAddresses : ['']);
  const [origin, setOrigin] = useState('Estrada da Lagoa, 1951, Vargem Grande Paulista, SP');
  const [isOptimizing, setIsOptimizing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const addAddress = () => setAddresses([...addresses, '']);
  const updateAddress = (index: number, value: string) => {
    const newAddresses = [...addresses];
    newAddresses[index] = value;
    setAddresses(newAddresses);
  };
  const removeAddress = (index: number) => {
    setAddresses(addresses.filter((_, i) => i !== index));
  };

  const handleOptimize = async () => {
    const validAddresses = addresses.filter(addr => addr.trim() !== '');
    if (validAddresses.length === 0) {
      setError('Por favor, adicione pelo menos um endereço de entrega.');
      return;
    }

    setIsOptimizing(true);
    setError(null);
    try {
      const result = await optimizeRoute(validAddresses, origin);
      onResult(result);
    } catch (err: any) {
      setError(err.message || 'Erro ao otimizar rota.');
    } finally {
      setIsOptimizing(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="space-y-4">
        <div className="space-y-1">
          <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Ponto de Partida (Origem)</label>
          <div className="relative">
            <MapPin className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={18} />
            <input 
              type="text" 
              value={origin}
              onChange={(e) => setOrigin(e.target.value)}
              className="w-full pl-10 pr-4 py-2 bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-voltim-accent/20 transition-all"
            />
          </div>
        </div>

        <div className="space-y-3">
          <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Endereços de Entrega</label>
          {addresses.map((addr, index) => (
            <div key={index} className="flex gap-2">
              <div className="relative flex-1">
                <div className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 bg-slate-100 rounded-full flex items-center justify-center text-[10px] font-bold text-slate-400">
                  {index + 1}
                </div>
                <input 
                  type="text" 
                  value={addr}
                  onChange={(e) => updateAddress(index, e.target.value)}
                  placeholder="Rua, Número, Bairro, Cidade..."
                  className="w-full pl-10 pr-4 py-2 bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-voltim-accent/20 transition-all"
                />
              </div>
              {addresses.length > 1 && (
                <button 
                  onClick={() => removeAddress(index)}
                  className="p-2 text-slate-400 hover:text-red-500 hover:bg-red-50 rounded-lg transition-all"
                >
                  <Trash2 size={18} />
                </button>
              )}
            </div>
          ))}
          <button 
            onClick={addAddress}
            className="w-full py-2 border border-dashed border-slate-200 rounded-lg text-slate-400 text-xs font-bold flex items-center justify-center gap-2 hover:bg-slate-50 transition-all"
          >
            <Plus size={14} /> Adicionar Parada
          </button>
        </div>

        {error && (
          <div className="p-3 bg-red-50 border border-red-100 text-red-600 text-xs rounded-lg flex items-center gap-2">
            <Flame size={14} /> {error}
          </div>
        )}

        <button 
          onClick={handleOptimize}
          disabled={isOptimizing}
          className={`w-full py-3 bg-voltim-purple text-white rounded-xl font-bold flex items-center justify-center gap-2 shadow-lg shadow-voltim-purple/20 transition-all ${isOptimizing ? 'opacity-50 cursor-not-allowed' : 'hover:bg-purple-700'}`}
        >
          {isOptimizing ? (
            <>
              <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
              Otimizando com IA...
            </>
          ) : (
            <>
              <Sparkles size={18} /> Calcular Rota Otimizada
            </>
          )}
        </button>
      </div>
    </div>
  );
}
