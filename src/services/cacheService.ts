
const CACHE_KEYS = {
  ORDERS: 'voltim_cache_orders',
  ENTITIES: 'voltim_cache_entities',
  CARRIERS: 'voltim_cache_carriers',
  TIMESTAMP: 'voltim_cache_timestamp'
};

export const cacheService = {
  saveData: (key: keyof typeof CACHE_KEYS, data: any) => {
    try {
      localStorage.setItem(CACHE_KEYS[key], JSON.stringify(data));
      localStorage.setItem(CACHE_KEYS.TIMESTAMP, Date.now().toString());
    } catch (e) {
      console.warn('Failed to save to cache:', e);
    }
  },

  getData: (key: keyof typeof CACHE_KEYS) => {
    try {
      const cached = localStorage.getItem(CACHE_KEYS[key]);
      return cached ? JSON.parse(cached) : null;
    } catch (e) {
      console.warn('Failed to read from cache:', e);
      return null;
    }
  },

  getTimestamp: () => {
    return localStorage.getItem(CACHE_KEYS.TIMESTAMP);
  },

  clearCache: () => {
    Object.values(CACHE_KEYS).forEach(key => localStorage.removeItem(key));
  }
};
