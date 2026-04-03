import React, { useState, useMemo, useEffect, useRef } from 'react';
import { MapContainer, TileLayer, Marker, Popup, useMap } from 'react-leaflet';
import L from 'leaflet';
import { Order, OrderStatus } from '../../types';
import { Calendar, MapPin, Navigation, Package, Truck, CheckCircle2 } from 'lucide-react';
import { motion } from 'motion/react';
import { formatDateBR, getLocalDateString } from '../../utils/dateUtils';
import { ToastType } from '../Toast';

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

const getMarkerIcon = (status: OrderStatus, index: number) => {
  const color = status === OrderStatus.ENTREGUE ? '#10b981' : '#f59e0b';
  return L.divIcon({
    className: 'custom-div-icon',
    html: `
      <div style="
        background-color: ${color}; 
        width: 28px; 
        height: 28px; 
        border-radius: 50%; 
        border: 2px solid white; 
        box-shadow: 0 0 8px ${color}80;
        display: flex;
        align-items: center;
        justify-content: center;
        color: white;
        font-size: 12px;
        font-weight: 900;
        font-family: sans-serif;
      ">
        ${index + 1}
      </div>
    `,
    iconSize: [28, 28],
    iconAnchor: [14, 14],
    popupAnchor: [0, -14],
  });
};

function MapController({ locations }: { locations: { lat: number, lng: number }[] }) {
  const map = useMap();
  const lastCountRef = useRef(0);
  
  useEffect(() => {
    const currentCount = locations.length;
    if (currentCount > 0 && currentCount !== lastCountRef.current) {
      const validLocations = locations.filter(loc => typeof loc.lat === 'number' && typeof loc.lng === 'number');
      if (validLocations.length > 0) {
        const bounds = L.latLngBounds(validLocations.map(loc => [loc.lat, loc.lng]));
        map.fitBounds(bounds, { padding: [50, 50], maxZoom: 15 });
      }
      lastCountRef.current = currentCount;
    }
    
    const timer = setTimeout(() => {
      map.invalidateSize();
    }, 250);
    
    return () => clearTimeout(timer);
  }, [locations.length, map]);

  return null;
}

interface DailyMapViewProps {
  orders: Order[];
  addToast: (message: string, type: ToastType) => void;
}

