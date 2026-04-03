import React, { useState, useEffect, useRef, useMemo } from 'react';
import { Truck, User, Navigation, MapPin } from 'lucide-react';
import { motion } from 'motion/react';
import { supabase } from '../../lib/supabase';
import { MapContainer, TileLayer, Marker, Popup, useMap } from 'react-leaflet';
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

// Custom truck icon for drivers
const truckIcon = L.divIcon({
  html: `<div class="bg-voltim-purple text-white p-2 rounded-full shadow-lg border-2 border-white flex items-center justify-center hover:scale-110 transition-transform">
          <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14 18V6a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2v11a1 1 0 0 0 1 1h2"/><path d="M15 18H9"/><path d="M19 18h2a1 1 0 0 0 1-1v-3.65a1 1 0 0 0-.22-.624l-2.235-2.794A2 2 0 0 0 17.006 9H15"/><circle cx="7" cy="18" r="2"/><circle cx="17" cy="18" r="2"/></svg>
        </div>`,
  className: 'custom-div-icon',
  iconSize: [32, 32],
  iconAnchor: [16, 16]
});

function MapController({ locations, forceUpdate }: { locations: { lat: number, lng: number }[], forceUpdate?: number }) {
  const map = useMap();
  const lastCountRef = useRef(0);
  
  useEffect(() => {
    // Only fit bounds if the number of locations changed or a manual update was requested
    const currentCount = locations.length;
    const shouldFit = currentCount > 0 && (currentCount !== lastCountRef.current || forceUpdate);
    
    if (shouldFit) {
      const validLocations = locations.filter(loc => typeof loc.lat === 'number' && typeof loc.lng === 'number');
      if (validLocations.length > 0) {
        const bounds = L.latLngBounds(validLocations.map(loc => [loc.lat, loc.lng]));
        map.fitBounds(bounds, { padding: [50, 50], maxZoom: 15 });
      }
      lastCountRef.current = currentCount;
    }
    
    // Invalidate size once when the map is ready or when forceUpdate is triggered
    const timer = setTimeout(() => {
      map.invalidateSize();
    }, 250);
    
    return () => clearTimeout(timer);
  }, [locations.length, map, forceUpdate]);

  return null;
}

