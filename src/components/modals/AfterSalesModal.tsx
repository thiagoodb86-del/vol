import React, { useState } from 'react';
import { motion } from 'motion/react';
import { X, Calendar, Truck, MessageSquare, CheckCircle2, User, Clock, AlertCircle, Phone } from 'lucide-react';
import { Order, AfterSalesData } from '../../types';
import { formatDateBR } from '../../utils/dateUtils';

import { ToastType } from '../Toast';

interface AfterSalesModalProps {
  order: Order;
  onClose: () => void;
  onSave: (orderId: string, afterSales: AfterSalesData) => void | Promise<void>;
  currentUser: string;
  entityPhone?: string;
  addToast: (message: string, type: ToastType) => void;
}

export function AfterSalesModal({ order, onClose, onSave, currentUser, entityPhone, addToast }: AfterSalesModalProps) {
  const [formData, setFormData] = useState<AfterSalesData>({
    arrivalDateForecast: order.afterSales?.arrivalDateForecast || order.deliveryForecast || '',
    actualDeliveryDate: order.afterSales?.actualDeliveryDate || order.deliveryDate || '',
    carrierDeliveryDate: order.afterSales?.carrierDeliveryDate || '',
    carrierDeliveryConfirmed: order.afterSales?.carrierDeliveryConfirmed,
    satisfiedWithDelivery: order.afterSales?.satisfiedWithDelivery,
    notes: order.afterSales?.notes || '',
    updatedAt: order.afterSales?.updatedAt,
    updatedBy: order.afterSales?.updatedBy,
  });

  const handleSave = async () => {
    try {
      await onSave(order.id, {
        ...formData,
        updatedAt: new Date().toISOString(),
        updatedBy: currentUser,
      });
      addToast('Pós-venda salvo com sucesso!', 'success');
      onClose();
    } catch (err) {
      console.error("Error saving after sales:", err);
      addToast('Erro ao salvar pós-venda.', 'error');
    }
  };

  const sendForecastWhatsApp = () => {
    if (!entityPhone) return;
    
    let message = `Olá ${order.entityName}, aqui é da Voltim Logística. `;
    message += `Referente ao seu pedido ${order.regNumber} (NF ${order.invoice}) `;
    if (order.carrierName) {
      message += `enviado via ${order.carrierName}. `;
    }

    if (formData.arrivalDateForecast) {
      message += `A previsão de chegada é para o dia ${formatDateBR(formData.arrivalDateForecast)}. `;
    } else {
      message += `Gostaríamos de informar que seu pedido está em trânsito. `;
    }
    
    message += `\nAgradecemos a preferência!`;

    const encodedMessage = encodeURIComponent(message);
    const whatsappUrl = `https://wa.me/${entityPhone.replace(/\D/g, '')}?text=${encodedMessage}`;
    window.open(whatsappUrl, '_blank');
  };

  const sendFeedbackWhatsApp = () => {
    if (!entityPhone) return;
    
    let message = `Olá ${order.entityName}, aqui é da Voltim Logística. `;
    message += `Referente ao seu pedido ${order.regNumber} (NF ${order.invoice}) `;
    if (order.carrierName) {
      message += `enviado via ${order.carrierName}. `;
    }

    if (formData.actualDeliveryDate) {
      message += `Vimos que a entrega foi realizada no dia ${formatDateBR(formData.actualDeliveryDate)}. `;
    }

    message += `\nGostaria de saber se a entrega chegou tudo certo e se está satisfeito com o serviço? `;
    message += `\nAgradecemos a preferência!`;

    const encodedMessage = encodeURIComponent(message);
    const whatsappUrl = `https://wa.me/${entityPhone.replace(/\D/g, '')}?text=${encodedMessage}`;
    window.open(whatsappUrl, '_blank');
  };

  return (
    <div className="fixed inset-0 bg-slate-900/50 dark:bg-slate-950/80 backdrop-blur-sm z-50 flex items-center justify-center md:p-4">
      <motion.div 
        initial={{ opacity: 0, scale: 0.95, y: 20 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        className="bg-white dark:bg-slate-900 w-full h-full md:h-auto md:max-h-[90vh] md:max-w-xl md:rounded-[2.5rem] shadow-2xl overflow-hidden flex flex-col border border-transparent dark:border-slate-800"
      >
        <div className="p-8 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between bg-slate-50/50 dark:bg-slate-900/50">
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 bg-voltim-purple/10 dark:bg-purple-900/20 rounded-2xl flex items-center justify-center text-voltim-purple dark:text-purple-400">
              <MessageSquare size={24} />
            </div>
            <div>
              <h3 className="text-xl font-black text-voltim-dark dark:text-slate-100 tracking-tight">Pós-Venda</h3>
              <p className="text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-widest mt-1">Pedido: {order.entityName}</p>
            </div>
          </div>
          <button onClick={onClose} className="w-10 h-10 rounded-full hover:bg-slate-200 dark:hover:bg-slate-800 flex items-center justify-center text-slate-400 dark:text-slate-500 transition-colors">
            <X size={20} />
          </button>
        </div>

        <div className="p-8 space-y-8 overflow-y-auto">
          {/* WhatsApp Quick Actions */}
          {entityPhone && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <button 
                onClick={sendForecastWhatsApp}
                className="bg-indigo-500 hover:bg-indigo-600 text-white py-4 rounded-2xl font-black text-[10px] uppercase tracking-widest flex items-center justify-center gap-3 shadow-lg shadow-indigo-500/20 transition-all active:scale-95"
              >
                <Calendar size={18} /> Enviar Previsão
              </button>
              <button 
                onClick={sendFeedbackWhatsApp}
                className="bg-emerald-500 hover:bg-emerald-600 text-white py-4 rounded-2xl font-black text-[10px] uppercase tracking-widest flex items-center justify-center gap-3 shadow-lg shadow-emerald-500/20 transition-all active:scale-95"
              >
                <MessageSquare size={18} /> Enviar Feedback
              </button>
            </div>
          )}

          {/* Previsão de Chegada */}
          <div className="space-y-4">
            <div className="flex items-center gap-2">
              <Calendar size={16} className="text-voltim-purple" />
              <h4 className="text-[11px] font-black text-slate-800 dark:text-slate-200 uppercase tracking-widest">Avisar Data de Chegada</h4>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-2">
                <label htmlFor="after-sales-delivery-forecast" className="text-[10px] font-black text-slate-400 dark:text-slate-500 uppercase tracking-widest">Previsão de Entrega</label>
                <input 
                  id="after-sales-delivery-forecast"
                  type="date" 
                  className="w-full px-6 py-4 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-2xl font-bold text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-4 focus:ring-voltim-purple/5 focus:border-voltim-purple transition-all shadow-sm"
                  value={formData.arrivalDateForecast || ''}
                  onChange={(e) => setFormData({ ...formData, arrivalDateForecast: e.target.value })}
                />
              </div>
              <div className="space-y-2">
                <label htmlFor="after-sales-actual-delivery" className="text-[10px] font-black text-slate-400 dark:text-slate-500 uppercase tracking-widest">Data que foi entregue</label>
                <input 
                  id="after-sales-actual-delivery"
                  type="date" 
                  className="w-full px-6 py-4 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-2xl font-bold text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-4 focus:ring-voltim-purple/5 focus:border-voltim-purple transition-all shadow-sm"
                  value={formData.actualDeliveryDate || ''}
                  onChange={(e) => setFormData({ ...formData, actualDeliveryDate: e.target.value })}
                />
              </div>
            </div>
          </div>

          {/* Confirmação da Transportadora */}
          <div className="space-y-4">
            <div className="flex items-center gap-2">
              <Truck size={16} className="text-voltim-purple" />
              <h4 className="text-[11px] font-black text-slate-800 dark:text-slate-200 uppercase tracking-widest">Confirmação Transportadora</h4>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-2">
                <label htmlFor="after-sales-carrier-delivery" className="text-[10px] font-black text-slate-400 dark:text-slate-500 uppercase tracking-widest">Data de Entrega da Transportadora</label>
                <input 
                  id="after-sales-carrier-delivery"
                  type="date" 
                  className="w-full px-6 py-4 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-2xl font-bold text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-4 focus:ring-voltim-purple/5 focus:border-voltim-purple transition-all shadow-sm"
                  value={formData.carrierDeliveryDate || ''}
                  onChange={(e) => setFormData({ ...formData, carrierDeliveryDate: e.target.value })}
                />
              </div>
              <div className="space-y-2">
                <label className="text-[10px] font-black text-slate-400 dark:text-slate-500 uppercase tracking-widest">Transportadora entregou corretamente?</label>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    onClick={() => setFormData({ ...formData, carrierDeliveryConfirmed: true })}
                    className={`py-3 rounded-xl font-black text-[10px] uppercase tracking-widest transition-all border-2 flex items-center justify-center gap-2 ${formData.carrierDeliveryConfirmed === true ? 'bg-emerald-50 border-emerald-500 text-emerald-600' : 'bg-white dark:bg-slate-900 border-slate-100 dark:border-slate-800 text-slate-400 hover:border-slate-200'}`}
                  >
                    <CheckCircle2 size={14} /> Sim
                  </button>
                  <button
                    onClick={() => setFormData({ ...formData, carrierDeliveryConfirmed: false })}
                    className={`py-3 rounded-xl font-black text-[10px] uppercase tracking-widest transition-all border-2 flex items-center justify-center gap-2 ${formData.carrierDeliveryConfirmed === false ? 'bg-red-50 border-red-500 text-red-600' : 'bg-white dark:bg-slate-900 border-slate-100 dark:border-slate-800 text-slate-400 hover:border-slate-200'}`}
                  >
                    <AlertCircle size={14} /> Não
                  </button>
                </div>
              </div>
            </div>
          </div>

          {/* Satisfação do Cliente */}
          <div className="space-y-4">
            <div className="flex items-center gap-2">
              <MessageSquare size={16} className="text-voltim-purple" />
              <h4 className="text-[11px] font-black text-slate-800 dark:text-slate-200 uppercase tracking-widest">Satisfação do Cliente</h4>
            </div>
            <div className="space-y-2">
              <label className="text-[10px] font-black text-slate-400 dark:text-slate-500 uppercase tracking-widest">A entrega chegou tudo certo?</label>
              <div className="grid grid-cols-2 gap-4">
                <button
                  onClick={() => setFormData({ ...formData, satisfiedWithDelivery: true })}
                  className={`py-4 rounded-2xl font-black text-xs uppercase tracking-widest transition-all border-2 flex items-center justify-center gap-2 ${formData.satisfiedWithDelivery === true ? 'bg-emerald-50 border-emerald-500 text-emerald-600' : 'bg-white dark:bg-slate-900 border-slate-100 dark:border-slate-800 text-slate-400 hover:border-slate-200'}`}
                >
                  <CheckCircle2 size={16} /> Sim, tudo certo
                </button>
                <button
                  onClick={() => setFormData({ ...formData, satisfiedWithDelivery: false })}
                  className={`py-4 rounded-2xl font-black text-xs uppercase tracking-widest transition-all border-2 flex items-center justify-center gap-2 ${formData.satisfiedWithDelivery === false ? 'bg-red-50 border-red-500 text-red-600' : 'bg-white dark:bg-slate-900 border-slate-100 dark:border-slate-800 text-slate-400 hover:border-slate-200'}`}
                >
                  <AlertCircle size={16} /> Houve problemas
                </button>
              </div>
            </div>
          </div>

          {/* Observações */}
          <div className="space-y-4">
            <div className="flex items-center gap-2">
              <MessageSquare size={16} className="text-voltim-purple" />
              <h4 className="text-[11px] font-black text-slate-800 dark:text-slate-200 uppercase tracking-widest">Notas de Pós-Venda</h4>
            </div>
            <div className="space-y-2">
              <label className="text-[10px] font-black text-slate-400 dark:text-slate-500 uppercase tracking-widest">Observações Adicionais</label>
              <textarea 
                className="w-full px-6 py-4 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-2xl font-bold text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-4 focus:ring-voltim-purple/5 focus:border-voltim-purple transition-all shadow-sm min-h-[120px]"
                placeholder="Ex: Cliente satisfeito, embalagem levemente amassada mas conteúdo intacto..."
                value={formData.notes || ''}
                onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
              />
            </div>
          </div>

          {formData.updatedAt && (
            <div className="p-4 bg-slate-50 dark:bg-slate-950 rounded-2xl flex items-center gap-3 text-slate-400">
              <Clock size={14} />
              <p className="text-[10px] font-bold uppercase tracking-widest">
                Última atualização: {new Date(formData.updatedAt).toLocaleString()} por {formData.updatedBy}
              </p>
            </div>
          )}
        </div>

        <div className="p-8 bg-slate-50 dark:bg-slate-900/50 border-t border-slate-100 dark:border-slate-800 flex gap-4">
          <button 
            onClick={onClose}
            className="flex-1 py-4 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-2xl font-black text-sm uppercase tracking-widest text-slate-400 dark:text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-700 transition-all"
          >
            Descartar
          </button>
          <button 
            onClick={handleSave}
            className="flex-1 py-4 bg-voltim-purple text-white rounded-2xl font-black text-sm uppercase tracking-widest hover:bg-purple-700 transition-all shadow-xl shadow-voltim-purple/20 flex items-center justify-center gap-3"
          >
            <CheckCircle2 size={20} /> Salvar Pós-Venda
          </button>
        </div>
      </motion.div>
    </div>
  );
}