export function DailyMapView({ orders, addToast }: DailyMapViewProps) {
  const [selectedDate, setSelectedDate] = useState<string>(getLocalDateString());
  const [geocodedOrders, setGeocodedOrders] = useState<(Order & { lat: number, lng: number })[]>([]);
  const [isGeocoding, setIsGeocoding] = useState(false);

  // Filter orders by selected date and status (Roteiro or Entregue)
  const filteredOrders = useMemo(() => {
    return orders.filter(o => 
      o.date === selectedDate && 
      (o.status === OrderStatus.ROTEIRO || o.status === OrderStatus.ENTREGUE)
    );
  }, [orders, selectedDate]);

  // Geocode addresses
  useEffect(() => {
    let isMounted = true;
    
    const geocodeAddresses = async () => {
      if (filteredOrders.length === 0) {
        setGeocodedOrders([]);
        return;
      }

      setIsGeocoding(true);
      const results: (Order & { lat: number, lng: number })[] = [];

      for (const order of filteredOrders) {
        const address = order.deliveryAddress || order.entityAddress;
        if (!address) continue;

        try {
          // Simple cache check could be added here
          const response = await fetch(`https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(address)}&limit=1&email=ThiagoOdB86@gmail.com`, {
            headers: {
              'Accept-Language': 'pt-BR,pt;q=0.9',
            }
          });
          
          if (!response.ok) {
            throw new Error(`Nominatim error: ${response.status}`);
          }

          const data = await response.json();
          
          if (data && data.length > 0 && isMounted) {
            results.push({
              ...order,
              lat: parseFloat(data[0].lat),
              lng: parseFloat(data[0].lon)
            });
          } else {
            // Fallback or skip if not found
            console.warn(`Address not found for order ${order.id}: ${address}`);
          }
          
          // Respect Nominatim usage policy (1 request per second)
          await new Promise(resolve => setTimeout(resolve, 1000));
        } catch (error) {
          console.error("Geocoding error:", error);
          addToast(`Erro ao localizar endereço: ${address}`, 'error');
        }
      }

      if (isMounted) {
        // Sort geographically (simple sorting by latitude then longitude, or just keep original order)
        // For a true TSP sort, we'd need a routing engine. Here we just sort by lat/lng to group nearby points.
        results.sort((a, b) => {
          if (Math.abs(a.lat - b.lat) > 0.01) {
            return b.lat - a.lat; // North to South
          }
          return a.lng - b.lng; // West to East
        });

        setGeocodedOrders(results);
        setIsGeocoding(false);
      }
    };

    geocodeAddresses().catch(err => {
      console.error("Error during geocoding:", err);
      if (isMounted) setIsGeocoding(false);
    });

    return () => {
      isMounted = false;
    };
  }, [filteredOrders]);

  const center = geocodedOrders.length > 0 
    ? [geocodedOrders[0].lat, geocodedOrders[0].lng] as [number, number]
    : [-23.5505, -46.6333] as [number, number]; // Default to São Paulo

  const availableDates = useMemo(() => {
    const dates = new Set<string>();
    orders.forEach(o => {
      if (o.status === OrderStatus.ROTEIRO || o.status === OrderStatus.ENTREGUE) {
        dates.add(o.date);
      }
    });
    return Array.from(dates).sort((a, b) => b.localeCompare(a));
  }, [orders]);

  return (
    <div className="space-y-6 h-[calc(100vh-120px)] flex flex-col">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 shrink-0">
        <div>
          <h2 className="text-3xl font-black text-voltim-dark dark:text-slate-100 tracking-tight">Mapa Diário</h2>
          <p className="text-slate-400 text-xs font-medium uppercase tracking-widest">Visualização geográfica de rotas e entregas.</p>
        </div>
        
        <div className="flex items-center gap-4">
          <div className="flex items-center gap-2 bg-white dark:bg-slate-900 px-4 py-2 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm">
            <Calendar size={16} className="text-slate-400" />
            <select 
              value={selectedDate}
              onChange={(e) => setSelectedDate(e.target.value)}
              className="bg-transparent text-sm font-bold text-slate-700 dark:text-slate-200 focus:outline-none cursor-pointer"
            >
              {availableDates.length === 0 && <option value={selectedDate}>{formatDateBR(selectedDate)}</option>}
              {availableDates.map(date => (
                <option key={date} value={date}>{formatDateBR(date)}</option>
              ))}
            </select>
          </div>
          
          <div className="flex items-center gap-3">
            <div className="flex items-center gap-1.5 text-xs font-bold text-slate-500">
              <div className="w-3 h-3 rounded-full bg-amber-500"></div>
              Roteiro
            </div>
            <div className="flex items-center gap-1.5 text-xs font-bold text-slate-500">
              <div className="w-3 h-3 rounded-full bg-emerald-500"></div>
              Entregue
            </div>
          </div>
        </div>
      </div>

      <div className="flex gap-6 flex-1 min-h-0">
        {/* Sidebar List */}
        <div className="w-80 flex flex-col gap-4 shrink-0">
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-4 shadow-sm shrink-0">
            <h3 className="text-xs font-black text-slate-400 uppercase tracking-widest mb-1">Resumo do Dia</h3>
            <div className="flex items-end gap-2">
              <span className="text-3xl font-black text-voltim-dark dark:text-slate-100 leading-none">{filteredOrders.length}</span>
              <span className="text-xs font-bold text-slate-500 mb-1">pedidos</span>
            </div>
            {isGeocoding && (
              <div className="mt-3 text-[10px] font-bold text-voltim-purple flex items-center gap-2 animate-pulse">
                <Navigation size={12} className="animate-spin" />
                Geocodificando endereços...
              </div>
            )}
          </div>

          <div className="flex-1 overflow-y-auto no-scrollbar space-y-3 pr-2">
            {geocodedOrders.map((order, index) => (
              <motion.div 
                key={order.id}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: index * 0.05 }}
                className="bg-white dark:bg-slate-900 p-4 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm hover:border-voltim-purple/30 transition-all group"
              >
                <div className="flex items-start gap-3">
                  <div className={`w-6 h-6 rounded-full flex items-center justify-center text-[10px] font-black text-white shrink-0 ${order.status === OrderStatus.ENTREGUE ? 'bg-emerald-500' : 'bg-amber-500'}`}>
                    {index + 1}
                  </div>
                  <div className="flex-1 min-w-0">
                    <h4 className="font-black text-slate-800 dark:text-slate-100 text-sm truncate">{order.entityName}</h4>
                    <p className="text-[10px] text-slate-500 dark:text-slate-400 mt-1 line-clamp-2 leading-relaxed">
                      {order.deliveryAddress || order.entityAddress}
                    </p>
                    
                    <div className="flex items-center gap-3 mt-3">
                      <div className="flex items-center gap-1 text-[9px] font-bold text-slate-400 uppercase tracking-widest">
                        <Package size={10} />
                        {order.volume || 0} vol
                      </div>
                      {order.carrierName && (
                        <div className="flex items-center gap-1 text-[9px] font-bold text-slate-400 uppercase tracking-widest truncate">
                          <Truck size={10} />
                          {order.carrierName}
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              </motion.div>
            ))}
            
            {!isGeocoding && filteredOrders.length > 0 && geocodedOrders.length === 0 && (
              <div className="text-center p-6 bg-slate-50 dark:bg-slate-800/50 rounded-2xl border border-slate-200 dark:border-slate-800">
                <MapPin size={24} className="mx-auto text-slate-400 mb-2" />
                <p className="text-xs font-bold text-slate-500">Nenhum endereço pôde ser localizado no mapa.</p>
              </div>
            )}
            
            {filteredOrders.length === 0 && (
              <div className="text-center p-6 bg-slate-50 dark:bg-slate-800/50 rounded-2xl border border-slate-200 dark:border-slate-800">
                <Package size={24} className="mx-auto text-slate-400 mb-2" />
                <p className="text-xs font-bold text-slate-500">Nenhum pedido para esta data.</p>
              </div>
            )}
          </div>
        </div>

        {/* Map Area */}
        <div className="flex-1 bg-slate-100 dark:bg-slate-800 rounded-3xl border border-slate-200 dark:border-slate-700 overflow-hidden relative shadow-inner">
          <MapContainer 
            center={center} 
            zoom={12} 
            style={{ height: '100%', width: '100%', zIndex: 10 }}
          >
            <TileLayer
              attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
              url="https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png"
            />
            
            <MapController locations={geocodedOrders} />

            {geocodedOrders.map((order, index) => (
              <Marker 
                key={order.id} 
                position={[order.lat, order.lng]}
                icon={getMarkerIcon(order.status, index)}
              >
                <Popup className="custom-popup">
                  <div className="p-1">
                    <div className="flex items-center gap-2 mb-2">
                      {order.status === OrderStatus.ENTREGUE ? (
                        <span className="bg-emerald-100 text-emerald-600 px-2 py-0.5 rounded text-[8px] font-black uppercase tracking-widest flex items-center gap-1">
                          <CheckCircle2 size={10} /> Entregue
                        </span>
                      ) : (
                        <span className="bg-amber-100 text-amber-600 px-2 py-0.5 rounded text-[8px] font-black uppercase tracking-widest flex items-center gap-1">
                          <Truck size={10} /> Em Rota
                        </span>
                      )}
                      <span className="text-[9px] font-bold text-slate-400">{order.invoice || 'S/N'}</span>
                    </div>
                    <h3 className="font-black text-slate-800 text-sm mb-1">{order.entityName}</h3>
                    <p className="text-xs text-slate-500 mb-3 leading-relaxed">{order.deliveryAddress || order.entityAddress}</p>
                    
                    <div className="grid grid-cols-2 gap-2 mt-2 pt-2 border-t border-slate-100">
                      <div>
                        <span className="block text-[8px] font-black text-slate-400 uppercase tracking-widest">Volume</span>
                        <span className="text-xs font-bold text-slate-700">{order.volume || 0} vol</span>
                      </div>
                      <div>
                        <span className="block text-[8px] font-black text-slate-400 uppercase tracking-widest">Transportadora</span>
                        <span className="text-xs font-bold text-slate-700 truncate block">{order.carrierName || 'Próprio'}</span>
                      </div>
                    </div>
                  </div>
                </Popup>
              </Marker>
            ))}
          </MapContainer>
        </div>
      </div>
    </div>
  );
}
