import React, { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  Camera, 
  Plus, 
  ChevronDown, 
  Settings, 
  Search, 
  Calendar, 
  Package, 
  Flame, 
  Printer, 
  Edit2, 
  ArrowRight, 
  CheckCircle2, 
  MoreVertical,
  LayoutGrid,
  List,
  Table,
  FileText,
  Filter,
  Download,
  Clock,
  Truck
} from 'lucide-react';
import * as XLSX from 'xlsx';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import { Order, OrderStatus, Entity, Carrier } from '../../types';
import { formatDateBR, getLocalDateString } from '../../utils/dateUtils';
import { generateId } from '../../utils/helpers';
import { ToastType } from '../Toast';
import { OrderDetailsModal } from '../modals/OrderDetailsModal';
import { CargoModal } from '../modals/CargoModal';
import { NewEntityModal } from '../modals/NewEntityModal';
import { LabelPreview } from './LabelPreview';
import { KanbanBoard } from '../KanbanBoard';

interface ExpeditionViewProps {
  entities: Entity[];
  setEntities: React.Dispatch<React.SetStateAction<Entity[]>>;
  syncEntity: (entity: Entity) => Promise<void>;
  orders: Order[];
  setOrders: React.Dispatch<React.SetStateAction<Order[]>>;
  syncOrder: (order: Order) => Promise<void>;
  carriers: Carrier[];
  currentUser: string;
  userRole: string;
  addToast: (message: string, type: ToastType) => void;
  defaultTab?: OrderStatus | 'DELAYED';
}

