import { useEffect, useRef } from 'react';
import { supabase } from '../lib/supabase';
import { UserRoles } from '../types';

export function useTracking(user: string, role: string, isAuthenticated: boolean) {
  const channelRef = useRef<any>(null);

  useEffect(() => {
    if (!isAuthenticated || role !== UserRoles.DRIVER || !supabase) return;

    const channel = supabase.channel('tracking');
    channelRef.current = channel;

    channel.subscribe(async (status) => {
      if (status === 'SUBSCRIBED') {
        sendLocation();
      }
    });

    const sendLocation = () => {
      if (navigator.geolocation) {
        navigator.geolocation.getCurrentPosition(
          async (position) => {
            try {
              const locationData = {
                user,
                lat: position.coords.latitude,
                lng: position.coords.longitude,
                timestamp: new Date().toISOString(),
                lastUpdate: new Date().toISOString()
              };
              
              await channel.track(locationData);
            } catch (err) {
              console.error('Error tracking location:', err);
            }
          },
          (error) => {
            console.error('Error getting location:', error);
            if (error.code === error.PERMISSION_DENIED) {
              console.warn('Geolocation permission denied by user.');
            }
          },
          { enableHighAccuracy: true }
        );
      }
    };

    // Send every 30 seconds
    const interval = setInterval(sendLocation, 30000);

    return () => {
      clearInterval(interval);
      if (channelRef.current && supabase) {
        supabase.removeChannel(channelRef.current).catch(console.error);
      }
    };
  }, [user, role, isAuthenticated]);
}
