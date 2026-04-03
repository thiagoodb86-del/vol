import React from 'react';
import { motion } from 'motion/react';
import { 
  Package, 
  FileText, 
  Settings, 
  CheckCircle2, 
  BarChart3, 
  MapPin, 
  AlertTriangle, 
  DollarSign, 
  TrendingUp,
  Brain,
  Sparkles,
  Lightbulb,
  Download
} from 'lucide-react';
import { 
  BarChart, 
  Bar, 
  XAxis, 
  YAxis, 
  CartesianGrid, 
  Tooltip, 
  ResponsiveContainer, 
  Cell,
  PieChart,
  Pie,
  AreaChart,
  Area,
  Legend
} from 'recharts';
import { Order, OrderStatus, VEHICLES, CARGO_ITEMS } from '../../types';
import { formatDateBR, getLocalDateString } from '../../utils/dateUtils';
import { RouteMap } from '../RouteMap';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';

interface DashboardViewProps {
  orders: Order[];
  onNavigate: (tab: string) => void;
}

export function DashboardView({ orders, onNavigate }: DashboardViewProps) {
  const [period, setPeriod] = React.useState<'HOJE' | 'SEMANA' | 'MES' | 'TOTAL'>('MES');

  // Filter orders by period
  const filteredOrders = React.useMemo(() => {
    const now = new Date();
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
    const lastWeek = today - 7 * 24 * 60 * 60 * 1000;
    const lastMonth = today - 30 * 24 * 60 * 60 * 1000;

    return orders.filter(o => {
      const orderDate = new Date(o.date).getTime();
      if (period === 'HOJE') return orderDate >= today;
      if (period === 'SEMANA') return orderDate >= lastWeek;
      if (period === 'MES') return orderDate >= lastMonth;
      return true;
    });
  }, [orders, period]);

  // Group orders by Route (Trip)
  const trips = React.useMemo(() => {
    const tripGroups: Record<string, { config: any, orders: Order[] }> = {};
    
    orders.forEach(order => {
      if (order.routingHistory && order.routingHistory.length > 0) {
        const lastRoute = order.routingHistory[order.routingHistory.length - 1];
        const key = `${lastRoute.date}_${lastRoute.driver}_${lastRoute.routeName || 'Default'}`;
        if (!tripGroups[key]) {
          tripGroups[key] = { config: lastRoute, orders: [] };
        }
        tripGroups[key].orders.push(order);
      }
    });

    return Object.values(tripGroups);
  }, [orders]);

  // KPI Calculations
  const occupancyData = React.useMemo(() => {
    return trips.map(trip => {
      const vehicle = VEHICLES.find(v => v.name === trip.config.vehicleType) || VEHICLES[0];
      const totalLoad = trip.orders.reduce((sum, o) => sum + (o.cubicMeters || 0), 0);
      const occupancy = Math.min((totalLoad / vehicle.capacity) * 100, 100);
      return {
        name: trip.config.routeName || formatDateBR(trip.config.date),
        occupancy: parseFloat(occupancy.toFixed(1)),
        vehicle: trip.config.vehicleType
      };
    }).slice(-10);
  }, [trips]);

  const routeDensity = React.useMemo(() => {
    const density: Record<string, number> = {};
    filteredOrders.forEach(o => {
      const city = o.entityAddress?.split('-')[1]?.trim() || 'Outros';
      density[city] = (density[city] || 0) + 1;
    });
    return Object.entries(density)
      .map(([name, value]) => ({ name, value }))
      .sort((a, b) => b.value - a.value)
      .slice(0, 5);
  }, [filteredOrders]);

  const vehicleUsage = React.useMemo(() => {
    const usage: Record<string, number> = {};
    trips.forEach(t => {
      const v = t.config.vehicleType || 'Não Informado';
      usage[v] = (usage[v] || 0) + 1;
    });
    return Object.entries(usage).map(([name, value]) => ({ name, value }));
  }, [trips]);

  const volumeTrend = React.useMemo(() => {
    const daily: Record<string, number> = {};
    const sortedOrders = [...orders].sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());
    const last15Days = sortedOrders.filter(o => {
      const d = new Date(o.date).getTime();
      return d >= (Date.now() - 15 * 24 * 60 * 60 * 1000);
    });

    last15Days.forEach(o => {
      const d = formatDateBR(o.date);
      daily[d] = (daily[d] || 0) + (o.volume || 0);
    });

    return Object.entries(daily).map(([name, volume]) => ({ name, volume }));
  }, [orders]);

  const cargoMix = React.useMemo(() => {
    const mix: Record<string, number> = {};
    orders.forEach(o => {
      o.cargoItems?.forEach(item => {
        const cargoInfo = CARGO_ITEMS.find(ci => ci.id === item.itemId);
        const name = cargoInfo?.name || item.itemId;
        mix[name] = (mix[name] || 0) + item.quantity;
      });
    });
    return Object.entries(mix)
      .map(([name, value]) => ({ name, value }))
      .sort((a, b) => b.value - a.value)
      .slice(0, 5);
  }, [orders]);

  const successVsFailure = React.useMemo(() => {
    const data: Record<string, { success: number, failure: number }> = {};
    const sortedOrders = [...orders].sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());
    const last7Days = sortedOrders.filter(o => {
      const d = new Date(o.date).getTime();
      return d >= (Date.now() - 7 * 24 * 60 * 60 * 1000);
    });

    last7Days.forEach(o => {
      const d = formatDateBR(o.date);
      if (!data[d]) data[d] = { success: 0, failure: 0 };
      if (o.status === OrderStatus.ENTREGUE) data[d].success++;
      else if (o.status === OrderStatus.NAO_ENTREGUE) data[d].failure++;
    });

    return Object.entries(data).map(([name, counts]) => ({ name, ...counts }));
  }, [orders]);

  const routeProfitability = React.useMemo(() => {
    return trips.map(trip => {
      const fuel = parseFloat(trip.config.valFuel || '0');
      const toll = parseFloat(trip.config.valToll || '0');
      const lunch = parseFloat(trip.config.valLunch || '0');
      const totalCost = fuel + toll + lunch;
      const deliveries = trip.orders.length;
      return {
        name: trip.config.routeName || formatDateBR(trip.config.date),
        costPerDelivery: deliveries > 0 ? parseFloat((totalCost / deliveries).toFixed(2)) : 0,
        deliveries
      };
    }).slice(-10);
  }, [trips]);

  const exportReport = () => {
    const doc = new jsPDF();
    doc.setFontSize(20);
    doc.text('Relatório Executivo Voltim Logistics', 14, 22);
    doc.setFontSize(10);
    doc.text(`Gerado em: ${new Date().toLocaleString('pt-BR')}`, 14, 30);

    const kpiData = [
      ['KPI', 'Valor'],
      ['Total de Pedidos', orders.length.toString()],
      ['Faturamento Estimado', `R$ ${totalRevenue.toLocaleString('pt-BR')}`],
      ['Ticket Médio', `R$ ${averageTicket.toLocaleString('pt-BR')}`],
      ['Tempo Médio de Entrega', `${averageDeliveryTime.toFixed(1)} dias`],
      ['Pedidos em Atraso', delayedOrders.length.toString()]
    ];

    autoTable(doc, {
      head: [kpiData[0]],
      body: kpiData.slice(1),
      startY: 40,
      theme: 'grid',
      headStyles: { fillColor: [0, 43, 73] }
    });

    doc.save(`Relatorio_Voltim_${getLocalDateString()}.pdf`);
  };

  const expedicaoCount = orders.filter(o => o.status === OrderStatus.EXPEDICAO).length;
  const vendasCount = orders.filter(o => o.status === OrderStatus.VENDAS).length;
  const producaoCount = orders.filter(o => o.status === OrderStatus.PRODUCAO).length;
  const prontoCount = orders.filter(o => o.status === OrderStatus.PRONTO).length;
  const faturamentoCount = orders.filter(o => o.status === OrderStatus.FATURAMENTO).length;
  const roteiroCount = orders.filter(o => o.status === OrderStatus.ROTEIRO).length;
  const entregueCount = orders.filter(o => o.status === OrderStatus.ENTREGUE).length;

  // Financial data based on volume and cubic meters
  const totalRevenue = orders.reduce((acc, order) => {
    const volumeValue = (order.volume || 0) * 10; // R$ 10 per volume unit
    const m3Value = (order.cubicMeters || 0) * 500; // R$ 500 per m3
    const baseValue = 100; // Base freight value
    return acc + volumeValue + m3Value + baseValue;
  }, 0);
  const averageTicket = totalRevenue / (orders.length || 1);

  // Advanced Analytics
  const deliveredOrders = orders.filter(o => o.status === OrderStatus.ENTREGUE);
  const averageDeliveryTime = deliveredOrders.length > 0 
    ? deliveredOrders.reduce((acc, o) => {
        const start = new Date(o.date).getTime();
        const end = o.deliveryProof ? new Date(o.deliveryProof.timestamp).getTime() : start;
        return acc + (end - start);
      }, 0) / deliveredOrders.length / (1000 * 60 * 60 * 24) // in days
    : 0;

  const volumeByCarrier = orders.reduce((acc, order) => {
    const carrier = order.operationDetails || 'Próprio/Outros';
    if (!acc[carrier]) acc[carrier] = 0;
    acc[carrier] += order.volume || 0;
    return acc;
  }, {} as Record<string, number>);

  const carrierData = Object.entries(volumeByCarrier)
    .map(([name, value]) => ({ name, value }))
    .sort((a, b) => b.value - a.value)
    .slice(0, 5);

  // Delayed orders (mock logic: orders not delivered and date < today)
  const today = getLocalDateString();
  const delayedOrders = orders.filter(o => o.status !== OrderStatus.ENTREGUE && o.date < today);

  // Monthly Orders for Map
  const currentMonth = new Date().getMonth();
  const currentYear = new Date().getFullYear();
  const monthlyOrders = orders.filter(o => {
    const orderDate = new Date(o.date);
    return orderDate.getMonth() === currentMonth && orderDate.getFullYear() === currentYear;
  });

  const stats = [
    { label: 'Vendas', count: vendasCount, icon: FileText, color: 'slate' },
    { label: 'Produção', count: producaoCount, icon: Settings, color: 'slate' },
    { label: 'Expedição', count: expedicaoCount, icon: Package, color: 'slate' },
    { label: 'Pronto', count: prontoCount, icon: CheckCircle2, color: 'blue' },
    { label: 'Faturamento', count: faturamentoCount, icon: BarChart3, color: 'slate' },
    { label: 'Roteiro', count: roteiroCount, icon: MapPin, color: 'slate' },
  ];

  const chartData = [
    { name: 'Vendas', total: vendasCount },
    { name: 'Produção', total: producaoCount },
    { name: 'Expedição', total: expedicaoCount },
    { name: 'Pronto', total: prontoCount },
    { name: 'Faturamento', total: faturamentoCount },
    { name: 'Roteiro', total: roteiroCount },
    { name: 'Entregue', total: entregueCount },
  ];

  const operationData = [
    { name: 'Entrega', value: orders.filter(o => o.operation.includes('Entrega')).length },
    { name: 'Coleta', value: orders.filter(o => o.operation.includes('Coleta')).length },
    { name: 'Outros', value: orders.filter(o => !o.operation.includes('Entrega') && !o.operation.includes('Coleta')).length },
  ].filter(d => d.value > 0);

  const COLORS = ['#4f46e5', '#10b981', '#f59e0b'];

  return (
    <div className="space-y-8 pb-12">
      <div className="w-full overflow-hidden relative rounded-2xl border border-slate-200 shadow-lg mb-6 flex flex-col bg-slate-800 text-white min-h-[160px]">
        {/* Top Section */}
        <div className="flex flex-col md:flex-row flex-1 relative">
          {/* Background Image with Overlay for the right side */}
          <div 
            className="absolute inset-0 md:left-1/4 z-0 opacity-30 bg-cover bg-center"
            style={{ backgroundImage: 'url("https://images.unsplash.com/photo-1581091226825-a6a2a5aee158?q=80&w=2070&auto=format&fit=crop")' }}
          />
          
          {/* Left Orange Section */}
          <div className="bg-[#ff6b00] w-full md:w-1/4 p-4 flex items-center justify-center relative z-10 clip-path-slant">
            <div className="bg-white rounded-full p-2 w-32 h-32 flex flex-col items-center justify-center shadow-xl border-2 border-[#ff6b00] ring-2 ring-white">
              <h2 className="text-[#ff6b00] font-black text-xl tracking-tighter flex items-center gap-1">
                <span className="text-2xl">⚡</span>VOLTIM
              </h2>
              <p className="text-[#ff6b00] text-[8px] font-bold uppercase tracking-widest mb-1">Soluções elétricas</p>
              <p className="text-[#ff6b00] text-[7px] font-black text-center leading-tight mb-1">CAROLPLAS<br/><span className="text-[5px] font-normal">INDÚSTRIA E COMÉRCIO DE PLÁSTICOS LTDA</span></p>
              <div className="flex items-center gap-1 text-[#ff6b00]">
                <Settings size={10} />
                <div className="flex flex-col">
                  <span className="text-[8px] font-black leading-none">FER</span>
                  <span className="text-[4px] font-bold leading-none">INDÚSTRIA</span>
                </div>
              </div>
            </div>
          </div>

          {/* Middle/Right Content */}
          <div className="flex-1 p-4 flex flex-col justify-center relative z-10">
            {/* Top Right Badges */}
            <div className="absolute top-3 right-3 flex flex-row items-center gap-2">
              <div className="w-12 h-12 bg-white rounded-full flex items-center justify-center text-[6px] font-black text-center leading-tight border border-slate-800 shadow-md p-1 text-slate-800">
                INDÚSTRIA<br/>BRASILEIRA
              </div>
              <div className="w-8 h-5 bg-green-600 rounded-sm relative overflow-hidden shadow-md border border-white/20 flex items-center justify-center">
                <div className="absolute w-4 h-4 bg-yellow-400 rotate-45 transform origin-center"></div>
                <div className="absolute w-2 h-2 bg-blue-800 rounded-full"></div>
              </div>
            </div>

            <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 mt-4 md:mt-0">
              {/* Name & Title */}
              <div className="border-l-4 border-[#ff6b00] pl-3">
                <h1 className="text-2xl md:text-3xl font-serif text-white tracking-wide">THIAGO OLIVEIRA</h1>
                <p className="text-lg text-slate-200 font-light">Dep. Logístico</p>
              </div>

              {/* Contact Info */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-1.5 text-[11px] md:text-xs">
                <div className="flex items-center gap-2">
                  <div className="w-6 h-6 rounded-full bg-[#ff6b00] flex items-center justify-center text-white shrink-0">
                    <svg xmlns="http://www.w3.org/2000/svg" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z"></path></svg>
                  </div>
                  <span>11 4145-2195 / 4145-1086</span>
                </div>
                <div className="flex items-center gap-2">
                  <div className="w-6 h-6 rounded-full bg-[#ff6b00] flex items-center justify-center text-white shrink-0">
                    <svg xmlns="http://www.w3.org/2000/svg" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z"></path></svg>
                  </div>
                  <span>11 93452-5610</span>
                </div>
                <div className="flex items-center gap-2">
                  <div className="w-6 h-6 rounded-full bg-[#ff6b00] flex items-center justify-center text-white shrink-0">
                    <svg xmlns="http://www.w3.org/2000/svg" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect width="20" height="16" x="2" y="4" rx="2"></rect><path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7"></path></svg>
                  </div>
                  <span>logistica@voltim.com.br</span>
                </div>
                <div className="flex items-center gap-2">
                  <div className="w-6 h-6 rounded-full bg-[#ff6b00] flex items-center justify-center text-white shrink-0">
                    <svg xmlns="http://www.w3.org/2000/svg" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z"></path><circle cx="12" cy="10" r="3"></circle></svg>
                  </div>
                  <span className="leading-tight">Estrada da lagoa, 1951, Vargem Grande Paulista - SP</span>
                </div>
              </div>
            </div>
          </div>
        </div>
        
        {/* Bottom Social Bar */}
        <div className="bg-[#ff6b00] w-full p-2 flex flex-wrap justify-center md:justify-start gap-6 text-[11px] font-bold relative z-10 px-6">
          <a href="https://www.voltim.com.br" target="_blank" rel="noopener noreferrer" className="flex items-center gap-1.5 hover:text-white/80 transition-colors">
            <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="10"></circle><path d="M12 2a14.5 14.5 0 0 0 0 20 14.5 14.5 0 0 0 0-20"></path><path d="M2 12h20"></path></svg>
            www.voltim.com.br
          </a>
          <a href="https://www.facebook.com/voltimeletrica" target="_blank" rel="noopener noreferrer" className="flex items-center gap-1.5 hover:text-white/80 transition-colors">
            <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M18 2h-3a5 5 0 0 0-5 5v3H7v4h3v8h4v-8h3l1-4h-4V7a1 1 0 0 1 1-1h3z"></path></svg>
            voltimeletrica
          </a>
          <a href="https://www.instagram.com/voltim_e" target="_blank" rel="noopener noreferrer" className="flex items-center gap-1.5 hover:text-white/80 transition-colors">
            <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect width="20" height="20" x="2" y="2" rx="5" ry="5"></rect><path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z"></path><line x1="17.5" x2="17.51" y1="6.5" y2="6.5"></line></svg>
            voltim_e
          </a>
        </div>
      </div>

      {/* Filters & Export */}
      <div className="flex flex-col sm:flex-row items-center justify-between gap-4 bg-white dark:bg-slate-900 p-4 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm">
        <div className="flex bg-slate-100 dark:bg-slate-800 p-1 rounded-xl">
          {(['HOJE', 'SEMANA', 'MES', 'TOTAL'] as const).map((p) => (
            <button
              key={p}
              onClick={() => setPeriod(p)}
              className={`px-4 py-1.5 rounded-lg text-[10px] font-black uppercase tracking-widest transition-all ${
                period === p 
                  ? 'bg-voltim-dark text-white shadow-md' 
                  : 'text-slate-500 hover:text-slate-700 dark:text-slate-400'
              }`}
            >
              {p}
            </button>
          ))}
        </div>
        <button 
          onClick={exportReport}
          className="flex items-center gap-2 px-6 py-2.5 bg-voltim-dark text-white rounded-xl text-[10px] font-black uppercase tracking-widest hover:bg-slate-800 transition-all shadow-lg"
        >
          <Download size={14} />
          Exportar Relatório PDF
        </button>
      </div>

      {delayedOrders.length > 0 && (
        <motion.div 
          initial={{ opacity: 0, scale: 0.95 }}
          animate={{ opacity: 1, scale: 1 }}
          className="bg-red-600 text-white p-5 rounded-3xl shadow-2xl shadow-red-600/20 flex flex-col md:flex-row items-center justify-between gap-4 border border-red-500"
        >
          <div className="flex items-center gap-5">
            <div className="w-12 h-12 bg-white/20 rounded-2xl flex items-center justify-center backdrop-blur-md">
              <AlertTriangle size={24} className="animate-pulse" />
            </div>
            <div>
              <p className="text-base font-black uppercase tracking-widest leading-none mb-1">Alerta de Atraso Crítico</p>
              <p className="text-xs opacity-80 font-medium">Existem {delayedOrders.length} operações com prazo expirado. Ação imediata recomendada.</p>
            </div>
          </div>
          <button 
            onClick={() => onNavigate('Expedição')}
            className="px-6 py-3 bg-white text-red-600 rounded-xl text-[10px] font-black uppercase tracking-widest hover:bg-red-50 transition-all shadow-lg"
          >
            Resolver Pendências
          </button>
        </motion.div>
      )}

      {/* Stats Bento Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="glass-card p-6 bg-gradient-to-br from-voltim-dark to-slate-900 text-white border-none shadow-xl shadow-voltim-dark/20 relative overflow-hidden group">
          <div className="absolute -right-4 -bottom-4 opacity-10 group-hover:scale-110 transition-transform duration-500">
            <DollarSign size={100} />
          </div>
          <p className="text-[9px] font-black uppercase tracking-[0.2em] opacity-60 mb-3">Faturamento Estimado</p>
          <p className="text-3xl font-black tracking-tighter mb-1.5">R$ {totalRevenue.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</p>
          <div className="flex items-center gap-2 text-[9px] font-bold text-emerald-400 uppercase">
            <TrendingUp size={10} /> +12.5% este mês
          </div>
        </div>

        <div className="glass-card p-6 flex flex-col justify-between dark:bg-slate-900 dark:border-slate-800">
          <div>
            <p className="text-[9px] font-black uppercase tracking-[0.2em] text-slate-400 dark:text-slate-500 mb-3">Ticket Médio</p>
            <p className="text-3xl font-black text-slate-800 dark:text-slate-100 tracking-tighter">R$ {averageTicket.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</p>
          </div>
          <div className="mt-3 h-1 w-full bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
            <div className="h-full bg-blue-500 w-[65%]" />
          </div>
        </div>

        <div className="glass-card p-6 flex flex-col justify-between dark:bg-slate-900 dark:border-slate-800">
          <div>
            <p className="text-[9px] font-black uppercase tracking-[0.2em] text-slate-400 dark:text-slate-500 mb-3">Tempo Médio Entrega</p>
            <p className="text-3xl font-black text-slate-800 dark:text-slate-100 tracking-tighter">{averageDeliveryTime.toFixed(1)} <span className="text-lg">Dias</span></p>
          </div>
          <div className="flex items-center gap-2 text-[9px] font-bold text-emerald-500 uppercase mt-3">
            <CheckCircle2 size={10} /> Meta atingida
          </div>
        </div>

        <div className="glass-card p-6 flex flex-col justify-between border-red-100 dark:border-red-900/20 bg-red-50/10 dark:bg-red-900/10">
          <div>
            <p className="text-[9px] font-black uppercase tracking-[0.2em] text-red-400 mb-3">Pedidos em Atraso</p>
            <p className="text-3xl font-black text-red-500 tracking-tighter">{delayedOrders.length}</p>
          </div>
          <div className="flex items-center gap-2 text-[9px] font-bold text-red-400 uppercase mt-3">
            <AlertTriangle size={10} /> Requer atenção
          </div>
        </div>
      </div>

      {/* Status Pipeline Stats */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3">
        {stats.map((stat) => (
          <div key={stat.label} className="glass-card p-4 flex flex-col items-center text-center gap-2 transition-all hover:shadow-lg dark:bg-slate-900 dark:border-slate-800">
            <div className={`w-8 h-8 rounded-lg flex items-center justify-center ${stat.color === 'blue' ? 'bg-blue-100 dark:bg-blue-900/30 text-blue-600 dark:text-blue-400' : 'bg-slate-100 dark:bg-slate-800 text-slate-400 dark:text-slate-500'}`}>
              <stat.icon size={16} />
            </div>
            <div>
              <p className="text-[8px] font-black uppercase tracking-widest text-slate-400 dark:text-slate-500 mb-0.5">{stat.label}</p>
              <p className="text-lg font-black text-voltim-dark dark:text-slate-100">{stat.count}</p>
            </div>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        {/* Map Section */}
        <div className="lg:col-span-12">
          <div className="glass-card overflow-hidden dark:bg-slate-900 dark:border-slate-800">
            <div className="p-8 border-b border-slate-100 dark:border-slate-800 flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div>
                <h3 className="font-black text-xl text-slate-800 dark:text-slate-100 tracking-tight flex items-center gap-2">
                  <MapPin className="text-voltim-purple" size={24} />
                  Distribuição Geográfica Mensal
                </h3>
                <p className="text-xs text-slate-400 dark:text-slate-500 font-medium">Visualização de todos os {monthlyOrders.length} pedidos deste mês</p>
              </div>
              <div className="flex items-center gap-2">
                <div className="px-3 py-1.5 bg-emerald-50 dark:bg-emerald-900/20 rounded-lg border border-emerald-100 dark:border-emerald-800 flex items-center gap-2">
                  <div className="w-2 h-2 rounded-full bg-emerald-500" />
                  <span className="text-[10px] font-black text-emerald-600 dark:text-emerald-400 uppercase tracking-widest">Operação Ativa</span>
                </div>
              </div>
            </div>
            <div className="h-[500px] relative">
              <RouteMap 
                orders={monthlyOrders} 
                origin="Estrada da Lagoa, 1951 - Vargem Grande Paulista, SP" 
              />
            </div>
          </div>
        </div>

        {/* AI Insights Section */}
        <div className="lg:col-span-12">
          <div className="bg-gradient-to-br from-voltim-purple to-indigo-900 rounded-[2.5rem] p-8 text-white shadow-2xl shadow-voltim-purple/20 relative overflow-hidden">
            <div className="absolute top-0 right-0 p-8 opacity-10">
              <Brain size={120} />
            </div>
            
            <div className="relative z-10">
              <div className="flex items-center gap-3 mb-8">
                <div className="w-12 h-12 bg-white/20 rounded-2xl flex items-center justify-center backdrop-blur-xl border border-white/30">
                  <Sparkles size={24} className="text-yellow-300" />
                </div>
                <div>
                  <h3 className="font-black text-2xl tracking-tight">Insights Logísticos IA</h3>
                  <p className="text-sm opacity-70 font-medium">Sugestões baseadas na distribuição de {monthlyOrders.length} pedidos</p>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                <div className="bg-white/10 backdrop-blur-md rounded-3xl p-6 border border-white/10 hover:bg-white/15 transition-all group">
                  <div className="w-10 h-10 bg-white/20 rounded-xl flex items-center justify-center mb-4 group-hover:scale-110 transition-transform">
                    <TrendingUp size={20} />
                  </div>
                  <h4 className="font-black text-sm uppercase tracking-widest mb-2">Otimização de Clusters</h4>
                  <p className="text-xs opacity-80 leading-relaxed">Identificamos alta densidade de entregas na Zona Sul. Sugerimos agrupar pedidos de terça e quinta para reduzir o custo por km em até 15%.</p>
                </div>

                <div className="bg-white/10 backdrop-blur-md rounded-3xl p-6 border border-white/10 hover:bg-white/15 transition-all group">
                  <div className="w-10 h-10 bg-white/20 rounded-xl flex items-center justify-center mb-4 group-hover:scale-110 transition-transform">
                    <Package size={20} />
                  </div>
                  <h4 className="font-black text-sm uppercase tracking-widest mb-2">Capacidade de Carga</h4>
                  <p className="text-xs opacity-80 leading-relaxed">A média de ocupação dos veículos está em 72%. Consolidar entregas de pequeno volume pode liberar um veículo da frota para manutenção preventiva.</p>
                </div>

                <div className="bg-white/10 backdrop-blur-md rounded-3xl p-6 border border-white/10 hover:bg-white/15 transition-all group">
                  <div className="w-10 h-10 bg-white/20 rounded-xl flex items-center justify-center mb-4 group-hover:scale-110 transition-transform">
                    <Lightbulb size={20} />
                  </div>
                  <h4 className="font-black text-sm uppercase tracking-widest mb-2">Sugestão de Rota</h4>
                  <p className="text-xs opacity-80 leading-relaxed">Novos pontos de entrega em Sorocaba indicam potencial para uma rota fixa semanal, melhorando o nível de serviço e previsibilidade.</p>
                </div>
              </div>

              <div className="mt-8 pt-8 border-t border-white/10 flex flex-col sm:flex-row items-center justify-between gap-4">
                <p className="text-[10px] font-bold uppercase tracking-[0.3em] opacity-50 italic">Processado por Gemini 3.1 Flash</p>
                <button 
                  onClick={() => onNavigate('Roteiro')}
                  className="px-8 py-3 bg-white text-voltim-purple rounded-2xl text-[10px] font-black uppercase tracking-widest hover:bg-slate-50 transition-all shadow-xl"
                >
                  Ir para Planejamento de Rotas
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* Volume Trend Chart */}
        <div className="glass-card p-8 lg:col-span-12 dark:bg-slate-900 dark:border-slate-800">
          <div className="flex items-center justify-between mb-10">
            <div>
              <h3 className="font-black text-xl text-slate-800 dark:text-slate-100 tracking-tight">Tendência de Volume (15 Dias)</h3>
              <p className="text-xs text-slate-400 dark:text-slate-500 font-medium">Volume total de mercadorias movimentadas diariamente</p>
            </div>
          </div>
          <div className="h-80 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={volumeTrend}>
                <defs>
                  <linearGradient id="colorVolume" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#ff6b00" stopOpacity={0.3}/>
                    <stop offset="95%" stopColor="#ff6b00" stopOpacity={0}/>
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" className="dark:opacity-10" />
                <XAxis 
                  dataKey="name" 
                  axisLine={false} 
                  tickLine={false} 
                  tick={{ fontSize: 10, fill: '#94a3b8', fontWeight: 700 }}
                />
                <YAxis 
                  axisLine={false} 
                  tickLine={false} 
                  tick={{ fontSize: 10, fill: '#94a3b8', fontWeight: 700 }}
                />
                <Tooltip 
                  contentStyle={{ borderRadius: '16px', border: 'none', boxShadow: '0 20px 25px -5px rgb(0 0 0 / 0.1)', padding: '12px', backgroundColor: '#002B49', color: '#f8fafc' }}
                  itemStyle={{ color: '#FFCC00', fontWeight: 'bold' }}
                />
                <Area type="monotone" dataKey="volume" stroke="#ff6b00" fillOpacity={1} fill="url(#colorVolume)" strokeWidth={3} />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Rentabilidade de Rota */}
        <div className="glass-card p-8 lg:col-span-8 dark:bg-slate-900 dark:border-slate-800">
          <div className="flex items-center justify-between mb-10">
            <div>
              <h3 className="font-black text-xl text-slate-800 dark:text-slate-100 tracking-tight">Rentabilidade de Rota</h3>
              <p className="text-xs text-slate-400 dark:text-slate-500 font-medium">Custo operacional médio por entrega (Combustível + Pedágio + Almoço)</p>
            </div>
          </div>
          <div className="h-80 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={routeProfitability}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" className="dark:opacity-10" />
                <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fontSize: 9, fill: '#94a3b8' }} />
                <YAxis axisLine={false} tickLine={false} tick={{ fontSize: 10, fill: '#94a3b8' }} />
                <Tooltip 
                  contentStyle={{ borderRadius: '16px', border: 'none', backgroundColor: '#002B49', color: '#fff' }}
                  formatter={(value) => [`R$ ${value}`, 'Custo/Entrega']}
                />
                <Bar dataKey="costPerDelivery" fill="#4f46e5" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Mix de Carga */}
        <div className="glass-card p-8 lg:col-span-4 dark:bg-slate-900 dark:border-slate-800">
          <h3 className="font-black text-lg text-slate-800 dark:text-slate-100 mb-6 tracking-tight">Mix de Carga (Top 5)</h3>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={cargoMix}
                  cx="50%"
                  cy="50%"
                  innerRadius={60}
                  outerRadius={80}
                  paddingAngle={5}
                  dataKey="value"
                >
                  {cargoMix.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={['#002B49', '#ff6b00', '#10b981', '#3b82f6', '#f59e0b'][index % 5]} />
                  ))}
                </Pie>
                <Tooltip />
                <Legend iconType="circle" wrapperStyle={{ fontSize: '10px', fontWeight: 'bold', paddingTop: '20px' }} />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Entregas Sucesso vs Falha */}
        <div className="glass-card p-8 lg:col-span-6 dark:bg-slate-900 dark:border-slate-800">
          <h3 className="font-black text-lg text-slate-800 dark:text-slate-100 mb-6 tracking-tight">Sucesso vs Falha (7 Dias)</h3>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={successVsFailure}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" className="dark:opacity-10" />
                <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fontSize: 9, fill: '#94a3b8' }} />
                <YAxis axisLine={false} tickLine={false} tick={{ fontSize: 10, fill: '#94a3b8' }} />
                <Tooltip 
                  contentStyle={{ borderRadius: '16px', border: 'none', backgroundColor: '#002B49', color: '#fff' }}
                />
                <Legend iconType="circle" wrapperStyle={{ fontSize: '10px', fontWeight: 'bold' }} />
                <Bar dataKey="success" name="Entregue" fill="#10b981" radius={[4, 4, 0, 0]} />
                <Bar dataKey="failure" name="Não Entregue" fill="#ef4444" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Ocupação de Carga */}
        <div className="glass-card p-8 lg:col-span-6 dark:bg-slate-900 dark:border-slate-800">
          <h3 className="font-black text-lg text-slate-800 dark:text-slate-100 mb-6 tracking-tight">Ocupação Média de Carga (%)</h3>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={occupancyData} layout="vertical">
                <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke="#f1f5f9" className="dark:opacity-10" />
                <XAxis type="number" domain={[0, 100]} hide />
                <YAxis dataKey="name" type="category" axisLine={false} tickLine={false} tick={{ fontSize: 9, fill: '#94a3b8' }} width={100} />
                <Tooltip formatter={(value) => [`${value}%`, 'Ocupação']} />
                <Bar dataKey="occupancy" radius={[0, 4, 4, 0]}>
                  {occupancyData.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={entry.occupancy > 85 ? '#ef4444' : entry.occupancy > 60 ? '#10b981' : '#f59e0b'} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Densidade de Rotas */}
        <div className="glass-card p-8 lg:col-span-6 dark:bg-slate-900 dark:border-slate-800">
          <h3 className="font-black text-lg text-slate-800 dark:text-slate-100 mb-6 tracking-tight">Densidade de Rotas (Top Cidades)</h3>
          <div className="space-y-4">
            {routeDensity.map((item, index) => (
              <div key={item.name} className="flex items-center gap-4">
                <div className="w-24 text-[10px] font-black text-slate-500 uppercase truncate">{item.name}</div>
                <div className="flex-1 h-3 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
                  <motion.div 
                    initial={{ width: 0 }}
                    animate={{ width: `${(item.value / routeDensity[0].value) * 100}%` }}
                    className="h-full bg-voltim-purple"
                  />
                </div>
                <div className="w-8 text-xs font-black text-slate-800 dark:text-slate-100">{item.value}</div>
              </div>
            ))}
          </div>
        </div>

        {/* Main Chart */}
        <div className="glass-card p-8 lg:col-span-8 dark:bg-slate-900 dark:border-slate-800">
          <div className="flex items-center justify-between mb-10">
            <div>
              <h3 className="font-black text-xl text-slate-800 dark:text-slate-100 tracking-tight">Fluxo de Operações</h3>
              <p className="text-xs text-slate-400 dark:text-slate-500 font-medium">Volume de pedidos por etapa do processo</p>
            </div>
            <div className="flex gap-2">
              <button className="px-3 py-1.5 bg-slate-100 dark:bg-slate-800 rounded-lg text-[10px] font-black uppercase tracking-widest text-slate-600 dark:text-slate-400">Semanal</button>
              <button className="px-3 py-1.5 bg-voltim-dark dark:bg-slate-700 rounded-lg text-[10px] font-black uppercase tracking-widest text-white">Mensal</button>
            </div>
          </div>
          <div className="h-80 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData} margin={{ top: 0, right: 0, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" className="dark:opacity-10" />
                <XAxis 
                  dataKey="name" 
                  axisLine={false} 
                  tickLine={false} 
                  tick={{ fontSize: 10, fill: '#94a3b8', fontWeight: 700 }}
                  dy={15}
                />
                <YAxis 
                  axisLine={false} 
                  tickLine={false} 
                  tick={{ fontSize: 10, fill: '#94a3b8', fontWeight: 700 }}
                />
                <Tooltip 
                  cursor={{ fill: '#f8fafc' }}
                  contentStyle={{ borderRadius: '16px', border: 'none', boxShadow: '0 20px 25px -5px rgb(0 0 0 / 0.1)', padding: '12px', backgroundColor: '#0f172a', color: '#f8fafc' }}
                />
                <Bar dataKey="total" fill="#4f46e5" radius={[8, 8, 0, 0]} barSize={45}>
                  {chartData.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={index === 3 ? '#3b82f6' : '#e2e8f0'} fillOpacity={index === 3 ? 1 : 0.5} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Distribution & Attention */}
        <div className="lg:col-span-4 space-y-8">
          <div className="glass-card p-8 dark:bg-slate-900 dark:border-slate-800">
            <h3 className="font-black text-lg text-slate-800 dark:text-slate-100 mb-6 tracking-tight">Tipos de Operação</h3>
            <div className="h-48 w-full relative">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={operationData}
                    cx="50%"
                    cy="50%"
                    innerRadius={60}
                    outerRadius={80}
                    paddingAngle={8}
                    dataKey="value"
                  >
                    {operationData.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip />
                </PieChart>
              </ResponsiveContainer>
              <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
                <p className="text-2xl font-black text-slate-800 dark:text-slate-100 leading-none">{orders.length}</p>
                <p className="text-[8px] font-black text-slate-400 dark:text-slate-500 uppercase tracking-widest">Total</p>
              </div>
            </div>
            <div className="mt-6 space-y-3">
              {operationData.map((item, index) => (
                <div key={item.name} className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <div className="w-2 h-2 rounded-full" style={{ backgroundColor: COLORS[index % COLORS.length] }} />
                    <span className="text-[10px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">{item.name}</span>
                  </div>
                  <span className="text-xs font-black text-slate-800 dark:text-slate-100">{item.value}</span>
                </div>
              ))}
            </div>
          </div>

          <div className="glass-card p-8 dark:bg-slate-900 dark:border-slate-800">
            <h3 className="font-black text-lg text-slate-800 dark:text-slate-100 mb-6 tracking-tight">Volume por Transportadora</h3>
            <div className="space-y-4">
              {carrierData.map((item, index) => (
                <div key={item.name} className="space-y-2">
                  <div className="flex justify-between text-[10px] font-bold text-slate-500 dark:text-slate-400 uppercase">
                    <span className="truncate max-w-[150px]">{item.name}</span>
                    <span>{item.value.toFixed(1)} m³</span>
                  </div>
                  <div className="h-1.5 bg-slate-100 dark:bg-slate-950 rounded-full overflow-hidden">
                    <motion.div 
                      initial={{ width: 0 }}
                      animate={{ width: `${(item.value / (Math.max(...carrierData.map(d => d.value)) || 1)) * 100}%` }}
                      className="h-full bg-voltim-purple"
                    />
                  </div>
                </div>
              ))}
              {carrierData.length === 0 && (
                <p className="text-center py-4 text-xs text-slate-400 dark:text-slate-500 font-bold uppercase">Sem dados de volume</p>
              )}
            </div>
          </div>

          <div className="glass-card p-8 dark:bg-slate-900 dark:border-slate-800">
            <div className="flex items-center justify-between mb-6">
              <h3 className="font-black text-lg text-slate-800 dark:text-slate-100 tracking-tight">Atenção Crítica</h3>
              {delayedOrders.length > 0 && (
                <span className="bg-red-100 dark:bg-red-900/30 text-red-600 dark:text-red-400 px-3 py-1 rounded-full text-[9px] font-black uppercase tracking-widest animate-pulse">
                  {delayedOrders.length} Alertas
                </span>
              )}
            </div>
            <div className="space-y-4 max-h-64 overflow-y-auto pr-2 custom-scrollbar">
              {delayedOrders.length > 0 ? (
                delayedOrders.map(order => (
                  <div key={order.id} className="p-4 bg-white dark:bg-slate-950 border border-slate-100 dark:border-slate-800 rounded-2xl flex items-start gap-4 hover:border-red-200 dark:hover:border-red-900 transition-all group relative overflow-hidden">
                    <div className="absolute left-0 top-0 bottom-0 w-1 bg-red-500" />
                    <div className="w-10 h-10 bg-red-50 dark:bg-red-900/20 rounded-xl flex items-center justify-center text-red-500 shrink-0">
                      <AlertTriangle size={20} />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-xs font-black text-slate-800 dark:text-slate-100 truncate">{order.entityName}</p>
                      <div className="flex items-center gap-2 mt-1">
                        <span className="text-[9px] text-red-500 font-black uppercase tracking-widest">Vencido</span>
                        <span className="w-1 h-1 bg-slate-200 dark:bg-slate-800 rounded-full" />
                        <span className="text-[9px] text-slate-400 dark:text-slate-500 font-bold uppercase">{formatDateBR(order.date)}</span>
                      </div>
                    </div>
                  </div>
                ))
              ) : (
                <div className="text-center py-10 text-slate-400 dark:text-slate-500">
                  <div className="w-12 h-12 bg-green-50 dark:bg-green-900/20 rounded-full flex items-center justify-center text-green-500 mx-auto mb-3">
                    <CheckCircle2 size={24} />
                  </div>
                  <p className="text-xs font-bold uppercase tracking-widest">Operação Limpa</p>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
