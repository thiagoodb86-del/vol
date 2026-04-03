import React, { useEffect, useState, useMemo, useCallback, useRef } from 'react';
import { MapContainer, TileLayer, Marker, Popup, Polyline, useMap } from 'react-leaflet';
import 'leaflet/dist/leaflet.css';
import L from 'leaflet';
import { Order, OptimizationResult } from '../types';
import { RefreshCw } from 'lucide-react';
import { formatDateBR } from '../utils/dateUtils';

// Fix for default marker icons in React Leaflet
import icon from 'leaflet/dist/images/marker-icon.png';
import iconShadow from 'leaflet/dist/images/marker-shadow.png';

let DefaultIcon = L.icon({
    iconUrl: icon,
    shadowUrl: iconShadow,
    iconSize: [25, 41],
    iconAnchor: [12, 41],
    popupAnchor: [1, -34],
});

L.Marker.prototype.options.icon = DefaultIcon;

const DATE_COLORS = [
  '#8B5CF6', // Violet
  '#EC4899', // Pink
  '#3B82F6', // Blue
  '#F59E0B', // Amber
  '#10B981', // Emerald
  '#EF4444', // Red
  '#06B6D4', // Cyan
  '#84CC16', // Lime
  '#F97316', // Orange
  '#6366F1', // Indigo
];

const getMarkerIcon = (color: string, isOrigin: boolean, index?: number) => {
  const label = isOrigin ? 'O' : (index !== undefined ? String.fromCharCode(64 + index) : '');
  return L.divIcon({
    className: 'custom-div-icon',
    html: `
      <div style="
        background-color: ${isOrigin ? '#10b981' : color}; 
        width: 24px; 
        height: 24px; 
        border-radius: 50%; 
        border: 2px solid white; 
        box-shadow: 0 0 8px ${isOrigin ? '#10b981' : color}80;
        display: flex;
        align-items: center;
        justify-content: center;
        color: white;
        font-size: 10px;
        font-weight: 900;
        font-family: sans-serif;
      ">
        ${label}
      </div>
    `,
    iconSize: [24, 24],
    iconAnchor: [12, 12],
    popupAnchor: [0, -12],
  });
};

// Custom icons for origin and destinations
const originIcon = L.divIcon({
  className: 'custom-div-icon',
  html: `<div style="background-color: #10b981; width: 14px; height: 14px; border-radius: 50%; border: 2px solid white; box-shadow: 0 0 8px rgba(16, 185, 129, 0.5);"></div>`,
  iconSize: [14, 14],
  iconAnchor: [7, 7],
});

const destinationIcon = L.divIcon({
  className: 'custom-div-icon',
  html: `<div style="background-color: #8b5cf6; width: 12px; height: 12px; border-radius: 50%; border: 2px solid white; box-shadow: 0 0 5px rgba(139, 92, 246, 0.5);"></div>`,
  iconSize: [12, 12],
  iconAnchor: [6, 6],
});

// Component to handle map view changes
function MapController({ locations }: { locations: GeocodedLocation[] }) {
  const map = useMap();
  const lastCountRef = useRef(0);
  
  useEffect(() => {
    const currentCount = locations.length;
    if (currentCount > 0 && currentCount !== lastCountRef.current) {
      const bounds = L.latLngBounds(locations.map(loc => [loc.lat, loc.lon]));
      map.fitBounds(bounds, { padding: [50, 50], maxZoom: 15 });
      lastCountRef.current = currentCount;
    }
    
    // Force a resize check in case the container was hidden
    const timer = setTimeout(() => {
      map.invalidateSize();
    }, 250);
    
    return () => clearTimeout(timer);
  }, [locations.length, map]);

  return null;
}

interface RouteMapProps {
  orders: Order[];
  origin: string;
  highlightDate?: string | null;
  optimizationResult?: OptimizationResult | null;
}

