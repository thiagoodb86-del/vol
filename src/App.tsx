/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useRef } from 'react';
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid, PieChart, Pie, Cell } from 'recharts';
import { 
  LayoutDashboard, 
  Truck, 
  MapPin, 
  Package, 
  Database, 
  History, 
  Settings, 
  Sparkles,
  Search,
  Scan,
  Calendar,
  ChevronDown,
  ChevronLeft,
  Plus,
  Flame,
  CheckCircle2,
  Clock,
  BarChart3,
  FileText,
  Printer,
  Share2,
  Trash2,
  Bot,
  Send,
  User,
  MoreVertical,
  Edit2,
  Download,
  Upload,
  Shield,
  Camera,
  LogOut,
  X,
  Info,
  MessageCircle,
  ArrowRight,
  Navigation,
  Save,
  ChevronRight,
  DollarSign,
  TrendingUp,
  AlertTriangle,
  Eye,
  EyeOff,
  Moon,
  Sun
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { GoogleGenAI } from "@google/genai";
import { useDarkMode } from './hooks/useDarkMode';
import * as XLSX from 'xlsx';
import { useTracking } from './hooks/useTracking';
import MobileApp from './components/MobileApp';
import Chat from './components/Chat';
import { Logo } from './components/Logo';
import { Order, OrderStatus, Entity, Carrier, RouteConfig, RouteStep, OptimizationResult, CARGO_ITEMS, VEHICLES, CargoItemData, UserRoles } from './types';
import { optimizeRoute } from './services/geminiService';
import { ToastContainer, ToastMessage, ToastType } from './components/Toast';
import { DashboardView } from './components/views/DashboardView';
import { ExpeditionView } from './components/views/ExpeditionView';
import { RoutingView } from './components/views/RoutingView';
import { LabelPreview } from './components/views/LabelPreview';
import { LoginView } from './components/views/LoginView';
import { LoadView } from './components/views/LoadView';
import { DatabaseView } from './components/views/DatabaseView';
import { HistoryView } from './components/views/HistoryView';
import { SettingsView } from './components/views/SettingsView';
import { AIView } from './components/views/AIView';
import { TrackingView } from './components/views/TrackingView';
import { DailyMapView } from './components/views/DailyMapView';
import { Sidebar } from './components/Sidebar';
import { OrderDetailsModal } from './components/modals/OrderDetailsModal';
import { NewEntityModal } from './components/modals/NewEntityModal';
import { CargoModal } from './components/modals/CargoModal';
import { DeliveryProofModal } from './components/modals/DeliveryProofModal';
import { ConfirmationModal } from './components/modals/ConfirmationModal';
import { formatCep, fetchAddressByCep, generateId } from './utils/helpers';
import { getLocalDateString } from './utils/dateUtils';
import { supabase } from './lib/supabase';
import { MapContainer, TileLayer, Marker, Popup } from 'react-leaflet';
import L from 'leaflet';

// Fix Leaflet default icon issue
import icon from 'leaflet/dist/images/marker-icon.png';
import iconShadow from 'leaflet/dist/images/marker-shadow.png';

let DefaultIcon = L.icon({
    iconUrl: icon,
    shadowUrl: iconShadow,
    iconSize: [25, 41],
    iconAnchor: [12, 41]
});

L.Marker.prototype.options.icon = DefaultIcon;

import { cacheService } from './services/cacheService';

import { NotificationCenter } from './components/NotificationCenter';

function useMediaQuery(query: string) {
  const [matches, setMatches] = useState(false);

  useEffect(() => {
    const media = window.matchMedia(query);
    if (media.matches !== matches) {
      setMatches(media.matches);
    }
    const listener = () => setMatches(media.matches);
    media.addEventListener('change', listener);
    return () => media.removeEventListener('change', listener);
  }, [matches, query]);

  return matches;
}

export default function App() {
  const [isAuthenticated, setIsAuthenticated] = useState(() => localStorage.getItem('voltim_auth') === 'true');
  const [currentUser, setCurrentUser] = useState<string>(() => localStorage.getItem('voltim_user') || '');
  const [userRole, setUserRole] = useState<string>(() => localStorage.getItem('voltim_role') || '');
  const [activeTab, setActiveTab] = useState('Expedição');
  const [currentTime, setCurrentTime] = useState(new Date());
  const [orders, setOrders] = useState<Order[]>(() => cacheService.getData('ORDERS') || []);
  const [entities, setEntities] = useState<Entity[]>(() => cacheService.getData('ENTITIES') || []);
  const [carriers, setCarriers] = useState<Carrier[]>(() => cacheService.getData('CARRIERS') || []);
  const [globalSearch, setGlobalSearch] = useState('');
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const [isLoading, setIsLoading] = useState(() => {
    const hasCachedData = cacheService.getData('ORDERS') !== null;
    return !hasCachedData;
  });
  const [serverStatus, setServerStatus] = useState<'checking' | 'online' | 'offline'>('checking');
  const [missingTables, setMissingTables] = useState<string[]>([]);
  const [expeditionDefaultTab, setExpeditionDefaultTab] = useState<OrderStatus | 'DELAYED'>(OrderStatus.EXPEDICAO);
  const [isDarkMode, toggleDarkMode] = useDarkMode();
  const isMobile = useMediaQuery('(max-width: 768px)');
  const prevOrdersRef = useRef<Order[]>([]);
  const isFetchingRef = useRef(false);

  useEffect(() => {
    if (orders.length > 0) cacheService.saveData('ORDERS', orders);
  }, [orders]);

  useEffect(() => {
    if (entities.length > 0) cacheService.saveData('ENTITIES', entities);
  }, [entities]);

  useEffect(() => {
    if (carriers.length > 0) cacheService.saveData('CARRIERS', carriers);
  }, [carriers]);

  useTracking(currentUser, userRole, isAuthenticated);

  useEffect(() => {
    if (prevOrdersRef.current.length > 0 && orders.length === prevOrdersRef.current.length) {
      orders.forEach(order => {
        const prevOrder = prevOrdersRef.current.find(o => o.id === order.id);
        if (prevOrder && prevOrder.status !== order.status) {
          addToast(`Pedido ${order.invoice || order.id.slice(0, 8)}: Status alterado para ${order.status}`, 'info');
        }
      });
    }
    prevOrdersRef.current = orders;
  }, [orders]);

  const addToast = (message: string, type: ToastType = 'success') => {
    const id = generateId();
    setToasts((prev) => [...prev, { id, message, type }]);
  };

  const removeToast = (id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  };

  const fetchData = async (retryCount = 0) => {
    if (isFetchingRef.current && retryCount === 0) return;
    isFetchingRef.current = true;
    
    const targetUrl = '/api/health';
    try {
      // Check health first
      const healthRes = await fetch(targetUrl, { 
        cache: 'no-store',
        headers: { 'Accept': 'application/json' }
      }).catch((err) => {
        if (err.message === 'Failed to fetch') {
          console.warn("[CLIENT] Health check: Server not yet reachable (Failed to fetch)");
        } else {
          console.error("[CLIENT] Health check network error:", err.message);
        }
        return null;
      });
      
      if (healthRes) {
        // Handle Rate Limiting (429) specifically
        if (healthRes.status === 429) {
          const delay = Math.min(Math.pow(2, retryCount) * 1000, 30000);
          console.warn(`[CLIENT] Health check rate limited (429), retrying in ${delay}ms...`);
          setTimeout(() => fetchData(retryCount + 1).catch(e => console.error("Unhandled error in retry fetchData:", e)), delay);
          return;
        }

        const contentType = healthRes.headers.get("content-type");
        if (contentType && contentType.includes("application/json")) {
          const healthData = await healthRes.clone().json();
          if (healthData.missingTables) {
            setMissingTables(healthData.missingTables);
          }
        } else {
          const text = await healthRes.clone().text();
          if (text.includes("Rate exceeded") || text.includes("Too Many Requests")) {
            const delay = Math.min(Math.pow(2, retryCount) * 1000, 30000);
            console.warn(`[CLIENT] Rate limit detected in text response, retrying in ${delay}ms...`);
            setTimeout(() => fetchData(retryCount + 1).catch(e => console.error("Unhandled error in retry fetchData:", e)), delay);
            return;
          }
          
          console.error("[CLIENT] Health check returned non-JSON. Body starts with:", text.substring(0, 100));
          setServerStatus('offline');
          fetch('/api/log-error', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ message: 'Health check returned non-JSON', text: text.substring(0, 100) }) }).catch(() => {});
          if (retryCount < 5) {
            setTimeout(() => fetchData(retryCount + 1).catch(e => console.error("Unhandled error in retry fetchData:", e)), 5000);
            return;
          }
        }
      }
      
      if (!healthRes || !healthRes.ok) {
        setServerStatus('offline');
        fetch('/api/log-error', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ message: 'Health check failed', ok: healthRes?.ok, status: healthRes?.status }) }).catch(() => {});
        if (retryCount < 5) {
          const delay = Math.min(Math.pow(2, retryCount) * 2000, 30000);
          console.log(`[CLIENT] Server not ready, retrying in ${delay}ms... (attempt ${retryCount + 1}/5)`);
          setTimeout(() => fetchData(retryCount + 1).catch(e => console.error("Unhandled error in retry fetchData:", e)), delay);
          return;
        }
        throw new Error("Server unreachable after retries");
      }

      setServerStatus('online');

      const bulkRes = await fetch('/api/bulk-data').catch(err => {
        if (err.message === 'Failed to fetch') {
          throw new Error("Server temporarily unreachable during bulk-data fetch");
        }
        throw new Error(`Falha ao buscar dados (bulk-data): ${err.message}`);
      });
      
      if (!bulkRes.ok) {
        if (bulkRes.status === 429 && retryCount < 5) {
          const delay = Math.min(Math.pow(2, retryCount) * 2000, 30000);
          console.warn(`[CLIENT] Bulk data rate limited (429), retrying in ${delay}ms...`);
          setTimeout(() => fetchData(retryCount + 1).catch(e => console.error("Unhandled error in retry fetchData:", e)), delay);
          return;
        }
        throw new Error(`Servidor respondeu com erro ${bulkRes.status} em bulk-data`);
      }

      const data = await bulkRes.json().catch(err => {
        throw new Error(`Erro ao processar JSON de dados: ${err.message}`);
      });
      
      const { orders: ordersData, entities: entitiesData, carriers: carriersData } = data;
      
      console.log(`[CLIENT] Fetched bulk data: ${ordersData?.length || 0} orders, ${entitiesData?.length || 0} entities, ${carriersData?.length || 0} carriers.`);
      
      if (Array.isArray(ordersData)) setOrders(ordersData);
      if (Array.isArray(entitiesData)) setEntities(entitiesData);
      if (Array.isArray(carriersData)) setCarriers(carriersData);
      
      setIsLoading(false);
      isFetchingRef.current = false;
    } catch (err: any) {
      isFetchingRef.current = false;
      
      const errorMessage = err?.message || String(err);
      
      if (errorMessage.includes('Server temporarily unreachable') || errorMessage.includes('Failed to fetch')) {
        console.warn(`[CLIENT] Fetch data interrupted (${errorMessage}). Retrying...`);
      } else {
        console.error("[CLIENT] Unexpected error in fetchData:", errorMessage);
        try {
          fetch('/api/log-error', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ message: errorMessage, stack: err?.stack, location: 'fetchData' })
          }).catch(() => {});
        } catch (e) {}
      }
      
      if (retryCount < 5) {
        const delay = Math.min(Math.pow(2, retryCount) * 2000, 30000);
        setTimeout(() => fetchData(retryCount + 1).catch(e => console.error("Unhandled error in retry fetchData:", e)), delay);
      } else {
        setServerStatus('offline');
        try {
          fetch('/api/log-error', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ message: 'Max retries reached', error: errorMessage }) }).catch(() => {});
        } catch (e) {}
        setIsLoading(false);
        addToast('Erro ao carregar dados do servidor.', 'error');
      }
    }
  };

  useEffect(() => {
    fetchData().catch(e => console.error("Unhandled error in initial fetchData:", e));

    let channel: any;
    if (supabase) {
      channel = supabase.channel('orders_refresh')
        .on('broadcast', { event: 'orders_refresh_needed' }, () => {
          console.log('Received orders_refresh_needed event, refreshing data...');
          fetchData().catch(e => console.error("Unhandled error in refresh fetchData:", e));
        })
        .subscribe();
    }

    const interval = setInterval(() => {
      fetchData().catch(e => console.error("Unhandled error in interval fetchData:", e));
    }, 30000);

    return () => {
      clearInterval(interval);
      if (channel) {
        supabase?.removeChannel(channel).catch(console.error);
      }
    };
  }, []);

  const handleBackup = () => {
    const data = {
      orders,
      entities,
      carriers,
      version: '1.0.0',
      timestamp: new Date().toISOString()
    };
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `voltim_backup_${getLocalDateString()}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    addToast('Backup concluído com sucesso!', 'success');
  };

  const handleRestore = async (file: File) => {
    try {
      const text = await file.text();
      const data = JSON.parse(text);
      
      if (data.orders && Array.isArray(data.orders)) {
        setOrders(data.orders);
        // Sync all orders to server
        for (const order of data.orders) {
          await syncOrder(order);
        }
      }
      
      if (data.entities && Array.isArray(data.entities)) {
        setEntities(data.entities);
        for (const entity of data.entities) {
          await syncEntity(entity);
        }
      }
      
      if (data.carriers && Array.isArray(data.carriers)) {
        setCarriers(data.carriers);
        for (const carrier of data.carriers) {
          await syncCarrier(carrier);
        }
      }
      
      addToast('Dados restaurados com sucesso!', 'success');
    } catch (error) {
      console.error('Error restoring backup:', error);
      addToast('Erro ao restaurar backup. Verifique o ficheiro.', 'error');
    }
  };

  const syncOrder = async (order: Order) => {
    try {
      const response = await fetch('/api/orders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(order)
      });
      if (!response.ok) {
        const errorData = await response.json();
        console.error('Server error syncing order:', errorData);
        const errorMsg = errorData.message || errorData.details || 'Erro desconhecido';
        addToast(`Erro ao salvar pedido: ${errorMsg}`, 'error');
      }
    } catch (error) {
      console.error('Error syncing order:', error);
      addToast('Erro de rede ao salvar pedido.', 'error');
    }
  };

  const deleteOrder = async (id: string) => {
    try {
      const response = await fetch(`/api/orders/${id}`, { method: 'DELETE' });
      if (!response.ok) {
        const errorData = await response.json();
        console.error('Server error deleting order:', errorData);
        addToast(`Erro ao excluir pedido: ${errorData.message || 'Erro desconhecido'}`, 'error');
      }
    } catch (error) {
      console.error('Error deleting order:', error);
      addToast('Erro de rede ao excluir pedido.', 'error');
    }
  };

  const syncEntity = async (entity: Entity) => {
    try {
      const response = await fetch('/api/entities', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(entity)
      });
      
      if (!response.ok) {
        const errorData = await response.json();
        console.error('Server error syncing entity:', errorData);
        const errorMsg = errorData.message || errorData.details || 'Erro desconhecido';
        addToast(`Erro ao salvar entidade: ${errorMsg}`, 'error');
      }

      // Update local orders state to reflect address change
      setOrders(prev => prev.map(o => o.entityId === entity.id ? { ...o, entityAddress: entity.address } : o));
    } catch (error) {
      console.error('Error syncing entity:', error);
      addToast('Erro de rede ao salvar entidade.', 'error');
    }
  };

  const deleteEntity = async (id: string) => {
    try {
      const response = await fetch(`/api/entities/${id}`, { method: 'DELETE' });
      if (!response.ok) {
        const errorData = await response.json();
        console.error('Server error deleting entity:', errorData);
        addToast(`Erro ao excluir entidade: ${errorData.message || 'Erro desconhecido'}`, 'error');
      }
    } catch (error) {
      console.error('Error deleting entity:', error);
      addToast('Erro de rede ao excluir entidade.', 'error');
    }
  };

  const syncCarrier = async (carrier: Carrier) => {
    try {
      const response = await fetch('/api/carriers', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(carrier)
      });
      
      if (!response.ok) {
        const errorData = await response.json();
        console.error('Server error syncing carrier:', errorData);
        const errorMsg = errorData.message || errorData.details || 'Erro desconhecido';
        addToast(`Erro ao salvar transportadora: ${errorMsg}`, 'error');
      }

      // Update local orders state to reflect address change if needed
      setOrders(prev => prev.map(o => o.carrierId === carrier.id ? { ...o, deliveryAddress: carrier.address, carrierName: carrier.name } : o));
    } catch (error) {
      console.error('Error syncing carrier:', error);
      addToast('Erro de rede ao salvar transportadora.', 'error');
    }
  };

  const deleteCarrier = async (id: string) => {
    try {
      const response = await fetch(`/api/carriers/${id}`, { method: 'DELETE' });
      if (!response.ok) {
        const errorData = await response.json();
        console.error('Server error deleting carrier:', errorData);
        addToast(`Erro ao excluir transportadora: ${errorData.message || 'Erro desconhecido'}`, 'error');
      }
    } catch (error) {
      console.error('Error deleting carrier:', error);
      addToast('Erro de rede ao excluir transportadora.', 'error');
    }
  };

  useEffect(() => {
    const timer = setInterval(() => setCurrentTime(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50">
        <div className="flex flex-col items-center gap-4">
          <div className="w-12 h-12 border-4 border-voltim-dark border-t-transparent rounded-full animate-spin"></div>
          <p className="text-slate-500 font-medium">Carregando sistema...</p>
        </div>
      </div>
    );
  }

  if (!isAuthenticated) {
    return <LoginView onLogin={(user, role) => { 
      setIsAuthenticated(true); 
      setCurrentUser(user); 
      setUserRole(role);
      localStorage.setItem('voltim_auth', 'true');
      localStorage.setItem('voltim_user', user);
      localStorage.setItem('voltim_role', role);
      if (role === UserRoles.DRIVER) {
        setActiveTab('Roteiro');
      }
    }} addToast={addToast} />;
  }

  if (isMobile) {
    return (
      <MobileApp 
        currentUser={currentUser}
        userRole={userRole}
        orders={orders}
        entities={entities}
        setOrders={setOrders}
        syncOrder={syncOrder}
        onLogout={() => { setIsAuthenticated(false); setCurrentUser(''); }}
        addToast={addToast}
      />
    );
  }

  const allTabs = [
    { name: 'Visão Geral', icon: LayoutDashboard, roles: [UserRoles.ADMIN] },
    { name: 'Rastreamento', icon: MapPin, roles: [UserRoles.ADMIN] },
    { name: 'Mapa Diário', icon: MapPin, roles: [UserRoles.ADMIN] },
    { name: 'Expedição', icon: Truck, roles: [UserRoles.ADMIN, UserRoles.SALES] },
    { name: 'Roteiro', icon: MapPin, roles: [UserRoles.ADMIN, UserRoles.DRIVER] },
    { name: 'Carga', icon: Package, roles: [UserRoles.ADMIN, UserRoles.DRIVER] },
    { name: 'Bases de Dados', icon: Database, roles: [UserRoles.ADMIN] },
    { name: 'Histórico', icon: History, roles: [UserRoles.ADMIN] },
    { name: 'Ajustes', icon: Settings, roles: [UserRoles.ADMIN] },
    { name: 'IA', icon: Sparkles, roles: [UserRoles.ADMIN] },
  ];

  const tabs = allTabs.filter(tab => !tab.roles || tab.roles.includes(userRole as UserRoles));

  const globalSearchResults = globalSearch 
    ? orders.filter(o => 
        o.entityName.toLowerCase().includes(globalSearch.toLowerCase()) || 
        o.regNumber.includes(globalSearch) ||
        o.invoice.includes(globalSearch)
      ).slice(0, 5)
    : [];

  return (
    <div className="min-h-screen flex flex-col dark:bg-voltim-dark dark:text-white">
      <ToastContainer toasts={toasts} removeToast={removeToast} />
      {/* Header */}
      <header className="bg-voltim-dark text-white px-6 py-3 flex items-center justify-between shadow-lg z-10">
        <div className="flex items-center gap-8">
          <div className="flex items-center gap-4">
            <Logo className="w-32" />
            <div className="ml-2">
              <h1 className="text-lg font-bold tracking-tight leading-none">VOLTIM</h1>
              <p className="text-[10px] opacity-60 uppercase tracking-widest">Protocolo Ficheiros <span className="bg-blue-500/20 px-1 rounded">{userRole ? userRole.split(' ')[0] : 'Admin'}</span></p>
            </div>
          </div>
          
          {/* Global Search */}
          <div className="relative hidden md:block w-96">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={16} />
            <input 
              type="text" 
              placeholder="Buscar pedido, cliente ou NF..." 
              className="w-full pl-10 pr-4 py-2 bg-white/10 border border-white/10 rounded-xl text-sm text-white placeholder:text-slate-400 focus:outline-none focus:bg-white/20 transition-all"
              value={globalSearch}
              onChange={(e) => setGlobalSearch(e.target.value)}
            />
            {globalSearch && (
              <div className="absolute top-full left-0 w-full mt-2 bg-white dark:bg-slate-900 rounded-xl shadow-xl overflow-hidden text-slate-800 dark:text-slate-100 z-50 border border-transparent dark:border-slate-800">
                {globalSearchResults.length > 0 ? (
                  globalSearchResults.map(order => (
                    <div 
                      key={order.id} 
                      className="p-3 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer border-b border-slate-100 dark:border-slate-800 last:border-0"
                      onClick={() => {
                        // Ideally navigate to the order or open details
                        setGlobalSearch('');
                        addToast(`Pedido ${order.regNumber} de ${order.entityName} encontrado na aba ${order.status}`, 'info');
                      }}
                    >
                      <p className="text-xs font-bold text-voltim-dark dark:text-slate-100">{order.entityName}</p>
                      <div className="flex justify-between mt-1">
                        <span className="text-[10px] text-slate-500 dark:text-slate-400 uppercase">{order.operation}</span>
                        <span className="text-[10px] font-bold text-voltim-purple bg-voltim-purple/10 px-2 rounded-full">{order.status}</span>
                      </div>
                    </div>
                  ))
                ) : (
                  <div className="p-4 text-center text-xs text-slate-400 dark:text-slate-500">Nenhum resultado encontrado.</div>
                )}
              </div>
            )}
          </div>
        </div>

        <div className="flex items-center gap-6">
          <NotificationCenter />
          {serverStatus === 'offline' ? (
            <div className="bg-red-500/20 text-red-400 px-4 py-1.5 rounded-full flex items-center gap-2 text-xs font-semibold border border-red-500/30 animate-pulse">
              <div className="w-2 h-2 bg-red-500 rounded-full" />
              Servidor Offline
            </div>
          ) : serverStatus === 'online' ? (
            <div className="bg-emerald-500/20 text-emerald-400 px-4 py-1.5 rounded-full flex items-center gap-2 text-xs font-semibold border border-emerald-500/30">
              <div className="w-2 h-2 bg-emerald-500 rounded-full" />
              Servidor Online
            </div>
          ) : (
            <div className="bg-slate-500/20 text-slate-400 px-4 py-1.5 rounded-full flex items-center gap-2 text-xs font-semibold border border-slate-500/30">
              <div className="w-2 h-2 bg-slate-500 rounded-full animate-spin" />
              Verificando...
            </div>
          )}
          <div className="text-right">
            <p className="text-xl font-bold leading-none">{currentTime.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</p>
            <p className="text-[10px] opacity-60 uppercase tracking-widest">
              {currentTime.toLocaleDateString('pt-BR', { weekday: 'short', day: '2-digit', month: 'short' }).replace('.', '')}
            </p>
          </div>
          <div className="bg-voltim-green/20 text-voltim-green px-4 py-1.5 rounded-full flex items-center gap-2 text-xs font-semibold border border-voltim-green/30">
            <CheckCircle2 size={14} />
            Emissões Sincronizadas
          </div>
          <button 
            onClick={() => { 
              setIsAuthenticated(false); 
              setCurrentUser(''); 
              setUserRole('');
              localStorage.removeItem('voltim_auth');
              localStorage.removeItem('voltim_user');
              localStorage.removeItem('voltim_role');
            }}
            className="bg-white/10 hover:bg-white/20 px-4 py-1.5 rounded-lg text-xs font-medium transition-colors border border-white/10"
          >
            Fechar a Operação
          </button>
          <button 
            onClick={toggleDarkMode}
            className="flex items-center gap-2 bg-white/10 hover:bg-white/20 px-3 py-1.5 rounded-lg text-xs font-medium transition-colors border border-white/10"
            title={isDarkMode ? "Mudar para Tema Claro" : "Mudar para Tema Escuro"}
          >
            {isDarkMode ? <Sun size={14} /> : <Moon size={14} />}
            <span className="hidden sm:inline">{isDarkMode ? 'Modo Claro' : 'Modo Escuro'}</span>
          </button>
        </div>
      </header>

      {/* Database Warning Banner */}
      {missingTables.length > 0 && (
        <div className="bg-amber-50 dark:bg-amber-900/20 border-b border-amber-200 dark:border-amber-900/30 px-6 py-2 flex items-center justify-between">
          <div className="flex items-center gap-3 text-amber-800 dark:text-amber-200">
            <AlertTriangle size={18} className="text-amber-600 dark:text-amber-500" />
            <p className="text-xs font-medium">
              <span className="font-bold">Atenção:</span> Tabelas ausentes no banco de dados ({missingTables.join(', ')}). 
              O sistema está operando em modo de fallback (memória).
            </p>
          </div>
          <button 
            onClick={() => addToast('Execute as migrações no painel do Supabase para sincronizar.', 'info')}
            className="text-[10px] font-black uppercase tracking-widest text-amber-700 dark:text-amber-400 hover:text-amber-900 dark:hover:text-amber-200 bg-amber-200/50 dark:bg-amber-900/40 px-3 py-1 rounded-lg transition-colors"
          >
            Como Resolver?
          </button>
        </div>
      )}

      {/* Navigation */}
      <nav className="bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 px-6 flex items-center justify-start gap-2 overflow-x-auto no-scrollbar">
        {tabs.map((tab) => (
          <button
            key={tab.name}
            onClick={() => setActiveTab(tab.name)}
            className={`nav-tab flex items-center gap-2 whitespace-nowrap ${activeTab === tab.name ? 'nav-tab-active' : 'text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-200'}`}
          >
            {/* <tab.icon size={18} /> */}
            {tab.name}
          </button>
        ))}
      </nav>

      {/* Main Content */}
      <main className="flex-1 p-6 overflow-y-auto">
        <AnimatePresence mode="wait">
          <motion.div
            key={activeTab}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            transition={{ duration: 0.2 }}
          >
            {activeTab === 'Mapa Diário' && <DailyMapView orders={orders} addToast={addToast} />}
            {activeTab === 'Expedição' && <ExpeditionView entities={entities} setEntities={setEntities} syncEntity={syncEntity} orders={orders} setOrders={setOrders} syncOrder={syncOrder} carriers={carriers} currentUser={currentUser} userRole={userRole} addToast={addToast} defaultTab={expeditionDefaultTab} />}
            {activeTab === 'Roteiro' && <RoutingView orders={orders} entities={entities} carriers={carriers} setOrders={setOrders} syncOrder={syncOrder} currentUser={currentUser} userRole={userRole} addToast={addToast} />}
            {activeTab === 'Carga' && (
              <LoadView 
                orders={orders.filter(o => {
                  if (o.status !== OrderStatus.ROTEIRO) return false;
                  if (userRole === UserRoles.DRIVER) {
                    const latestRoute = o.routingHistory && o.routingHistory.length > 0 
                      ? o.routingHistory[o.routingHistory.length - 1] 
                      : null;
                    return latestRoute && latestRoute.driver.toLowerCase() === currentUser.toLowerCase();
                  }
                  return true;
                })} 
              />
            )}
            {activeTab === 'Bases de Dados' && <DatabaseView entities={entities} setEntities={setEntities} orders={orders} setOrders={setOrders} carriers={carriers} setCarriers={setCarriers} syncCarrier={syncCarrier} deleteCarrier={deleteCarrier} syncOrder={syncOrder} deleteOrder={deleteOrder} syncEntity={syncEntity} deleteEntity={deleteEntity} currentUser={currentUser} addToast={addToast} />}
            {activeTab === 'Histórico' && <HistoryView orders={orders} carriers={carriers} entities={entities} setOrders={setOrders} syncOrder={syncOrder} currentUser={currentUser} addToast={addToast} />}
            {activeTab === 'Ajustes' && <SettingsView addToast={addToast} onBackup={handleBackup} onRestore={handleRestore} />}
            {activeTab === 'IA' && <AIView />}
            {activeTab === 'Visão Geral' && <DashboardView orders={orders} onNavigate={(tab) => {
              setActiveTab(tab);
              if (tab === 'Expedição') {
                setExpeditionDefaultTab('DELAYED');
              } else {
                setExpeditionDefaultTab(OrderStatus.EXPEDICAO);
              }
            }} />}
            {activeTab === 'Rastreamento' && <TrackingView />}
          </motion.div>
        </AnimatePresence>
      </main>
      <Chat currentUser={currentUser} userRole={userRole} />
    </div>
  );
}

