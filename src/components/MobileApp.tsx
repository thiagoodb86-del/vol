import React, { useState, useEffect, useRef } from 'react';
import { 
  Truck, 
  MapPin, 
  Package, 
  CheckCircle2, 
  Clock, 
  Phone, 
  Navigation, 
  Camera, 
  ChevronRight, 
  LogOut, 
  UserCircle,
  Menu,
  Bell,
  Check,
  AlertTriangle,
  X,
  Info,
  Calendar,
  Search,
  LayoutDashboard,
  History,
  Scan,
  Shield,
  Map,
  List
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { Order, OrderStatus, Entity } from '../types';
import Chat from './Chat';
import { Logo } from './Logo';
import { supabase } from '../lib/supabase';
import SignatureCanvas from 'react-signature-canvas';
import { RouteMap } from './RouteMap';

interface MobileAppProps {
  currentUser: string;
  userRole: string;
  orders: Order[];
  entities: Entity[];
  setOrders: React.Dispatch<React.SetStateAction<Order[]>>;
  syncOrder: (order: Order) => Promise<void>;
  onLogout: () => void;
  addToast: (message: string, type?: any) => void;
}

export default function MobileApp({ 
  currentUser, 
  userRole, 
  orders, 
  entities, 
  setOrders, 
  syncOrder, 
  onLogout,
  addToast 
}: MobileAppProps) {
  const [activeTab, setActiveTab] = useState('home');
  const [viewMode, setViewMode] = useState<'LIST' | 'MAP'>('LIST');
  const [selectedOrder, setSelectedOrder] = useState<Order | null>(null);
  const [showProofModal, setShowProofModal] = useState(false);
  const [showNotDeliveredModal, setShowNotDeliveredModal] = useState(false);
  const [proofData, setProofData] = useState({
    responsible: '',
    doc: '',
    notes: '',
    photo: ''
  });
  const [isTracking, setIsTracking] = useState(false);
  const watchIdRef = useRef<number | null>(null);
  const channelRef = useRef<any>(null);
  const sigCanvas = useRef<SignatureCanvas>(null);

  // Initialize Supabase channel for tracking
  useEffect(() => {
    if (supabase) {
      channelRef.current = supabase.channel('tracking');
      channelRef.current.subscribe();
    }
    
    return () => {
      if (channelRef.current && supabase) {
        supabase.removeChannel(channelRef.current).catch(console.error);
      }
      if (watchIdRef.current !== null) navigator.geolocation.clearWatch(watchIdRef.current);
    };
  }, []);

  // Start tracking when on a route
  useEffect(() => {
    const hasActiveRoute = orders.some(o => o.status === OrderStatus.ROTEIRO);
    
    if (hasActiveRoute && !isTracking) {
      startTracking();
    } else if (!hasActiveRoute && isTracking) {
      stopTracking();
    }
  }, [orders]);

  const startTracking = () => {
    if (!navigator.geolocation) {
      addToast("Geolocalização não suportada neste navegador.", "error");
      return;
    }

    setIsTracking(true);
    addToast("Rastreamento de rota iniciado.", "success");
    watchIdRef.current = navigator.geolocation.watchPosition(
      async (position) => {
        if (channelRef.current) {
          try {
            await channelRef.current.track({
              user: currentUser,
              lat: position.coords.latitude,
              lng: position.coords.longitude,
              timestamp: new Date().toISOString()
            });
          } catch (err) {
            console.error("Error tracking location:", err);
          }
        }
      },
      (error) => {
        console.error("Tracking error:", error);
        addToast("Erro ao obter localização. Verifique as permissões de GPS.", "error");
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 0 }
    );
  };

  const stopTracking = () => {
    if (watchIdRef.current !== null) {
      navigator.geolocation.clearWatch(watchIdRef.current);
      watchIdRef.current = null;
    }
    setIsTracking(false);
    addToast("Rastreamento de rota encerrado.", "info");
  };

  const routingOrders = orders.filter(o => o.status === OrderStatus.ROTEIRO || o.status === OrderStatus.ENTREGUE);
  const pendingOrders = routingOrders.filter(o => o.status === OrderStatus.ROTEIRO);
  const completedOrders = routingOrders.filter(o => o.status === OrderStatus.ENTREGUE);

  const nextOrder = pendingOrders[0];

  const handleUpdateStatus = async (id: string, status: OrderStatus, proof?: any) => {
    const order = orders.find(o => o.id === id);
    if (!order) return;

    const newHistory = [...(order.history || []), { status, timestamp: new Date().toISOString(), user: currentUser }];
    const updatedOrder = { ...order, status, history: newHistory, deliveryProof: proof || order.deliveryProof };
    
    setOrders(prev => prev.map(o => o.id === id ? updatedOrder : o));
    try {
      await syncOrder(updatedOrder);
      addToast(`Pedido ${status === OrderStatus.ENTREGUE ? 'entregue' : 'atualizado'} com sucesso!`, 'success');
    } catch (error) {
      console.error("Error updating order status:", error);
      
      // Offline Queue Logic
      if (!navigator.onLine) {
        addToast("Sem conexão. O pedido será sincronizado quando houver internet.", "info");
        const offlineQueue = JSON.parse(localStorage.getItem('voltim_offline_queue') || '[]');
        offlineQueue.push(updatedOrder);
        localStorage.setItem('voltim_offline_queue', JSON.stringify(offlineQueue));
      } else {
        addToast("Erro ao atualizar status do pedido.", "error");
      }
    }
  };

  // Sync offline queue when online
  useEffect(() => {
    const handleOnline = async () => {
      const offlineQueue = JSON.parse(localStorage.getItem('voltim_offline_queue') || '[]');
      if (offlineQueue.length > 0) {
        addToast(`Sincronizando ${offlineQueue.length} pedidos offline...`, 'info');
        
        const remainingQueue = [];
        for (const order of offlineQueue) {
          try {
            await syncOrder(order);
          } catch (err) {
            console.error("Failed to sync offline order:", err);
            remainingQueue.push(order);
          }
        }
        
        localStorage.setItem('voltim_offline_queue', JSON.stringify(remainingQueue));
        if (remainingQueue.length === 0) {
          addToast("Todos os pedidos offline foram sincronizados!", 'success');
        } else {
          addToast(`${remainingQueue.length} pedidos falharam ao sincronizar.`, 'error');
        }
      }
    };

    window.addEventListener('online', handleOnline);
    return () => window.removeEventListener('online', handleOnline);
  }, [syncOrder, addToast]);

  const handleConfirmDelivery = () => {
    if (!selectedOrder) return;
    
    const signatureData = sigCanvas.current?.isEmpty() ? '' : sigCanvas.current?.getTrimmedCanvas().toDataURL('image/png');

    const proof = {
      ...proofData,
      signature: signatureData || '',
      timestamp: new Date().toISOString()
    };

    handleUpdateStatus(selectedOrder.id, OrderStatus.ENTREGUE, proof).catch(err => {
      console.error("Error updating status:", err);
      addToast("Erro ao atualizar status do pedido.", "error");
    });
    setShowProofModal(false);
    setSelectedOrder(null);
    setProofData({ responsible: '', doc: '', notes: '', photo: '' });
    sigCanvas.current?.clear();
  };

  const handleNotDelivered = (reason: string) => {
    if (!selectedOrder) return;
    
    const proof = {
      responsible: '',
      doc: '',
      notes: reason,
      photo: '',
      timestamp: new Date().toISOString(),
      isFailure: true
    };

    handleUpdateStatus(selectedOrder.id, OrderStatus.NAO_ENTREGUE, proof).catch(err => {
      console.error("Error updating status:", err);
      addToast("Erro ao atualizar status do pedido.", "error");
    });
    setShowNotDeliveredModal(false);
    setSelectedOrder(null);
  };

  const openInMaps = (address: string) => {
    const url = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(address)}`;
    window.open(url, '_blank');
  };

  const callPhone = (phone: string) => {
    window.open(`tel:${phone.replace(/\D/g, '')}`, '_self');
  };

  return (
    <div className="fixed inset-0 bg-slate-50 flex flex-col font-sans text-slate-900 overflow-hidden">
      {/* Top Bar */}
      <header className="bg-voltim-dark text-white px-5 py-4 flex items-center justify-between shadow-md z-20">
        <div className="flex items-center gap-3">
          <Logo className="w-24" />
          <div>
            <h1 className="text-sm font-black tracking-tight">VOLTIM MOBILE</h1>
            <p className="text-[9px] opacity-60 uppercase tracking-widest font-bold">{currentUser}</p>
          </div>
        </div>
        <div className="flex items-center gap-4">
          {isTracking && (
            <div className="flex items-center gap-1.5 bg-green-500/20 px-2 py-1 rounded-lg border border-green-500/30">
              <div className="w-1.5 h-1.5 bg-green-500 rounded-full animate-pulse" />
              <span className="text-[8px] font-black text-green-400 uppercase tracking-widest">GPS Ativo</span>
            </div>
          )}
          <button className="relative">
            <Bell size={20} className="text-slate-300" />
            <span className="absolute -top-1 -right-1 w-2 h-2 bg-voltim-accent rounded-full border border-voltim-dark"></span>
          </button>
          <button onClick={onLogout}>
            <LogOut size={20} className="text-slate-300" />
          </button>
        </div>
      </header>

      {/* Main Content Area */}
      <main className="flex-1 overflow-y-auto pb-24">
        <AnimatePresence mode="wait">
          {activeTab === 'home' && (
            <motion.div 
              key="home"
              initial={{ opacity: 0, x: -20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: 20 }}
              className="p-5 space-y-6"
            >
              {/* Welcome Card */}
              <div className="bg-voltim-purple rounded-3xl p-6 text-white shadow-xl shadow-voltim-purple/20 relative overflow-hidden">
                <div className="relative z-10">
                  <p className="text-xs font-bold opacity-80 uppercase tracking-widest mb-1">Bom trabalho, {currentUser.split(' ')[0]}!</p>
                  <h2 className="text-2xl font-black tracking-tighter leading-tight mb-4">Você tem {pendingOrders.length} entregas pendentes hoje.</h2>
                  <div className="flex gap-3">
                    <div className="bg-white/20 backdrop-blur-md rounded-2xl px-4 py-2 flex items-center gap-2">
                      <Truck size={14} />
                      <span className="text-xs font-bold">{completedOrders.length} Concluídas</span>
                    </div>
                  </div>
                </div>
                <div className="absolute -right-10 -bottom-10 opacity-10">
                  <Truck size={180} />
                </div>
              </div>

              {/* Next Delivery Card */}
              <div className={`p-6 rounded-3xl border transition-all ${isTracking ? 'bg-emerald-50 border-emerald-100 shadow-lg shadow-emerald-500/10' : 'bg-white border-slate-100 shadow-sm'}`}>
                <div className="flex items-center justify-between mb-4">
                  <div className="flex items-center gap-3">
                    <div className={`p-3 rounded-xl ${isTracking ? 'bg-emerald-500 text-white animate-pulse' : 'bg-slate-100 text-slate-400'}`}>
                      <Navigation size={20} />
                    </div>
                    <div>
                      <h3 className="font-black text-sm text-voltim-dark uppercase tracking-tight">Rastreamento GPS</h3>
                      <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">{isTracking ? 'Localização em tempo real ativa' : 'Inicie para compartilhar sua posição'}</p>
                    </div>
                  </div>
                </div>
                <button 
                  onClick={isTracking ? stopTracking : startTracking}
                  className={`w-full py-4 rounded-2xl font-black text-[10px] uppercase tracking-widest transition-all ${isTracking ? 'bg-red-500 text-white hover:bg-red-600 shadow-lg shadow-red-500/20' : 'bg-voltim-purple text-white hover:bg-purple-700 shadow-lg shadow-voltim-purple/20'}`}
                >
                  {isTracking ? 'Encerrar Rota / Parar GPS' : 'Iniciar Rota / Ativar GPS'}
                </button>
              </div>

              {/* Next Delivery Card */}
              {nextOrder ? (
                <div className="space-y-3">
                  <h3 className="text-xs font-black text-slate-400 uppercase tracking-widest px-1">Próxima Parada</h3>
                  <div className="bg-white rounded-3xl p-5 shadow-lg border border-slate-100">
                    <div className="flex items-start justify-between mb-4">
                      <div className="flex items-center gap-3">
                        <div className="w-12 h-12 bg-voltim-purple/10 rounded-2xl flex items-center justify-center text-voltim-purple">
                          <MapPin size={24} />
                        </div>
                        <div>
                          <h4 className="font-black text-slate-800 leading-tight">{nextOrder.entityName}</h4>
                          <div className="flex items-center gap-2 mt-0.5">
                            <p className="text-[10px] text-slate-400 font-bold uppercase tracking-tighter">{nextOrder.operation}</p>
                            <span className="flex items-center gap-1 bg-blue-50 text-blue-600 px-1.5 py-0.5 rounded-md text-[8px] font-black uppercase tracking-widest animate-pulse">
                              <div className="w-1 h-1 bg-blue-600 rounded-full" />
                              Em Rota
                            </span>
                          </div>
                        </div>
                      </div>
                      {nextOrder.isUrgent && (
                        <div className="bg-orange-100 text-orange-600 p-2 rounded-xl">
                          <AlertTriangle size={16} />
                        </div>
                      )}
                    </div>
                    
                    <div className="bg-slate-50 rounded-2xl p-4 mb-5">
                      <p className="text-[11px] text-slate-500 font-medium leading-relaxed">
                        {nextOrder.entityAddress || 'Endereço não disponível'}
                      </p>
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                      <button 
                        onClick={() => openInMaps(nextOrder.entityAddress || '')}
                        className="bg-slate-100 text-slate-700 py-3 rounded-2xl text-[10px] font-black uppercase tracking-widest flex items-center justify-center gap-2"
                      >
                        <Navigation size={14} /> Rota
                      </button>
                      <button 
                        onClick={() => setSelectedOrder(nextOrder)}
                        className="bg-voltim-accent text-voltim-dark py-3 rounded-2xl text-[10px] font-black uppercase tracking-widest flex items-center justify-center gap-2 shadow-lg shadow-voltim-accent/20"
                      >
                        <Check size={14} /> Detalhes
                      </button>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="bg-green-50 border border-green-100 rounded-3xl p-8 text-center space-y-3">
                  <div className="w-16 h-16 bg-green-100 text-green-600 rounded-full flex items-center justify-center mx-auto">
                    <CheckCircle2 size={32} />
                  </div>
                  <h3 className="text-lg font-black text-green-800 tracking-tight">Tudo pronto!</h3>
                  <p className="text-sm text-green-600 font-medium">Você concluiu todas as entregas do roteiro atual.</p>
                </div>
              )}

              {/* Quick Stats */}
              <div className="grid grid-cols-2 gap-4">
                <div className="bg-white rounded-3xl p-5 shadow-md border border-slate-100">
                  <p className="text-[9px] font-black text-slate-400 uppercase tracking-widest mb-1">Volume Total</p>
                  <p className="text-xl font-black text-voltim-dark tracking-tighter">
                    {routingOrders.reduce((acc, o) => acc + (o.cubicMeters || 0), 0).toFixed(2)} <span className="text-[10px] text-slate-400">m³</span>
                  </p>
                </div>
                <div className="bg-white rounded-3xl p-5 shadow-md border border-slate-100">
                  <p className="text-[9px] font-black text-slate-400 uppercase tracking-widest mb-1">Paradas</p>
                  <p className="text-xl font-black text-voltim-dark tracking-tighter">
                    {completedOrders.length} <span className="text-[10px] text-slate-400">/ {routingOrders.length}</span>
                  </p>
                </div>
              </div>
            </motion.div>
          )}

          {activeTab === 'list' && (
            <motion.div 
              key="list"
              initial={{ opacity: 0, x: -20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: 20 }}
              className="p-5 space-y-4"
            >
              <div className="flex items-center justify-between mb-2">
                <h3 className="text-xl font-black text-voltim-dark tracking-tight">Lista de Entregas</h3>
                <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-xl">
                  <button 
                    onClick={() => setViewMode('LIST')}
                    className={`p-2 rounded-lg transition-all ${viewMode === 'LIST' ? 'bg-white text-voltim-purple shadow-sm' : 'text-slate-400'}`}
                  >
                    <List size={16} />
                  </button>
                  <button 
                    onClick={() => setViewMode('MAP')}
                    className={`p-2 rounded-lg transition-all ${viewMode === 'MAP' ? 'bg-white text-voltim-purple shadow-sm' : 'text-slate-400'}`}
                  >
                    <Map size={16} />
                  </button>
                </div>
              </div>
              
              {routingOrders.length > 0 ? (
                viewMode === 'MAP' ? (
                  <div className="bg-white rounded-2xl p-2 shadow-sm border border-slate-100">
                    <RouteMap 
                      orders={routingOrders.filter(o => o.status === OrderStatus.ROTEIRO)} 
                      origin="Estrada da Lagoa, 1951 - Vargem Grande Paulista, SP" 
                    />
                  </div>
                ) : (
                  <div className="space-y-3">
                    {routingOrders.map((order, idx) => (
                    <div 
                      key={order.id}
                      onClick={() => setSelectedOrder(order)}
                      className={`bg-white rounded-2xl p-4 shadow-sm border flex items-center justify-between transition-all active:scale-95 ${order.status === OrderStatus.ENTREGUE ? 'border-green-100 opacity-70' : 'border-slate-100'}`}
                    >
                      <div className="flex items-center gap-4">
                        <div className={`w-10 h-10 rounded-xl flex items-center justify-center font-black text-xs ${order.status === OrderStatus.ENTREGUE ? 'bg-green-100 text-green-600' : 'bg-slate-100 text-slate-400'}`}>
                          {idx + 1}
                        </div>
                        <div>
                          <h4 className="text-sm font-bold text-slate-800 leading-none">{order.entityName}</h4>
                          <div className="flex items-center gap-2 mt-1">
                            <p className="text-[10px] text-slate-400 font-medium truncate max-w-[120px]">{order.entityAddress}</p>
                            {order.status === OrderStatus.ROTEIRO && (
                              <span className="bg-blue-50 text-blue-600 px-1.5 py-0.5 rounded-md text-[7px] font-black uppercase tracking-widest flex items-center gap-1">
                                <div className="w-1 h-1 bg-blue-600 rounded-full animate-pulse" />
                                Em Rota
                              </span>
                            )}
                          </div>
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        {order.status === OrderStatus.ENTREGUE ? (
                          <CheckCircle2 size={18} className="text-green-500" />
                        ) : (
                          <ChevronRight size={18} className="text-slate-300" />
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )) : (
                <div className="flex flex-col items-center justify-center py-20 text-slate-400 space-y-4">
                  <Package size={48} className="opacity-20" />
                  <p className="text-sm font-bold">Nenhuma entrega no roteiro.</p>
                </div>
              )}
            </motion.div>
          )}

          {activeTab === 'history' && (
            <motion.div 
              key="history"
              initial={{ opacity: 0, x: -20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: 20 }}
              className="p-5"
            >
              <h3 className="text-xl font-black text-voltim-dark tracking-tight mb-6">Meu Histórico</h3>
              <div className="space-y-6">
                {completedOrders.length > 0 ? (
                  completedOrders.map((order) => (
                    <div key={order.id} className="relative pl-8 border-l-2 border-slate-100 pb-6 last:pb-0">
                      <div className="absolute -left-[9px] top-0 w-4 h-4 bg-green-500 rounded-full border-4 border-white shadow-sm"></div>
                      <div className="bg-white rounded-2xl p-4 shadow-sm border border-slate-100">
                        <div className="flex justify-between items-start mb-2">
                          <h4 className="text-sm font-bold text-slate-800">{order.entityName}</h4>
                          <span className="text-[9px] font-black text-slate-400 uppercase">{new Date(order.deliveryProof?.timestamp || '').toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                        </div>
                        <p className="text-[10px] text-slate-500 mb-3">{order.operation}</p>
                        <div className="flex items-center gap-2 text-[9px] font-bold text-green-600 bg-green-50 w-fit px-2 py-1 rounded-md">
                          <Check size={10} /> ENTREGUE COM SUCESSO
                        </div>
                      </div>
                    </div>
                  ))
                ) : (
                  <div className="text-center py-20 text-slate-400">
                    <p className="text-sm font-bold">Nenhuma entrega concluída ainda.</p>
                  </div>
                )}
              </div>
            </motion.div>
          )}

          {activeTab === 'profile' && (
            <motion.div 
              key="profile"
              initial={{ opacity: 0, x: -20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: 20 }}
              className="p-5 space-y-6"
            >
              <h3 className="text-xl font-black text-voltim-dark tracking-tight mb-2">Meu Perfil</h3>
              
              <div className="bg-white rounded-3xl p-6 shadow-lg border border-slate-100 flex flex-col items-center text-center">
                <div className="w-24 h-24 bg-voltim-purple/10 rounded-full flex items-center justify-center text-voltim-purple mb-4">
                  <UserCircle size={64} />
                </div>
                <h4 className="text-lg font-black text-slate-800">{currentUser}</h4>
                <p className="text-xs font-bold text-slate-400 uppercase tracking-widest mt-1">{userRole}</p>
              </div>

              <div className="space-y-3">
                <div className="bg-white rounded-2xl p-4 shadow-sm border border-slate-100 flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 bg-slate-50 rounded-xl flex items-center justify-center text-slate-400">
                      <Bell size={20} />
                    </div>
                    <span className="text-sm font-bold text-slate-700">Notificações</span>
                  </div>
                  <div className="w-12 h-6 bg-voltim-purple rounded-full relative">
                    <div className="absolute right-1 top-1 w-4 h-4 bg-white rounded-full shadow-sm"></div>
                  </div>
                </div>

                <div className="bg-white rounded-2xl p-4 shadow-sm border border-slate-100 flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 bg-slate-50 rounded-xl flex items-center justify-center text-slate-400">
                      <Shield size={20} />
                    </div>
                    <span className="text-sm font-bold text-slate-700">Segurança</span>
                  </div>
                  <ChevronRight size={18} className="text-slate-300" />
                </div>

                <div className="bg-white rounded-2xl p-4 shadow-sm border border-slate-100 flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 bg-slate-50 rounded-xl flex items-center justify-center text-slate-400">
                      <Info size={20} />
                    </div>
                    <span className="text-sm font-bold text-slate-700">Sobre o App</span>
                  </div>
                  <span className="text-[10px] font-black text-slate-300">v2.4.0</span>
                </div>
              </div>

              <button 
                onClick={onLogout}
                className="w-full bg-red-50 text-red-600 py-4 rounded-2xl text-xs font-black uppercase tracking-widest flex items-center justify-center gap-2 border border-red-100"
              >
                <LogOut size={18} /> Sair da Conta
              </button>
            </motion.div>
          )}
        </AnimatePresence>
      </main>

      {/* Order Detail Overlay */}
      <AnimatePresence>
        {selectedOrder && (
          <motion.div 
            initial={{ y: '100%' }}
            animate={{ y: 0 }}
            exit={{ y: '100%' }}
            transition={{ type: 'spring', damping: 25, stiffness: 200 }}
            className="fixed inset-0 z-50 bg-white flex flex-col"
          >
            <div className="p-5 border-b border-slate-100 flex items-center justify-between">
              <button onClick={() => setSelectedOrder(null)} className="p-2 bg-slate-100 rounded-full">
                <X size={20} className="text-slate-500" />
              </button>
              <h3 className="text-sm font-black text-voltim-dark uppercase tracking-widest">Detalhes da Operação</h3>
              <div className="w-10"></div>
            </div>

            <div className="flex-1 overflow-y-auto p-6 space-y-8">
              <div className="space-y-2">
                <div className="flex items-center gap-2 text-[10px] font-black text-voltim-purple uppercase tracking-widest">
                  <Package size={12} /> Pedido #{selectedOrder.regNumber}
                </div>
                <h2 className="text-3xl font-black text-voltim-dark tracking-tighter leading-tight">{selectedOrder.entityName}</h2>
                <div className="flex gap-2">
                  <span className="bg-slate-100 text-slate-600 px-3 py-1 rounded-full text-[9px] font-black uppercase tracking-widest">{selectedOrder.operation}</span>
                  {selectedOrder.status === OrderStatus.ROTEIRO && (
                    <span className="bg-blue-50 text-blue-600 px-3 py-1 rounded-full text-[9px] font-black uppercase tracking-widest flex items-center gap-1.5">
                      <div className="w-1.5 h-1.5 bg-blue-600 rounded-full animate-pulse" />
                      Pedido em Rota
                    </span>
                  )}
                  {selectedOrder.isUrgent && <span className="bg-orange-100 text-orange-600 px-3 py-1 rounded-full text-[9px] font-black uppercase tracking-widest">Urgente</span>}
                </div>
              </div>

              <div className="space-y-4">
                <div className="bg-slate-50 rounded-3xl p-5 space-y-4">
                  <div className="flex items-start gap-4">
                    <div className="p-3 bg-white rounded-2xl text-slate-400 shadow-sm">
                      <MapPin size={20} />
                    </div>
                    <div className="flex-1">
                      <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1">Endereço de Entrega</p>
                      <p className="text-xs font-bold text-slate-700 leading-relaxed">{selectedOrder.entityAddress}</p>
                    </div>
                  </div>
                  <div className="flex gap-2">
                    <button 
                      onClick={() => openInMaps(selectedOrder.entityAddress || '')}
                      className="flex-1 bg-white border border-slate-200 text-blue-600 py-3 rounded-2xl text-[10px] font-black uppercase tracking-widest flex items-center justify-center gap-2 shadow-sm"
                    >
                      <Navigation size={14} /> Abrir no Mapa
                    </button>
                    {entities.find(e => e.id === selectedOrder.entityId)?.phone && (
                      <button 
                        onClick={() => callPhone(entities.find(e => e.id === selectedOrder.entityId)?.phone || '')}
                        className="flex-1 bg-white border border-slate-200 text-green-600 py-3 rounded-2xl text-[10px] font-black uppercase tracking-widest flex items-center justify-center gap-2 shadow-sm"
                      >
                        <Phone size={14} /> Ligar
                      </button>
                    )}
                  </div>
                </div>

                <div className="bg-slate-50 rounded-3xl p-5">
                   <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-3">Itens da Carga</p>
                   <div className="space-y-2">
                     {selectedOrder.cargoItems && selectedOrder.cargoItems.length > 0 ? (
                       selectedOrder.cargoItems.map((item, i) => (
                         <div key={i} className="flex justify-between items-center bg-white p-3 rounded-xl shadow-sm">
                           <span className="text-xs font-bold text-slate-700">{item.itemId}</span>
                           <span className="bg-voltim-purple text-white px-2 py-0.5 rounded-lg text-[10px] font-black">{item.quantity}x</span>
                         </div>
                       ))
                     ) : (
                       <p className="text-xs text-slate-400 italic">Nenhum item detalhado.</p>
                     )}
                   </div>
                </div>

                {selectedOrder.notes && (
                  <div className="bg-yellow-50 border border-yellow-100 rounded-3xl p-5">
                    <p className="text-[10px] font-black text-yellow-700 uppercase tracking-widest mb-1">Observações</p>
                    <p className="text-xs text-yellow-800 font-medium">{selectedOrder.notes}</p>
                  </div>
                )}
              </div>

              {selectedOrder.status !== OrderStatus.ENTREGUE && selectedOrder.status !== OrderStatus.NAO_ENTREGUE ? (
                <div className="flex flex-col gap-3">
                  <button 
                    onClick={() => setShowProofModal(true)}
                    className="w-full bg-voltim-dark text-white py-5 rounded-3xl text-xs font-black uppercase tracking-widest shadow-2xl shadow-voltim-dark/30 active:scale-95 transition-all"
                  >
                    Confirmar Entrega
                  </button>
                  <button 
                    onClick={() => setShowNotDeliveredModal(true)}
                    className="w-full bg-red-50 text-red-600 py-4 rounded-3xl text-xs font-black uppercase tracking-widest border border-red-100 active:scale-95 transition-all"
                  >
                    Não Entregue / Devolução
                  </button>
                </div>
              ) : (
                <div className={`rounded-3xl p-6 flex flex-col items-center text-center space-y-2 border ${selectedOrder.status === OrderStatus.ENTREGUE ? 'bg-green-50 border-green-100' : 'bg-red-50 border-red-100'}`}>
                  {selectedOrder.status === OrderStatus.ENTREGUE ? (
                    <>
                      <CheckCircle2 size={32} className="text-green-500" />
                      <h4 className="font-black text-green-800 uppercase tracking-widest text-xs">Entrega Concluída</h4>
                    </>
                  ) : (
                    <>
                      <AlertTriangle size={32} className="text-red-500" />
                      <h4 className="font-black text-red-800 uppercase tracking-widest text-xs">Não Entregue</h4>
                      {selectedOrder.deliveryProof?.notes && (
                        <p className="text-[10px] text-red-600 font-bold italic">Motivo: {selectedOrder.deliveryProof.notes}</p>
                      )}
                    </>
                  )}
                  <p className={`text-[10px] font-bold ${selectedOrder.status === OrderStatus.ENTREGUE ? 'text-green-600' : 'text-red-600'}`}>
                    {new Date(selectedOrder.deliveryProof?.timestamp || '').toLocaleString()}
                  </p>
                </div>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Proof of Delivery Modal */}
      <AnimatePresence>
        {showProofModal && (
          <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[60] bg-voltim-dark/80 backdrop-blur-md flex items-end"
          >
            <motion.div 
              initial={{ y: '100%' }}
              animate={{ y: 0 }}
              exit={{ y: '100%' }}
              className="bg-white w-full rounded-t-[40px] p-8 space-y-6"
            >
              <div className="flex justify-between items-center">
                <h3 className="text-xl font-black text-voltim-dark tracking-tight">Comprovativo de Entrega</h3>
                <button onClick={() => setShowProofModal(false)} className="p-2 bg-slate-100 rounded-full">
                  <X size={20} />
                </button>
              </div>

              <div className="space-y-4">
                <div className="space-y-1">
                  <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Nome do Responsável</label>
                  <input 
                    type="text" 
                    className="w-full px-5 py-4 bg-slate-50 border border-slate-200 rounded-2xl text-sm focus:ring-2 focus:ring-voltim-purple/20 focus:outline-none"
                    placeholder="Quem recebeu a mercadoria?"
                    value={proofData.responsible}
                    onChange={(e) => setProofData({...proofData, responsible: e.target.value})}
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Documento (RG/CPF)</label>
                  <input 
                    type="text" 
                    className="w-full px-5 py-4 bg-slate-50 border border-slate-200 rounded-2xl text-sm focus:ring-2 focus:ring-voltim-purple/20 focus:outline-none"
                    placeholder="Nº do documento"
                    value={proofData.doc}
                    onChange={(e) => setProofData({...proofData, doc: e.target.value})}
                  />
                </div>
                
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-1">
                    <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Foto do Canhoto</label>
                    <label className="relative w-full h-32 bg-slate-50 border-2 border-dashed border-slate-200 rounded-2xl flex flex-col items-center justify-center gap-2 cursor-pointer hover:bg-slate-100 transition-all">
                      <Camera size={24} className="text-slate-400" />
                      <span className="text-[9px] font-black text-slate-400 uppercase">Tirar Foto</span>
                      <input type="file" accept="image/*" capture="environment" className="hidden" onChange={(e) => {
                        const file = e.target.files?.[0];
                        if (file) {
                          const reader = new FileReader();
                          reader.onloadend = () => {
                            setProofData({...proofData, photo: reader.result as string});
                          };
                          reader.readAsDataURL(file);
                        }
                      }} />
                      {proofData.photo && (
                        <div className="absolute inset-0 bg-green-500/10 flex items-center justify-center rounded-2xl backdrop-blur-sm">
                          <Check size={32} className="text-green-500 drop-shadow-md" />
                        </div>
                      )}
                    </label>
                  </div>
                  <div className="space-y-1">
                    <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest flex items-center justify-between">
                      <span>Assinatura Digital</span>
                      <button 
                        onClick={() => sigCanvas.current?.clear()}
                        className="text-red-500 hover:underline text-[9px]"
                      >
                        Limpar
                      </button>
                    </label>
                    <div className="w-full h-32 bg-white border-2 border-slate-200 rounded-2xl flex items-center justify-center overflow-hidden">
                      <SignatureCanvas 
                        ref={sigCanvas}
                        penColor="#141414"
                        canvasProps={{
                          className: 'w-full h-full cursor-crosshair',
                          style: { width: '100%', height: '100%' }
                        }}
                      />
                    </div>
                  </div>
                </div>
              </div>

              <button 
                onClick={handleConfirmDelivery}
                disabled={!proofData.responsible}
                className={`w-full py-5 rounded-3xl text-xs font-black uppercase tracking-widest shadow-xl transition-all ${proofData.responsible ? 'bg-voltim-purple text-white shadow-voltim-purple/20' : 'bg-slate-200 text-slate-400 cursor-not-allowed'}`}
              >
                Finalizar Entrega
              </button>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Not Delivered Modal */}
      <AnimatePresence>
        {showNotDeliveredModal && (
          <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[60] bg-voltim-dark/80 backdrop-blur-md flex items-end"
          >
            <motion.div 
              initial={{ y: '100%' }}
              animate={{ y: 0 }}
              exit={{ y: '100%' }}
              className="bg-white w-full rounded-t-[40px] p-8 space-y-6"
            >
              <div className="flex justify-between items-center">
                <h3 className="text-xl font-black text-voltim-dark tracking-tight">Relatar Insucesso</h3>
                <button onClick={() => setShowNotDeliveredModal(false)} className="p-2 bg-slate-100 rounded-full">
                  <X size={20} />
                </button>
              </div>

              <div className="space-y-4">
                <p className="text-sm text-slate-500 font-medium">Por favor, selecione ou descreva o motivo pelo qual a entrega não foi realizada:</p>
                
                <div className="grid grid-cols-1 gap-3">
                  {['Cliente Ausente', 'Endereço não encontrado', 'Recusa de Recebimento', 'Avaria na Mercadoria', 'Outro'].map(reason => (
                    <button 
                      key={reason}
                      onClick={() => handleNotDelivered(reason)}
                      className="w-full py-4 px-6 bg-slate-50 border border-slate-200 rounded-2xl text-left text-sm font-bold text-slate-700 hover:bg-slate-100 transition-all"
                    >
                      {reason}
                    </button>
                  ))}
                </div>

                <div className="pt-4">
                  <button 
                    onClick={() => setShowNotDeliveredModal(false)}
                    className="w-full py-4 bg-slate-100 text-slate-500 rounded-2xl text-xs font-black uppercase tracking-widest"
                  >
                    Cancelar
                  </button>
                </div>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Bottom Navigation */}
      <nav className="bg-white border-t border-slate-100 px-6 py-4 flex items-center justify-between shadow-[0_-4px_20px_rgba(0,0,0,0.05)] z-20">
        <button 
          onClick={() => setActiveTab('home')}
          className={`flex flex-col items-center gap-1 transition-all ${activeTab === 'home' ? 'text-voltim-purple' : 'text-slate-400'}`}
        >
          <LayoutDashboard size={20} />
          <span className="text-[9px] font-black uppercase tracking-widest">Início</span>
        </button>
        <button 
          onClick={() => setActiveTab('list')}
          className={`flex flex-col items-center gap-1 transition-all ${activeTab === 'list' ? 'text-voltim-purple' : 'text-slate-400'}`}
        >
          <Truck size={20} />
          <span className="text-[9px] font-black uppercase tracking-widest">Roteiro</span>
        </button>
        <div className="relative -top-8">
          <button 
            onClick={() => setActiveTab('home')}
            className="w-16 h-16 bg-voltim-dark text-voltim-accent rounded-full flex items-center justify-center shadow-2xl shadow-voltim-dark/40 border-4 border-white"
          >
            <Scan size={28} />
          </button>
        </div>
        <button 
          onClick={() => setActiveTab('history')}
          className={`flex flex-col items-center gap-1 transition-all ${activeTab === 'history' ? 'text-voltim-purple' : 'text-slate-400'}`}
        >
          <History size={20} />
          <span className="text-[9px] font-black uppercase tracking-widest">Histórico</span>
        </button>
        <button 
          onClick={() => setActiveTab('profile')}
          className={`flex flex-col items-center gap-1 transition-all ${activeTab === 'profile' ? 'text-voltim-purple' : 'text-slate-400'}`}
        >
          <UserCircle size={20} />
          <span className="text-[9px] font-black uppercase tracking-widest">Perfil</span>
        </button>
      </nav>
      <Chat currentUser={currentUser} userRole={userRole} isMobile={true} />
    </div>
  );
}
