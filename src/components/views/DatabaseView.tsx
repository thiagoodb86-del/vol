import React, { useState } from 'react';
import { 
  Database, 
  Upload, 
  Download, 
  Trash2, 
  FileText, 
  Search, 
  User, 
  MapPin, 
  Edit2, 
  Package, 
  Calendar, 
  ChevronDown, 
  Truck, 
  Clock, 
  X, 
  Info,
  Table,
  List,
  Layout
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import * as XLSX from 'xlsx';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import { Entity, Order, OrderStatus, CARGO_ITEMS, Carrier } from '../../types';
import { KanbanBoard } from '../KanbanBoard';
import { ToastType } from '../Toast';
import { formatCep, fetchAddressByCep, generateId } from '../../utils/helpers';
import { formatDateBR, formatDateTimeBR, getLocalDateString } from '../../utils/dateUtils';
import { OrderDetailsModal } from '../modals/OrderDetailsModal';
import { ConfirmationModal } from '../modals/ConfirmationModal';
import { Pagination } from '../Pagination';

interface DatabaseViewProps {
  entities: Entity[];
  setEntities: React.Dispatch<React.SetStateAction<Entity[]>>;
  orders: Order[];
  setOrders: React.Dispatch<React.SetStateAction<Order[]>>;
  carriers: Carrier[];
  setCarriers: React.Dispatch<React.SetStateAction<Carrier[]>>;
  syncCarrier: (carrier: Carrier) => Promise<void>;
  deleteCarrier: (id: string) => Promise<void>;
  syncOrder: (order: Order) => Promise<void>;
  deleteOrder: (id: string) => Promise<void>;
  syncEntity: (entity: Entity) => Promise<void>;
  deleteEntity: (id: string) => Promise<void>;
  currentUser: string;
  addToast: (message: string, type: ToastType) => void;
}

export function DatabaseView({ 
  entities, 
  setEntities, 
  orders, 
  setOrders, 
  carriers,
  setCarriers,
  syncCarrier,
  deleteCarrier,
  syncOrder, 
  deleteOrder, 
  syncEntity, 
  deleteEntity, 
  currentUser, 
  addToast 
}: DatabaseViewProps) {
  const [dbTab, setDbTab] = useState(1);
  const [entitySearch, setEntitySearch] = useState('');
  const [orderSearch, setOrderSearch] = useState('');
  const [carrierSearch, setCarrierSearch] = useState('');
  const [entityPage, setEntityPage] = useState(1);
  const [orderPage, setOrderPage] = useState(1);
  const [carrierPage, setCarrierPage] = useState(1);
  const [orderViewMode, setOrderViewMode] = useState<'LIST' | 'TABLE' | 'KANBAN'>('TABLE');
  const itemsPerPage = 10;

  const [selectedOrderForModal, setSelectedOrderForModal] = useState<Order | null>(null);
  const [expandedOrderId, setExpandedOrderId] = useState<string | null>(null);

  const [editingEntity, setEditingEntity] = useState<Entity | null>(null);
  const [entityForm, setEntityForm] = useState({
    name: '',
    nif: '',
    phone: '',
    address: '',
    cep: '',
    source: 'Cliente' as 'Cliente' | 'Fornecedor',
    brand: 'VOLTIM' as 'VOLTIM' | 'RISSO' | 'NPJ EXPRESS'
  });

  const [editingCarrier, setEditingCarrier] = useState<Carrier | null>(null);
  const [carrierForm, setCarrierForm] = useState({
    name: '',
    phone: '',
    address: '',
    cep: ''
  });

  const [isLoadingCep, setIsLoadingCep] = useState(false);
  const [isLoadingCarrierCep, setIsLoadingCarrierCep] = useState(false);
  const [showBulkImport, setShowBulkImport] = useState(false);
  const [bulkText, setBulkText] = useState('');
  const [confirmModal, setConfirmModal] = useState<{
    isOpen: boolean;
    title: string;
    message: string;
    onConfirm: () => void;
  }>({ isOpen: false, title: '', message: '', onConfirm: () => {} });

  const handleCepChange = async (value: string) => {
    const newCep = formatCep(value);
    setEntityForm(prev => ({ ...prev, cep: newCep }));
    
    if (newCep.replace(/\D/g, '').length === 8) {
      setIsLoadingCep(true);
      try {
        const result = await fetchAddressByCep(newCep);
        if (result) {
          setEntityForm(prev => ({ ...prev, address: result.address, cep: newCep }));
          addToast('Endereço encontrado e preenchido!', 'success');
        } else {
          addToast('CEP não encontrado.', 'warning');
        }
      } catch (error) {
        console.error("Error fetching address by CEP:", error);
        addToast('Erro ao buscar CEP. Verifique sua conexão.', 'error');
      } finally {
        setIsLoadingCep(false);
      }
    }
  };

  const handleCarrierCepChange = async (value: string) => {
    const newCep = formatCep(value);
    setCarrierForm(prev => ({ ...prev, cep: newCep }));
    
    if (newCep.replace(/\D/g, '').length === 8) {
      setIsLoadingCarrierCep(true);
      try {
        const result = await fetchAddressByCep(newCep);
        if (result) {
          setCarrierForm(prev => ({ ...prev, address: result.address, cep: newCep }));
          addToast('Endereço encontrado e preenchido!', 'success');
        } else {
          addToast('CEP não encontrado.', 'warning');
        }
      } catch (error) {
        console.error("Error fetching carrier address by CEP:", error);
        addToast('Erro ao buscar CEP. Verifique sua conexão.', 'error');
      } finally {
        setIsLoadingCarrierCep(false);
      }
    }
  };

  const formatNIF = (value: string) => {
    const numbers = value.replace(/\D/g, '');
    if (numbers.length <= 9) {
      return numbers;
    } else if (numbers.length <= 11) {
      return numbers.replace(/(\d{3})(\d{3})(\d{3})(\d{0,2})/, '$1.$2.$3-$4').replace(/-$/, '');
    } else {
      return numbers.slice(0, 14).replace(/(\d{2})(\d{3})(\d{3})(\d{4})(\d{0,2})/, '$1.$2.$3/$4-$5').replace(/[/-]$/, '');
    }
  };

  const formatPhone = (value: string) => {
    const numbers = value.replace(/\D/g, '');
    if (numbers.length === 9 && numbers[0] !== '0') {
      return numbers.replace(/(\d{3})(\d{3})(\d{0,3})/, '$1 $2 $3').trim();
    } else if (numbers.length <= 10) {
      return numbers.replace(/(\d{2})(\d{4})(\d{0,4})/, '($1) $2-$3').replace(/-$/, '');
    } else {
      return numbers.slice(0, 11).replace(/(\d{2})(\d{5})(\d{0,4})/, '($1) $2-$3').replace(/-$/, '');
    }
  };

  const filteredEntities = React.useMemo(() => entities.filter(e => 
    e.name.toLowerCase().includes(entitySearch.toLowerCase()) ||
    e.address.toLowerCase().includes(entitySearch.toLowerCase()) ||
    e.nif.toLowerCase().includes(entitySearch.toLowerCase())
  ), [entities, entitySearch]);

  const paginatedEntities = React.useMemo(() => 
    filteredEntities.slice((entityPage - 1) * itemsPerPage, entityPage * itemsPerPage)
  , [filteredEntities, entityPage]);

  const totalEntityPages = Math.ceil(filteredEntities.length / itemsPerPage);

  const filteredOrders = React.useMemo(() => orders.filter(o => 
    o.entityName.toLowerCase().includes(orderSearch.toLowerCase()) ||
    o.id.toLowerCase().includes(orderSearch.toLowerCase()) ||
    o.invoice.toLowerCase().includes(orderSearch.toLowerCase())
  ).sort((a, b) => {
    const [aYear, aMonth, aDay] = a.date.split('-');
    const [bYear, bMonth, bDay] = b.date.split('-');
    const dateA = new Date(Number(aYear), Number(aMonth) - 1, Number(aDay)).getTime();
    const dateB = new Date(Number(bYear), Number(bMonth) - 1, Number(bDay)).getTime();
    return dateB - dateA;
  }), [orders, orderSearch]);

  const paginatedOrders = React.useMemo(() => 
    filteredOrders.slice((orderPage - 1) * itemsPerPage, orderPage * itemsPerPage)
  , [filteredOrders, orderPage]);

  const totalOrderPages = Math.ceil(filteredOrders.length / itemsPerPage);

  const groupedPaginatedOrders = React.useMemo(() => paginatedOrders.reduce((acc, order) => {
    const [year, month, dayStr] = order.date.split('-');
    const date = new Date(Number(year), Number(month) - 1, Number(dayStr));
    
    const monthYear = date.toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' });
    const day = formatDateBR(order.date).split('/').slice(0, 2).join('/');

    if (!acc[monthYear]) acc[monthYear] = {};
    if (!acc[monthYear][day]) acc[monthYear][day] = [];
    
    acc[monthYear][day].push(order);
    return acc;
  }, {} as Record<string, Record<string, Order[]>>), [paginatedOrders]);

  const filteredCarriers = React.useMemo(() => carriers.filter(c => 
    c.name.toLowerCase().includes(carrierSearch.toLowerCase()) ||
    c.address.toLowerCase().includes(carrierSearch.toLowerCase())
  ), [carriers, carrierSearch]);

  const paginatedCarriers = React.useMemo(() => 
    filteredCarriers.slice((carrierPage - 1) * itemsPerPage, carrierPage * itemsPerPage)
  , [filteredCarriers, carrierPage]);

  const totalCarrierPages = Math.ceil(filteredCarriers.length / itemsPerPage);

  const handleEntitySubmit = async () => {
    if (!entityForm.name || !entityForm.nif) {
      addToast('Por favor, preencha o nome e o NIF.', 'warning');
      return;
    }

    if (editingEntity) {
      const updatedEntity = { ...editingEntity, ...entityForm };
      setEntities(entities.map(e => e.id === editingEntity.id ? updatedEntity : e));
      try {
        await syncEntity(updatedEntity);
        addToast('Entidade atualizada com sucesso!', 'success');
      } catch (err) {
        console.error("Error syncing entity:", err);
        addToast('Erro ao sincronizar entidade.', 'error');
      }
      setEditingEntity(null);
    } else {
      const newEntity: Entity = {
        id: generateId(),
        ...entityForm
      };
      setEntities([newEntity, ...entities]);
      try {
        await syncEntity(newEntity);
        addToast('Entidade criada com sucesso!', 'success');
      } catch (err) {
        console.error("Error syncing entity:", err);
        addToast('Erro ao sincronizar nova entidade.', 'error');
      }
    }

    setEntityForm({ name: '', nif: '', phone: '', address: '', cep: '', source: 'Cliente', brand: 'VOLTIM' });
  };

  const handleCarrierSubmit = async () => {
    if (!carrierForm.name || !carrierForm.address) {
      addToast('Por favor, preencha o nome e o endereço.', 'warning');
      return;
    }

    if (editingCarrier) {
      const updatedCarrier = { ...editingCarrier, ...carrierForm };
      setCarriers(carriers.map(c => c.id === editingCarrier.id ? updatedCarrier : c));
      try {
        await syncCarrier(updatedCarrier);
        addToast('Transportadora atualizada com sucesso!', 'success');
      } catch (err) {
        console.error("Error syncing carrier:", err);
        addToast('Erro ao sincronizar transportadora.', 'error');
      }
      setEditingCarrier(null);
    } else {
      const newCarrier = {
        id: generateId(),
        ...carrierForm
      };
      setCarriers([newCarrier, ...carriers]);
      try {
        await syncCarrier(newCarrier);
        addToast('Transportadora criada com sucesso!', 'success');
      } catch (err) {
        console.error("Error syncing carrier:", err);
        addToast('Erro ao sincronizar nova transportadora.', 'error');
      }
    }

    setCarrierForm({ name: '', phone: '', address: '', cep: '' });
  };

  const handleEditEntity = (entity: Entity) => {
    setEditingEntity(entity);
    setEntityForm({
      name: entity.name,
      nif: entity.nif,
      phone: entity.phone || '',
      address: entity.address,
      cep: entity.cep || '',
      source: entity.source,
      brand: entity.brand || 'VOLTIM'
    });
  };

  const handleDeleteEntity = (id: string) => {
    setConfirmModal({
      isOpen: true,
      title: 'Excluir Entidade?',
      message: 'Esta ação é irreversível. Todos os dados desta entidade serão removidos permanentemente.',
      onConfirm: async () => {
        setEntities(entities.filter(e => e.id !== id));
        try {
          await deleteEntity(id);
          addToast('Entidade excluída com sucesso!', 'success');
        } catch (error) {
          console.error("Error deleting entity in database:", error);
          addToast('Erro ao excluir entidade.', 'error');
        }
      }
    });
  };

  const handleEditCarrier = (carrier: Carrier) => {
    setEditingCarrier(carrier);
    setCarrierForm({
      name: carrier.name,
      phone: carrier.phone || '',
      address: carrier.address,
      cep: carrier.cep || ''
    });
  };

  const handleDeleteCarrier = (id: string) => {
    setConfirmModal({
      isOpen: true,
      title: 'Excluir Transportadora?',
      message: 'Esta ação é irreversível. Todos os dados desta transportadora serão removidos permanentemente.',
      onConfirm: async () => {
        setCarriers(carriers.filter(c => c.id !== id));
        try {
          await deleteCarrier(id);
          addToast('Transportadora excluída com sucesso!', 'success');
        } catch (error) {
          console.error("Error deleting carrier in database:", error);
          addToast('Erro ao excluir transportadora.', 'error');
        }
      }
    });
  };

  const handleDeleteOrder = (id: string) => {
    setConfirmModal({
      isOpen: true,
      title: 'Excluir Pedido?',
      message: 'Tem certeza que deseja excluir este pedido? Esta ação não pode ser desfeita.',
      onConfirm: async () => {
        setOrders(orders.filter(o => o.id !== id));
        try {
          await deleteOrder(id);
          addToast('Pedido excluído com sucesso!', 'success');
        } catch (error) {
          console.error("Error deleting order in database:", error);
          addToast('Erro ao excluir pedido.', 'error');
        }
      }
    });
  };

  const handleUpdateOrderStatus = async (id: string, status: OrderStatus) => {
    const order = orders.find(o => o.id === id);
    if (!order) return;

    const newHistory = [...(order.history || []), { status, timestamp: new Date().toISOString(), user: currentUser }];
    const updatedOrder = { ...order, status, history: newHistory };
    
    setOrders(prev => prev.map(o => o.id === id ? updatedOrder : o));
    try {
      await syncOrder(updatedOrder);
      addToast('Status do pedido atualizado!', 'success');
    } catch (err) {
      console.error("Error syncing order:", err);
      addToast('Erro ao atualizar status do pedido.', 'error');
    }
  };

  const handleImportExcel = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = async (evt) => {
      try {
        const bstr = evt.target?.result;
        const wb = XLSX.read(bstr, { type: 'binary' });
        const wsname = wb.SheetNames[0];
        const ws = wb.Sheets[wsname];
        const data = XLSX.utils.sheet_to_json(ws);
        
        if (dbTab === 1) {
          const newEntities: Entity[] = data.map((item: any) => ({
            id: generateId(),
            name: item.Nome || item.name || item.Empresa || 'Sem Nome',
            nif: String(item.NIF || item.nif || item.CNPJ || '000000000'),
            phone: String(item.Telefone || item.phone || item.Contato || ''),
            address: item.Morada || item.address || item.Endereço || 'Sem Morada',
            cep: String(item.CEP || item.cep || ''),
            source: (item.Tipo || item.source) === 'Fornecedor' ? 'Fornecedor' : 'Cliente',
            brand: item.Marca || item.brand || 'VOLTIM'
          }));

          setEntities([...newEntities, ...entities]);
          let successCount = 0;
          for (const e of newEntities) {
            try {
              await syncEntity(e);
              successCount++;
            } catch (err) {
              console.error("Error syncing entity:", err);
            }
          }
          addToast(`${successCount} de ${newEntities.length} entidades importadas com sucesso!`, successCount === newEntities.length ? 'success' : 'warning');
        } else if (dbTab === 2) {
          const newOrders: Order[] = data.map((item: any) => {
            const entityName = item.Cliente || item.Entidade || item.entityName || 'Sem Nome';
            const existingEntity = entities.find(e => e.name.toLowerCase() === entityName.toLowerCase());
            
            return {
              id: generateId(),
              entityId: existingEntity?.id || generateId(),
              entityName: entityName,
              entityAddress: item.Morada || item.address || existingEntity?.address || '',
              date: item.Data || item.date || getLocalDateString(),
              operation: (item.Operação || item.operation) as any || 'Entrega',
              operationDetails: item.Detalhes || item.operationDetails || '',
              regNumber: String(item.Pedido || item.regNumber || ''),
              invoice: String(item.Fatura || item.invoice || ''),
              freight: (item.Frete || item.freight) as any || 'CIF',
              deliveryForecast: item['Previsão Entrega'] || item.deliveryForecast || '',
              carrierForecast: item['Previsão Transportadora'] || item.carrierForecast || '',
              deliveryDate: item['Data Entrega'] || item.deliveryDate || '',
              status: (item.Status || item.status) as any || OrderStatus.EXPEDICAO,
              volume: Number(item.Volume || item.volume) || 0,
              isUrgent: !!(item.Urgente || item.isUrgent),
              history: [{ status: OrderStatus.EXPEDICAO, timestamp: new Date().toISOString(), user: currentUser }]
            };
          });

          setOrders([...newOrders, ...orders]);
          let successCount = 0;
          for (const o of newOrders) {
            try {
              await syncOrder(o);
              successCount++;
            } catch (err) {
              console.error("Error syncing order:", err);
            }
          }
          addToast(`${successCount} de ${newOrders.length} pedidos importados com sucesso!`, successCount === newOrders.length ? 'success' : 'warning');
        } else if (dbTab === 3) {
          const newCarriers: Carrier[] = data.map((item: any) => ({
            id: generateId(),
            name: item.Nome || item.name || item.Transportadora || 'Sem Nome',
            nif: String(item.NIF || item.nif || item.CNPJ || '000000000'),
            phone: String(item.Telefone || item.phone || item.Contato || ''),
            email: String(item.Email || item.email || ''),
            address: item.Morada || item.address || item.Endereço || 'Sem Morada',
            cep: String(item.CEP || item.cep || ''),
            serviceArea: String(item['Área de Atuação'] || item.serviceArea || '')
          }));

          setCarriers([...newCarriers, ...carriers]);
          let successCount = 0;
          for (const c of newCarriers) {
            try {
              await syncCarrier(c);
              successCount++;
            } catch (err) {
              console.error("Error syncing carrier:", err);
            }
          }
          addToast(`${successCount} de ${newCarriers.length} transportadoras importadas com sucesso!`, successCount === newCarriers.length ? 'success' : 'warning');
        }
      } catch (error) {
        console.error("Error importing Excel:", error);
        addToast("Erro ao importar arquivo Excel.", "error");
      }
    };
    reader.readAsBinaryString(file);
    e.target.value = '';
  };

  const handleBulkImport = async () => {
    if (!bulkText.trim()) return;

    try {
      const lines = bulkText.split('\n');
      const newEntities: Entity[] = [];

      const startIdx = lines[0].toLowerCase().includes('cliente') ? 1 : 0;

      for (let i = startIdx; i < lines.length; i++) {
        const line = lines[i].trim();
        if (!line) continue;

        const parts = line.split(';');
        if (parts.length >= 2) {
          const name = parts[0].trim();
          const address = parts[1].trim();
          const brand = parts[2]?.trim() || 'VOLTIM';

          newEntities.push({
            id: generateId(),
            name,
            nif: '00.000.000/0001-00',
            phone: '',
            address,
            cep: '',
            source: 'Cliente',
            brand: brand.toUpperCase() as any
          });
        }
      }

      if (newEntities.length > 0) {
        setEntities([...newEntities, ...entities]);
        let successCount = 0;
        for (const e of newEntities) {
          try {
            await syncEntity(e);
            successCount++;
          } catch (err) {
            console.error("Error syncing entity:", err);
          }
        }
        addToast(`${successCount} de ${newEntities.length} entidades importadas com sucesso!`, successCount === newEntities.length ? 'success' : 'warning');
        setShowBulkImport(false);
        setBulkText('');
      }
    } catch (error) {
      console.error("Error in bulk import:", error);
      addToast("Erro ao processar importação em massa.", "error");
    }
  };

  const handleClearDatabase = () => {
    const typeName = dbTab === 1 ? 'entidades' : dbTab === 2 ? 'encomendas' : 'transportadoras';
    setConfirmModal({
      isOpen: true,
      title: 'LIMPAR BASE DE DADOS?',
      message: `Tem certeza que deseja excluir TODAS as ${typeName}? Esta ação não pode ser desfeita.`,
      onConfirm: async () => {
        try {
          if (dbTab === 1) {
            for (const entity of entities) {
              await deleteEntity(entity.id);
            }
            setEntities([]);
          } else if (dbTab === 2) {
            for (const order of orders) {
              await deleteOrder(order.id);
            }
            setOrders([]);
          } else if (dbTab === 3) {
            for (const carrier of carriers) {
              await deleteCarrier(carrier.id);
            }
            setCarriers([]);
          }
          addToast('Base de dados limpa com sucesso!', 'success');
        } catch (error) {
          console.error("Error clearing database:", error);
          addToast("Erro ao limpar base de dados.", "error");
        }
      }
    });
  };

  const handleExportExcel = () => {
    let ws;
    let fileName;
    
    if (dbTab === 1) {
      ws = XLSX.utils.json_to_sheet(entities.map(e => ({
        Nome: e.name,
        NIF: e.nif,
        Telefone: e.phone || '',
        Endereço: e.address,
        CEP: e.cep || '',
        Tipo: e.source,
        Marca: e.brand || 'VOLTIM'
      })));
      fileName = "entidades_voltim.xlsx";
    } else if (dbTab === 2) {
      ws = XLSX.utils.json_to_sheet(orders.map(o => ({
        ID: o.id,
        Entidade: o.entityName,
        Data: o.date,
        Operação: o.operation,
        Detalhes: o.operationDetails || '',
        NF: o.invoice,
        'Previsão Entrega': o.deliveryForecast || '',
        'Previsão Transportadora': o.carrierForecast || '',
        'Data Entrega': o.deliveryDate || '',
        Status: o.status,
        Volume: o.volume,
        'Metragem Cúbica (m³)': o.cubicMeters ? o.cubicMeters.toFixed(3) : '0.000',
        'Carga Detalhada': o.cargoItems && o.cargoItems.length > 0 ? o.cargoItems.map(item => {
          const def = CARGO_ITEMS.find(c => c.id === item.itemId);
          return `${item.quantity}x ${def ? def.name : item.itemId}`;
        }).join(', ') : '',
        Urgente: o.isUrgent ? 'SIM' : 'NÃO',
        Notas: o.notes || ''
      })));
      fileName = "pedidos_voltim.xlsx";
    } else {
      ws = XLSX.utils.json_to_sheet(carriers.map(c => ({
        Nome: c.name,
        NIF: c.nif,
        Telefone: c.phone || '',
        Email: c.email || '',
        Endereço: c.address,
        CEP: c.cep || '',
        'Área de Atuação': c.serviceArea || ''
      })));
      fileName = "transportadoras_voltim.xlsx";
    }

    const wb = XLSX.utils.book_new();
    const sheetName = dbTab === 1 ? "Entidades" : dbTab === 2 ? "Pedidos" : "Transportadoras";
    XLSX.utils.book_append_sheet(wb, ws, sheetName);
    XLSX.writeFile(wb, fileName);
    addToast(`Base de ${sheetName.toLowerCase()} exportada com sucesso!`, 'success');
  };

  const handleExportPDF = () => {
    const doc = new jsPDF('landscape');
    const titleName = dbTab === 1 ? 'Entidades' : dbTab === 2 ? 'Pedidos' : 'Transportadoras';
    doc.setFontSize(16);
    doc.text(`Base de Dados - ${titleName}`, 14, 15);
    doc.setFontSize(10);
    doc.text(`Gerado em: ${new Date().toLocaleString('pt-BR')}`, 14, 22);

    if (dbTab === 1) {
      const tableColumn = ["Nome", "NIF", "Telefone", "Endereço", "CEP", "Tipo", "Marca"];
      const tableRows = entities.map(e => [
        e.name, e.nif, e.phone || '', e.address, e.cep || '', e.source, e.brand || 'VOLTIM'
      ]);
      autoTable(doc, { head: [tableColumn], body: tableRows, startY: 30, styles: { fontSize: 8 }, headStyles: { fillColor: [88, 28, 135] } });
      doc.save("entidades_voltim.pdf");
    } else if (dbTab === 2) {
      const tableColumn = ["ID", "Entidade", "Data", "Operação", "NF", "Status", "Volume", "m³", "Urgente"];
      const tableRows = orders.map(o => [
        o.id, o.entityName, o.date, o.operation, o.invoice, o.status, o.volume || '-', o.cubicMeters ? o.cubicMeters.toFixed(3) : '-', o.isUrgent ? 'SIM' : 'NÃO'
      ]);
      autoTable(doc, { head: [tableColumn], body: tableRows, startY: 30, styles: { fontSize: 8 }, headStyles: { fillColor: [88, 28, 135] } });
      doc.save("pedidos_voltim.pdf");
    } else {
      const tableColumn = ["Nome", "NIF", "Telefone", "Email", "Endereço", "CEP", "Área de Atuação"];
      const tableRows = carriers.map(c => [
        c.name, c.nif, c.phone || '', c.email || '', c.address, c.cep || '', c.serviceArea || ''
      ]);
      autoTable(doc, { head: [tableColumn], body: tableRows, startY: 30, styles: { fontSize: 8 }, headStyles: { fillColor: [88, 28, 135] } });
      doc.save("transportadoras_voltim.pdf");
    }
    addToast(`Base de ${titleName.toLowerCase()} exportada em PDF com sucesso!`, 'success');
  };

  return (
    <div className="space-y-6">
      {showBulkImport && (
        <div className="fixed inset-0 bg-voltim-dark/60 backdrop-blur-sm z-[100] flex items-center justify-center p-4">
          <motion.div 
            initial={{ scale: 0.9, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            className="bg-white rounded-3xl shadow-2xl w-full max-w-2xl overflow-hidden"
          >
            <div className="p-8 border-b border-slate-100 flex items-center justify-between bg-slate-50">
              <div>
                <h3 className="text-xl font-black text-voltim-dark tracking-tight">Importação em Massa (CSV)</h3>
                <p className="text-xs text-slate-400 font-bold uppercase tracking-widest mt-1">Cole o conteúdo da sua planilha abaixo</p>
              </div>
              <button onClick={() => setShowBulkImport(false)} className="p-2 hover:bg-slate-200 rounded-full transition-colors">
                <X size={20} className="text-slate-400" />
              </button>
            </div>
            <div className="p-8 space-y-6">
              <div className="bg-blue-50 border border-blue-100 p-4 rounded-2xl flex gap-4">
                <div className="p-2 bg-blue-500 text-white rounded-xl h-fit">
                  <Info size={18} />
                </div>
                <div className="text-xs text-blue-700 leading-relaxed">
                  <p className="font-black uppercase tracking-widest mb-1">Formato Esperado:</p>
                  <code className="bg-white/50 px-2 py-1 rounded">Cliente;Endereço;Transportadora;</code>
                  <p className="mt-2">Cada linha deve representar uma entidade. O separador deve ser ponto e vírgula (;).</p>
                </div>
              </div>
              <textarea 
                className="w-full h-64 p-4 bg-slate-50 border border-slate-200 rounded-2xl font-mono text-xs focus:ring-2 focus:ring-voltim-purple/20 focus:outline-none"
                placeholder="Exemplo:&#10;Cliente A;Rua Exemplo, 123;VOLTIM&#10;Cliente B;Avenida Teste, 456;RISSO"
                value={bulkText}
                onChange={(e) => setBulkText(e.target.value)}
              ></textarea>
              <div className="flex gap-4">
                <button 
                  onClick={() => setShowBulkImport(false)}
                  className="flex-1 py-4 bg-slate-100 text-slate-600 rounded-2xl font-black uppercase tracking-widest text-[10px] hover:bg-slate-200 transition-all"
                >
                  Cancelar
                </button>
                <button 
                  onClick={handleBulkImport}
                  className="flex-[2] py-4 bg-voltim-purple text-white rounded-2xl font-black uppercase tracking-widest text-[10px] hover:bg-indigo-700 transition-all shadow-xl shadow-voltim-purple/20"
                >
                  Processar e Importar
                </button>
              </div>
            </div>
          </motion.div>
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
              console.error("Error syncing order in database details:", error);
              addToast("Erro ao atualizar pedido.", "error");
            }
          }}
          currentUser={currentUser}
          addToast={addToast}
        />
      )}
      <AnimatePresence>
        {confirmModal.isOpen && (
          <ConfirmationModal 
            isOpen={confirmModal.isOpen}
            onClose={() => setConfirmModal(prev => ({ ...prev, isOpen: false }))}
            onConfirm={confirmModal.onConfirm}
            title={confirmModal.title}
            message={confirmModal.message}
          />
        )}
      </AnimatePresence>
      <div className="flex justify-center">
        <div className="bg-slate-100 dark:bg-slate-900 p-1.5 rounded-xl flex gap-1">
          <button 
            onClick={() => setDbTab(1)}
            className={`px-6 py-2 rounded-lg text-xs font-bold transition-all ${dbTab === 1 ? 'bg-voltim-dark dark:bg-slate-800 text-white shadow-lg' : 'text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-200'}`}
          >
            1. Entidades Associadas
          </button>
          <button 
            onClick={() => setDbTab(2)}
            className={`px-6 py-2 rounded-lg text-xs font-bold transition-all ${dbTab === 2 ? 'bg-voltim-dark dark:bg-slate-800 text-white shadow-lg' : 'text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-200'}`}
          >
            2. Ficheiros de Pedidos / Compras
          </button>
          <button 
            onClick={() => setDbTab(3)}
            className={`px-6 py-2 rounded-lg text-xs font-bold transition-all ${dbTab === 3 ? 'bg-voltim-dark dark:bg-slate-800 text-white shadow-lg' : 'text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-200'}`}
          >
            3. Transportadoras
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-3 space-y-4">
          <div className="glass-card p-4 dark:bg-slate-900 dark:border-slate-800">
            <div className="flex items-center gap-2 mb-1">
              <Database size={18} className="text-voltim-purple" />
              <h3 className="font-bold text-sm text-slate-800 dark:text-slate-100">Gestão de Dados</h3>
            </div>
            <p className="text-[9px] font-medium text-slate-400 dark:text-slate-500 mb-4 leading-tight">
              Importe ou exporte a base de {dbTab === 1 ? 'entidades' : dbTab === 2 ? 'pedidos' : 'transportadoras'}.
            </p>
            <div className="space-y-2">
              <label className="w-full py-2 border border-voltim-purple/30 text-voltim-purple rounded-lg text-[10px] font-bold flex items-center justify-center gap-2 hover:bg-voltim-purple/5 transition-colors cursor-pointer">
                <Upload size={14} /> Importar {dbTab === 1 ? 'Entidades' : dbTab === 2 ? 'Pedidos' : 'Transportadoras'}
                <input type="file" className="hidden" accept=".xlsx, .xls" onChange={handleImportExcel} />
              </label>
              {dbTab === 1 && (
                <button 
                  onClick={() => setShowBulkImport(true)}
                  className="w-full py-2 border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 rounded-lg text-[10px] font-bold flex items-center justify-center gap-2 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
                >
                  <FileText size={14} /> Importar CSV
                </button>
              )}
              <div className="flex gap-2">
                <button 
                  onClick={handleExportExcel}
                  className="flex-1 py-2 bg-indigo-600 text-white rounded-lg text-[10px] font-bold flex items-center justify-center gap-2 hover:bg-indigo-700 transition-colors shadow-lg shadow-indigo-600/20"
                >
                  <Table size={14} /> Excel
                </button>
                <button 
                  onClick={handleExportPDF}
                  className="flex-1 py-2 bg-red-500 text-white rounded-lg text-[10px] font-bold flex items-center justify-center gap-2 hover:bg-red-600 transition-colors shadow-lg shadow-red-500/20"
                >
                  <FileText size={14} /> PDF
                </button>
              </div>
              <button 
                onClick={handleClearDatabase}
                className="w-full py-2 border border-red-200 dark:border-slate-800 text-red-500 rounded-lg text-[10px] font-bold flex items-center justify-center gap-2 hover:bg-red-50 dark:hover:bg-red-900/20 transition-colors"
              >
                <Trash2 size={14} /> Limpar Base
              </button>
            </div>
          </div>

          {dbTab === 1 && (
            <div className="glass-card p-4 dark:bg-slate-900 dark:border-slate-800">
              <h3 className="font-bold text-sm text-slate-800 dark:text-slate-100 mb-4">{editingEntity ? 'Editar Entidade' : 'Nova Entidade'}</h3>
              <div className="space-y-3">
                 <div className="space-y-1">
                   <label className="text-[9px] font-bold text-slate-400 dark:text-slate-500 uppercase">Nome Comercial</label>
                   <input 
                     type="text" 
                     className="w-full px-3 py-1.5 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg text-xs dark:text-slate-200" 
                     value={entityForm.name}
                     onChange={(e) => setEntityForm({...entityForm, name: e.target.value})}
                   />
                 </div>
                 <div className="grid grid-cols-2 gap-3">
                   <div className="space-y-1">
                     <label className="text-[9px] font-bold text-slate-400 dark:text-slate-500 uppercase">NIF / CNPJ</label>
                     <input 
                       type="text" 
                     className="w-full px-3 py-1.5 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg text-xs dark:text-slate-200" 
                     value={entityForm.nif}
                     onChange={(e) => setEntityForm({...entityForm, nif: formatNIF(e.target.value)})}
                   />
                 </div>
                 <div className="space-y-1">
                   <label className="text-[9px] font-bold text-slate-400 dark:text-slate-500 uppercase">Telefone</label>
                   <input 
                     type="text" 
                     className="w-full px-3 py-1.5 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg text-xs dark:text-slate-200" 
                     value={entityForm.phone}
                     onChange={(e) => setEntityForm({...entityForm, phone: formatPhone(e.target.value)})}
                   />
                 </div>
               </div>
               <div className="space-y-1">
                 <label className="text-[9px] font-bold text-slate-400 dark:text-slate-500 uppercase">CEP</label>
                 <div className="relative">
                   <input 
                     type="text" 
                     className="w-full px-3 py-1.5 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg text-xs pr-10 dark:text-slate-200" 
                     value={entityForm.cep || ''}
                     onChange={(e) => handleCepChange(e.target.value)}
                     maxLength={9}
                     placeholder="00000-000"
                   />
                   {isLoadingCep && (
                     <div className="absolute right-3 top-1/2 -translate-y-1/2 w-3 h-3 border-2 border-voltim-purple border-t-transparent rounded-full animate-spin"></div>
                   )}
                 </div>
               </div>
               <div className="grid grid-cols-2 gap-3">
                 <div className="space-y-1">
                   <label className="text-[9px] font-bold text-slate-400 dark:text-slate-500 uppercase">Tipo</label>
                   <select 
                     className="w-full px-3 py-1.5 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg text-xs dark:text-slate-200"
                     value={entityForm.source}
                     onChange={(e) => setEntityForm({...entityForm, source: e.target.value as any})}
                   >
                     <option value="Cliente">Cliente</option>
                     <option value="Fornecedor">Fornecedor</option>
                   </select>
                 </div>
                 <div className="space-y-1">
                   <label className="text-[9px] font-bold text-slate-400 dark:text-slate-500 uppercase">Marca</label>
                   <select 
                     className="w-full px-3 py-1.5 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg text-xs dark:text-slate-200"
                     value={entityForm.brand}
                     onChange={(e) => setEntityForm({...entityForm, brand: e.target.value as any})}
                   >
                     <option value="VOLTIM">VOLTIM</option>
                     <option value="RISSO">RISSO</option>
                     <option value="NPJ EXPRESS">NPJ EXPRESS</option>
                   </select>
                 </div>
               </div>
               <div className="space-y-1">
                 <label className="text-[9px] font-bold text-slate-400 dark:text-slate-500 uppercase">Morada</label>
                 <textarea 
                   className="w-full px-3 py-1.5 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg text-xs h-20 resize-none dark:text-slate-200"
                   value={entityForm.address}
                   onChange={(e) => setEntityForm({...entityForm, address: e.target.value})}
                 ></textarea>
               </div>
               <div className="flex gap-2 pt-2">
                 {editingEntity && (
                   <button 
                     onClick={() => {
                       setEditingEntity(null);
                       setEntityForm({ name: '', nif: '', phone: '', address: '', cep: '', source: 'Cliente', brand: 'VOLTIM' });
                     }}
                     className="flex-1 py-2 bg-slate-200 dark:bg-slate-800 text-slate-600 dark:text-slate-300 rounded-lg text-[10px] font-bold hover:bg-slate-300 dark:hover:bg-slate-700 transition-all"
                   >
                     Cancelar
                   </button>
                 )}
                 <button 
                   onClick={handleEntitySubmit}
                   className="flex-[2] py-2 bg-voltim-accent text-voltim-dark rounded-lg text-[10px] font-bold hover:bg-yellow-500 transition-all shadow-lg shadow-voltim-accent/20"
                 >
                   {editingEntity ? 'Salvar' : 'Criar'}
                 </button>
               </div>
            </div>
          </div>
          )}
          {dbTab === 3 && (
            <div className="glass-card p-4 dark:bg-slate-900 dark:border-slate-800">
              <h3 className="font-bold text-sm text-slate-800 dark:text-slate-100 mb-4">{editingCarrier ? 'Editar Transportadora' : 'Nova Transportadora'}</h3>
              <div className="space-y-3">
                 <div className="space-y-1">
                   <label className="text-[9px] font-bold text-slate-400 dark:text-slate-500 uppercase">Nome</label>
                   <input 
                     type="text" 
                     className="w-full px-3 py-1.5 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg text-xs dark:text-slate-200" 
                     value={carrierForm.name}
                     onChange={(e) => setCarrierForm({...carrierForm, name: e.target.value})}
                   />
                 </div>
                 <div className="grid grid-cols-2 gap-3">
                   <div className="space-y-1">
                     <label className="text-[9px] font-bold text-slate-400 dark:text-slate-500 uppercase">Telefone</label>
                     <input 
                       type="text" 
                       className="w-full px-3 py-1.5 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg text-xs dark:text-slate-200" 
                       value={carrierForm.phone}
                       onChange={(e) => setCarrierForm({...carrierForm, phone: formatPhone(e.target.value)})}
                     />
                   </div>
                   <div className="space-y-1">
                     <label className="text-[9px] font-bold text-slate-400 dark:text-slate-500 uppercase">CEP</label>
                     <div className="relative">
                       <input 
                         type="text" 
                         className="w-full px-3 py-1.5 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg text-xs pr-8 dark:text-slate-200" 
                         value={carrierForm.cep}
                         onChange={(e) => handleCarrierCepChange(e.target.value)}
                         maxLength={9}
                       />
                       {isLoadingCarrierCep && (
                         <div className="absolute right-2 top-1/2 -translate-y-1/2 w-3 h-3 border-2 border-voltim-purple border-t-transparent rounded-full animate-spin"></div>
                       )}
                     </div>
                   </div>
                 </div>
                 <div className="space-y-1">
                   <label className="text-[9px] font-bold text-slate-400 dark:text-slate-500 uppercase">Endereço</label>
                   <textarea 
                     className="w-full px-3 py-1.5 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg text-xs h-20 resize-none dark:text-slate-200"
                     value={carrierForm.address}
                     onChange={(e) => setCarrierForm({...carrierForm, address: e.target.value})}
                   ></textarea>
                 </div>
                 <div className="flex gap-2 pt-2">
                   {editingCarrier && (
                     <button 
                       onClick={() => {
                         setEditingCarrier(null);
                         setCarrierForm({ name: '', phone: '', address: '', cep: '' });
                       }}
                       className="flex-1 py-2 bg-slate-200 dark:bg-slate-800 text-slate-600 dark:text-slate-300 rounded-lg text-[10px] font-bold hover:bg-slate-300 dark:hover:bg-slate-700 transition-all"
                     >
                       Cancelar
                     </button>
                   )}
                   <button 
                     onClick={handleCarrierSubmit}
                     className="flex-[2] py-2 bg-voltim-accent text-voltim-dark rounded-lg text-[10px] font-bold hover:bg-yellow-500 transition-all shadow-lg shadow-voltim-accent/20"
                   >
                     {editingCarrier ? 'Salvar' : 'Adicionar'}
                   </button>
                 </div>
              </div>
            </div>
          )}
        </div>

        <div className="lg:col-span-9 space-y-6">
          {dbTab === 1 && (
            <div className="glass-card overflow-hidden dark:bg-slate-900 dark:border-slate-800">
              <div className="p-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <User size={18} className="text-slate-400 dark:text-slate-500" />
                  <h3 className="font-bold text-sm text-slate-800 dark:text-slate-100">Base Ativa</h3>
                </div>
                <span className="bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 px-2 py-0.5 rounded-full text-[9px] font-bold uppercase tracking-wider">{filteredEntities.length} Registos</span>
              </div>
              <div className="p-3 bg-slate-50/50 dark:bg-slate-950/50 border-b border-slate-100 dark:border-slate-800">
                <div className="relative">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={16} />
                  <input 
                    type="text" 
                    placeholder="Pesquisar..." 
                    className="w-full pl-9 pr-4 py-1.5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg text-xs focus:outline-none dark:text-slate-200"
                    value={entitySearch}
                    onChange={(e) => { setEntitySearch(e.target.value); setEntityPage(1); }}
                  />
                </div>
              </div>
              <div className="divide-y divide-slate-100 dark:divide-slate-800">
                {paginatedEntities.map(entity => (
                  <div key={entity.id} className="p-3 flex items-start justify-between hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors group">
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <h4 className="font-bold text-slate-800 dark:text-slate-100 text-sm">{entity.name}</h4>
                        <span className="bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 px-1.5 py-0.5 rounded text-[9px] font-bold uppercase tracking-wider">{entity.source}</span>
                      </div>
                      <div className="flex items-center gap-1.5 text-slate-400 dark:text-slate-500 text-[11px]">
                        <MapPin size={12} />
                        <p className="line-clamp-1">{entity.address}</p>
                      </div>
                      <p className="text-[9px] text-slate-400 dark:text-slate-500 font-bold uppercase tracking-widest">NIF: {entity.nif} {entity.phone && `| Tel: ${entity.phone}`} {entity.cep && `| CEP: ${entity.cep}`}</p>
                    </div>
                    <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                      <button 
                        onClick={() => handleEditEntity(entity)}
                        className="p-1.5 text-slate-400 dark:text-slate-500 hover:text-voltim-accent hover:bg-voltim-accent/10 rounded-md transition-all"
                      >
                        <Edit2 size={14} />
                      </button>
                      <button 
                        onClick={() => handleDeleteEntity(entity.id)}
                        className="p-1.5 text-slate-400 dark:text-slate-500 hover:text-red-500 hover:bg-red-50 dark:hover:bg-red-900/20 rounded-md transition-all"
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
              <Pagination 
                currentPage={entityPage} 
                totalPages={totalEntityPages} 
                onPageChange={setEntityPage} 
              />
            </div>
          )}

          {dbTab === 2 && (
            <div className="glass-card overflow-hidden dark:bg-slate-900 dark:border-slate-800">
              <div className="p-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Package size={18} className="text-slate-400 dark:text-slate-500" />
                  <h3 className="font-bold text-sm text-slate-800 dark:text-slate-100">Registo de Expedição</h3>
                </div>
                <div className="flex items-center gap-2">
                  <div className="flex items-center bg-slate-100 dark:bg-slate-800 p-1 rounded-lg mr-1">
                    <button
                      onClick={() => setOrderViewMode('TABLE')}
                      className={`p-1 rounded-md transition-all ${orderViewMode === 'TABLE' ? 'bg-white dark:bg-slate-700 text-voltim-purple dark:text-white shadow-sm' : 'text-slate-400 dark:text-slate-500 hover:text-slate-600 dark:hover:text-slate-300'}`}
                      title="Tabela"
                    >
                      <Table size={14} />
                    </button>
                    <button
                      onClick={() => setOrderViewMode('LIST')}
                      className={`p-1 rounded-md transition-all ${orderViewMode === 'LIST' ? 'bg-white dark:bg-slate-700 text-voltim-purple dark:text-white shadow-sm' : 'text-slate-400 dark:text-slate-500 hover:text-slate-600 dark:hover:text-slate-300'}`}
                      title="Lista"
                    >
                      <List size={14} />
                    </button>
                    <button
                      onClick={() => setOrderViewMode('KANBAN')}
                      className={`p-1 rounded-md transition-all ${orderViewMode === 'KANBAN' ? 'bg-white dark:bg-slate-700 text-voltim-purple dark:text-white shadow-sm' : 'text-slate-400 dark:text-slate-500 hover:text-slate-600 dark:hover:text-slate-300'}`}
                      title="Kanban"
                    >
                      <Layout size={14} />
                    </button>
                  </div>
                  <span className="bg-voltim-purple/10 text-voltim-purple px-2 py-0.5 rounded-full text-[9px] font-bold uppercase tracking-wider">{filteredOrders.length} Pedidos</span>
                </div>
              </div>
              <div className="p-3 bg-slate-50/50 dark:bg-slate-950/50 border-b border-slate-100 dark:border-slate-800">
                <div className="relative">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={16} />
                  <input 
                    type="text" 
                    placeholder="Filtrar pedidos..." 
                    className="w-full pl-9 pr-4 py-1.5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg text-xs focus:outline-none dark:text-slate-200"
                    value={orderSearch}
                    onChange={(e) => { setOrderSearch(e.target.value); setOrderPage(1); }}
                  />
                </div>
              </div>
              <div className="p-6">
                {orderViewMode === 'KANBAN' && (
                  <KanbanBoard 
                    orders={filteredOrders} 
                    onEdit={setSelectedOrderForModal} 
                    onMoveStatus={handleUpdateOrderStatus} 
                  />
                )}

                {orderViewMode !== 'KANBAN' && Object.keys(groupedPaginatedOrders).length > 0 && (
                  <>
                    {orderViewMode === 'TABLE' && (
                      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 overflow-hidden shadow-sm mb-8">
                        <div className="overflow-x-auto no-scrollbar">
                          <table className="w-full text-left border-collapse min-w-[800px]">
                            <thead>
                              <tr className="bg-slate-50 dark:bg-slate-950 border-b border-slate-200 dark:border-slate-800 text-[10px] text-slate-400 dark:text-slate-500 uppercase tracking-widest">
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
                              {Object.entries(groupedPaginatedOrders).map(([monthYear, days]) => (
                                <React.Fragment key={monthYear}>
                                  <tr className="bg-slate-100/50 dark:bg-slate-800/50 border-b border-slate-200 dark:border-slate-800">
                                    <td colSpan={9} className="p-4 font-black text-slate-800 dark:text-slate-100 capitalize text-sm">
                                      {monthYear}
                                    </td>
                                  </tr>
                                  {Object.entries(days).map(([day, dayOrders]) => (
                                    <React.Fragment key={day}>
                                      {dayOrders.map((order, idx) => (
                                        <tr key={order.id} className={`border-b border-slate-100 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors ${idx === dayOrders.length - 1 ? 'border-b-2 border-b-slate-200 dark:border-b-slate-700' : ''}`}>
                                          <td className="p-4 text-xs font-bold text-slate-500 dark:text-slate-400 whitespace-nowrap">
                                            {idx === 0 ? day : ''}
                                          </td>
                                          <td className="p-4 text-sm font-bold text-slate-800 dark:text-slate-200">
                                            {order.entityName}
                                          </td>
                                          <td className="p-4 text-xs font-bold text-slate-500 dark:text-slate-400 uppercase">
                                            {order.operation}
                                          </td>
                                          <td className="p-4 text-xs font-bold text-slate-500 dark:text-slate-400">
                                            {order.invoice || 'S/N'}
                                          </td>
                                          <td className="p-4 text-xs font-bold text-slate-500 dark:text-slate-400">
                                            {order.volume || '-'}
                                          </td>
                                          <td className="p-4 text-xs font-bold text-slate-500 dark:text-slate-400">
                                            {order.cubicMeters ? order.cubicMeters.toFixed(3) : '-'}
                                          </td>
                                          <td className="p-4 text-xs font-bold text-slate-500 dark:text-slate-400">
                                            {order.carrierName || '-'}
                                          </td>
                                          <td className="p-4">
                                            <span className={`px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-widest border whitespace-nowrap ${order.status === OrderStatus.ENTREGUE ? 'bg-emerald-50 dark:bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-100 dark:border-emerald-500/20' : 'bg-indigo-50 dark:bg-indigo-500/10 text-indigo-700 dark:text-indigo-400 border-indigo-100 dark:border-indigo-500/20'}`}>
                                              {order.status}
                                            </span>
                                          </td>
                                          <td className="p-4 text-center">
                                            <div className="flex items-center justify-center gap-2">
                                              <button 
                                                onClick={() => setSelectedOrderForModal(order)}
                                                className="p-2 text-slate-400 dark:text-slate-500 hover:text-voltim-dark dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg transition-colors"
                                                title="Editar Pedido"
                                              >
                                                <Edit2 size={16} />
                                              </button>
                                              <button 
                                                onClick={() => handleDeleteOrder(order.id)}
                                                className="p-2 text-slate-400 dark:text-slate-500 hover:text-red-500 hover:bg-red-50 dark:hover:bg-red-500/10 rounded-lg transition-colors"
                                                title="Excluir Pedido"
                                              >
                                                <Trash2 size={16} />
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
                    )}

                    {orderViewMode === 'LIST' && (
                      Object.entries(groupedPaginatedOrders).map(([monthYear, days]) => (
                        <div key={monthYear} className="mb-12">
                          <div className="flex items-center gap-3 mb-8">
                            <Calendar size={20} className="text-voltim-purple" />
                            <h4 className="font-black text-voltim-dark dark:text-slate-100 uppercase tracking-widest">{monthYear}</h4>
                          </div>
                          
                          <div className="space-y-12 relative before:absolute before:left-[18px] before:top-2 before:bottom-2 before:w-0.5 before:bg-slate-100 dark:before:bg-slate-800">
                            {Object.entries(days).map(([day, dayOrders]) => (
                              <div key={day} className="space-y-6">
                                {dayOrders.map(order => (
                                  <div key={order.id} className="relative pl-12">
                                    <div className="absolute left-0 top-0 w-9 h-6 bg-voltim-purple/10 dark:bg-voltim-purple/20 text-voltim-purple rounded-full flex items-center justify-center text-[10px] font-black uppercase tracking-tighter border border-voltim-purple/20 dark:border-voltim-purple/30">
                                      Dia {order.date.split('-')[2]}
                                    </div>
                                    <div 
                                      className={`glass-card border-slate-200/60 dark:border-slate-800 shadow-md transition-all overflow-hidden ${expandedOrderId === order.id ? 'border-voltim-purple/30 ring-1 ring-voltim-purple/10 dark:ring-voltim-purple/20' : 'hover:border-voltim-purple/30 dark:hover:border-voltim-purple/50'}`}
                                    >
                                      <div 
                                        className="p-4 flex items-center justify-between cursor-pointer bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors"
                                        onClick={() => setExpandedOrderId(expandedOrderId === order.id ? null : order.id)}
                                      >
                                        <div className="flex items-center gap-4">
                                          <input type="checkbox" className="w-5 h-5 rounded border-slate-300 text-voltim-purple focus:ring-voltim-purple" onClick={e => e.stopPropagation()} />
                                          <h5 className="font-bold text-lg text-slate-800 dark:text-slate-100">{order.entityName}</h5>
                                        </div>
                                        <div className="flex items-center gap-4">
                                          <span className="text-xs font-bold text-slate-400 dark:text-slate-500">{order.date ? formatDateBR(order.date) : 'S/D'}</span>
                                          <span className={`px-2.5 py-1 rounded-md text-[9px] font-black uppercase tracking-widest border ${order.status === OrderStatus.ENTREGUE ? 'bg-emerald-50 dark:bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-100 dark:border-emerald-500/20' : 'bg-indigo-50 dark:bg-indigo-500/10 text-indigo-700 dark:text-indigo-400 border-indigo-100 dark:border-indigo-500/20'}`}>
                                            {order.status}
                                          </span>
                                          <div className={`p-1 rounded-full transition-transform duration-200 ${expandedOrderId === order.id ? 'rotate-180 bg-slate-100 dark:bg-slate-800' : 'bg-transparent text-slate-400 dark:text-slate-500'}`}>
                                            <ChevronDown size={18} />
                                          </div>
                                        </div>
                                      </div>

                                      <AnimatePresence>
                                        {expandedOrderId === order.id && (
                                          <motion.div
                                            initial={{ height: 0, opacity: 0 }}
                                            animate={{ height: 'auto', opacity: 1 }}
                                            exit={{ height: 0, opacity: 0 }}
                                            transition={{ duration: 0.2 }}
                                            className="border-t border-slate-100 dark:border-slate-800 bg-slate-50/30 dark:bg-slate-950/30"
                                          >
                                            <div className="p-6 flex flex-col gap-4">
                                              <div className="flex items-start justify-between gap-4">
                                                <div className="space-y-4 flex-1">
                                                  <div className="flex items-center gap-3 flex-wrap">
                                                    <h5 className="font-black text-slate-800 dark:text-slate-100 text-xl">{order.entityName}</h5>
                                                    <div className="flex items-center gap-2">
                                                      <span className="bg-indigo-50 dark:bg-indigo-500/10 text-indigo-700 dark:text-indigo-400 px-2.5 py-1 rounded-md text-[9px] font-black uppercase tracking-widest flex items-center gap-1.5 border border-indigo-100 dark:border-indigo-500/20">
                                                        <Truck size={12} /> {order.operation}
                                                      </span>
                                                      <span className="bg-indigo-50 dark:bg-indigo-500/10 text-indigo-700 dark:text-indigo-400 px-2.5 py-1 rounded-md text-[9px] font-black uppercase tracking-widest border border-indigo-100 dark:border-indigo-500/20">
                                                        {order.status}
                                                      </span>
                                                      {order.isUrgent && <span className="bg-orange-100 dark:bg-orange-500/10 text-orange-600 dark:text-orange-400 text-[9px] px-2.5 py-1 rounded-md font-black uppercase tracking-widest border border-orange-200 dark:border-orange-500/20">Urgente</span>}
                                                    </div>
                                                  </div>

                                                  <div className="inline-flex items-center gap-2 bg-indigo-50/30 dark:bg-indigo-500/5 border border-indigo-100 dark:border-indigo-500/20 rounded-lg px-3 py-2">
                                                    <Calendar size={14} className="text-indigo-500" />
                                                    <span className="text-[10px] font-black text-indigo-700 uppercase tracking-widest">Saída Prevista:</span>
                                                    <span className="text-sm font-black text-slate-800 dark:text-slate-100">
                                                      {order.date ? formatDateBR(order.date) : 'S/D'}
                                                    </span>
                                                    <Calendar size={14} className="text-slate-400 ml-2" />
                                                  </div>

                                                  <div className="flex items-center gap-4">
                                                    <span className="text-sm font-bold text-slate-500 dark:text-slate-400">ID Pedido: <span className="text-slate-800 dark:text-slate-200">{order.regNumber || 'S/N'}</span></span>
                                                    <span className="text-sm font-bold text-slate-500 dark:text-slate-400">Faturação: <span className="text-voltim-purple">{order.invoice || 'S/N'}</span></span>
                                                    <span className="bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 px-2 py-0.5 rounded text-[10px] font-black border border-slate-200 dark:border-slate-700 uppercase tracking-widest">{order.freight}</span>
                                                  </div>

                                                  <div className="flex items-center gap-4">
                                                    <span className="inline-flex items-center gap-1.5 bg-indigo-50/50 dark:bg-indigo-500/10 text-indigo-700 dark:text-indigo-400 px-3 py-1.5 rounded-lg text-xs font-black border border-indigo-100 dark:border-indigo-500/20">
                                                      <Package size={14} /> Vol: {order.volume || order.cargoItems?.reduce((acc, item) => acc + item.quantity, 0) || 0}
                                                    </span>
                                                    {order.cubicMeters && order.cubicMeters > 0 && (
                                                      <span className="inline-flex items-center gap-1.5 bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-300 px-3 py-1.5 rounded-lg text-xs font-black border border-slate-200 dark:border-slate-700">
                                                        {order.cubicMeters.toFixed(3)} m³
                                                      </span>
                                                    )}
                                                  </div>

                                                  {(order.deliveryForecast || order.carrierForecast || order.deliveryDate) && (
                                                    <div className="flex flex-wrap gap-4 mt-2">
                                                      {order.deliveryForecast && (
                                                        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 px-3 py-2 rounded-lg">
                                                          <span className="block text-[9px] font-black text-slate-400 dark:text-slate-500 uppercase tracking-widest mb-1">Previsão Entrega</span>
                                                          <span className="text-xs font-bold text-slate-700 dark:text-slate-300">{formatDateBR(order.deliveryForecast)}</span>
                                                        </div>
                                                      )}
                                                      {order.carrierForecast && (
                                                        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 px-3 py-2 rounded-lg">
                                                          <span className="block text-[9px] font-black text-slate-400 dark:text-slate-500 uppercase tracking-widest mb-1">Previsão Transportadora</span>
                                                          <span className="text-xs font-bold text-slate-700 dark:text-slate-300">{formatDateBR(order.carrierForecast)}</span>
                                                        </div>
                                                      )}
                                                      {order.deliveryDate && (
                                                        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 px-3 py-2 rounded-lg">
                                                          <span className="block text-[9px] font-black text-slate-400 dark:text-slate-500 uppercase tracking-widest mb-1">Data de Entrega</span>
                                                          <span className="text-xs font-bold text-slate-700 dark:text-slate-300">{formatDateBR(order.deliveryDate)}</span>
                                                        </div>
                                                      )}
                                                    </div>
                                                  )}

                                                  {order.notes && (
                                                    <div className="mt-2 bg-yellow-50/50 dark:bg-yellow-500/5 border border-yellow-100 dark:border-yellow-500/20 p-3 rounded-lg">
                                                      <span className="block text-[10px] font-black text-yellow-700 uppercase tracking-widest mb-1">Notas</span>
                                                      <p className="text-xs text-yellow-800 dark:text-yellow-200/80">{order.notes}</p>
                                                    </div>
                                                  )}
                                                </div>
                                                
                                                <div className="flex flex-col items-end gap-2">
                                                  <div className="flex items-center gap-2">
                                                    <button 
                                                      onClick={() => setSelectedOrderForModal(order)}
                                                      className="p-3 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl text-slate-400 dark:text-slate-500 hover:text-voltim-dark dark:hover:text-slate-200 hover:border-voltim-dark dark:hover:border-slate-600 transition-all"
                                                      title="Editar Pedido"
                                                    >
                                                      <Edit2 size={18} />
                                                    </button>
                                                    <button 
                                                      onClick={() => handleDeleteOrder(order.id)}
                                                      className="p-3 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl text-slate-400 dark:text-slate-500 hover:text-red-500 hover:border-red-200 dark:hover:border-red-500/30 hover:bg-red-50 dark:hover:bg-red-500/10 transition-all"
                                                      title="Excluir Pedido"
                                                    >
                                                      <Trash2 size={18} />
                                                    </button>
                                                  </div>
                                                  <div className="mt-2">
                                                     <select 
                                                       className="px-4 py-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl text-xs font-bold text-slate-600 dark:text-slate-300 focus:outline-none focus:ring-2 focus:ring-voltim-purple/20 cursor-pointer"
                                                       value={order.status}
                                                       onChange={(e) => handleUpdateOrderStatus(order.id, e.target.value as OrderStatus)}
                                                     >
                                                       {Object.values(OrderStatus).map(status => (
                                                         <option key={status} value={status}>{status}</option>
                                                       ))}
                                                     </select>
                                                  </div>
                                                </div>
                                              </div>

                                              {order.deliveryProof && (
                                                <div className="mt-4 bg-blue-50/50 dark:bg-blue-500/5 p-4 rounded-xl border border-blue-100/50 dark:border-blue-500/20">
                                                   <div className="bg-white dark:bg-slate-900 p-4 rounded-lg border border-voltim-green/20 dark:border-voltim-green/30">
                                                      <div className="flex items-center gap-2 text-voltim-green mb-3">
                                                         <FileText size={16} />
                                                         <span className="font-bold text-xs">Comprovativo de Entrega ({order.deliveryProof.timestamp})</span>
                                                      </div>
                                                      <div className="grid grid-cols-2 gap-8">
                                                         <div className="space-y-3">
                                                            <p className="text-xs text-slate-500 dark:text-slate-400"><span className="font-bold uppercase tracking-wider text-[10px]">Responsável:</span> {order.deliveryProof.responsible} | <span className="font-bold uppercase tracking-wider text-[10px]">Doc:</span> {order.deliveryProof.doc}</p>
                                                            <p className="text-xs text-slate-500 dark:text-slate-400"><span className="font-bold uppercase tracking-wider text-[10px]">Notas:</span> {order.deliveryProof.notes}</p>
                                                            <div className="pt-4">
                                                               <p className="text-[10px] font-bold text-voltim-green uppercase tracking-widest mb-2">Assinatura Digital</p>
                                                               {order.deliveryProof.signature ? <img src={order.deliveryProof.signature} className="h-16 object-contain opacity-80" referrerPolicy="no-referrer" /> : null}
                                                            </div>
                                                         </div>
                                                         <div className="space-y-3">
                                                            <p className="text-[10px] font-bold text-voltim-green uppercase tracking-widest mb-2">Fotografia do Local</p>
                                                            {order.deliveryProof.photo ? <img src={order.deliveryProof.photo} className="w-full h-32 object-cover rounded-lg border border-slate-100 dark:border-slate-800" referrerPolicy="no-referrer" /> : null}
                                                         </div>
                                                      </div>
                                                   </div>
                                                </div>
                                              )}

                                              {order.history && order.history.length > 0 && (
                                                <div className="mt-4">
                                                  <div className="h-px bg-slate-200 dark:bg-slate-800 w-full mb-4"></div>
                                                  <div className="space-y-3">
                                                    <h6 className="text-[10px] font-black text-slate-400 dark:text-slate-500 uppercase tracking-widest flex items-center gap-1.5">
                                                      <Clock size={12} /> Rastreabilidade de Etapas
                                                    </h6>
                                                    <div className="flex flex-wrap gap-2">
                                                      {order.history.map((entry, idx) => (
                                                        <div key={idx} className="bg-white border border-indigo-100 rounded-lg p-2 flex flex-col items-center justify-center min-w-[90px]">
                                                          <span className="text-[9px] font-black text-indigo-700 uppercase tracking-widest">{entry.status}</span>
                                                          <span className="text-[9px] font-bold text-slate-400 mt-0.5">
                                                            {formatDateTimeBR(entry.timestamp)}
                                                          </span>
                                                        </div>
                                                      ))}
                                                    </div>
                                                  </div>
                                                </div>
                                              )}
                                            </div>
                                          </motion.div>
                                        )}
                                      </AnimatePresence>
                                    </div>
                                  </div>
                                ))}
                              </div>
                            ))}
                          </div>
                        </div>
                      ))
                    )}
                    <Pagination 
                      currentPage={orderPage} 
                      totalPages={totalOrderPages} 
                      onPageChange={setOrderPage} 
                    />
                  </>
                )}

                {orderViewMode !== 'KANBAN' && Object.keys(groupedPaginatedOrders).length === 0 && (
                  <div className="flex flex-col items-center justify-center py-24 text-slate-300">
                    <div className="w-24 h-24 bg-slate-50 rounded-2xl flex items-center justify-center mb-6">
                      <Package size={48} className="opacity-20" />
                    </div>
                    <p className="font-medium">Nenhum registo encontrado para esta busca.</p>
                  </div>
                )}
              </div>
            </div>
          )}

          {dbTab === 3 && (
            <div className="glass-card overflow-hidden dark:bg-slate-900 dark:border-slate-800">
              <div className="p-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Truck size={18} className="text-slate-400 dark:text-slate-500" />
                  <h3 className="font-bold text-sm text-slate-800 dark:text-slate-100">Transportadoras</h3>
                </div>
                <span className="bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 px-2 py-0.5 rounded-full text-[9px] font-bold uppercase tracking-wider">{filteredCarriers.length} Registos</span>
              </div>
              <div className="p-3 bg-slate-50/50 dark:bg-slate-950/50 border-b border-slate-100 dark:border-slate-800">
                <div className="relative">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={16} />
                  <input 
                    type="text" 
                    placeholder="Pesquisar transportadora..." 
                    className="w-full pl-9 pr-4 py-1.5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg text-xs focus:outline-none dark:text-slate-200"
                    value={carrierSearch}
                    onChange={(e) => { setCarrierSearch(e.target.value); setCarrierPage(1); }}
                  />
                </div>
              </div>
              <div className="divide-y divide-slate-100 dark:divide-slate-800">
                {paginatedCarriers.map(carrier => (
                  <div key={carrier.id} className="p-3 flex items-start justify-between hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors group">
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <h4 className="font-bold text-slate-800 dark:text-slate-100 text-sm">{carrier.name}</h4>
                      </div>
                      <div className="flex items-center gap-1.5 text-slate-400 dark:text-slate-500 text-[11px]">
                        <MapPin size={12} />
                        <p>{carrier.address}</p>
                      </div>
                      <p className="text-[9px] text-slate-400 dark:text-slate-500 font-bold uppercase tracking-widest">
                        {carrier.phone && `Tel: ${carrier.phone}`} {carrier.cep && ` | CEP: ${carrier.cep}`}
                      </p>
                    </div>
                    <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                      <button 
                        onClick={() => handleEditCarrier(carrier)}
                        className="p-1.5 text-slate-400 dark:text-slate-500 hover:text-voltim-accent hover:bg-voltim-accent/10 rounded-md transition-all"
                      >
                        <Edit2 size={14} />
                      </button>
                      <button 
                        onClick={() => handleDeleteCarrier(carrier.id)}
                        className="p-1.5 text-slate-400 dark:text-slate-500 hover:text-red-500 hover:bg-red-50 dark:hover:bg-red-500/10 rounded-md transition-all"
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  </div>
                ))}
                {paginatedCarriers.length === 0 && (
                  <div className="flex flex-col items-center justify-center py-12 text-slate-300 dark:text-slate-700">
                    <div className="w-16 h-16 bg-slate-50 dark:bg-slate-800 rounded-xl flex items-center justify-center mb-4">
                      <Truck size={32} className="opacity-20" />
                    </div>
                    <p className="text-sm font-medium">Nenhuma transportadora encontrada.</p>
                  </div>
                )}
              </div>
              {totalCarrierPages > 1 && (
                <Pagination 
                  currentPage={carrierPage} 
                  totalPages={totalCarrierPages} 
                  onPageChange={setCarrierPage} 
                />
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