export function ExpeditionView({ 
  entities, 
  setEntities, 
  syncEntity, 
  orders, 
  setOrders, 
  syncOrder, 
  carriers,
  currentUser, 
  userRole,
  addToast, 
  defaultTab = OrderStatus.VENDAS 
}: ExpeditionViewProps) {
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedEntity, setSelectedEntity] = useState<Entity | null>(null);
  const [showResults, setShowResults] = useState(false);
  const [activeStatusTab, setActiveStatusTab] = useState<OrderStatus | 'DELAYED'>(defaultTab);
  const [selectedOrderForModal, setSelectedOrderForModal] = useState<Order | null>(null);
  const [showLabelPreview, setShowLabelPreview] = useState<Order | null>(null);
  const [managingCargo, setManagingCargo] = useState<Order | null>(null);
  const [showNewEntityModal, setShowNewEntityModal] = useState(false);
  const [entityInputValue, setEntityInputValue] = useState('');
  const [showEntitySuggestions, setShowEntitySuggestions] = useState(false);
  const [operationDetailsFilter, setOperationDetailsFilter] = useState<string>('ALL');
  const [viewMode, setViewMode] = useState<'LIST' | 'KANBAN' | 'TABLE'>('TABLE');
  const [showExportMenu, setShowExportMenu] = useState(false);
  const [listSearchTerm, setListSearchTerm] = useState('');
  const [dateFilter, setDateFilter] = useState('');
  const [dateFilterType, setDateFilterType] = useState<'ALL' | 'TODAY' | 'CUSTOM'>('ALL');
  
  const [formData, setFormData] = useState({
    date: getLocalDateString(),
    operation: 'Entrega',
    operationDetails: '',
    regNumber: '',
    invoice: '',
    freight: 'CIF',
    notes: '',
    volume: '',
    cubicMeters: '',
    isUrgent: false,
    deliveryForecast: '',
    carrierForecast: '',
    deliveryDate: '',
    carrierId: ''
  });

  const filteredEntities = entities.filter(e => 
    e.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
    e.address.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const handleSaveNewEntity = async (entityData: Omit<Entity, 'id'>) => {
    const newEntity: Entity = {
      id: generateId(),
      ...entityData
    };
    setEntities([newEntity, ...entities]);
    try {
      await syncEntity(newEntity);
      setSelectedEntity(newEntity);
      setEntityInputValue(newEntity.name);
      setShowNewEntityModal(false);
    } catch (error) {
      console.error("Error saving new entity:", error);
      addToast("Erro ao salvar nova entidade.", "error");
    }
  };

  const handleAddOrder = async () => {
    if (!entityInputValue.trim()) {
      addToast('Por favor, informe uma entidade.', 'warning');
      return;
    }

    const volumeValue = formData.volume ? Number(formData.volume.replace(',', '.')) : 0;
    const cubicMetersValue = formData.cubicMeters ? Number(formData.cubicMeters.replace(',', '.')) : 0;
    if (formData.volume && (isNaN(volumeValue) || volumeValue < 0)) {
      addToast('Por favor, informe um volume válido.', 'warning');
      return;
    }
    if (formData.cubicMeters && (isNaN(cubicMetersValue) || cubicMetersValue < 0)) {
      addToast('Por favor, informe um valor de m³ válido.', 'warning');
      return;
    }

    let finalEntity = selectedEntity;

    if (!finalEntity || finalEntity.name !== entityInputValue.trim()) {
      const existing = entities.find(e => e.name.toLowerCase() === entityInputValue.trim().toLowerCase());
      if (existing) {
        finalEntity = existing;
      } else {
        const newEntity: Entity = {
          id: generateId(),
          name: entityInputValue.trim(),
          nif: '',
          address: '',
          source: 'Cliente',
          brand: 'VOLTIM'
        };
        setEntities([newEntity, ...entities]);
        try {
          await syncEntity(newEntity);
        } catch (error) {
          console.error("Error syncing new entity during order add:", error);
        }
        finalEntity = newEntity;
      }
    }

    let carrierName;
    let deliveryAddress = finalEntity.address;
    
    if (formData.carrierId) {
      const selectedCarrier = carriers.find(c => c.id === formData.carrierId);
      if (selectedCarrier) {
        carrierName = selectedCarrier.name;
        deliveryAddress = selectedCarrier.address;
      }
    }

    const newOrder: Order = {
      id: generateId(),
      entityId: finalEntity.id,
      entityName: finalEntity.name,
      entityAddress: finalEntity.address,
      brand: finalEntity.brand,
      date: formData.date,
      operation: formData.operation as any,
      operationDetails: formData.operationDetails,
      regNumber: formData.regNumber,
      invoice: formData.invoice,
      freight: formData.freight as any,
      status: OrderStatus.VENDAS,
      volume: volumeValue,
      cubicMeters: cubicMetersValue,
      isUrgent: formData.isUrgent,
      deliveryForecast: formData.deliveryForecast,
      carrierForecast: formData.carrierForecast,
      deliveryDate: formData.deliveryDate,
      carrierId: formData.carrierId || undefined,
      carrierName,
      deliveryAddress,
      history: [{ status: OrderStatus.VENDAS, timestamp: new Date().toISOString(), user: currentUser }]
    };

    setOrders([newOrder, ...orders]);
    try {
      await syncOrder(newOrder);
      addToast('Pedido adicionado com sucesso!', 'success');
    } catch (error) {
      console.error("Error adding order:", error);
      addToast("Erro ao adicionar pedido.", "error");
    }
    
    // Reset form
    setSelectedEntity(null);
    setEntityInputValue('');
    setSearchTerm('');
    setFormData({
      date: getLocalDateString(),
      operation: 'Entrega',
      operationDetails: '',
      regNumber: '',
      invoice: '',
      freight: 'CIF',
      notes: '',
      volume: '',
      cubicMeters: '',
      isUrgent: false,
      deliveryForecast: '',
      carrierForecast: '',
      deliveryDate: '',
      carrierId: ''
    });
    addToast('Pedido registado com sucesso!', 'success');
  };

  const statusTabs = [
    { name: '0. VENDAS', subtitle: 'Aguardar Liberação', count: orders.filter(o => o.status === OrderStatus.VENDAS).length, status: OrderStatus.VENDAS },
    { name: '1. PRODUÇÃO', subtitle: 'Montagem em Curso', count: orders.filter(o => o.status === OrderStatus.PRODUCAO).length, status: OrderStatus.PRODUCAO },
    { name: '2. EXPEDIÇÃO', subtitle: 'Entrada de Pedido', count: orders.filter(o => o.status === OrderStatus.EXPEDICAO).length, status: OrderStatus.EXPEDICAO },
    { name: '3. PRONTO', subtitle: 'Material Finalizado', count: orders.filter(o => o.status === OrderStatus.PRONTO).length, status: OrderStatus.PRONTO },
    { name: '4. FATURAMENTO', subtitle: 'A aguardar NF/Vale', count: orders.filter(o => o.status === OrderStatus.FATURAMENTO).length, status: OrderStatus.FATURAMENTO },
    { name: '5. ROTEIRO', subtitle: 'Em Rota', count: orders.filter(o => o.status === OrderStatus.ROTEIRO).length, status: OrderStatus.ROTEIRO },
    { name: 'INSUCESSOS', subtitle: 'Não Entregues', count: orders.filter(o => o.status === OrderStatus.NAO_ENTREGUE).length, status: OrderStatus.NAO_ENTREGUE },
    { name: 'PENDÊNCIAS', subtitle: 'Atrasados', count: orders.filter(o => o.status !== OrderStatus.ENTREGUE && o.status !== OrderStatus.NAO_ENTREGUE && o.date < getLocalDateString()).length, status: 'DELAYED' },
  ];

  const uniqueOperationDetails = Array.from(new Set(orders
    .map(o => o.operationDetails)
    .filter((details): details is string => !!details && details.trim() !== '')
  )).sort();

  const filteredOrders = (activeStatusTab === 'DELAYED'
    ? orders.filter(o => o.status !== OrderStatus.ENTREGUE && o.status !== OrderStatus.NAO_ENTREGUE && o.date < getLocalDateString())
    : orders.filter(o => o.status === activeStatusTab))
    .filter(o => {
      if (operationDetailsFilter === 'ALL') return true;
      return o.operationDetails === operationDetailsFilter;
    })
    .filter(o => {
      const today = getLocalDateString();
      if (dateFilterType === 'TODAY') return o.date === today;
      if (dateFilterType === 'CUSTOM' && dateFilter) return o.date === dateFilter;
      return true;
    })
    .filter(o => {
      if (!listSearchTerm) return true;
      const term = listSearchTerm.toLowerCase();
      return (
        o.entityName.toLowerCase().includes(term) ||
        (o.invoice && o.invoice.toLowerCase().includes(term)) ||
        (o.regNumber && o.regNumber.toLowerCase().includes(term)) ||
        (o.operationDetails && o.operationDetails.toLowerCase().includes(term)) ||
        (o.entityAddress && o.entityAddress.toLowerCase().includes(term)) ||
        (o.deliveryAddress && o.deliveryAddress.toLowerCase().includes(term))
      );
    });

  const groupedOrders = filteredOrders.reduce((acc, order) => {
    const [year, month, dayStr] = order.date.split('-');
    if (!year || !month || !dayStr) return acc;
    const dateObj = new Date(parseInt(year), parseInt(month) - 1, parseInt(dayStr));
    const monthYear = dateObj.toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' });
    
    if (!acc[monthYear]) acc[monthYear] = {};
    if (!acc[monthYear][dayStr]) acc[monthYear][dayStr] = [];
    
    acc[monthYear][dayStr].push(order);
    return acc;
  }, {} as Record<string, Record<string, Order[]>>);

  const exportToExcel = () => {
    const dataToExport = filteredOrders.map(order => ({
      'ID': order.id,
      'Data': order.date,
      'Cliente/Entidade': order.entityName,
      'Endereço': order.deliveryAddress || order.entityAddress,
      'Operação': order.operation,
      'Detalhes': order.operationDetails || '',
      'NF/Fatura': order.invoice,
      'Volume': order.volume,
      'Metragem Cúbica (m³)': order.cubicMeters ? order.cubicMeters.toFixed(3) : '',
      'Status': order.status,
      'Urgente': order.isUrgent ? 'Sim' : 'Não',
      'Observações': order.notes || ''
    }));

    const worksheet = XLSX.utils.json_to_sheet(dataToExport);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, "Expedição");
    XLSX.writeFile(workbook, `Expedicao_${activeStatusTab}_${getLocalDateString()}.xlsx`);
    setShowExportMenu(false);
  };

  const exportToPDF = () => {
    const doc = new jsPDF('landscape');
    
    doc.setFontSize(16);
    doc.text(`Expedição - ${activeStatusTab}`, 14, 15);
    doc.setFontSize(10);
    doc.text(`Gerado em: ${new Date().toLocaleString('pt-BR')}`, 14, 22);

    const tableColumn = ["Data", "Cliente", "Endereço", "Operação", "NF", "Volume", "m³", "Status"];
    const tableRows = filteredOrders.map(order => [
      order.date,
      order.entityName,
      order.deliveryAddress || order.entityAddress,
      order.operation,
      order.invoice,
      order.volume || '-',
      order.cubicMeters ? order.cubicMeters.toFixed(3) : '-',
      order.status
    ]);

    autoTable(doc, {
      head: [tableColumn],
      body: tableRows,
      startY: 30,
      theme: 'grid',
      styles: { fontSize: 8 },
      headStyles: { fillColor: [88, 28, 135] } // voltim-purple
    });

    doc.save(`Expedicao_${activeStatusTab}_${getLocalDateString()}.pdf`);
    setShowExportMenu(false);
  };

  const handleMoveStatus = async (orderId: string, nextStatus: OrderStatus) => {
    const order = orders.find(o => o.id === orderId);
    if (!order) return;

    const newHistory = [...(order.history || []), { status: nextStatus, timestamp: new Date().toISOString(), user: currentUser }];
    const updatedOrder = { ...order, status: nextStatus, history: newHistory };
    
    setOrders(prev => prev.map(o => o.id === orderId ? updatedOrder : o));
    try {
      await syncOrder(updatedOrder);
    } catch (error) {
      console.error("Error moving order status:", error);
      addToast("Erro ao atualizar status do pedido.", "error");
    }
  };

  const handleSaveCargo = async (updatedOrder: Order) => {
    setOrders(prev => prev.map(o => o.id === updatedOrder.id ? updatedOrder : o));
    try {
      await syncOrder(updatedOrder);
      addToast("Itens de carga atualizados!", "success");
    } catch (error) {
      console.error("Error syncing order in expedition cargo:", error);
      addToast("Erro ao atualizar itens de carga.", "error");
    }
    setManagingCargo(null);
  };

  if (showLabelPreview) {
    return <LabelPreview order={showLabelPreview} onBack={() => setShowLabelPreview(null)} />;
  }

  const kanbanFilteredOrders = orders.filter(o => {
    // Carrier filter
    if (operationDetailsFilter !== 'ALL' && o.operationDetails !== operationDetailsFilter) return false;
    // Date filter
    const today = getLocalDateString();
    if (dateFilterType === 'TODAY' && o.date !== today) return false;
    if (dateFilterType === 'CUSTOM' && dateFilter && o.date !== dateFilter) return false;
    
    // Search term filter
    if (listSearchTerm) {
      const term = listSearchTerm.toLowerCase();
      const matches = (
        o.entityName.toLowerCase().includes(term) ||
        (o.invoice && o.invoice.toLowerCase().includes(term)) ||
        (o.regNumber && o.regNumber.toLowerCase().includes(term)) ||
        (o.operationDetails && o.operationDetails.toLowerCase().includes(term)) ||
        (o.entityAddress && o.entityAddress.toLowerCase().includes(term)) ||
        (o.deliveryAddress && o.deliveryAddress.toLowerCase().includes(term))
      );
      if (!matches) return false;
    }
    return true;
  });

  return (
    <div className="space-y-6">
      {selectedOrderForModal && (
        <OrderDetailsModal 
          order={selectedOrderForModal} 
          carriers={carriers}
          onClose={() => setSelectedOrderForModal(null)} 
          onUpdate={async (updated) => {
            setOrders(prev => prev.map(o => o.id === updated.id ? updated : o));
            try {
              await syncOrder(updated);
              addToast("Pedido atualizado com sucesso!", "success");
            } catch (error) {
              console.error("Error syncing order in expedition details:", error);
              addToast("Erro ao atualizar pedido.", "error");
            }
          }}
          currentUser={currentUser}
          addToast={addToast}
        />
      )}
      {managingCargo && <CargoModal order={managingCargo} onClose={() => setManagingCargo(null)} onSave={handleSaveCargo} addToast={addToast} />}
      {showNewEntityModal && <NewEntityModal onClose={() => setShowNewEntityModal(false)} onSave={handleSaveNewEntity} addToast={addToast} />}
      
      <div className="glass-card p-8 border-t-4 border-t-voltim-purple dark:bg-slate-900 dark:border-slate-800">
        <div className="flex items-center gap-3 mb-8">
          <div className="w-12 h-12 rounded-2xl bg-voltim-purple/10 flex items-center justify-center text-voltim-purple">
            <Plus size={24} />
          </div>
          <div>
            <h2 className="text-xl font-black text-slate-800 dark:text-slate-100 uppercase tracking-tight">Novo Pedido</h2>
            <p className="text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-widest">Entrada rápida de ordens de expedição</p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-12 gap-6">
          <div className="md:col-span-1 flex flex-col items-center justify-start pt-8">
            <button className="w-14 h-14 rounded-2xl border-2 border-dashed border-slate-200 dark:border-slate-800 flex flex-col items-center justify-center text-slate-400 dark:text-slate-500 hover:border-voltim-purple hover:text-voltim-purple transition-all bg-slate-50/50 dark:bg-slate-950/50 group">
              <Camera size={20} className="group-hover:scale-110 transition-transform" />
              <span className="text-[8px] font-black uppercase mt-1">SCAN</span>
            </button>
          </div>
          
          <div className="md:col-span-6 space-y-2 relative dark:text-slate-200">
            <div className="flex items-center justify-between">
              <label className="text-[10px] font-black text-slate-500 dark:text-slate-400 uppercase tracking-widest flex items-center gap-2">
                <Package size={12} className="text-voltim-purple" /> Entidade / Cliente
              </label>
              <button 
                onClick={() => setShowNewEntityModal(true)}
                className="text-[10px] font-black text-voltim-purple dark:text-purple-400 uppercase tracking-widest hover:text-purple-700 dark:hover:text-purple-300 flex items-center gap-1 transition-colors"
              >
                <Plus size={12} /> Nova Entidade
              </button>
            </div>
            <div className="relative">
              <input 
                type="text"
                className="w-full px-6 py-4 bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-2xl focus:outline-none focus:ring-4 focus:ring-voltim-purple/5 focus:border-voltim-purple transition-all font-bold text-slate-700 dark:text-slate-200 shadow-sm"
                placeholder="Selecione ou digite uma entidade..."
                value={entityInputValue}
                onChange={(e) => {
                  setEntityInputValue(e.target.value);
                  setSelectedEntity(null);
                  setShowEntitySuggestions(true);
                }}
                onFocus={() => setShowEntitySuggestions(true)}
                onBlur={() => setTimeout(() => setShowEntitySuggestions(false), 200)}
              />
              <ChevronDown className="absolute right-4 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" size={18} />
              
              <AnimatePresence>
                {showEntitySuggestions && entityInputValue && (
                  <motion.div 
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: 10 }}
                    className="absolute z-50 w-full mt-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl max-h-60 overflow-y-auto no-scrollbar"
                  >
                    {entities.filter(e => e.name.toLowerCase().includes(entityInputValue.toLowerCase())).map(entity => (
                      <div 
                        key={entity.id}
                        className="px-6 py-4 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer text-sm font-bold text-slate-700 dark:text-slate-200 border-b border-slate-50 dark:border-slate-800 last:border-0 flex items-center justify-between group"
                        onClick={() => {
                          setEntityInputValue(entity.name);
                          setSelectedEntity(entity);
                          setShowEntitySuggestions(false);
                        }}
                      >
                        <span>{entity.name}</span>
                        <ArrowRight size={14} className="text-slate-300 group-hover:text-voltim-purple group-hover:translate-x-1 transition-all" />
                      </div>
                    ))}
                    {entities.filter(e => e.name.toLowerCase().includes(entityInputValue.toLowerCase())).length === 0 && (
                      <div 
                        className="px-6 py-4 text-sm font-bold text-voltim-purple dark:text-purple-400 flex items-center gap-2 cursor-pointer hover:bg-purple-50 dark:hover:bg-purple-900/20 transition-colors"
                        onClick={() => setShowNewEntityModal(true)}
                      >
                        <Plus size={14} /> Criar "{entityInputValue}"
                      </div>
                    )}
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </div>

          <div className="md:col-span-3 space-y-2">
            <label className="text-[10px] font-black text-slate-500 dark:text-slate-400 uppercase tracking-widest flex items-center gap-2">
              <Calendar size={12} className="text-blue-500" /> Data Saída
            </label>
            <div className="relative">
              <input 
                type="date"
                className="w-full px-6 py-4 bg-blue-50/30 dark:bg-blue-900/20 border border-blue-100 dark:border-blue-800 rounded-2xl font-bold text-slate-700 dark:text-slate-200 focus:outline-none focus:ring-4 focus:ring-blue-500/5 focus:border-blue-400 transition-all shadow-sm"
                value={formData.date}
                onChange={(e) => setFormData({...formData, date: e.target.value})}
              />
            </div>
          </div>

          <div className="md:col-span-2 space-y-2">
            <label className="text-[10px] font-black text-slate-500 dark:text-slate-400 uppercase tracking-widest flex items-center gap-2">
              <Settings size={12} className="text-voltim-purple" /> Operação
            </label>
            <div className="relative">
              <select 
                className="w-full px-6 py-4 bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-2xl appearance-none focus:outline-none focus:ring-4 focus:ring-voltim-purple/5 focus:border-voltim-purple transition-all font-bold text-slate-700 dark:text-slate-200 shadow-sm"
                value={formData.operation}
                onChange={(e) => setFormData({...formData, operation: e.target.value, operationDetails: ''})}
              >
                <option value="Entrega">🚚 Entrega</option>
                <option value="Coleta / Compras">📦 Coleta / Compras</option>
                <option value="Entrega / Transp.">🚚 Entrega / Transp.</option>
                <option value="Retira / Cliente">🏢 Retira / Cliente</option>
                <option value="Transp. / Retira">🚛 Transp. / Retira</option>
              </select>
              <ChevronDown className="absolute right-4 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" size={18} />
            </div>
          </div>
        </div>

        <AnimatePresence>
          {['Entrega / Transp.', 'Retira / Cliente', 'Transp. / Retira'].includes(formData.operation) && (
            <motion.div 
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              exit={{ opacity: 0, height: 0 }}
              className="grid grid-cols-1 mt-6 overflow-hidden"
            >
              <div className="space-y-2">
                <label className="text-[10px] font-black text-orange-500 dark:text-orange-400 uppercase tracking-widest flex items-center gap-2">
                  <Truck size={12} />
                  {formData.operation === 'Entrega / Transp.' ? 'Transportadora' : 
                   formData.operation === 'Retira / Cliente' ? 'Nome de quem retira' : 
                   'Transportadora / Nome'}
                </label>
                {['Entrega / Transp.', 'Transp. / Retira'].includes(formData.operation) ? (
                  <div className="relative">
                    <select 
                      className="w-full px-6 py-4 bg-orange-50/30 dark:bg-orange-900/20 border border-orange-100 dark:border-orange-800 rounded-2xl appearance-none focus:outline-none focus:ring-4 focus:ring-orange-500/5 focus:border-orange-400 transition-all font-bold text-slate-700 dark:text-slate-200 shadow-sm"
                      value={formData.carrierId}
                      onChange={(e) => {
                        const selectedCarrier = carriers.find(c => c.id === e.target.value);
                        setFormData({
                          ...formData, 
                          carrierId: e.target.value,
                          operationDetails: selectedCarrier ? selectedCarrier.name : ''
                        });
                      }}
                    >
                      <option value="">Selecione uma transportadora...</option>
                      {carriers.map(carrier => (
                        <option key={carrier.id} value={carrier.id}>{carrier.name}</option>
                      ))}
                    </select>
                    <ChevronDown className="absolute right-4 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" size={18} />
                  </div>
                ) : (
                  <input 
                    type="text" 
                    placeholder="Insira os detalhes da operação..." 
                    className="w-full px-6 py-4 bg-orange-50/30 dark:bg-orange-900/20 border border-orange-100 dark:border-orange-800 rounded-2xl font-bold text-slate-700 dark:text-slate-200 focus:outline-none focus:ring-4 focus:ring-orange-500/5 focus:border-orange-400 transition-all shadow-sm"
                    value={formData.operationDetails}
                    onChange={(e) => setFormData({...formData, operationDetails: e.target.value})}
                  />
                )}
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        <div className="grid grid-cols-1 md:grid-cols-12 gap-6 mt-6">
          <div className="md:col-span-2 space-y-2">
            <label className="text-[10px] font-black text-slate-500 dark:text-slate-400 uppercase tracking-widest flex items-center gap-2">
              <FileText size={12} className="text-slate-400" /> Nº Registo
            </label>
            <input 
              type="text" 
              placeholder="1234" 
              className="w-full px-6 py-4 bg-slate-50/50 dark:bg-slate-950/50 border border-slate-200 dark:border-slate-800 rounded-2xl text-center text-slate-700 dark:text-slate-200 font-bold focus:outline-none focus:ring-4 focus:ring-slate-100 dark:focus:ring-slate-800 transition-all placeholder:text-slate-300 dark:placeholder:text-slate-600 shadow-sm" 
              value={formData.regNumber}
              onChange={(e) => setFormData({...formData, regNumber: e.target.value})}
            />
          </div>
          <div className="md:col-span-2 space-y-2">
            <label className="text-[10px] font-black text-slate-500 dark:text-slate-400 uppercase tracking-widest flex items-center gap-2">
              <FileText size={12} className="text-slate-400" /> NF / Vale
            </label>
            <input 
              type="text" 
              placeholder="NF..." 
              className="w-full px-6 py-4 bg-slate-50/50 dark:bg-slate-950/50 border border-slate-200 dark:border-slate-800 rounded-2xl text-center text-slate-700 dark:text-slate-200 font-bold focus:outline-none focus:ring-4 focus:ring-slate-100 dark:focus:ring-slate-800 transition-all placeholder:text-slate-300 dark:placeholder:text-slate-600 shadow-sm" 
              value={formData.invoice}
              onChange={(e) => setFormData({...formData, invoice: e.target.value})}
            />
          </div>
          <div className="md:col-span-2 space-y-2">
            <label className="text-[10px] font-black text-slate-500 dark:text-slate-400 uppercase tracking-widest flex items-center gap-2">
              <Package size={12} className="text-slate-400" /> Volume
            </label>
            <input 
              type="text" 
              placeholder="Qtd..." 
              className="w-full px-6 py-4 bg-slate-50/50 dark:bg-slate-950/50 border border-slate-200 dark:border-slate-800 rounded-2xl text-center text-slate-700 dark:text-slate-200 font-bold focus:outline-none focus:ring-4 focus:ring-slate-100 dark:focus:ring-slate-800 transition-all placeholder:text-slate-300 dark:placeholder:text-slate-600 shadow-sm" 
              value={formData.volume}
              onChange={(e) => setFormData({...formData, volume: e.target.value})}
            />
          </div>
          <div className="md:col-span-2 space-y-2">
            <label className="text-[10px] font-black text-slate-500 dark:text-slate-400 uppercase tracking-widest flex items-center gap-2">
              <Package size={12} className="text-slate-400" /> m³
            </label>
            <input 
              type="text" 
              placeholder="m³..." 
              className="w-full px-6 py-4 bg-slate-50/50 dark:bg-slate-950/50 border border-slate-200 dark:border-slate-800 rounded-2xl text-center text-slate-700 dark:text-slate-200 font-bold focus:outline-none focus:ring-4 focus:ring-slate-100 dark:focus:ring-slate-800 transition-all placeholder:text-slate-300 dark:placeholder:text-slate-600 shadow-sm" 
              value={formData.cubicMeters}
              onChange={(e) => setFormData({...formData, cubicMeters: e.target.value})}
            />
          </div>
          <div className="md:col-span-2 space-y-2">
            <label className="text-[10px] font-black text-slate-500 dark:text-slate-400 uppercase tracking-widest flex items-center gap-2">
              <Truck size={12} className="text-slate-400" /> Frete
            </label>
            <div className="relative">
              <select 
                className="w-full px-6 py-4 bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-2xl appearance-none font-bold text-slate-700 dark:text-slate-200 focus:outline-none focus:ring-4 focus:ring-slate-100 dark:focus:ring-slate-800 transition-all shadow-sm"
                value={formData.freight}
                onChange={(e) => setFormData({...formData, freight: e.target.value})}
              >
                <option value="CIF">CIF</option>
                <option value="FOB">FOB</option>
              </select>
              <ChevronDown className="absolute right-4 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" size={18} />
            </div>
          </div>
          <div className="md:col-span-2 space-y-2">
            <label className="text-[10px] font-black text-slate-500 dark:text-slate-400 uppercase tracking-widest flex items-center gap-2">
              <Edit2 size={12} className="text-slate-400" /> Notas
            </label>
            <input 
              type="text" 
              placeholder="Observações adicionais..." 
              className="w-full px-6 py-4 bg-slate-50/50 dark:bg-slate-950/50 border border-slate-200 dark:border-slate-800 rounded-2xl text-slate-700 dark:text-slate-200 font-bold focus:outline-none focus:ring-4 focus:ring-slate-100 dark:focus:ring-slate-800 transition-all placeholder:text-slate-300 dark:placeholder:text-slate-600 shadow-sm" 
              value={formData.notes}
              onChange={(e) => setFormData({...formData, notes: e.target.value})}
            />
          </div>

          <div className="md:col-span-8"></div>
          <div className="md:col-span-4 flex items-end gap-3">
            <button 
              onClick={() => setFormData(prev => ({ ...prev, isUrgent: !prev.isUrgent }))}
              className={`w-14 h-14 rounded-2xl border flex items-center justify-center transition-all ${formData.isUrgent ? 'bg-orange-500 border-orange-500 text-white shadow-lg shadow-orange-500/30' : 'bg-white dark:bg-slate-950 border-slate-200 dark:border-slate-800 text-slate-300 dark:text-slate-600 hover:text-orange-500 hover:border-orange-200 shadow-sm'}`}
              title={formData.isUrgent ? "Marcar como Normal" : "Marcar como Urgente"}
            >
              <Flame size={24} className={formData.isUrgent ? 'animate-pulse' : ''} />
            </button>
            <button 
              onClick={handleAddOrder}
              disabled={!entityInputValue}
              className="flex-1 h-14 bg-voltim-purple text-white rounded-2xl font-black uppercase tracking-widest hover:bg-purple-700 transition-all shadow-xl shadow-voltim-purple/20 flex items-center justify-center gap-3 disabled:opacity-50 disabled:shadow-none"
            >
              <Plus size={20} /> Adicionar Pedido
            </button>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-7 gap-3">
        {statusTabs.map((tab, idx) => (
          <motion.button
            key={tab.name}
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: idx * 0.05 }}
            onClick={() => {
              setActiveStatusTab(tab.status as any);
              setViewMode('LIST');
            }}
            className={`relative overflow-hidden glass-card p-4 text-left transition-all group ${
              activeStatusTab === tab.status && viewMode === 'LIST' 
                ? 'ring-2 ring-voltim-purple shadow-lg shadow-voltim-purple/10 scale-[1.02] z-10' 
                : 'opacity-70 hover:opacity-100 hover:bg-white/80 dark:bg-slate-900 dark:border-slate-800 dark:hover:bg-slate-800/80'
            }`}
          >
            <div className="flex flex-col h-full justify-between">
              <div>
                <p className="text-[9px] font-black text-slate-500 dark:text-slate-400 uppercase tracking-widest mb-1 group-hover:text-voltim-purple transition-colors">{tab.name}</p>
                <p className="text-[8px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-tighter leading-tight">{tab.subtitle}</p>
              </div>
              <div className="mt-4 flex items-end justify-between">
                <span className="text-2xl font-black text-slate-800 dark:text-slate-100 tracking-tighter">
                  {tab.count}
                </span>
                <div className={`w-6 h-6 rounded-lg flex items-center justify-center ${
                  activeStatusTab === tab.status ? 'bg-voltim-purple text-white' : 'bg-slate-100 dark:bg-slate-800 text-slate-400 dark:text-slate-500'
                }`}>
                  <Package size={12} />
                </div>
              </div>
            </div>
            {activeStatusTab === tab.status && (
              <motion.div 
                layoutId="activeTab"
                className="absolute bottom-0 left-0 right-0 h-1 bg-voltim-purple"
              />
            )}
          </motion.button>
        ))}
      </div>

      <div className="glass-card p-6 dark:bg-slate-900 dark:border-slate-800">
        <div className="flex flex-col md:flex-row items-center justify-between gap-6">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-voltim-purple/10 flex items-center justify-center text-voltim-purple">
              <Filter size={20} />
            </div>
            <div>
              <h3 className="font-black text-slate-800 dark:text-slate-100 uppercase tracking-tight">Filtros Avançados</h3>
              <p className="text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-widest">Refine sua busca por transportadora e data</p>
            </div>
          </div>
          
          <div className="flex flex-wrap items-center gap-4 w-full md:w-auto">
            <div className="flex flex-col gap-1.5">
              <label className="text-[8px] font-black text-slate-400 uppercase tracking-widest ml-1">Filtro de Data</label>
              <div className="flex items-center bg-slate-100 dark:bg-slate-800 p-1 rounded-2xl border border-slate-200 dark:border-slate-700">
                <button 
                  onClick={() => {
                    setDateFilterType('ALL');
                    setDateFilter('');
                  }}
                  className={`px-4 py-2 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all ${dateFilterType === 'ALL' ? 'bg-white dark:bg-slate-700 text-voltim-dark dark:text-slate-100 shadow-sm' : 'text-slate-400 dark:text-slate-500 hover:text-voltim-dark dark:hover:text-slate-300'}`}
                >
                  Todas
                </button>
                <button 
                  onClick={() => {
                    setDateFilterType('TODAY');
                    setDateFilter(getLocalDateString());
                  }}
                  className={`px-4 py-2 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all ${dateFilterType === 'TODAY' ? 'bg-white dark:bg-slate-700 text-voltim-dark dark:text-slate-100 shadow-sm' : 'text-slate-400 dark:text-slate-500 hover:text-voltim-dark dark:hover:text-slate-300'}`}
                >
                  Hoje
                </button>
                <div className="relative flex items-center">
                  <Calendar className={`absolute left-3 pointer-events-none ${dateFilterType === 'CUSTOM' ? 'text-voltim-purple' : 'text-slate-400'}`} size={14} />
                  <input 
                    type="date"
                    value={dateFilter}
                    onChange={(e) => {
                      setDateFilter(e.target.value);
                      setDateFilterType('CUSTOM');
                    }}
                    onClick={() => setDateFilterType('CUSTOM')}
                    className={`pl-9 pr-4 py-2 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all bg-transparent focus:outline-none w-36 ${dateFilterType === 'CUSTOM' ? 'bg-white dark:bg-slate-700 text-voltim-dark dark:text-slate-100 shadow-sm' : 'text-slate-400'}`}
                  />
                </div>
              </div>
            </div>

            <div className="flex flex-col gap-1.5 flex-1 md:w-64">
              <label className="text-[8px] font-black text-slate-400 uppercase tracking-widest ml-1">Transportadora</label>
              <div className="relative">
                <select
                  className="w-full px-4 py-2.5 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl text-xs font-bold focus:outline-none focus:ring-4 focus:ring-voltim-purple/5 transition-all appearance-none pr-10 dark:text-slate-300"
                  value={operationDetailsFilter}
                  onChange={(e) => setOperationDetailsFilter(e.target.value)}
                >
                  <option value="ALL">Todas Transportadoras</option>
                  {uniqueOperationDetails.map(details => (
                    <option key={details} value={details}>{details}</option>
                  ))}
                </select>
                <ChevronDown className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" size={16} />
              </div>
            </div>

            <div className="flex flex-col gap-1.5 flex-1 md:w-80">
              <label className="text-[8px] font-black text-slate-400 uppercase tracking-widest ml-1">Busca Geral</label>
              <div className="relative">
                <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" size={16} />
                <input 
                  type="text" 
                  placeholder="Buscar por cliente ou NF..." 
                  value={listSearchTerm}
                  onChange={(e) => setListSearchTerm(e.target.value)}
                  className="w-full pl-11 pr-6 py-2.5 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl text-xs font-bold focus:outline-none focus:ring-4 focus:ring-voltim-purple/5 transition-all dark:text-slate-300"
                />
              </div>
            </div>

            {(operationDetailsFilter !== 'ALL' || dateFilter !== '' || listSearchTerm !== '') && (
              <div className="flex items-end h-full pt-5">
                <button 
                  onClick={() => {
                    setOperationDetailsFilter('ALL');
                    setDateFilter('');
                    setListSearchTerm('');
                  }}
                  className="px-4 py-2.5 text-[10px] font-black uppercase tracking-widest text-red-500 hover:bg-red-50 dark:hover:bg-red-900/20 rounded-xl transition-all border border-red-100 dark:border-red-900/30"
                >
                  Limpar Filtros
                </button>
              </div>
            )}
          </div>
        </div>
      </div>

      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3 bg-slate-100/50 dark:bg-slate-900/50 p-1.5 rounded-2xl w-fit">
          <button 
            onClick={() => setViewMode('TABLE')}
            className={`px-6 py-2 rounded-xl text-[10px] font-black uppercase tracking-widest flex items-center gap-2 transition-all ${viewMode === 'TABLE' ? 'bg-white dark:bg-slate-800 text-voltim-dark dark:text-white shadow-sm' : 'text-slate-400 dark:text-slate-500 hover:text-voltim-dark dark:hover:text-slate-300'}`}
          >
            <Table size={14} /> Planilha
          </button>
          <button 
            onClick={() => setViewMode('LIST')}
            className={`px-6 py-2 rounded-xl text-[10px] font-black uppercase tracking-widest flex items-center gap-2 transition-all ${viewMode === 'LIST' ? 'bg-white dark:bg-slate-800 text-voltim-dark dark:text-white shadow-sm' : 'text-slate-400 dark:text-slate-500 hover:text-voltim-dark dark:hover:text-slate-300'}`}
          >
            <List size={14} /> Lista
          </button>
          <button 
            onClick={() => setViewMode('KANBAN')}
            className={`px-6 py-2 rounded-xl text-[10px] font-black uppercase tracking-widest flex items-center gap-2 transition-all ${viewMode === 'KANBAN' ? 'bg-white dark:bg-slate-800 text-voltim-dark dark:text-white shadow-sm' : 'text-slate-400 dark:text-slate-500 hover:text-voltim-dark dark:hover:text-slate-300'}`}
          >
            <LayoutGrid size={14} /> Kanban
          </button>
        </div>
        
        <div className="relative">
          <button 
            onClick={() => setShowExportMenu(!showExportMenu)}
            className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 px-6 py-2 rounded-xl text-[10px] font-black uppercase tracking-widest flex items-center gap-2 hover:bg-slate-50 dark:hover:bg-slate-800 transition-all shadow-sm"
          >
            <Download size={14} /> Exportar
          </button>
          
          <AnimatePresence>
            {showExportMenu && (
              <motion.div 
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: 10 }}
                className="absolute right-0 mt-2 w-48 bg-white dark:bg-slate-900 rounded-xl shadow-xl border border-slate-100 dark:border-slate-800 overflow-hidden z-50"
              >
                <button 
                  onClick={exportToExcel}
                  className="w-full text-left px-4 py-3 text-sm font-bold text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 flex items-center gap-2"
                >
                  <Table size={16} className="text-green-600" /> Excel
                </button>
                <button 
                  onClick={exportToPDF}
                  className="w-full text-left px-4 py-3 text-sm font-bold text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 flex items-center gap-2 border-t border-slate-100 dark:border-slate-800"
                >
                  <FileText size={16} className="text-red-500" /> PDF
                </button>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>

      <AnimatePresence mode="wait">
        {viewMode === 'KANBAN' ? (
          <motion.div 
            key="kanban"
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -20 }}
            className="overflow-hidden"
          >
            <KanbanBoard 
              orders={kanbanFilteredOrders} 
              onMoveStatus={handleMoveStatus} 
              onEdit={setSelectedOrderForModal} 
            />
          </motion.div>
        ) : (
          <motion.div 
            key="list-table"
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -20 }}
            className="glass-card overflow-hidden dark:bg-slate-900 dark:border-slate-800"
          >
            <div className="p-6 border-b border-slate-100 dark:border-slate-800 flex flex-col md:flex-row items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-voltim-purple/10 flex items-center justify-center text-voltim-purple">
                  <Clock size={20} />
                </div>
                <div>
                  <h3 className="font-black text-slate-800 dark:text-slate-100 uppercase tracking-tight">
                    {statusTabs.find(t => t.status === activeStatusTab)?.name} 
                  </h3>
                  <p className="text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-widest">
                    {statusTabs.find(t => t.status === activeStatusTab)?.subtitle}
                  </p>
                </div>
              </div>
            </div>
            
            {Object.keys(groupedOrders).length > 0 ? (
              <div className="p-6">
                {viewMode === 'TABLE' ? (
                  <div className="bg-white dark:bg-slate-950 rounded-2xl border border-slate-200 dark:border-slate-800 overflow-hidden shadow-sm">
                    <div className="overflow-x-auto no-scrollbar">
                      <table className="w-full text-left border-collapse min-w-[1000px]">
                        <thead>
                          <tr className="bg-slate-50 dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 text-[9px] text-slate-400 dark:text-slate-500 uppercase tracking-widest font-black">
                            <th className="p-2">Data</th>
                            <th className="p-2">Cliente / Entidade</th>
                            <th className="p-2">Operação</th>
                            <th className="p-2">NF / Fatura</th>
                            <th className="p-2">Volume</th>
                            <th className="p-2">m³</th>
                            <th className="p-2">Transportadora</th>
                            <th className="p-2">Status</th>
                            <th className="p-2 text-center">Ações</th>
                          </tr>
                        </thead>
                        <tbody>
                          {Object.entries(groupedOrders).map(([monthYear, days]) => (
                            <React.Fragment key={monthYear}>
                              <tr className="bg-slate-50/50 dark:bg-slate-800/50">
                                <td colSpan={9} className="px-4 py-2 text-[10px] font-black text-slate-400 dark:text-slate-500 uppercase tracking-widest border-b border-slate-100 dark:border-slate-800">
                                  {monthYear}
                                </td>
                              </tr>
                              {Object.entries(days).map(([day, dayOrders]) => (
                                <React.Fragment key={day}>
                                  {dayOrders.map((item, idx) => (
                                    <motion.tr 
                                      key={item.id}
                                      initial={{ opacity: 0 }}
                                      animate={{ opacity: 1 }}
                                      className="border-b border-slate-50 dark:border-slate-800 hover:bg-slate-50/80 dark:hover:bg-slate-800/80 transition-colors group"
                                    >
                                      <td className="p-2 text-[10px] font-bold text-slate-400 dark:text-slate-500">
                                        {idx === 0 ? (
                                          <div className="flex flex-col">
                                            <span className="text-slate-800 dark:text-slate-200 text-xs">{day}</span>
                                            <span className="text-[7px] uppercase">{monthYear.split(' ')[0].slice(0, 3)}</span>
                                          </div>
                                        ) : ''}
                                      </td>
                                      <td className="p-2">
                                        <div className="flex items-center gap-2">
                                          <span className="text-xs font-bold text-slate-800 dark:text-slate-200">{item.entityName}</span>
                                          {item.isUrgent && (
                                            <span className="bg-orange-500 text-white text-[7px] px-1 py-0.5 rounded font-black uppercase tracking-wider animate-pulse">
                                              Urgente
                                            </span>
                                          )}
                                        </div>
                                      </td>
                                      <td className="p-2">
                                        <span className="text-[9px] font-bold text-slate-500 dark:text-slate-400 uppercase bg-slate-100 dark:bg-slate-800 px-1.5 py-0.5 rounded-lg">
                                          {item.operation}
                                        </span>
                                      </td>
                                      <td className="p-2 text-[10px] font-bold text-slate-600 dark:text-slate-400">
                                        {item.invoice || <span className="text-slate-300 dark:text-slate-600 italic">Pendente</span>}
                                      </td>
                                      <td className="p-2 text-[10px] font-bold text-slate-600 dark:text-slate-400">
                                        {item.volume || '-'}
                                      </td>
                                      <td className="p-2 text-[10px] font-bold text-slate-600 dark:text-slate-400">
                                        {item.cubicMeters ? item.cubicMeters.toFixed(3) : '-'}
                                      </td>
                                      <td className="p-2">
                                        <div className="flex items-center gap-2 text-[10px] font-bold text-slate-500 dark:text-slate-400">
                                          <Truck size={10} className="text-slate-300 dark:text-slate-600" />
                                          {item.carrierName || item.operationDetails || '-'}
                                        </div>
                                      </td>
                                      <td className="p-2">
                                        <div className="flex items-center gap-2">
                                          <div className={`w-1.5 h-1.5 rounded-full ${
                                            item.status === OrderStatus.ENTREGUE ? 'bg-emerald-500' : 
                                            item.status === OrderStatus.ROTEIRO ? 'bg-blue-500' : 'bg-amber-500'
                                          }`} />
                                          <span className="text-[9px] font-black text-slate-600 dark:text-slate-400 uppercase tracking-widest">
                                            {item.status}
                                          </span>
                                        </div>
                                      </td>
                                      <td className="p-2">
                                        <div className="flex items-center justify-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                                          <button 
                                            onClick={() => setShowLabelPreview(item)}
                                            className="p-1.5 text-slate-400 dark:text-slate-500 hover:text-voltim-purple dark:hover:text-purple-400 hover:bg-voltim-purple/10 dark:hover:bg-purple-900/20 rounded-lg transition-all"
                                            title="Imprimir Etiqueta"
                                          >
                                            <Printer size={12} />
                                          </button>
                                          <button 
                                            onClick={() => setSelectedOrderForModal(item)}
                                            className="p-1.5 text-slate-400 dark:text-slate-500 hover:text-voltim-purple dark:hover:text-purple-400 hover:bg-voltim-purple/10 dark:hover:bg-purple-900/20 rounded-lg transition-all"
                                            title="Editar"
                                          >
                                            <Edit2 size={12} />
                                          </button>
                                        </div>
                                      </td>
                                    </motion.tr>
                                  ))}
                                </React.Fragment>
                              ))}
                            </React.Fragment>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                ) : (
                  <div className="space-y-8">
                    {Object.entries(groupedOrders).map(([monthYear, days]) => (
                      <div key={monthYear}>
                        <div className="flex items-center gap-3 mb-6">
                          <div className="w-8 h-8 rounded-lg bg-voltim-purple/10 flex items-center justify-center text-voltim-purple">
                            <Calendar size={16} />
                          </div>
                          <h4 className="font-black text-slate-800 dark:text-slate-200 uppercase tracking-widest text-sm">{monthYear}</h4>
                        </div>
                        
                        <div className="space-y-4">
                          {Object.entries(days).map(([day, dayOrders]) => (
                            <div key={day} className="grid grid-cols-1 gap-3">
                              {dayOrders.map(order => (
                                <motion.div 
                                  key={order.id}
                                  layout
                                  initial={{ opacity: 0, y: 10 }}
                                  animate={{ opacity: 1, y: 0 }}
                                  className={`group relative glass-card p-3 hover:bg-slate-50/50 dark:hover:bg-slate-700/50 transition-all border-l-4 dark:bg-slate-800 dark:border-slate-700 ${
                                    order.isUrgent ? 'border-l-orange-500' : 'border-l-voltim-purple'
                                  }`}
                                >
                                  <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                                    <div className="flex items-center gap-4">
                                      <div className="flex flex-col items-center justify-center w-10 h-10 bg-white dark:bg-slate-900 rounded-lg shadow-sm border border-slate-100 dark:border-slate-700 font-black">
                                        <span className="text-base text-slate-800 dark:text-slate-200 leading-none">{day}</span>
                                        <span className="text-[7px] text-slate-400 dark:text-slate-500 uppercase">{monthYear.split(' ')[0].slice(0, 3)}</span>
                                      </div>
                                      <div>
                                        <div className="flex items-center gap-2">
                                          <h5 className="font-black text-slate-800 dark:text-slate-200 tracking-tight">{order.entityName}</h5>
                                          {order.isUrgent && (
                                            <span className="bg-orange-500 text-white text-[8px] px-1.5 py-0.5 rounded font-black uppercase tracking-wider">
                                              Urgente
                                            </span>
                                          )}
                                        </div>
                                        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 mt-1">
                                          <div className="flex items-center gap-1.5">
                                            <div className="w-1.5 h-1.5 rounded-full bg-voltim-purple" />
                                            <span className="text-[10px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-widest">
                                              {order.operation}
                                            </span>
                                          </div>
                                          <div className="flex items-center gap-1.5">
                                            <FileText size={10} className="text-slate-300 dark:text-slate-600" />
                                            <span className="text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-widest">
                                              NF: {order.invoice || '---'}
                                            </span>
                                          </div>
                                          {order.carrierName && (
                                            <div className="flex items-center gap-1.5">
                                              <Truck size={10} className="text-slate-300 dark:text-slate-600" />
                                              <span className="text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-widest">
                                                {order.carrierName}
                                              </span>
                                            </div>
                                          )}
                                        </div>
                                      </div>
                                    </div>
                                    <div className="flex items-center gap-3 self-end md:self-auto">
                                      <div className="flex items-center gap-1 mr-2">
                                        <div className="flex flex-col items-end">
                                          <span className="text-[10px] font-black text-slate-600 dark:text-slate-400">
                                            {order.volume || 0} VOL
                                          </span>
                                          {order.cubicMeters > 0 && (
                                            <span className="text-[8px] font-bold text-slate-400 dark:text-slate-500">
                                              {order.cubicMeters.toFixed(3)} m³
                                            </span>
                                          )}
                                        </div>
                                        <button 
                                          onClick={() => setManagingCargo(order)}
                                          className="w-8 h-8 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 flex items-center justify-center text-slate-400 dark:text-slate-500 hover:text-voltim-purple hover:border-voltim-purple transition-all shadow-sm"
                                        >
                                          <Package size={14} />
                                        </button>
                                      </div>
                                      <div className="h-8 w-[1px] bg-slate-100 dark:bg-slate-700 mx-1 hidden md:block" />
                                      <div className="flex items-center gap-1">
                                        <button 
                                          onClick={() => setShowLabelPreview(order)}
                                          className="w-9 h-9 flex items-center justify-center bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-400 dark:text-slate-500 hover:text-voltim-purple hover:border-voltim-purple transition-all"
                                        >
                                          <Printer size={16} />
                                        </button>
                                        <button 
                                          onClick={() => setSelectedOrderForModal(order)}
                                          className="w-9 h-9 flex items-center justify-center bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-400 dark:text-slate-500 hover:text-voltim-purple hover:border-voltim-purple transition-all"
                                        >
                                          <Edit2 size={16} />
                                        </button>
                                      </div>

                                      <div className="ml-2">
                                        {activeStatusTab === OrderStatus.VENDAS && (
                                          <button 
                                            onClick={() => handleMoveStatus(order.id, OrderStatus.PRODUCAO).catch(err => {
                                              console.error("Error moving status:", err);
                                              addToast("Erro ao atualizar status do pedido.", "error");
                                            })}
                                            className="bg-blue-500 text-white px-5 py-2 rounded-xl text-[10px] font-black uppercase tracking-widest hover:bg-blue-600 transition-all shadow-lg shadow-blue-500/20 flex items-center gap-2"
                                          >
                                            PRODUÇÃO <ArrowRight size={14} />
                                          </button>
                                        )}
                                        {activeStatusTab === OrderStatus.PRODUCAO && (
                                          <button 
                                            onClick={() => handleMoveStatus(order.id, OrderStatus.EXPEDICAO).catch(err => {
                                              console.error("Error moving status:", err);
                                              addToast("Erro ao atualizar status do pedido.", "error");
                                            })}
                                            className="bg-slate-500 text-white px-5 py-2 rounded-xl text-[10px] font-black uppercase tracking-widest hover:bg-slate-600 transition-all shadow-lg shadow-slate-500/20 flex items-center gap-2"
                                          >
                                            EXPEDIÇÃO <ArrowRight size={14} />
                                          </button>
                                        )}
                                        {activeStatusTab === OrderStatus.EXPEDICAO && (
                                          <button 
                                            onClick={() => handleMoveStatus(order.id, OrderStatus.PRONTO).catch(err => {
                                              console.error("Error moving status:", err);
                                              addToast("Erro ao atualizar status do pedido.", "error");
                                            })}
                                            className="bg-orange-500 text-white px-5 py-2 rounded-xl text-[10px] font-black uppercase tracking-widest hover:bg-orange-600 transition-all shadow-lg shadow-orange-500/20 flex items-center gap-2"
                                          >
                                            PRONTO <ArrowRight size={14} />
                                          </button>
                                        )}
                                        {activeStatusTab === OrderStatus.PRONTO && (
                                          <button 
                                            onClick={() => handleMoveStatus(order.id, OrderStatus.FATURAMENTO).catch(err => {
                                              console.error("Error moving status:", err);
                                              addToast("Erro ao atualizar status do pedido.", "error");
                                            })}
                                            className="bg-slate-800 text-white px-5 py-2 rounded-xl text-[10px] font-black uppercase tracking-widest hover:bg-slate-900 transition-all shadow-lg shadow-slate-900/20 flex items-center gap-2"
                                          >
                                            FATURAMENTO <ArrowRight size={14} />
                                          </button>
                                        )}
                                        {activeStatusTab === OrderStatus.FATURAMENTO && (
                                          <button 
                                            onClick={() => handleMoveStatus(order.id, OrderStatus.ROTEIRO).catch(err => {
                                              console.error("Error moving status:", err);
                                              addToast("Erro ao atualizar status do pedido.", "error");
                                            })}
                                            className="bg-emerald-500 text-white px-5 py-2 rounded-xl text-[10px] font-black uppercase tracking-widest hover:bg-emerald-600 transition-all shadow-lg shadow-emerald-500/20 flex items-center gap-2"
                                          >
                                            ROTEIRO <ArrowRight size={14} />
                                          </button>
                                        )}
                                        {activeStatusTab === OrderStatus.ROTEIRO && (
                                          <button 
                                            onClick={() => handleMoveStatus(order.id, OrderStatus.ENTREGUE).catch(err => {
                                              console.error("Error moving status:", err);
                                              addToast("Erro ao atualizar status do pedido.", "error");
                                            })}
                                            className="bg-emerald-600 text-white px-5 py-2 rounded-xl text-[10px] font-black uppercase tracking-widest hover:bg-emerald-700 transition-all shadow-lg shadow-emerald-600/20 flex items-center gap-2"
                                          >
                                            ENTREGUE <CheckCircle2 size={14} />
                                          </button>
                                        )}
                                      </div>
                                    </div>
                                  </div>
                                </motion.div>
                              ))}
                            </div>
                          ))}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            ) : (
              <motion.div 
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                className="p-32 flex flex-col items-center justify-center text-slate-300 dark:text-slate-600"
              >
                 <div className="w-24 h-24 rounded-full bg-slate-50 dark:bg-slate-900 flex items-center justify-center mb-6">
                   <Package size={48} className="opacity-20" />
                 </div>
                 <p className="text-xs font-black uppercase tracking-widest opacity-40 dark:text-slate-400">Nenhum item nesta etapa</p>
                 <p className="text-[10px] font-bold text-slate-300 dark:text-slate-500 mt-2 uppercase tracking-tighter">Tente mudar o filtro ou buscar outro termo</p>
              </motion.div>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
