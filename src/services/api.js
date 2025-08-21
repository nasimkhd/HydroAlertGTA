// API service for connecting frontend to backend
class ApiService {
  constructor() {
    this.baseUrl = process.env.NODE_ENV === 'production' 
      ? 'https://api.hydroalert.ca'
      : 'http://localhost:5000/api';
    
    this.cache = new Map();
    this.cacheTimeout = 5 * 60 * 1000; // 5 minutes
  }

  // Generic fetch with error handling and caching
  async fetchWithCache(endpoint, options = {}, cacheTimeout = this.cacheTimeout) {
    const cacheKey = `${endpoint}_${JSON.stringify(options)}`;
    
    // Check cache first
    const cached = this.cache.get(cacheKey);
    if (cached && Date.now() - cached.timestamp < cacheTimeout) {
      return cached.data;
    }

    try {
      const response = await fetch(`${this.baseUrl}${endpoint}`, {
        headers: {
          'Content-Type': 'application/json',
          ...options.headers
        },
        ...options
      });

      if (!response.ok) {
        throw new Error(`HTTP ${response.status}: ${response.statusText}`);
      }

      const data = await response.json();
      
      // Cache successful responses
      this.cache.set(cacheKey, {
        data,
        timestamp: Date.now()
      });

      return data;
    } catch (error) {
      console.error(`API Error (${endpoint}):`, error);
      
      // Return cached data if available during error
      if (cached) {
        console.warn('Using stale cached data due to API error');
        return cached.data;
      }
      
      throw error;
    }
  }

  // Weather API methods
  async getCurrentWeather(location) {
    return this.fetchWithCache(`/weather/current/${encodeURIComponent(location)}`, {}, 5 * 60 * 1000);
  }

  async getWeatherForecast(location) {
    return this.fetchWithCache(`/weather/forecast/${encodeURIComponent(location)}`, {}, 15 * 60 * 1000);
  }

  // Outage API methods
  async getCurrentOutages(location) {
    return this.fetchWithCache(`/outages/current/${encodeURIComponent(location)}`, {}, 3 * 60 * 1000);
  }

  async getOutageSummary(location) {
    return this.fetchWithCache(`/outages/summary/${encodeURIComponent(location)}`, {}, 3 * 60 * 1000);
  }

  async getOutageMap(location) {
    return this.fetchWithCache(`/outages/map/${encodeURIComponent(location)}`, {}, 3 * 60 * 1000);
  }

  // Energy API methods
  async getEnergyCosts(location, consumption = null) {
    const params = consumption ? `?consumption=${consumption}` : '';
    return this.fetchWithCache(`/energy/costs/${encodeURIComponent(location)}${params}`, {}, 30 * 60 * 1000);
  }

  async getSeasonalEnergyImpact(location, temperature, season = 'winter') {
    const params = `?temperature=${temperature}&season=${season}`;
    return this.fetchWithCache(`/energy/seasonal/${encodeURIComponent(location)}${params}`, {}, 10 * 60 * 1000);
  }

  async getEnergyTips(location, consumption = null) {
    const params = consumption ? `?consumption=${consumption}` : '';
    return this.fetchWithCache(`/energy/tips/${encodeURIComponent(location)}${params}`, {}, 60 * 60 * 1000);
  }

  // Alerts API methods
  async getAlerts(location, category = null, priority = null) {
    const params = new URLSearchParams();
    if (category) params.append('category', category);
    if (priority) params.append('priority', priority);
    const queryString = params.toString() ? `?${params.toString()}` : '';
    
    return this.fetchWithCache(`/alerts/${encodeURIComponent(location)}${queryString}`, {}, 2 * 60 * 1000);
  }

  async getAlertHistory(location, limit = 50) {
    return this.fetchWithCache(`/alerts/${encodeURIComponent(location)}/history?limit=${limit}`, {}, 10 * 60 * 1000);
  }

  async getRecommendations(location) {
    return this.fetchWithCache(`/alerts/${encodeURIComponent(location)}/recommendations`, {}, 5 * 60 * 1000);
  }

  async markAlertAsRead(location, alertId) {
    return fetch(`${this.baseUrl}/alerts/${encodeURIComponent(location)}/read/${alertId}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' }
    });
  }

  // Notification API methods
  async subscribeToNotifications(subscription, location, preferences = {}) {
    return fetch(`${this.baseUrl}/notifications/subscribe`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ subscription, location, preferences })
    }).then(res => res.json());
  }

  async unsubscribeFromNotifications(subscription) {
    return fetch(`${this.baseUrl}/notifications/unsubscribe`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ subscription })
    }).then(res => res.json());
  }

  async getNotificationPreferences(userId) {
    return this.fetchWithCache(`/notifications/preferences/${userId}`, {}, 60 * 60 * 1000);
  }

  async updateNotificationPreferences(userId, preferences) {
    const response = await fetch(`${this.baseUrl}/notifications/preferences/${userId}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(preferences)
    });
    return response.json();
  }

  async getVapidPublicKey() {
    return this.fetchWithCache('/notifications/vapid-public-key', {}, 24 * 60 * 60 * 1000);
  }

  // Health check
  async getHealth() {
    return this.fetchWithCache('/health', {}, 60 * 1000);
  }

  // Clear cache (useful for manual refresh)
  clearCache() {
    this.cache.clear();
  }

  // Get cached data stats
  getCacheStats() {
    return {
      size: this.cache.size,
      keys: Array.from(this.cache.keys()),
      oldestEntry: Math.min(...Array.from(this.cache.values()).map(v => v.timestamp)),
      newestEntry: Math.max(...Array.from(this.cache.values()).map(v => v.timestamp))
    };
  }
}

// Create singleton instance
const apiService = new ApiService();

export default apiService;

// Export individual methods for easier importing
export const {
  getCurrentWeather,
  getWeatherForecast,
  getCurrentOutages,
  getOutageSummary,
  getOutageMap,
  getEnergyCosts,
  getSeasonalEnergyImpact,
  getEnergyTips,
  getAlerts,
  getAlertHistory,
  getRecommendations,
  markAlertAsRead,
  subscribeToNotifications,
  unsubscribeFromNotifications,
  getNotificationPreferences,
  updateNotificationPreferences,
  getVapidPublicKey,
  getHealth
} = apiService;