interface GeocodedLocation {
  lat: number;
  lon: number;
  address: string;
  order?: Order;
  isOrigin?: boolean;
  date?: string;
}

function calculateDistance(lat1: number, lon1: number, lat2: number, lon2: number) {
  const R = 6371; // km
  const dLat = (lat2 - lat1) * Math.PI / 180;
  const dLon = (lon2 - lon1) * Math.PI / 180;
  const a = 
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) * 
    Math.sin(dLon / 2) * Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

export function RouteMap({ orders, origin, highlightDate, optimizationResult }: RouteMapProps) {
  const [geocodedCache, setGeocodedCache] = useState<Record<string, [number, number]>>({});
  const [loading, setLoading] = useState(false);
  const [retryCount, setRetryCount] = useState(0);

  const fetchGeocode = async (addr: string) => {
    try {
      const response = await fetch(`https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(addr)}&limit=1&email=ThiagoOdB86@gmail.com`);
      if (!response.ok) return null;
      const data = await response.json();
      if (data && data.length > 0) {
        return [parseFloat(data[0].lat), parseFloat(data[0].lon)] as [number, number];
      }
    } catch (e) {
      console.error('Fetch error for', addr, e);
    }
    return null;
  };

  const geocode = async (address: string): Promise<[number, number] | null> => {
    if (!address) return null;
    try {
      const storageKey = `geocode_${address}`;
      const cached = localStorage.getItem(storageKey);
      if (cached) {
        return JSON.parse(cached);
      }

      // Try full address
      let coords = await fetchGeocode(address);

      // Fallback 1: Remove neighborhood
      if (!coords) {
        const parts = address.split(',').map(s => s.trim());
        if (parts.length >= 3) {
          const streetAndNum = parts[0];
          const cityAndState = parts[parts.length - 1];
          const cleanAddress = `${streetAndNum}, ${cityAndState}`;
          coords = await fetchGeocode(cleanAddress);
        }
      }

      if (coords) {
        localStorage.setItem(storageKey, JSON.stringify(coords));
        return coords;
      }
    } catch (error) {
      console.error('Geocoding error for', address, error);
    }
    return null;
  };

  useEffect(() => {
    const performGeocoding = async () => {
      const addressesToGeocode = [origin, ...orders.map(o => o.deliveryAddress || o.entityAddress)].filter(Boolean) as string[];
      
      // Check which ones are missing from state cache
      const missing = addressesToGeocode.filter(addr => !geocodedCache[addr]);
      
      if (missing.length === 0) return;

      setLoading(true);
      const newCache = { ...geocodedCache };
      
      for (const addr of missing) {
        const coords = await geocode(addr);
        if (coords) {
          newCache[addr] = coords;
        }
        // Only delay if it wasn't in localStorage
        if (!localStorage.getItem(`geocode_${addr}`)) {
          await new Promise(resolve => setTimeout(resolve, 1000));
        }
      }
      
      setGeocodedCache(newCache);
      setLoading(false);
    };

    performGeocoding().catch(err => {
      console.error("Error during geocoding:", err);
      setLoading(false);
    });
  }, [orders, origin, retryCount]);

  const locations: GeocodedLocation[] = useMemo(() => {
    const locs: GeocodedLocation[] = [];
    
    // Add origin
    if (origin && geocodedCache[origin]) {
      locs.push({
        lat: geocodedCache[origin][0],
        lon: geocodedCache[origin][1],
        address: origin,
        isOrigin: true
      });
    }

    // Add orders in their current sequence
    orders.forEach(order => {
      const addr = order.deliveryAddress || order.entityAddress;
      if (addr && geocodedCache[addr]) {
        locs.push({
          lat: geocodedCache[addr][0],
          lon: geocodedCache[addr][1],
          address: addr,
          order,
          date: order.date
        });
      }
    });

    return locs;
  }, [orders, origin, geocodedCache]);

  const routesByGroup = useMemo(() => {
    const groups: Record<string, GeocodedLocation[]> = {};
    
    orders.forEach(order => {
      const lastRoute = order.routingHistory?.[order.routingHistory.length - 1];
      const groupKey = lastRoute 
        ? `${lastRoute.date}_${lastRoute.driver}_${lastRoute.routeName || 'Sem Nome'}`
        : order.date;
        
      if (!groups[groupKey]) {
        groups[groupKey] = [];
        if (origin && geocodedCache[origin]) {
          groups[groupKey].push({
            lat: geocodedCache[origin][0],
            lon: geocodedCache[origin][1],
            address: origin,
            isOrigin: true,
            date: lastRoute?.date || order.date
          });
        }
      }
      
      const addr = order.deliveryAddress || order.entityAddress;
      if (addr && geocodedCache[addr]) {
        groups[groupKey].push({
          lat: geocodedCache[addr][0],
          lon: geocodedCache[addr][1],
          address: addr,
          order,
          date: lastRoute?.date || order.date
        });
      }
    });

    return groups;
  }, [orders, origin, geocodedCache]);

  const [routeGeometries, setRouteGeometries] = useState<Record<string, [number, number][]>>({});

  useEffect(() => {
    const fetchGeometries = async () => {
      const newGeometries: Record<string, [number, number][]> = {};
      
      for (const [groupKey, locs] of Object.entries(routesByGroup)) {
        if (locs.length < 2 || locs.length > 25) continue; // OSRM limits and minimum points
        
        // Check if we already have it
        if (routeGeometries[groupKey]) continue;

        try {
          const coords = locs.map(l => `${l.lon},${l.lat}`).join(';');
          const res = await fetch(`https://router.project-osrm.org/route/v1/driving/${coords}?overview=full&geometries=geojson`);
          if (!res.ok) continue;
          
          const data = await res.json();
          if (data.routes && data.routes[0] && data.routes[0].geometry) {
            // GeoJSON coordinates are [lon, lat], Leaflet expects [lat, lon]
            const path = data.routes[0].geometry.coordinates.map((c: [number, number]) => [c[1], c[0]] as [number, number]);
            newGeometries[groupKey] = path;
          }
        } catch (e) {
          console.error("Failed to fetch route geometry for group", groupKey, e);
        }
      }

      if (Object.keys(newGeometries).length > 0) {
        setRouteGeometries(prev => ({ ...prev, ...newGeometries }));
      }
    };

    fetchGeometries();
  }, [routesByGroup]);

  const groupColorMap = useMemo(() => {
    const map: Record<string, string> = {};
    const groups = Object.keys(routesByGroup).sort();
    groups.forEach((group, index) => {
      map[group] = DATE_COLORS[index % DATE_COLORS.length];
    });
    return map;
  }, [routesByGroup]);

  const polylinePositions: [number, number][] = useMemo(() => {
    return locations.map(loc => [loc.lat, loc.lon] as [number, number]);
  }, [locations]);

  const handleRefresh = () => {
    localStorage.removeItem(`geocode_${origin}`);
    orders.forEach(o => {
      localStorage.removeItem(`geocode_${o.deliveryAddress || o.entityAddress}`);
    });
    setGeocodedCache({});
    setRetryCount(prev => prev + 1);
  };

  if (loading) {
    return (
      <div className="w-full h-full min-h-[400px] flex items-center justify-center bg-slate-100 dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700">
        <div className="flex flex-col items-center gap-3">
          <div className="w-8 h-8 border-4 border-voltim-purple border-t-transparent rounded-full animate-spin"></div>
          <p className="text-sm font-bold text-slate-500">Geocodificando endereços ({locations.length}/{orders.length + 1})...</p>
          <p className="text-[10px] text-slate-400 uppercase tracking-widest">Respeitando limites da API Nominatim</p>
        </div>
      </div>
    );
  }

  if (locations.length === 0) {
    return (
      <div className="w-full h-full min-h-[400px] flex items-center justify-center bg-slate-100 dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 flex-col gap-4">
        <p className="text-sm font-bold text-slate-500">Nenhum endereço válido para exibir no mapa.</p>
        <button 
          onClick={handleRefresh}
          className="flex items-center gap-2 bg-voltim-purple text-white px-4 py-2 rounded-xl text-xs font-bold uppercase tracking-widest"
        >
          <RefreshCw size={14} /> Tentar Novamente
        </button>
      </div>
    );
  }

  const center: [number, number] = [locations[0].lat, locations[0].lon];

  return (
    <div className="w-full h-full min-h-[500px] rounded-2xl overflow-hidden border border-slate-200 dark:border-slate-700 shadow-lg relative z-0">
      <div className="absolute top-4 right-4 z-[1000] flex flex-col gap-2">
        <button 
          onClick={handleRefresh}
          className="bg-white dark:bg-slate-900 p-2 rounded-xl shadow-md border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:text-voltim-purple transition-all"
          title="Atualizar Geocodificação"
        >
          <RefreshCw size={18} className={loading ? 'animate-spin' : ''} />
        </button>
      </div>

      {/* Legend */}
      <div className="absolute bottom-4 left-4 z-[1000] bg-white/90 dark:bg-slate-900/90 p-3 rounded-xl shadow-lg border border-slate-200 dark:border-slate-800 backdrop-blur-sm max-h-[200px] overflow-y-auto custom-scrollbar">
        <h4 className="text-[9px] font-black text-slate-400 uppercase tracking-widest mb-2">Legenda de Rotas</h4>
        <div className="space-y-2">
          {Object.keys(groupColorMap).map(group => {
            const parts = group.split('_');
            const label = parts.length > 2 ? parts[2] : formatDateBR(parts[0]);
            const groupLocs = routesByGroup[group];
            
            let totalDist = 0;
            for (let i = 0; i < groupLocs.length - 1; i++) {
              totalDist += calculateDistance(groupLocs[i].lat, groupLocs[i].lon, groupLocs[i + 1].lat, groupLocs[i + 1].lon);
            }

            return (
              <div key={group} className="flex flex-col gap-0.5">
                <div className="flex items-center gap-2">
                  <div className="w-2 h-2 rounded-full" style={{ backgroundColor: groupColorMap[group] }} />
                  <span className="text-[10px] font-bold text-slate-700 dark:text-slate-300">
                    {label}
                  </span>
                </div>
                <div className="pl-4 flex items-center gap-2">
                  <span className="text-[8px] font-bold text-slate-400 uppercase">
                    {groupLocs.length - 1} paradas • ~{totalDist.toFixed(1)} km
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      <MapContainer 
        center={center} 
        zoom={12} 
        style={{ height: '100%', width: '100%' }}
        scrollWheelZoom={true}
      >
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />
        
        <MapController locations={locations} />
        
        {Object.entries(routesByGroup).map(([group, groupLocs]) => {
          const color = groupColorMap[group];
          const typedGroupLocs = groupLocs as GeocodedLocation[];
          const date = group.split('_')[0];
          return (
            <React.Fragment key={group}>
              {/* Markers for this group */}
              {typedGroupLocs.map((loc, idx) => (
                <Marker 
                  key={`${group}-${loc.isOrigin ? 'origin' : loc.order?.id || idx}`} 
                  position={[loc.lat, loc.lon]}
                  icon={getMarkerIcon(color, !!loc.isOrigin, idx)}
                  opacity={!highlightDate || highlightDate === date ? 1 : 0.4}
                >
                  <Popup>
                    <div className="p-1 min-w-[150px]">
                      <div className="flex items-center gap-2 mb-1">
                        <div className="w-2 h-2 rounded-full" style={{ backgroundColor: color }} />
                        <span className="text-[9px] font-black text-slate-400 uppercase">{group.split('_')[2] || formatDateBR(date)}</span>
                      </div>
                      {loc.isOrigin ? (
                        <>
                          <h3 className="font-black text-emerald-600 text-xs mb-1 uppercase tracking-wider">Origem</h3>
                          <p className="text-[11px] font-medium text-slate-700 leading-tight">{loc.address}</p>
                        </>
                      ) : (
                        <>
                          <h3 className="font-black text-voltim-purple text-xs mb-1 uppercase tracking-wider">{loc.order?.entityName}</h3>
                          <p className="text-[11px] font-medium text-slate-700 leading-tight mb-2">{loc.address}</p>
                          
                          {optimizationResult && (
                            <div className="bg-slate-50 dark:bg-slate-800 p-2 rounded-lg mb-2 border border-slate-100 dark:border-slate-700">
                              <p className="text-[9px] font-black text-voltim-purple uppercase tracking-widest mb-1 flex items-center gap-1">
                                <RefreshCw size={10} /> Estimativa IA
                              </p>
                              {optimizationResult.steps.find(s => 
                                s.address.toLowerCase().includes((loc.order?.deliveryAddress || loc.order?.entityAddress || '').toLowerCase()) ||
                                (loc.order?.deliveryAddress || loc.order?.entityAddress || '').toLowerCase().includes(s.address.toLowerCase())
                              ) && (
                                <div className="grid grid-cols-2 gap-2">
                                  <div className="flex flex-col">
                                    <span className="text-[8px] text-slate-400 uppercase">Tempo</span>
                                    <span className="text-[10px] font-bold text-slate-600">
                                      {optimizationResult.steps.find(s => 
                                        s.address.toLowerCase().includes((loc.order?.deliveryAddress || loc.order?.entityAddress || '').toLowerCase()) ||
                                        (loc.order?.deliveryAddress || loc.order?.entityAddress || '').toLowerCase().includes(s.address.toLowerCase())
                                      )?.estimatedTime || '--'}
                                    </span>
                                  </div>
                                  <div className="flex flex-col items-end">
                                    <span className="text-[8px] text-slate-400 uppercase">Distância</span>
                                    <span className="text-[10px] font-bold text-slate-600">
                                      {optimizationResult.steps.find(s => 
                                        s.address.toLowerCase().includes((loc.order?.deliveryAddress || loc.order?.entityAddress || '').toLowerCase()) ||
                                        (loc.order?.deliveryAddress || loc.order?.entityAddress || '').toLowerCase().includes(s.address.toLowerCase())
                                      )?.distance || '--'}
                                    </span>
                                  </div>
                                </div>
                              )}
                            </div>
                          )}

                          <div className="flex items-center justify-between border-t border-slate-100 pt-2 mt-2">
                            <div className="flex flex-col">
                              <span className="text-[9px] text-slate-400 uppercase">NF</span>
                              <span className="text-[10px] font-bold text-slate-600">{loc.order?.invoice}</span>
                            </div>
                            <div className="flex flex-col items-end">
                              <span className="text-[9px] text-slate-400 uppercase">Status</span>
                              <span className="text-[10px] font-bold text-slate-600">{loc.order?.status}</span>
                            </div>
                          </div>
                        </>
                      )}
                    </div>
                  </Popup>
                </Marker>
              ))}

              {/* Polyline for this group */}
              {typedGroupLocs.length > 1 && (
                <Polyline 
                  positions={routeGeometries[group] || typedGroupLocs.map(l => [l.lat, l.lon] as [number, number])} 
                  color={color} 
                  weight={highlightDate === date ? 5 : 2} 
                  opacity={!highlightDate || highlightDate === date ? 0.8 : 0.2} 
                  dashArray={highlightDate === date ? undefined : "8, 12"} 
                />
              )}
            </React.Fragment>
          );
        })}
      </MapContainer>
    </div>
  );
}
