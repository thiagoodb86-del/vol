import React, { useState } from 'react';
import { 
  Package, 
  X, 
  Flame, 
  ChevronDown, 
  Clock, 
  History, 
  User, 
  Sparkles,
  Truck,
  FileText,
  ArrowRight,
  MessageSquare,
  CheckCircle2,
  AlertCircle,
  MapPin,
  Star,
  ShieldCheck,
  ShieldAlert
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { Order, Carrier, OrderStatus, AfterSalesData } from '../../types';
import { formatDateBR, formatDateTimeBR } from '../../utils/dateUtils';
import { ToastType } from '../Toast';

interface OrderDetailsModalProps {
  order: Order;
  carriers: Carrier[];
  onClose: () => void;
  onUpdate: (updated: Order) => void | Promise<void>;
  currentUser: string;
  addToast: (message: string, type: ToastType) => void;
}

export function OrderDetailsModal({ order, carriers, onClose, onUpdate, currentUser, addToast }: OrderDetailsModalProps) {
  const [formData, setFormData] = useState<Order>({ ...order });
  const [aiSuggestion, setAiSuggestion] = useState<string | null>(null);
  const [isGeneratingSuggestion, setIsGeneratingSuggestion] = useState(false);

  const handleStatusChange = (newStatus: OrderStatus) => {
    if (newStatus === formData.status) return;

    setFormData({
      ...formData,
      status: newStatus,
      history: [
        ...(formData.history || []),
        { status: newStatus, timestamp: new Date().toISOString(), user: currentUser }
      ]
    });
  };

  const handleAfterSalesChange = (field: keyof AfterSalesData, value: any) => {
    setFormData({
      ...formData,
      afterSales: {
        ...(formData.afterSales || {}),
        [field]: value,
        updatedAt: new Date().toISOString(),
        updatedBy: currentUser
      }
    });
  };

  const handleSuggestImprovements = async () => {
    setIsGeneratingSuggestion(true);
    setAiSuggestion(null);
    try {
      const prompt = `Analise este pedido logístico e sugira melhorias ou otimizações de rota, tempo ou custo:
      Cliente: ${order.entityName}
      Endereço: ${order.deliveryAddress || order.entityAddress}
      Operação: ${order.operation}
      Quantidade: ${order.volume} (unidades/volumes)
      ${order.cubicMeters ? `Metragem Cúbica: ${order.cubicMeters}m³` : ''}
      Status Atual: ${order.status}
      Data Planejada: ${order.date}
      Histórico de Roteiro: ${JSON.stringify(order.routingHistory || [])}
      Pós-Venda Atual: ${JSON.stringify(order.afterSales || {})}
      `;

      const response = await fetch('/api/ai/suggest', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ prompt })
      });

      if (!response.ok) {
        throw new Error('Failed to get AI suggestion');
      }

      const data = await response.json();
      setAiSuggestion(data.text || "Nenhuma sugestão disponível no momento.");
    } catch (error) {
      console.error("Erro ao gerar sugestão:", error);
      setAiSuggestion("Erro ao conectar com a IA para sugestões.");
    } finally {
      setIsGeneratingSuggestion(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-voltim-dark/60 dark:bg-slate-950/80 backdrop-blur-sm z-50 flex items-center justify-center md:p-6">
      <motion.div 
        initial={{ opacity: 0, scale: 0.9, y: 20 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        className="bg-white dark:bg-slate-900 w-full h-full md:h-auto md:max-h-[90vh] md:max-w-2xl md:rounded-[2.5rem] shadow-2xl overflow-hidden flex flex-col border border-transparent dark:border-slate-800"
      >
        <div className="p-8 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between bg-white dark:bg-slate-900">
          <div className="flex items-center gap-4">
            <div className="w-14 h-14 bg-voltim-purple/10 dark:bg-purple-900/20 rounded-2xl flex items-center justify-center text-voltim-purple dark:text-purple-400 shadow-sm">
              <Package size={28} />
            </div>
            <div>
              <h3 className="text-2xl font-black text-slate-800 dark:text-slate-100 tracking-tight">Detalhes do Pedido</h3>
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 mt-1">
                <p className="text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-widest">ID: {order.id.slice(0, 8)}...</p>
                <span className="w-1 h-1 bg-slate-300 dark:bg-slate-700 rounded-full" />
                <p className="text-[10px] font-black text-voltim-purple dark:text-purple-400 uppercase tracking-widest">{order.brand || 'VOLTIM'}</p>
                <span className="w-1 h-1 bg-slate-300 dark:bg-slate-700 rounded-full" />
                <div className="flex items-center gap-2">
                  <select 
                    value={formData.status}
                    onChange={(e) => handleStatusChange(e.target.value as OrderStatus)}
                    className="text-[10px] font-black text-slate-600 dark:text-slate-400 uppercase tracking-widest bg-emerald-50 dark:bg-emerald-900/20 px-2 py-0.5 rounded-full border-none focus:ring-0 cursor-pointer"
                  >
                    {Object.values(OrderStatus).map(status => (
                      <option key={status} value={status}>{status}</option>
                    ))}
                  </select>
                </div>
              </div>
            </div>
          </div>
          <button onClick={onClose} className="w-12 h-12 rounded-2xl bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 flex items-center justify-center text-slate-400 dark:text-slate-500 transition-all group">
            <X size={24} className="group-hover:rotate-90 transition-transform" />
          </button>
        </div>

        <div className="p-8 overflow-y-auto space-y-10 no-scrollbar">
          {/* Informações Básicas */}
          <section className="space-y-6">
            <div className="flex items-center gap-3">
              <div className="w-8 h-8 rounded-lg bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-slate-500 dark:text-slate-400">
                <FileText size={16} />
              </div>
              <h4 className="text-[11px] font-black text-slate-800 dark:text-slate-200 uppercase tracking-widest">Informações Básicas</h4>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="space-y-2">
                <label className="text-[10px] font-black text-slate-400 dark:text-slate-500 uppercase tracking-widest">Entidade / Cliente</label>
                <div className="px-6 py-4 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-2xl font-bold text-slate-800 dark:text-slate-200 flex items-center justify-between shadow-sm">
                  <span className="truncate mr-2">{order.entityName}</span>
                  <button 
                    onClick={() => setFormData({ ...formData, isUrgent: !formData.isUrgent })}
                    className={`px-3 py-1.5 rounded-xl text-[9px] font-black uppercase tracking-widest flex items-center gap-1.5 transition-all ${formData.isUrgent ? 'bg-orange-500 text-white shadow-lg shadow-orange-500/20' : 'bg-slate-200 dark:bg-slate-800 text-slate-500 dark:text-slate-400 hover:bg-slate-300 dark:hover:bg-slate-700'}`}
                  >
                    <Flame size={12} className={formData.isUrgent ? "fill-current animate-pulse" : ""} />
                    {formData.isUrgent ? 'Urgente' : 'Normal'}
                  </button>
                </div>
              </div>
              <div className="space-y-2">
                <label className="text-[10px] font-black text-slate-400 dark:text-slate-500 uppercase tracking-widest">Endereço de Entrega</label>
                <div className="relative">
                  <MapPin className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" size={18} />
                  <input 
                    type="text" 
                    className="w-full pl-12 pr-6 py-4 bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-2xl font-bold text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-4 focus:ring-voltim-purple/5 focus:border-voltim-purple transition-all shadow-sm"
                    value={formData.deliveryAddress || ''}
                    onChange={(e) => setFormData({ ...formData, deliveryAddress: e.target.value })}
                    placeholder="Endereço de entrega..."
                  />
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              <div className="space-y-2">
                <label className="text-[10px] font-black text-slate-400 dark:text-slate-500 uppercase tracking-widest">Data Saída (Planeada)</label>
                <input 
                  type="date" 
                  className="w-full px-6 py-4 bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-2xl font-bold text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-4 focus:ring-voltim-purple/5 focus:border-voltim-purple transition-all shadow-sm"
                  value={formData.date}
                  onChange={(e) => setFormData({ ...formData, date: e.target.value })}
                />
              </div>
              <div className="space-y-2">
                <label className="text-[10px] font-black text-slate-400 dark:text-slate-500 uppercase tracking-widest">Operação</label>
                <div className="relative">
                  <select 
                    className="w-full px-6 py-4 bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-2xl font-bold text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-4 focus:ring-voltim-purple/5 focus:border-voltim-purple transition-all appearance-none shadow-sm"
                    value={formData.operation}
                    onChange={(e) => setFormData({ ...formData, operation: e.target.value as any, operationDetails: '' })}
                  >
                     <option value="Entrega">🚚 Entrega</option>
                     <option value="Coleta / Compras">📦 Coleta / Compras</option>
                     <option value="Entrega / Transp.">🚚 Entrega / Transp.</option>
                     <option value="Retira / Cliente">🏢 Retira / Cliente</option>
                     <option value="Transp. / Retira">🚛 Transp. / Retira</option>
                  </select>
                  <ChevronDown className="absolute right-4 top-1/2 -translate-y-1/2 text-slate-400 dark:text-slate-600 pointer-events-none" size={18} />
                </div>
              </div>
              <div className="space-y-2">
                <label className="text-[10px] font-black text-slate-400 dark:text-slate-500 uppercase tracking-widest">Marca</label>
                <div className="relative">
                  <select 
                    className="w-full px-6 py-4 bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-2xl font-bold text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-4 focus:ring-voltim-purple/5 focus:border-voltim-purple transition-all appearance-none shadow-sm"
                    value={formData.brand || 'VOLTIM'}
                    onChange={(e) => setFormData({ ...formData, brand: e.target.value as any })}
                  >
                    <option value="VOLTIM">VOLTIM</option>
                    <option value="RISSO">RISSO</option>
                    <option value="NPJ EXPRESS">NPJ EXPRESS</option>
                  </select>
                  <ChevronDown className="absolute right-4 top-1/2 -translate-y-1/2 text-slate-400 dark:text-slate-600 pointer-events-none" size={18} />
                </div>
              </div>
            </div>
          </section>

          {/* Detalhes Logísticos */}
          <section className="space-y-6">
            <div className="flex items-center gap-3">
              <div className="w-8 h-8 rounded-lg bg-orange-50 dark:bg-orange-900/20 flex items-center justify-center text-orange-500 dark:text-orange-400">
                <Truck size={16} />
              </div>
              <h4 className="text-[11px] font-black text-slate-800 dark:text-slate-200 uppercase tracking-widest">Detalhes Logísticos</h4>
            </div>

            {['Entrega / Transp.', 'Retira / Cliente', 'Transp. / Retira'].includes(formData.operation) && (
                <div className="space-y-2">
                  <label className="text-[10px] font-black text-orange-500 dark:text-orange-400 uppercase tracking-widest">
                    {formData.operation === 'Entrega / Transp.' ? 'Transportadora' : 
                     formData.operation === 'Retira / Cliente' ? 'Nome de quem retira' : 
                     'Transportadora / Nome'}
                  </label>
                  {['Entrega / Transp.', 'Transp. / Retira'].includes(formData.operation) ? (
                    <div className="relative">
                      <select 
                        className="w-full px-6 py-4 bg-orange-50/30 dark:bg-orange-900/20 border border-orange-100 dark:border-orange-800 rounded-2xl appearance-none font-bold text-slate-700 dark:text-slate-200 focus:outline-none focus:ring-4 focus:ring-orange-500/5 focus:border-orange-400 transition-all shadow-sm"
                        value={formData.carrierId || ''}
                        onChange={(e) => {
                          const selectedCarrier = carriers.find(c => c.id === e.target.value);
                          setFormData({
                            ...formData, 
                            carrierId: e.target.value,
                            operationDetails: selectedCarrier ? selectedCarrier.name : '',
                            carrierName: selectedCarrier ? selectedCarrier.name : undefined,
                            deliveryAddress: selectedCarrier ? selectedCarrier.address : formData.entityAddress
                          });
                        }}
                      >
                        <option value="">Selecione uma transportadora...</option>
                        {carriers.map(carrier => (
                          <option key={carrier.id} value={carrier.id}>{carrier.name}</option>
                        ))}
                      </select>
                      <ChevronDown className="absolute right-4 top-1/2 -translate-y-1/2 text-slate-400 dark:text-slate-600 pointer-events-none" size={18} />
                    </div>
                  ) : (
                    <input 
                      type="text" 
                      placeholder="Insira os detalhes da operação..." 
                      className="w-full px-6 py-4 bg-orange-50/30 dark:bg-orange-900/20 border border-orange-100 dark:border-orange-800 rounded-2xl font-bold text-slate-700 dark:text-slate-200 focus:outline-none focus:ring-4 focus:ring-orange-500/5 focus:border-orange-400 transition-all shadow-sm"
                      value={formData.operationDetails || ''}
                      onChange={(e) => setFormData({...formData, operationDetails: e.target.value})}
                    />
                  )}
                </div>
            )}

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="space-y-2">
                <label className="text-[10px] font-black text-slate-400 dark:text-slate-500 uppercase tracking-widest">Nº Registo</label>
                <input 
                  type="text" 
                  className="w-full px-6 py-4 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-2xl font-bold text-slate-800 dark:text-slate-200 text-center shadow-sm"
                  value={formData.regNumber || ''}
                  onChange={(e) => setFormData({ ...formData, regNumber: e.target.value })}
                />
              </div>
              <div className="space-y-2">
                <label className="text-[10px] font-black text-slate-400 dark:text-slate-500 uppercase tracking-widest">NF / Vale</label>
                <input 
                  type="text" 
                  className="w-full px-6 py-4 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-2xl font-bold text-slate-800 dark:text-slate-200 text-center shadow-sm"
                  value={formData.invoice || ''}
                  onChange={(e) => setFormData({ ...formData, invoice: e.target.value })}
                />
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              <div className="space-y-2">
                <label className="text-[10px] font-black text-slate-400 dark:text-slate-500 uppercase tracking-widest">Frete</label>
                <div className="relative">
                  <select 
                    className="w-full px-6 py-4 bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-2xl appearance-none font-bold text-slate-700 dark:text-slate-200 focus:outline-none focus:ring-4 focus:ring-voltim-purple/5 transition-all shadow-sm"
                    value={formData.freight}
                    onChange={(e) => setFormData({...formData, freight: e.target.value as any})}
                  >
                    <option value="CIF">CIF</option>
                    <option value="FOB">FOB</option>
                  </select>
                  <ChevronDown className="absolute right-4 top-1/2 -translate-y-1/2 text-slate-400 dark:text-slate-600 pointer-events-none" size={18} />
                </div>
              </div>
              <div className="space-y-2">
                <label className="text-[10px] font-black text-slate-400 dark:text-slate-500 uppercase tracking-widest">Volume</label>
                <div className="relative">
                  <input 
                    type="number" 
                    className="w-full px-6 py-4 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-2xl font-bold text-slate-800 dark:text-slate-200 text-center disabled:opacity-50 disabled:cursor-not-allowed shadow-sm"
                    value={formData.volume || ''}
                    onChange={(e) => setFormData({ ...formData, volume: Number(e.target.value) })}
                    disabled={formData.cargoItems && formData.cargoItems.length > 0}
                  />
                  {formData.cargoItems && formData.cargoItems.length > 0 && (
                    <div className="absolute -bottom-5 left-0 right-0 text-center">
                      <p className="text-[8px] text-voltim-purple dark:text-purple-400 font-black uppercase tracking-widest">Calculado via Carga Detalhada</p>
                    </div>
                  )}
                </div>
              </div>
              <div className="space-y-2">
                <label className="text-[10px] font-black text-slate-400 dark:text-slate-500 uppercase tracking-widest">m³</label>
                <div className="relative">
                  <input 
                    type="number" 
                    step="0.001"
                    className="w-full px-6 py-4 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-2xl font-bold text-slate-800 dark:text-slate-200 text-center disabled:opacity-50 disabled:cursor-not-allowed shadow-sm"
                    value={formData.cubicMeters || ''}
                    onChange={(e) => setFormData({ ...formData, cubicMeters: Number(e.target.value) })}
                    disabled={formData.cargoItems && formData.cargoItems.length > 0}
                  />
                </div>
              </div>
            </div>
          </section>

          {/* Datas e Prazos */}
          <section className="space-y-6">
            <div className="flex items-center gap-3">
              <div className="w-8 h-8 rounded-lg bg-blue-50 dark:bg-blue-900/20 flex items-center justify-center text-blue-500 dark:text-blue-400">
                <Clock size={16} />
              </div>
              <h4 className="text-[11px] font-black text-slate-800 dark:text-slate-200 uppercase tracking-widest">Datas e Prazos</h4>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
               <div className="space-y-1.5">
                 <label className="text-[9px] font-black text-slate-400 dark:text-slate-500 uppercase tracking-widest">Previsão Entrega</label>
                 <input 
                   type="date" 
                   className="w-full px-4 py-3 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl text-xs font-bold text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-4 focus:ring-voltim-purple/5 transition-all shadow-sm" 
                   value={formData.deliveryForecast || ''}
                   onChange={(e) => setFormData({ ...formData, deliveryForecast: e.target.value })}
                 />
               </div>
               <div className="space-y-1.5">
                 <label className="text-[9px] font-black text-slate-400 dark:text-slate-500 uppercase tracking-widest">Previsão Transp.</label>
                 <input 
                   type="date" 
                   className="w-full px-4 py-3 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl text-xs font-bold text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-4 focus:ring-voltim-purple/5 transition-all shadow-sm" 
                   value={formData.carrierForecast || ''}
                   onChange={(e) => setFormData({ ...formData, carrierForecast: e.target.value })}
                 />
               </div>
               <div className="space-y-1.5">
                 <label className="text-[9px] font-black text-slate-400 dark:text-slate-500 uppercase tracking-widest">Data Efetiva</label>
                 <input 
                   type="date" 
                   className="w-full px-4 py-3 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl text-xs font-bold text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-4 focus:ring-voltim-purple/5 transition-all shadow-sm" 
                   value={formData.deliveryDate || ''}
                   onChange={(e) => setFormData({ ...formData, deliveryDate: e.target.value })}
                 />
               </div>
            </div>
          </section>

          {/* Pós-Venda */}
          <section className="space-y-6">
            <div className="flex items-center gap-3">
              <div className="w-8 h-8 rounded-lg bg-emerald-50 dark:bg-emerald-900/20 flex items-center justify-center text-emerald-500 dark:text-emerald-400">
                <MessageSquare size={16} />
              </div>
              <h4 className="text-[11px] font-black text-slate-800 dark:text-slate-200 uppercase tracking-widest">Informações de Pós-Venda</h4>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              <div className="space-y-2">
                <label className="text-[10px] font-black text-slate-400 dark:text-slate-500 uppercase tracking-widest">Previsão Chegada (Pós-Venda)</label>
                <input 
                  type="date" 
                  className="w-full px-4 py-3 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl text-xs font-bold text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-4 focus:ring-voltim-purple/5 transition-all shadow-sm" 
                  value={formData.afterSales?.arrivalDateForecast || ''}
                  onChange={(e) => handleAfterSalesChange('arrivalDateForecast', e.target.value)}
                />
              </div>
              <div className="space-y-2">
                <label className="text-[10px] font-black text-slate-400 dark:text-slate-500 uppercase tracking-widest">Data Entrega Efetiva (Pós-Venda)</label>
                <input 
                  type="date" 
                  className="w-full px-4 py-3 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl text-xs font-bold text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-4 focus:ring-voltim-purple/5 transition-all shadow-sm" 
                  value={formData.afterSales?.actualDeliveryDate || ''}
                  onChange={(e) => handleAfterSalesChange('actualDeliveryDate', e.target.value)}
                />
              </div>
              <div className="space-y-2">
                <label className="text-[10px] font-black text-slate-400 dark:text-slate-500 uppercase tracking-widest">Data Entrega Transportadora</label>
                <input 
                  type="date" 
                  className="w-full px-4 py-3 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl text-xs font-bold text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-4 focus:ring-voltim-purple/5 transition-all shadow-sm" 
                  value={formData.afterSales?.carrierDeliveryDate || ''}
                  onChange={(e) => handleAfterSalesChange('carrierDeliveryDate', e.target.value)}
                />
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="space-y-2">
                <label className="text-[10px] font-black text-slate-400 dark:text-slate-500 uppercase tracking-widest">Transportadora entregou corretamente?</label>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    onClick={() => handleAfterSalesChange('carrierDeliveryConfirmed', true)}
                    className={`py-3 rounded-xl font-black text-[10px] uppercase tracking-widest transition-all border-2 flex items-center justify-center gap-2 ${formData.afterSales?.carrierDeliveryConfirmed === true ? 'bg-emerald-50 border-emerald-500 text-emerald-600' : 'bg-white dark:bg-slate-900 border-slate-100 dark:border-slate-800 text-slate-400 hover:border-slate-200'}`}
                  >
                    <CheckCircle2 size={14} /> Sim
                  </button>
                  <button
                    onClick={() => handleAfterSalesChange('carrierDeliveryConfirmed', false)}
                    className={`py-3 rounded-xl font-black text-[10px] uppercase tracking-widest transition-all border-2 flex items-center justify-center gap-2 ${formData.afterSales?.carrierDeliveryConfirmed === false ? 'bg-red-50 border-red-500 text-red-600' : 'bg-white dark:bg-slate-900 border-slate-100 dark:border-slate-800 text-slate-400 hover:border-slate-200'}`}
                  >
                    <AlertCircle size={14} /> Não
                  </button>
                </div>
              </div>
              <div className="space-y-2">
                <label className="text-[10px] font-black text-slate-400 dark:text-slate-500 uppercase tracking-widest">Cliente satisfeito?</label>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    onClick={() => handleAfterSalesChange('satisfiedWithDelivery', true)}
                    className={`py-3 rounded-xl font-black text-[10px] uppercase tracking-widest transition-all border-2 flex items-center justify-center gap-2 ${formData.afterSales?.satisfiedWithDelivery === true ? 'bg-emerald-50 border-emerald-500 text-emerald-600' : 'bg-white dark:bg-slate-900 border-slate-100 dark:border-slate-800 text-slate-400 hover:border-slate-200'}`}
                  >
                    <CheckCircle2 size={14} /> Sim
                  </button>
                  <button
                    onClick={() => handleAfterSalesChange('satisfiedWithDelivery', false)}
                    className={`py-3 rounded-xl font-black text-[10px] uppercase tracking-widest transition-all border-2 flex items-center justify-center gap-2 ${formData.afterSales?.satisfiedWithDelivery === false ? 'bg-red-50 border-red-500 text-red-600' : 'bg-white dark:bg-slate-900 border-slate-100 dark:border-slate-800 text-slate-400 hover:border-slate-200'}`}
                  >
                    <AlertCircle size={14} /> Não
                  </button>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="space-y-2">
                <label className="text-[10px] font-black text-slate-400 dark:text-slate-500 uppercase tracking-widest">Nível de Satisfação (1-5)</label>
                <div className="flex items-center gap-2 bg-slate-50 dark:bg-slate-950 p-2 rounded-2xl border border-slate-200 dark:border-slate-800">
                  {[1, 2, 3, 4, 5].map((score) => (
                    <button
                      key={score}
                      onClick={() => handleAfterSalesChange('satisfactionScore', score)}
                      className={`w-10 h-10 rounded-xl flex items-center justify-center transition-all ${formData.afterSales?.satisfactionScore === score ? 'bg-voltim-purple text-white shadow-lg shadow-voltim-purple/20' : 'text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'}`}
                    >
                      <Star size={18} fill={formData.afterSales?.satisfactionScore === score ? "currentColor" : "none"} />
                    </button>
                  ))}
                </div>
              </div>
              <div className="space-y-2">
                <label className="text-[10px] font-black text-slate-400 dark:text-slate-500 uppercase tracking-widest">Tipo de Ocorrência</label>
                <div className="relative">
                  <select 
                    className="w-full px-6 py-4 bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-2xl font-bold text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-4 focus:ring-voltim-purple/5 transition-all appearance-none shadow-sm"
                    value={formData.afterSales?.issueType || 'Nenhum'}
                    onChange={(e) => handleAfterSalesChange('issueType', e.target.value)}
                  >
                    <option value="Nenhum">✅ Nenhum</option>
                    <option value="Avaria">⚠️ Avaria</option>
                    <option value="Atraso">⏰ Atraso</option>
                    <option value="Extravio">❌ Extravio</option>
                    <option value="Incompleto">📦 Incompleto</option>
                  </select>
                  <ChevronDown className="absolute right-4 top-1/2 -translate-y-1/2 text-slate-400 dark:text-slate-600 pointer-events-none" size={18} />
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="space-y-2">
                <label className="text-[10px] font-black text-slate-400 dark:text-slate-500 uppercase tracking-widest">Status de Resolução</label>
                <div className="flex items-center gap-3">
                  <button
                    onClick={() => handleAfterSalesChange('isResolved', !formData.afterSales?.isResolved)}
                    className={`flex-1 py-4 rounded-2xl font-black text-[10px] uppercase tracking-widest transition-all border-2 flex items-center justify-center gap-3 ${formData.afterSales?.isResolved ? 'bg-emerald-50 border-emerald-500 text-emerald-600' : 'bg-slate-50 dark:bg-slate-950 border-slate-200 dark:border-slate-800 text-slate-400'}`}
                  >
                    {formData.afterSales?.isResolved ? <ShieldCheck size={18} /> : <ShieldAlert size={18} />}
                    {formData.afterSales?.isResolved ? 'Resolvido' : 'Pendente'}
                  </button>
                </div>
              </div>
              {formData.afterSales?.isResolved && (
                <div className="space-y-2">
                  <label className="text-[10px] font-black text-slate-400 dark:text-slate-500 uppercase tracking-widest">Data Resolução</label>
                  <input 
                    type="date" 
                    className="w-full px-6 py-4 bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-2xl font-bold text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-4 focus:ring-voltim-purple/5 transition-all shadow-sm" 
                    value={formData.afterSales?.resolutionDate || ''}
                    onChange={(e) => handleAfterSalesChange('resolutionDate', e.target.value)}
                  />
                </div>
              )}
            </div>

            <div className="space-y-2">
              <label className="text-[10px] font-black text-slate-400 dark:text-slate-500 uppercase tracking-widest">Notas de Pós-Venda</label>
              <textarea 
                className="w-full px-6 py-4 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-2xl font-bold text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-4 focus:ring-voltim-purple/5 transition-all shadow-sm min-h-[80px]"
                placeholder="Notas de pós-venda..."
                value={formData.afterSales?.notes || ''}
                onChange={(e) => handleAfterSalesChange('notes', e.target.value)}
              />
            </div>
          </section>

          {/* Observações Gerais */}
          <section className="space-y-6">
            <div className="flex items-center gap-3">
              <div className="w-8 h-8 rounded-lg bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-slate-500 dark:text-slate-400">
                <MessageSquare size={16} />
              </div>
              <h4 className="text-[11px] font-black text-slate-800 dark:text-slate-200 uppercase tracking-widest">Observações Gerais</h4>
            </div>
            <div className="space-y-2">
              <label className="text-[10px] font-black text-slate-400 dark:text-slate-500 uppercase tracking-widest">Notas do Pedido</label>
              <textarea 
                className="w-full px-6 py-4 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-2xl font-bold text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-4 focus:ring-voltim-purple/5 transition-all shadow-sm min-h-[80px]"
                placeholder="Observações gerais sobre o pedido..."
                value={formData.notes || ''}
                onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
              />
            </div>
          </section>

          {/* Itens da Carga */}
          {formData.cargoItems && formData.cargoItems.length > 0 && (
            <section className="space-y-6">
              <div className="flex items-center gap-3">
                <div className="w-8 h-8 rounded-lg bg-indigo-50 dark:bg-indigo-900/20 flex items-center justify-center text-indigo-500 dark:text-indigo-400">
                  <Package size={16} />
                </div>
                <h4 className="text-[11px] font-black text-slate-800 dark:text-slate-200 uppercase tracking-widest">Itens da Carga</h4>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {formData.cargoItems.map((item, idx) => (
                  <div key={idx} className="px-4 py-3 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl flex items-center justify-between">
                    <span className="text-xs font-bold text-slate-600 dark:text-slate-400 truncate mr-2">{item.itemId}</span>
                    <span className="px-2 py-1 bg-indigo-100 dark:bg-indigo-900/40 text-indigo-600 dark:text-indigo-400 rounded-lg text-[10px] font-black">x{item.quantity}</span>
                  </div>
                ))}
              </div>
            </section>
          )}

          {/* Histórico de Roteiro */}
          <section className="space-y-6">
            <div className="flex items-center gap-3">
              <div className="w-8 h-8 rounded-lg bg-emerald-50 dark:bg-emerald-900/20 flex items-center justify-center text-emerald-500 dark:text-emerald-400">
                <History size={16} />
              </div>
              <h4 className="text-[11px] font-black text-slate-800 dark:text-slate-200 uppercase tracking-widest">Histórico de Roteiro</h4>
            </div>
            <div className="grid grid-cols-1 gap-4">
              {order.routingHistory && order.routingHistory.length > 0 ? (
                order.routingHistory.map((route, idx) => (
                  <motion.div 
                    key={idx} 
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: idx * 0.1 }}
                    className="bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-3 shadow-sm hover:shadow-md transition-shadow"
                  >
                    <div className="flex justify-between items-center">
                      <div className="flex items-center gap-2">
                        <div className="w-2 h-2 rounded-full bg-voltim-purple" />
                        <span className="text-[10px] font-black text-slate-800 dark:text-slate-200 uppercase tracking-widest">
                          {formatDateBR(route.date)}
                        </span>
                      </div>
                      <span className="text-[9px] font-black text-slate-400 dark:text-slate-500 uppercase bg-slate-100 dark:bg-slate-800 px-2 py-1 rounded-lg">
                        {route.vehicleType} {route.plate && `(${route.plate})`}
                      </span>
                    </div>
                    <div className="grid grid-cols-2 gap-6">
                      <div className="space-y-1">
                        <span className="text-[8px] font-black text-slate-400 dark:text-slate-500 uppercase tracking-widest">Motorista</span>
                        <div className="flex items-center gap-2">
                          <div className="w-6 h-6 rounded-full bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-slate-500 dark:text-slate-400">
                            <User size={12} />
                          </div>
                          <span className="text-xs font-black text-slate-700 dark:text-slate-300">{route.driver}</span>
                        </div>
                      </div>
                      <div className="space-y-1">
                        <span className="text-[8px] font-black text-slate-400 dark:text-slate-500 uppercase tracking-widest">Horários</span>
                        <div className="flex items-center gap-2">
                          <div className="w-6 h-6 rounded-full bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-slate-500 dark:text-slate-400">
                            <Clock size={12} />
                          </div>
                          <span className="text-xs font-black text-slate-700 dark:text-slate-300">{route.departureTime || '--:--'} → {route.arrivalTime || '--:--'}</span>
                        </div>
                      </div>
                    </div>
                    {(route.departureKm || route.arrivalKm) && (
                      <div className="pt-3 border-t border-slate-50 dark:border-slate-800 flex items-center justify-between">
                        <span className="text-[8px] font-black text-slate-400 dark:text-slate-500 uppercase tracking-widest">KM Percorrido</span>
                        <div className="flex items-center gap-2 text-xs font-black text-slate-700 dark:text-slate-300">
                          <span>{route.departureKm || '0'}</span>
                          <ArrowRight size={10} className="text-slate-300 dark:text-slate-600" />
                          <span>{route.arrivalKm || '0'}</span>
                          <span className="text-[9px] text-emerald-500 ml-1">
                            ({(Number(route.arrivalKm || 0) - Number(route.departureKm || 0))} km)
                          </span>
                        </div>
                      </div>
                    )}
                  </motion.div>
                ))
              ) : (
                <div className="p-10 bg-slate-50 dark:bg-slate-950 border border-dashed border-slate-200 dark:border-slate-800 rounded-2xl flex flex-col items-center justify-center text-slate-300 dark:text-slate-700">
                  <History size={32} className="mb-3 opacity-20" />
                  <p className="text-[10px] font-black uppercase tracking-widest opacity-40">Nenhum registo de roteiro</p>
                </div>
              )}
            </div>
          </section>

          {/* Timeline de Movimentações */}
          <section className="space-y-6">
            <div className="flex items-center gap-3">
              <div className="w-8 h-8 rounded-lg bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-slate-500 dark:text-slate-400">
                <Clock size={16} />
              </div>
              <h4 className="text-[11px] font-black text-slate-800 dark:text-slate-200 uppercase tracking-widest">Linha do Tempo</h4>
            </div>
            <div className="space-y-6 relative before:absolute before:left-[15px] before:top-2 before:bottom-2 before:w-0.5 before:bg-slate-100 dark:before:bg-slate-800">
              {order.history && order.history.length > 0 ? (
                order.history.map((entry, idx) => (
                  <div key={idx} className="relative pl-10">
                    <div className="absolute left-0 top-1.5 w-8 h-8 bg-white dark:bg-slate-900 border-2 border-slate-100 dark:border-slate-800 rounded-xl flex items-center justify-center z-10 shadow-sm">
                      <div className="w-2 h-2 rounded-full bg-voltim-purple" />
                    </div>
                    <div className="bg-white dark:bg-slate-950 border border-slate-100 dark:border-slate-800 rounded-2xl p-5 flex items-center justify-between shadow-sm hover:shadow-md transition-shadow">
                      <div>
                        <div className="flex items-center gap-2 mb-1">
                          <span className="text-[10px] font-black text-voltim-purple dark:text-purple-400 uppercase tracking-widest">{entry.status}</span>
                          <span className="w-1 h-1 bg-slate-300 dark:bg-slate-700 rounded-full" />
                          <span className="text-[9px] font-bold text-slate-400 dark:text-slate-500 uppercase">
                            {formatDateBR(entry.timestamp)}
                          </span>
                        </div>
                        <p className="text-xs font-bold text-slate-600 dark:text-slate-400">
                          {new Date(entry.timestamp).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}
                        </p>
                      </div>
                      {entry.user && (
                        <div className="flex items-center gap-3 bg-slate-50 dark:bg-slate-900 px-3 py-2 rounded-xl">
                          <div className="w-7 h-7 rounded-full bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 flex items-center justify-center text-slate-400 dark:text-slate-500">
                            <User size={14} />
                          </div>
                          <div className="text-right">
                            <p className="text-[8px] font-black text-slate-400 dark:text-slate-500 uppercase tracking-widest leading-none mb-1">Operador</p>
                            <p className="text-[10px] font-black text-slate-700 dark:text-slate-300 uppercase leading-none">{entry.user}</p>
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                ))
              ) : (
                <div className="relative pl-10">
                  <div className="absolute left-0 top-1.5 w-8 h-8 bg-white dark:bg-slate-900 border-2 border-slate-100 dark:border-slate-800 rounded-xl flex items-center justify-center z-10 shadow-sm">
                    <div className="w-2 h-2 rounded-full bg-slate-300 dark:bg-slate-700" />
                  </div>
                  <div className="bg-slate-50 dark:bg-slate-950 border border-slate-100 dark:border-slate-800 rounded-2xl p-5 opacity-40">
                    <p className="text-[10px] font-black text-slate-400 dark:text-slate-500 uppercase tracking-widest mb-1">{order.status}</p>
                    <p className="text-xs font-bold text-slate-600 dark:text-slate-400">Sem registos de alteração anteriores.</p>
                  </div>
                </div>
              )}
            </div>
          </section>

          {/* Inteligência Artificial */}
          <section className="p-6 bg-voltim-purple/5 dark:bg-purple-900/10 border border-voltim-purple/10 dark:border-purple-800/20 rounded-[2rem] space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-2xl bg-white dark:bg-slate-800 flex items-center justify-center text-voltim-purple dark:text-purple-400 shadow-sm">
                  <Sparkles size={20} className="animate-pulse" />
                </div>
                <div>
                  <h4 className="text-[11px] font-black text-voltim-purple dark:text-purple-400 uppercase tracking-widest">Logística Inteligente</h4>
                  <p className="text-[9px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-tighter">Sugestões baseadas em dados reais</p>
                </div>
              </div>
              <button 
                onClick={handleSuggestImprovements}
                disabled={isGeneratingSuggestion}
                className="px-4 py-2 bg-voltim-purple text-white text-[10px] font-black uppercase tracking-widest rounded-xl hover:bg-purple-700 transition-all shadow-lg shadow-voltim-purple/20 disabled:opacity-50"
              >
                {isGeneratingSuggestion ? 'Analisando...' : 'Otimizar'}
              </button>
            </div>
            {aiSuggestion && (
              <motion.div 
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                className="p-5 bg-white dark:bg-slate-900 border border-voltim-purple/10 dark:border-purple-800/20 rounded-2xl shadow-sm"
              >
                <p className="text-xs font-bold text-slate-700 dark:text-slate-300 leading-relaxed italic">"{aiSuggestion}"</p>
              </motion.div>
            )}
          </section>
        </div>

        <div className="p-8 bg-white dark:bg-slate-900 border-t border-slate-100 dark:border-slate-800 flex gap-4">
          <button 
            onClick={onClose}
            className="flex-1 py-4 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-2xl font-black text-xs uppercase tracking-widest text-slate-400 dark:text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-700 transition-all"
          >
            Cancelar
          </button>
          <button 
            onClick={async () => {
              try {
                await onUpdate(formData);
                onClose();
              } catch (err) {
                console.error("Error updating order:", err);
                addToast("Erro ao atualizar pedido.", "error");
              }
            }}
            className="flex-1 py-4 bg-voltim-purple text-white rounded-2xl font-black text-xs uppercase tracking-widest hover:bg-purple-700 transition-all shadow-xl shadow-voltim-purple/20"
          >
            Salvar Alterações
          </button>
        </div>

      </motion.div>
    </div>
  );
}
