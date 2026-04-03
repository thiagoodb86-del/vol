import React, { useState } from 'react';
import { 
  History, 
  Search, 
  Truck, 
  FileText, 
  ChevronDown, 
  Package, 
  Clock,
  LayoutList,
  Table,
  LayoutGrid,
  Download,
  MessageSquare,
  CheckCircle2,
  AlertCircle
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import * as XLSX from 'xlsx';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import { Order, OrderStatus, Carrier, AfterSalesData, Entity } from '../../types';
import { ToastType } from '../Toast';
import { formatDateBR, formatDateTimeBR, getLocalDateString } from '../../utils/dateUtils';
import { CalendarStrip } from '../CalendarStrip';
import { OrderDetailsModal } from '../modals/OrderDetailsModal';
import { RouteRegistrationModal } from '../modals/RouteRegistrationModal';
import { AfterSalesModal } from '../modals/AfterSalesModal';
import { KanbanBoard } from '../KanbanBoard';

interface HistoryViewProps {
  orders: Order[];
  carriers: Carrier[];
  entities: Entity[];
  setOrders: React.Dispatch<React.SetStateAction<Order[]>>;
  syncOrder: (order: Order) => Promise<void>;
  currentUser: string;
  addToast: (message: string, type: ToastType) => void;
}

export function HistoryView({ orders, carriers, entities, setOrders, syncOrder, currentUser, addToast }: HistoryViewProps) {
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('Todos');
  const [expandedOrderId, setExpandedOrderId] = useState<string | null>(null);
  const [selectedOrderForModal, setSelectedOrderForModal] = useState<Order | null>(null);
  const [selectedOrderForRouteRegistration, setSelectedOrderForRouteRegistration] = useState<Order | null>(null);
  const [selectedOrderForAfterSales, setSelectedOrderForAfterSales] = useState<Order | null>(null);
  const [visibleCount, setVisibleCount] = useState(20);
  const [viewMode, setViewMode] = useState<'cards' | 'table' | 'kanban'>('table');
  const [showExportMenu, setShowExportMenu] = useState(false);

  const exportToExcel = () => {
    const dataToExport = filteredHistory.map(order => ({
      'ID': order.id,
      'Data': order.date,
      'Cliente/Entidade': order.entityName,
      'Endereço': order.entityAddress,
      'Operação': order.operation,
      'NF/Fatura': order.invoice,
      'Volume': order.volume,
      'Metragem Cúbica (m³)': order.cubicMeters ? order.cubicMeters.toFixed(3) : '',
      'Status': order.status,
      'Urgente': order.isUrgent ? 'Sim' : 'Não',
      'Observações': order.notes || ''
    }));

    const worksheet = XLSX.utils.json_to_sheet(dataToExport);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, "Histórico");
    XLSX.writeFile(workbook, `Historico_Logistica_${getLocalDateString()}.xlsx`);
    setShowExportMenu(false);
  };

  const exportToPDF = () => {
    const doc = new jsPDF('landscape');
    
    doc.setFontSize(16);
    doc.text('Histórico de Atividade Logística', 14, 15);
    doc.setFontSize(10);
    doc.text(`Gerado em: ${formatDateTimeBR(new Date().toISOString())}`, 14, 22);

    const tableColumn = ["Data", "Cliente", "Operação", "NF", "Volume", "m³", "Status", "Urgente"];
    const tableRows = filteredHistory.map(order => [
      order.date,
      order.entityName,
      order.operation,
      order.invoice,
      order.volume || '-',
      order.cubicMeters ? order.cubicMeters.toFixed(3) : '-',
      order.status,
      order.isUrgent ? 'Sim' : 'Não'
    ]);

    autoTable(doc, {
      head: [tableColumn],
      body: tableRows,
      startY: 30,
      theme: 'grid',
      styles: { fontSize: 8 },
      headStyles: { fillColor: [88, 28, 135] } // voltim-purple
    });

    doc.save(`Historico_Logistica_${getLocalDateString()}.pdf`);
    setShowExportMenu(false);
  };

  const handleMoveStatus = async (orderId: string, nextStatus: OrderStatus) => {
    const order = orders.find(o => o.id === orderId);
    if (!order) return;

    const newHistory = [...(order.history || []), { status: nextStatus, timestamp: new Date().toISOString(), user: currentUser || 'admin' }];
    const updatedOrder = { ...order, status: nextStatus, history: newHistory };
    
    setOrders(prev => prev.map(o => o.id === orderId ? updatedOrder : o));
    try {
      await syncOrder(updatedOrder);
    } catch (error) {
      console.error("Error moving order status in history:", error);
      addToast("Erro ao atualizar status do pedido.", "error");
    }
  };

  const handleSaveAfterSales = async (orderId: string, afterSales: AfterSalesData) => {
    const order = orders.find(o => o.id === orderId);
    if (!order) return;

    const updatedOrder = { 
      ...order, 
      afterSales,
      deliveryForecast: afterSales.arrivalDateForecast, // Keep in sync
      deliveryDate: afterSales.actualDeliveryDate // Keep in sync
    };
    setOrders(prev => prev.map(o => o.id === orderId ? updatedOrder : o));
    try {
      await syncOrder(updatedOrder);
      addToast("Pós-venda atualizado com sucesso!", "success");
    } catch (error) {
      console.error("Error saving after sales in history:", error);
      addToast("Erro ao salvar informações de pós-venda.", "error");
    }
  };

  const filteredHistory = orders.filter(o => {
    const matchesSearch = o.entityName.toLowerCase().includes(searchTerm.toLowerCase()) ||
                          o.invoice.toLowerCase().includes(searchTerm.toLowerCase()) ||
                          o.id.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesStatus = statusFilter === 'Todos' || o.status === statusFilter;
    return matchesSearch && matchesStatus;
  }).sort((a, b) => {
    const [aYear, aMonth, aDay] = a.date.split('-');
    const [bYear, bMonth, bDay] = b.date.split('-');
    const dateA = new Date(Number(aYear), Number(aMonth) - 1, Number(aDay)).getTime();
    const dateB = new Date(Number(bYear), Number(bMonth) - 1, Number(bDay)).getTime();
    return dateB - dateA;
  });

  // Group by Month -> Day
  const groupedOrders = filteredHistory.slice(0, visibleCount).reduce((acc, order) => {
    // Parse YYYY-MM-DD manually to avoid UTC timezone shift
    const [year, month, dayStr] = order.date.split('-');
    const date = new Date(Number(year), Number(month) - 1, Number(dayStr));
    
    const monthYear = date.toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' });
    const day = formatDateBR(order.date).split('/').slice(0, 2).join('/');

    if (!acc[monthYear]) acc[monthYear] = {};
    if (!acc[monthYear][day]) acc[monthYear][day] = [];
    
    acc[monthYear][day].push(order);
    return acc;
  }, {} as Record<string, Record<string, Order[]>>);

  return (
    <div className="glass-card p-8 dark:bg-slate-800 dark:border-slate-700">
      <CalendarStrip />
      <div className="flex items-center justify-between mb-8">
        <div className="flex items-center gap-4">
          <div className="p-3 bg-blue-50 dark:bg-blue-900/30 text-blue-500 dark:text-blue-400 rounded-xl">
            <History size={24} />
          </div>
          <h3 className="font-bold text-xl text-slate-800 dark:text-slate-100">Registo Histórico de Atividade Logística</h3>
        </div>
        
        <div className="flex items-center gap-4">
          <div className="relative">
            <button 
              onClick={() => setShowExportMenu(!showExportMenu)}
              className="flex items-center gap-2 bg-voltim-purple text-white px-4 py-2.5 rounded-xl text-xs font-bold shadow-lg shadow-voltim-purple/20 hover:bg-voltim-dark transition-colors"
            >
              <Download size={16} /> Exportar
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
                    <Table size={16} className="text-green-600" /> Exportar para Excel
                  </button>
                  <button 
                    onClick={exportToPDF}
                    className="w-full text-left px-4 py-3 text-sm font-bold text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 flex items-center gap-2 border-t border-slate-100 dark:border-slate-800"
                  >
                    <FileText size={16} className="text-red-500" /> Exportar para PDF
                  </button>
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          <div className="flex bg-slate-100 dark:bg-slate-900 p-1 rounded-xl">
            <button
              onClick={() => setViewMode('table')}
              className={`flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-bold transition-all ${viewMode === 'table' ? 'bg-white dark:bg-slate-800 text-voltim-purple dark:text-voltim-accent shadow-sm' : 'text-slate-400 hover:text-slate-600 dark:hover:text-slate-300'}`}
            >
              <Table size={16} /> Planilha
            </button>
            <button
              onClick={() => setViewMode('cards')}
              className={`flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-bold transition-all ${viewMode === 'cards' ? 'bg-white dark:bg-slate-800 text-voltim-purple dark:text-voltim-accent shadow-sm' : 'text-slate-400 hover:text-slate-600 dark:hover:text-slate-300'}`}
            >
              <LayoutList size={16} /> Cartões
            </button>
            <button
              onClick={() => setViewMode('kanban')}
              className={`flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-bold transition-all ${viewMode === 'kanban' ? 'bg-white dark:bg-slate-800 text-voltim-purple dark:text-voltim-accent shadow-sm' : 'text-slate-400 hover:text-slate-600 dark:hover:text-slate-300'}`}
            >
              <LayoutGrid size={16} /> Kanban
            </button>
          </div>
        </div>
      </div>
      <div className="flex flex-col md:flex-row gap-4 mb-8">
        <div className="relative flex-1">
          <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" size={20} />
          <input 
            type="text" 
            placeholder="Faça uma busca por cliente, NF ou ID..." 
            className="w-full pl-12 pr-4 py-3 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl focus:outline-none focus:ring-2 focus:ring-voltim-accent/20 transition-all dark:text-slate-100"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
          />
        </div>
        <select 
          className="px-6 py-3 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl font-bold text-slate-600 dark:text-slate-300 focus:outline-none focus:ring-2 focus:ring-voltim-accent/20"
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
        >
          <option value="Todos">Todos os Status</option>
          {Object.values(OrderStatus).map(status => (
            <option key={status} value={status}>{status}</option>
          ))}
        </select>
      </div>
      
      {Object.keys(groupedOrders).length > 0 ? (
        <div className="space-y-12">
          {viewMode === 'kanban' ? (
            <KanbanBoard 
              orders={filteredHistory} 
              onMoveStatus={handleMoveStatus} 
              onEdit={setSelectedOrderForModal} 
            />
          ) : viewMode === 'table' ? (
            <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 overflow-hidden shadow-sm">
              <div className="overflow-x-auto no-scrollbar">
                <table className="w-full text-left border-collapse min-w-[800px]">
                  <thead>
                    <tr className="bg-slate-50 dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 text-[10px] text-slate-400 dark:text-slate-500 uppercase tracking-widest">
                      <th className="p-4 font-black">Data</th>
                      <th className="p-4 font-black">Cliente / Entidade</th>
                      <th className="p-4 font-black">Operação</th>
                      <th className="p-4 font-black">NF / Fatura</th>
                      <th className="p-4 font-black">Volume</th>
                      <th className="p-4 font-black">m³</th>
                      <th className="p-4 font-black">Transportadora</th>
                      <th className="p-4 font-black">Status</th>
                      <th className="p-4 font-black text-center">Ações</th>
                    </tr>
                  </thead>
                  <tbody>
                    {Object.entries(groupedOrders).map(([monthYear, days]) => (
                      <React.Fragment key={monthYear}>
                        <tr className="bg-slate-100/50 dark:bg-slate-800/50 border-b border-slate-200 dark:border-slate-800">
                          <td colSpan={9} className="p-4 font-black text-slate-800 dark:text-slate-100 capitalize text-sm">
                            {monthYear}
                          </td>
                        </tr>
                        {Object.entries(days).map(([day, dayOrders]) => (
                          <React.Fragment key={day}>
                            {dayOrders.map((item, idx) => (
                              <tr key={item.id} className={`border-b border-slate-100 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors ${idx === dayOrders.length - 1 ? 'border-b-2 border-b-slate-200 dark:border-b-slate-800' : ''}`}>
                                <td className="p-4 text-xs font-bold text-slate-500 dark:text-slate-400 whitespace-nowrap">
                                  {idx === 0 ? day : ''}
                                </td>
                                <td className="p-4 text-sm font-bold text-slate-800 dark:text-slate-100">
                                  {item.entityName}
                                </td>
                                <td className="p-4 text-xs font-bold text-slate-500 dark:text-slate-400 uppercase">
                                  {item.operation}
                                </td>
                                <td className="p-4 text-xs font-bold text-slate-500 dark:text-slate-400">
                                  {item.invoice || 'S/N'}
                                </td>
                                <td className="p-4 text-xs font-bold text-slate-500 dark:text-slate-400">
                                  {item.volume || '-'}
                                </td>
                                <td className="p-4 text-xs font-bold text-slate-500 dark:text-slate-400">
                                  {item.cubicMeters ? item.cubicMeters.toFixed(3) : '-'}
                                </td>
                                <td className="p-4 text-xs font-bold text-slate-500 dark:text-slate-400">
                                  {item.carrierName || '-'}
                                </td>
                                <td className="p-4">
                                  <span className={`px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-widest border whitespace-nowrap ${item.status === OrderStatus.ENTREGUE ? 'bg-emerald-50 dark:bg-emerald-900/20 text-emerald-600 dark:text-emerald-400 border-emerald-100 dark:border-emerald-900/30' : item.status === OrderStatus.NAO_ENTREGUE ? 'bg-red-50 dark:bg-red-900/20 text-red-600 dark:text-red-400 border-red-100 dark:border-red-900/30' : 'bg-blue-50 dark:bg-blue-900/20 text-blue-600 dark:text-blue-400 border-blue-100 dark:border-blue-900/30'}`}>
                                    {item.status}
                                  </span>
                                </td>
                                <td className="p-4 text-center">
                                  <div className="flex items-center justify-center gap-2">
                                    <button 
                                      onClick={() => setSelectedOrderForModal(item)}
                                      className="p-2 text-voltim-purple dark:text-voltim-accent hover:bg-voltim-purple/10 dark:hover:bg-voltim-accent/10 rounded-lg transition-colors"
                                      title="Ver Detalhes"
                                    >
                                      <FileText size={16} />
                                    </button>
                                    <button 
                                      onClick={() => setSelectedOrderForAfterSales(item)}
                                      className={`p-2 rounded-lg transition-colors ${item.afterSales ? 'text-emerald-500 hover:bg-emerald-50 dark:hover:bg-emerald-900/20' : 'text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'}`}
                                      title="Pós-Venda"
                                    >
                                      <MessageSquare size={16} />
                                    </button>
                                    <button 
                                      onClick={() => setSelectedOrderForRouteRegistration(item)}
                                      className="p-2 text-slate-400 hover:text-indigo-600 dark:hover:text-indigo-400 hover:bg-indigo-50 dark:hover:bg-indigo-900/30 rounded-lg transition-colors"
                                      title="Adicionar Registro de Roteiro"
                                    >
                                      <Truck size={16} />
                                    </button>
                                  </div>
                                </td>
                              </tr>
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
            Object.entries(groupedOrders).map(([monthYear, days]) => (
              <div key={monthYear} className="space-y-6">
                <h2 className="text-2xl font-black text-slate-800 dark:text-slate-100 capitalize border-b border-slate-200 dark:border-slate-800 pb-2">{monthYear}</h2>
                
                <div className="space-y-8 pl-4 border-l-2 border-slate-100 dark:border-slate-800">
                  {Object.entries(days).map(([day, dayOrders]) => (
                    <div key={day} className="space-y-4 relative">
                      <div className="absolute -left-[23px] top-1 w-3 h-3 bg-voltim-purple rounded-full ring-4 ring-white dark:ring-slate-800" />
                      <h3 className="text-sm font-bold text-slate-500 dark:text-slate-400 uppercase tracking-widest">{day}</h3>
                      
                      <div className="space-y-4">
                        {dayOrders.map(item => (
                          <div key={item.id} className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 overflow-hidden hover:shadow-lg dark:hover:shadow-voltim-dark/10 transition-all">
                            {/* Accordion Header */}
                            <div 
                              onClick={() => setExpandedOrderId(expandedOrderId === item.id ? null : item.id)}
                              className="p-5 flex items-center justify-between cursor-pointer group"
                            >
                              <div className="flex items-center gap-4">
                                <div className="w-10 h-10 bg-slate-50 dark:bg-slate-800 rounded-xl flex items-center justify-center text-slate-400 group-hover:text-voltim-purple dark:group-hover:text-voltim-accent transition-colors">
                                  <Truck size={20} />
                                </div>
                                <div>
                                  <h4 className="font-bold text-slate-800 dark:text-slate-100">{item.entityName}</h4>
                                  <p className="text-[10px] text-slate-400 font-black uppercase tracking-widest mt-0.5">{item.operation}</p>
                                </div>
                              </div>
                              
                              <div className="flex items-center gap-6">
                                <div className="hidden md:flex items-center gap-4">
                                  <div className="flex items-center gap-2">
                                    <FileText size={14} className="text-slate-300 dark:text-slate-600" />
                                    <span className="text-[10px] font-black text-slate-500 dark:text-slate-400 bg-slate-100 dark:bg-slate-800 px-3 py-1 rounded-full">{item.invoice || 'S/N'}</span>
                                  </div>
                                </div>
                                
                                <span className={`px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-widest border ${item.status === OrderStatus.ENTREGUE ? 'bg-emerald-50 dark:bg-emerald-900/20 text-emerald-600 dark:text-emerald-400 border-emerald-100 dark:border-emerald-900/30' : item.status === OrderStatus.NAO_ENTREGUE ? 'bg-red-50 dark:bg-red-900/20 text-red-600 dark:text-red-400 border-red-100 dark:border-red-900/30' : 'bg-blue-50 dark:bg-blue-900/20 text-blue-600 dark:text-blue-400 border-blue-100 dark:border-blue-900/30'}`}>
                                  {item.status}
                                </span>

                                <div className={`text-slate-400 transition-transform duration-300 ${expandedOrderId === item.id ? 'rotate-180' : ''}`}>
                                  <ChevronDown size={20} />
                                </div>
                              </div>
                            </div>

                            {/* Accordion Content */}
                            <AnimatePresence>
                              {expandedOrderId === item.id && (
                                <motion.div
                                  initial={{ height: 0, opacity: 0 }}
                                  animate={{ height: 'auto', opacity: 1 }}
                                  exit={{ height: 0, opacity: 0 }}
                                  className="overflow-hidden border-t border-slate-100 dark:border-slate-800 bg-slate-50/30 dark:bg-slate-900/50"
                                >
                                  <div className="p-6 space-y-6">
                                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                                      <div className="space-y-4">
                                        <h5 className="text-[9px] font-black text-slate-400 dark:text-slate-500 uppercase tracking-widest flex items-center gap-1.5">
                                          <Package size={12} /> Detalhes do Pedido
                                        </h5>
                                        <div className="bg-white dark:bg-slate-800 p-4 rounded-xl border border-slate-200 dark:border-slate-700 shadow-sm space-y-3">
                                          <div className="flex justify-between text-xs">
                                            <span className="text-slate-400 dark:text-slate-500 font-bold uppercase tracking-wider">ID Registo:</span>
                                            <span className="text-slate-800 dark:text-slate-100 font-black">{item.regNumber || item.id.slice(0, 8)}</span>
                                          </div>
                                          <div className="flex justify-between text-xs">
                                            <span className="text-slate-400 dark:text-slate-500 font-bold uppercase tracking-wider">Faturação:</span>
                                            <span className="text-voltim-purple dark:text-voltim-accent font-black">{item.invoice || 'S/N'}</span>
                                          </div>
                                          <div className="flex justify-between text-xs">
                                            <span className="text-slate-400 dark:text-slate-500 font-bold uppercase tracking-wider">Volume:</span>
                                            <span className="text-slate-800 dark:text-slate-100 font-black">{item.volume || 0} vol</span>
                                          </div>
                                          {item.cubicMeters && item.cubicMeters > 0 && (
                                            <div className="flex justify-between text-xs">
                                              <span className="text-slate-400 dark:text-slate-500 font-bold uppercase tracking-wider">Metragem:</span>
                                              <span className="text-slate-800 dark:text-slate-100 font-black">{item.cubicMeters.toFixed(3)} m³</span>
                                            </div>
                                          )}
                                        </div>
                                      </div>

                                      <div className="space-y-4">
                                        <h5 className="text-[9px] font-black text-slate-400 dark:text-slate-500 uppercase tracking-widest flex items-center gap-1.5">
                                          <Truck size={12} /> Logística e Entrega
                                        </h5>
                                        <div className="bg-white dark:bg-slate-800 p-4 rounded-xl border border-slate-200 dark:border-slate-700 shadow-sm space-y-3">
                                          <div className="flex justify-between text-xs">
                                            <span className="text-slate-400 dark:text-slate-500 font-bold uppercase tracking-wider">Frete:</span>
                                            <span className="text-slate-800 dark:text-slate-100 font-black uppercase">{item.freight}</span>
                                          </div>
                                          {item.deliveryDate && (
                                            <div className="flex justify-between text-xs">
                                              <span className="text-slate-400 dark:text-slate-500 font-bold uppercase tracking-wider">Data Entrega:</span>
                                              <span className="text-slate-800 dark:text-slate-100 font-black">{formatDateBR(item.deliveryDate)}</span>
                                            </div>
                                          )}
                                          <div className="pt-2 flex gap-2">
                                            <button 
                                              onClick={() => setSelectedOrderForModal(item)}
                                              className="flex-1 py-2 bg-slate-50 dark:bg-slate-900 text-voltim-purple dark:text-voltim-accent border border-indigo-100 dark:border-slate-700 rounded-lg text-[10px] font-black uppercase tracking-widest hover:bg-voltim-purple dark:hover:bg-voltim-accent hover:text-white transition-all"
                                            >
                                              Ver Modal Completo
                                            </button>
                                            <button 
                                              onClick={() => setSelectedOrderForAfterSales(item)}
                                              className={`flex-1 py-2 border rounded-lg text-[10px] font-black uppercase tracking-widest transition-all ${item.afterSales ? 'bg-emerald-50 dark:bg-emerald-900/20 text-emerald-600 dark:text-emerald-400 border-emerald-100 dark:border-emerald-900/30' : 'bg-slate-50 dark:bg-slate-900 text-slate-500 dark:text-slate-400 border-slate-100 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800'}`}
                                            >
                                              Pós-Venda
                                            </button>
                                          </div>
                                        </div>
                                      </div>
                                    </div>

                                    {item.afterSales && (
                                      <div className="bg-white dark:bg-slate-800 p-4 rounded-xl border border-indigo-100 dark:border-slate-700 shadow-sm space-y-3">
                                        <div className="flex items-center gap-2 text-voltim-purple dark:text-voltim-accent mb-1">
                                          <MessageSquare size={14} />
                                          <span className="font-black text-[9px] uppercase tracking-widest">Informações de Pós-Venda</span>
                                        </div>
                                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                          <div className="space-y-2">
                                            <div className="flex justify-between text-[10px]">
                                              <span className="text-slate-400 dark:text-slate-500 font-bold uppercase tracking-wider">Previsão Chegada:</span>
                                              <span className="text-slate-800 dark:text-slate-100 font-black">{item.afterSales.arrivalDateForecast ? formatDateBR(item.afterSales.arrivalDateForecast) : 'Não informada'}</span>
                                            </div>
                                            <div className="flex justify-between text-[10px]">
                                              <span className="text-slate-400 dark:text-slate-500 font-bold uppercase tracking-wider">Data Entregue:</span>
                                              <span className="text-slate-800 dark:text-slate-100 font-black">{item.afterSales.actualDeliveryDate ? formatDateBR(item.afterSales.actualDeliveryDate) : 'Não informada'}</span>
                                            </div>
                                            <div className="flex justify-between text-[10px]">
                                              <span className="text-slate-400 dark:text-slate-500 font-bold uppercase tracking-wider">Entrega Transportadora:</span>
                                              <span className={`font-black uppercase tracking-widest flex items-center gap-1 ${item.afterSales.carrierDeliveryConfirmed === true ? 'text-emerald-500' : item.afterSales.carrierDeliveryConfirmed === false ? 'text-red-500' : 'text-slate-400'}`}>
                                                {item.afterSales.carrierDeliveryConfirmed === true ? <><CheckCircle2 size={10} /> Correta</> : item.afterSales.carrierDeliveryConfirmed === false ? <><AlertCircle size={10} /> Incorreta</> : 'Não verificado'}
                                              </span>
                                            </div>
                                          </div>
                                          {item.afterSales.notes && (
                                            <div className="p-2 bg-slate-50 dark:bg-slate-900/50 rounded-lg border border-slate-100 dark:border-slate-700">
                                              <p className="text-[10px] text-slate-500 dark:text-slate-400 italic">"{item.afterSales.notes}"</p>
                                            </div>
                                          )}
                                        </div>
                                      </div>
                                    )}

                                    {item.deliveryProof && (
                                      <div className="bg-white dark:bg-slate-800 p-4 rounded-xl border border-voltim-green/20 dark:border-green-900/20 shadow-sm">
                                        <div className="flex items-center gap-2 text-voltim-green dark:text-voltim-green mb-3">
                                          <FileText size={14} />
                                          <span className="font-black text-[9px] uppercase tracking-widest">Comprovativo de Entrega</span>
                                        </div>
                                        <div className="grid grid-cols-2 gap-4">
                                          <div className="space-y-2">
                                            <p className="text-[10px] text-slate-500 dark:text-slate-400"><span className="font-bold uppercase tracking-wider text-[8px]">Responsável:</span> {item.deliveryProof.responsible}</p>
                                            {item.deliveryProof.signature ? <img src={item.deliveryProof.signature} className="h-12 object-contain bg-slate-50 dark:bg-slate-900 rounded-lg p-1" referrerPolicy="no-referrer" /> : null}
                                          </div>
                                          {item.deliveryProof.photo ? <img src={item.deliveryProof.photo} className="h-20 w-full object-cover rounded-lg" referrerPolicy="no-referrer" /> : null}
                                        </div>
                                      </div>
                                    )}

                                    {item.routingHistory && item.routingHistory.length > 0 && (
                                      <div className="space-y-3">
                                        <h5 className="text-[9px] font-black text-slate-400 dark:text-slate-500 uppercase tracking-widest flex items-center gap-1.5">
                                          <Truck size={12} /> Histórico de Roteirização
                                        </h5>
                                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                          {item.routingHistory.map((route, idx) => (
                                            <div key={idx} className="bg-white dark:bg-slate-800 border border-slate-100 dark:border-slate-700 rounded-xl p-4 shadow-sm space-y-2">
                                              <div className="flex justify-between items-center border-b border-slate-50 dark:border-slate-700 pb-2">
                                                <span className="text-[10px] font-black text-voltim-purple dark:text-voltim-accent uppercase tracking-widest">{formatDateBR(route.date)}</span>
                                                <span className="text-[10px] font-bold text-slate-400 dark:text-slate-500">{route.vehicleType} {route.plate && `(${route.plate})`}</span>
                                              </div>
                                              <div className="flex justify-between text-xs">
                                                <span className="text-slate-400 dark:text-slate-500 font-bold uppercase tracking-wider">Motorista:</span>
                                                <span className="text-slate-800 dark:text-slate-100 font-black">{route.driver}</span>
                                              </div>
                                              <div className="flex justify-between text-xs">
                                                <span className="text-slate-400 dark:text-slate-500 font-bold uppercase tracking-wider">Início:</span>
                                                <span className="text-slate-800 dark:text-slate-100 font-black">{route.departureTime || '--:--'}</span>
                                              </div>
                                              <div className="flex justify-between text-xs">
                                                <span className="text-slate-400 dark:text-slate-500 font-bold uppercase tracking-wider">Fim:</span>
                                                <span className="text-slate-800 dark:text-slate-100 font-black">{route.arrivalTime || '--:--'}</span>
                                              </div>
                                              {(route.departureKm || route.arrivalKm) && (
                                                <div className="flex justify-between text-xs pt-1 border-t border-slate-50 dark:border-slate-700 mt-1">
                                                  <span className="text-slate-400 dark:text-slate-500 font-bold uppercase tracking-wider">KM:</span>
                                                  <span className="text-slate-800 dark:text-slate-100 font-black">{route.departureKm || '0'} → {route.arrivalKm || '0'}</span>
                                                </div>
                                              )}
                                            </div>
                                          ))}
                                        </div>
                                      </div>
                                    )}
                                    
                                    <div className="pt-2">
                                      <button 
                                        onClick={() => setSelectedOrderForRouteRegistration(item)}
                                        className="w-full py-2 bg-slate-50 dark:bg-slate-900 text-slate-600 dark:text-slate-400 border border-slate-200 dark:border-slate-700 rounded-lg text-[10px] font-black uppercase tracking-widest hover:bg-slate-100 dark:hover:bg-slate-800 transition-all flex items-center justify-center gap-2"
                                      >
                                        <Truck size={14} /> Adicionar Registro de Roteiro
                                      </button>
                                    </div>

                                    {item.history && item.history.length > 0 && (
                                      <div className="space-y-3">
                                        <h5 className="text-[9px] font-black text-slate-400 dark:text-slate-500 uppercase tracking-widest flex items-center gap-1.5">
                                          <Clock size={12} /> Rastreabilidade
                                        </h5>
                                        <div className="flex flex-wrap gap-2">
                                          {item.history.map((h, idx) => (
                                            <div key={idx} className="bg-white dark:bg-slate-800 border border-slate-100 dark:border-slate-700 rounded-lg p-2 flex flex-col items-center min-w-[80px]">
                                              <span className="text-[8px] font-black text-indigo-600 dark:text-indigo-400 uppercase tracking-widest">{h.status}</span>
                                              <span className="text-[8px] text-slate-400 dark:text-slate-500">{formatDateBR(h.timestamp).split('/').slice(0, 2).join('/')}</span>
                                            </div>
                                          ))}
                                        </div>
                                      </div>
                                    )}
                                  </div>
                                </motion.div>
                              )}
                            </AnimatePresence>
                          </div>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            ))
          )}
          
          {filteredHistory.length > visibleCount && (
            <div className="pt-12 flex justify-center">
              <button 
                onClick={() => setVisibleCount(prev => prev + 20)}
                className="px-12 py-4 bg-slate-100 dark:bg-slate-900 text-slate-600 dark:text-slate-400 rounded-2xl font-black text-xs uppercase tracking-widest hover:bg-voltim-purple dark:hover:bg-voltim-accent hover:text-white transition-all shadow-xl shadow-slate-200/50 dark:shadow-none"
              >
                Carregar Mais Registos
              </button>
            </div>
          )}
        </div>
      ) : (
        <div className="flex flex-col items-center justify-center py-24 text-slate-300 dark:text-slate-600">
          <div className="w-24 h-24 bg-slate-50 dark:bg-slate-900 rounded-2xl flex items-center justify-center mb-6">
            <Package size={48} className="opacity-20" />
          </div>
          <p className="font-medium">Nenhum registo encontrado para esta busca.</p>
        </div>
      )}

      {selectedOrderForModal && (
        <OrderDetailsModal 
          order={selectedOrderForModal} 
          carriers={carriers}
          onClose={() => setSelectedOrderForModal(null)} 
          onUpdate={async (updated) => {
            setOrders(orders.map(o => o.id === updated.id ? updated : o));
            try {
              await syncOrder(updated);
              addToast("Pedido atualizado com sucesso!", "success");
            } catch (error) {
              console.error("Error syncing order in history details:", error);
              addToast("Erro ao atualizar pedido.", "error");
            }
          }}
          currentUser={currentUser}
          addToast={addToast}
        />
      )}
      
      {selectedOrderForAfterSales && (
        <AfterSalesModal 
          order={selectedOrderForAfterSales}
          onClose={() => setSelectedOrderForAfterSales(null)}
          onSave={handleSaveAfterSales}
          currentUser={currentUser}
          entityPhone={entities.find(e => e.id === selectedOrderForAfterSales.entityId)?.phone}
          addToast={addToast}
        />
      )}

      {selectedOrderForRouteRegistration && (
        <RouteRegistrationModal 
          order={selectedOrderForRouteRegistration} 
          onClose={() => setSelectedOrderForRouteRegistration(null)} 
          onSave={async (routeConfig) => {
            const updatedOrder = { 
              ...selectedOrderForRouteRegistration, 
              routingHistory: [...(selectedOrderForRouteRegistration.routingHistory || []), routeConfig]
            };
            setOrders(orders.map(o => o.id === updatedOrder.id ? updatedOrder : o));
            try {
              await syncOrder(updatedOrder);
              addToast("Roteiro registado com sucesso!", "success");
            } catch (error) {
              console.error("Error syncing order in history route registration:", error);
              addToast("Erro ao registar roteiro.", "error");
            }
            setSelectedOrderForRouteRegistration(null);
          }}
          addToast={addToast}
        />
      )}
    </div>
  );
}