export function TrackingView() {
  const [drivers, setDrivers] = useState<Record<string, { lat: number, lng: number, user: string, timestamp: string, lastUpdate: string }>>({});
  const [forceMapUpdate, setForceMapUpdate] = useState(0);
  const channelRef = useRef<any>(null);

  useEffect(() => {
    if (!supabase) return;

    const channel = supabase.channel('tracking');
    channelRef.current = channel;

    channel
      .on('presence', { event: 'sync' }, () => {
        const newState = channel.presenceState();
        const updatedDrivers: Record<string, any> = {};
        
        for (const id in newState) {
          const presences = newState[id] as any[];
          if (presences.length > 0) {
            const data = presences[0];
            updatedDrivers[data.user] = {
              ...data,
              lastUpdate: data.timestamp || new Date().toISOString()
            };
          }
        }
        
        setDrivers(updatedDrivers);
      })
      .subscribe();

    return () => {
      if (channelRef.current && supabase) {
        supabase.removeChannel(channelRef.current).catch(console.error);
      }
    };
  }, []);

  const driverList = useMemo(() => Object.values(drivers), [drivers]);
  const center = driverList.length > 0 
    ? [driverList[0].lat, driverList[0].lng] as [number, number]
    : [-23.5505, -46.6333] as [number, number]; // Default to São Paulo

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-3xl font-black text-voltim-dark dark:text-slate-100 tracking-tight">Rastreamento em Tempo Real</h2>
          <p className="text-slate-400 text-xs font-medium uppercase tracking-widest">Monitorização da frota ativa em campo.</p>
        </div>
        <div className="flex items-center gap-2 bg-green-50 dark:bg-green-950/30 text-green-600 px-4 py-2 rounded-2xl border border-green-100 dark:border-green-900/50">
          <div className="w-2 h-2 bg-green-500 rounded-full animate-pulse" />
          <span className="text-[10px] font-black uppercase tracking-widest">{driverList.length} Motoristas Online</span>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-4 space-y-4">
          <h3 className="text-xs font-black text-slate-400 uppercase tracking-widest px-1">Equipa Ativa</h3>
          <div className="space-y-3 max-h-[600px] overflow-y-auto pr-2 custom-scrollbar">
            {driverList.length === 0 ? (
              <div className="glass-card p-8 text-center space-y-3">
                <Truck size={32} className="mx-auto text-slate-200" />
                <p className="text-xs font-bold text-slate-400 uppercase tracking-widest">Nenhum motorista em rota no momento.</p>
              </div>
            ) : (
              driverList.map((driver) => (
                <motion.div 
                  key={driver.user}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="glass-card p-4 hover:border-voltim-purple/30 transition-all cursor-pointer group"
                >
                  <div className="flex items-center justify-between mb-3">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 bg-voltim-purple/10 rounded-xl flex items-center justify-center text-voltim-purple">
                        <User size={20} />
                      </div>
                      <div>
                        <h4 className="font-black text-slate-800 dark:text-slate-100 text-sm">{driver.user}</h4>
                        <p className="text-[9px] text-slate-400 font-bold uppercase tracking-widest">
                          Última atualização: {new Date(driver.lastUpdate || driver.timestamp).toLocaleTimeString()}
                        </p>
                      </div>
                    </div>
                    <div className="bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 p-2 rounded-lg group-hover:bg-voltim-purple group-hover:text-white transition-all">
                      <Navigation size={14} />
                    </div>
                  </div>
                  <div className="bg-slate-50 dark:bg-slate-900/50 rounded-xl p-3 flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <MapPin size={12} className="text-slate-400" />
                      <span className="text-[10px] font-bold text-slate-500 dark:text-slate-400">{driver.lat.toFixed(4)}, {driver.lng.toFixed(4)}</span>
                    </div>
                    <span className="text-[9px] font-black text-voltim-purple uppercase tracking-widest">Em Movimento</span>
                  </div>
                </motion.div>
              ))
            )}
          </div>
        </div>

        <div className="lg:col-span-8">
          <div className="glass-card h-[600px] relative overflow-hidden bg-slate-100 dark:bg-slate-950 border-none shadow-2xl z-0">
             <div className="absolute top-4 right-4 z-[1000]">
               <button 
                 onClick={() => setForceMapUpdate(prev => prev + 1)}
                 className="bg-white dark:bg-slate-900 p-2 rounded-xl shadow-md border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:text-voltim-purple transition-all"
                 title="Centralizar Mapa"
               >
                 <Navigation size={18} />
               </button>
             </div>
             <MapContainer 
               center={center} 
               zoom={13} 
               style={{ height: '100%', width: '100%' }}
               scrollWheelZoom={true}
             >
                <TileLayer
                  attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
                  url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
                />
                <MapController locations={driverList} forceUpdate={forceMapUpdate} />
                {driverList.map((driver) => (
                  <Marker 
                    key={driver.user} 
                    position={[driver.lat, driver.lng]}
                    icon={truckIcon}
                  >
                    <Popup>
                      <div className="p-1 min-w-[150px]">
                        <h4 className="font-black text-voltim-dark mb-1">{driver.user}</h4>
                        <div className="space-y-1">
                          <p className="text-[10px] text-slate-500 font-bold uppercase tracking-widest">
                            Atualizado: {new Date(driver.lastUpdate || driver.timestamp).toLocaleTimeString()}
                          </p>
                          <div className="flex items-center gap-1 text-[10px] text-voltim-purple font-black">
                            <Navigation size={10} />
                            <span>{driver.lat.toFixed(4)}, {driver.lng.toFixed(4)}</span>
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
    </div>
  );
}
