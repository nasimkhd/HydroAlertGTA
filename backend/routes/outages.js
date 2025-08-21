const express = require('express');
const axios = require('axios');
const Parser = require('rss-parser');
const router = express.Router();

// Outage service integrating multiple Canadian utilities
class OutageService {
  constructor() {
    this.parser = new Parser({
      customFields: {
        item: ['description', 'pubDate', 'content:encoded']
      }
    });
    
    // Ontario utility regions (postal code mapping)
    this.regionMapping = {
      'M': 'toronto_hydro',     // Toronto
      'L': 'hydro_one',         // Greater Toronto Area
      'K': 'hydro_ottawa',      // Ottawa area
      'N': 'hydro_one',         // Southwestern Ontario
      'P': 'hydro_one',         // Northern Ontario
      'H': 'hydro_quebec',      // Quebec
      'V': 'bc_hydro'           // BC Vancouver
    };
  }

  // Get utility provider from postal code
  getUtilityProvider(postalCode) {
    const firstLetter = postalCode.charAt(0).toUpperCase();
    return this.regionMapping[firstLetter] || 'hydro_one';
  }

  // Fetch current outages for a location
  async getCurrentOutages(location) {
    try {
      const provider = this.getUtilityProvider(location);
      
      switch (provider) {
        case 'toronto_hydro':
          return await this.getTorontoHydroOutages(location);
        case 'hydro_one':
          return await this.getHydroOneOutages(location);
        case 'hydro_quebec':
          return await this.getHydroQuebecOutages(location);
        case 'bc_hydro':
          return await this.getBCHydroOutages(location);
        default:
          return await this.getGenericOutages(location);
      }
    } catch (error) {
      console.error(`Outage service error for ${location}:`, error);
      return this.getMockOutages(location); // Fallback to mock data
    }
  }

  // Toronto Hydro outages (mock implementation - real API requires special access)
  async getTorontoHydroOutages(location) {
    // Mock data based on real patterns - in production, integrate with Toronto Hydro API
    return {
      provider: 'Toronto Hydro',
      serviceArea: 'Toronto',
      totalCustomers: 785000,
      currentOutages: [
        {
          id: 'TH-2024-001',
          location: 'Downtown Toronto (M5V)',
          customersAffected: 2300,
          cause: 'Equipment failure',
          startTime: new Date(Date.now() - 2 * 60 * 60 * 1000).toISOString(),
          estimatedRestore: new Date(Date.now() + 3 * 60 * 60 * 1000).toISOString(),
          status: 'crews_dispatched',
          priority: 'high',
          coordinates: { lat: 43.6426, lon: -79.3871 }
        },
        {
          id: 'TH-2024-002', 
          location: 'East York (M4B)',
          customersAffected: 850,
          cause: 'Tree on power lines',
          startTime: new Date(Date.now() - 4 * 60 * 60 * 1000).toISOString(),
          estimatedRestore: new Date(Date.now() + 1 * 60 * 60 * 1000).toISOString(),
          status: 'repair_in_progress',
          priority: 'medium',
          coordinates: { lat: 43.7101, lon: -79.3147 }
        }
      ],
      lastUpdated: new Date().toISOString(),
      nextUpdate: new Date(Date.now() + 10 * 60 * 1000).toISOString()
    };
  }

  // Hydro One outages (mock implementation)
  async getHydroOneOutages(location) {
    // Mock data - in production, scrape from Hydro One outage map or integrate with their API
    return {
      provider: 'Hydro One',
      serviceArea: 'Greater Toronto Area',
      totalCustomers: 1400000,
      currentOutages: [
        {
          id: 'HO-2024-003',
          location: 'Mississauga West',
          customersAffected: 1650,
          cause: 'Storm damage',
          startTime: new Date(Date.now() - 6 * 60 * 60 * 1000).toISOString(),
          estimatedRestore: new Date(Date.now() + 2 * 60 * 60 * 1000).toISOString(),
          status: 'investigating',
          priority: 'high',
          coordinates: { lat: 43.5890, lon: -79.6441 }
        },
        {
          id: 'HO-2024-004',
          location: 'Oakville',
          customersAffected: 420,
          cause: 'Planned maintenance',
          startTime: new Date(Date.now() - 1 * 60 * 60 * 1000).toISOString(),
          estimatedRestore: new Date(Date.now() + 30 * 60 * 1000).toISOString(),
          status: 'scheduled',
          priority: 'low',
          coordinates: { lat: 43.4675, lon: -79.6877 }
        }
      ],
      lastUpdated: new Date().toISOString(),
      nextUpdate: new Date(Date.now() + 10 * 60 * 1000).toISOString()
    };
  }

  // Hydro-Québec outages (mock implementation)
  async getHydroQuebecOutages(location) {
    return {
      provider: 'Hydro-Québec',
      serviceArea: 'Montreal Area',
      totalCustomers: 4200000,
      currentOutages: [
        {
          id: 'HQ-2024-005',
          location: 'Laval',
          customersAffected: 15000,
          cause: 'Ice storm damage',
          startTime: new Date(Date.now() - 12 * 60 * 60 * 1000).toISOString(),
          estimatedRestore: new Date(Date.now() + 6 * 60 * 60 * 1000).toISOString(),
          status: 'crews_dispatched',
          priority: 'high',
          coordinates: { lat: 45.5598, lon: -73.7124 }
        }
      ],
      lastUpdated: new Date().toISOString(),
      nextUpdate: new Date(Date.now() + 15 * 60 * 1000).toISOString()
    };
  }

  // BC Hydro outages (mock implementation)
  async getBCHydroOutages(location) {
    return {
      provider: 'BC Hydro',
      serviceArea: 'Vancouver Area',
      totalCustomers: 2000000,
      currentOutages: [
        {
          id: 'BC-2024-006',
          location: 'North Vancouver',
          customersAffected: 3200,
          cause: 'Transmission line fault',
          startTime: new Date(Date.now() - 3 * 60 * 60 * 1000).toISOString(),
          estimatedRestore: new Date(Date.now() + 4 * 60 * 60 * 1000).toISOString(),
          status: 'repair_in_progress',
          priority: 'high',
          coordinates: { lat: 49.3163, lon: -123.0711 }
        }
      ],
      lastUpdated: new Date().toISOString(),
      nextUpdate: new Date(Date.now() + 12 * 60 * 1000).toISOString()
    };
  }

  // Fallback mock outages
  getMockOutages(location) {
    return {
      provider: 'Regional Utility',
      serviceArea: location,
      totalCustomers: 500000,
      currentOutages: [],
      lastUpdated: new Date().toISOString(),
      nextUpdate: new Date(Date.now() + 15 * 60 * 1000).toISOString()
    };
  }

  // Get outage summary for area
  async getOutageSummary(location) {
    const outages = await this.getCurrentOutages(location);
    
    const summary = {
      totalOutages: outages.currentOutages.length,
      customersAffected: outages.currentOutages.reduce((sum, outage) => sum + outage.customersAffected, 0),
      highPriorityOutages: outages.currentOutages.filter(o => o.priority === 'high').length,
      averageRestoreTime: this.calculateAverageRestoreTime(outages.currentOutages),
      provider: outages.provider,
      serviceArea: outages.serviceArea,
      lastUpdated: outages.lastUpdated
    };

    return summary;
  }

  // Calculate average restore time
  calculateAverageRestoreTime(outages) {
    if (outages.length === 0) return null;

    const now = new Date();
    const totalMinutes = outages.reduce((sum, outage) => {
      const restoreTime = new Date(outage.estimatedRestore);
      const minutesToRestore = Math.max(0, (restoreTime - now) / (1000 * 60));
      return sum + minutesToRestore;
    }, 0);

    return Math.round(totalMinutes / outages.length);
  }

  // Get outages by severity
  getOutagesBySeverity(outages) {
    return {
      high: outages.filter(o => o.customersAffected >= 1000 || o.priority === 'high'),
      medium: outages.filter(o => o.customersAffected >= 100 && o.customersAffected < 1000 && o.priority !== 'high'),
      low: outages.filter(o => o.customersAffected < 100 && o.priority === 'low')
    };
  }

  // Generate outage alerts
  generateOutageAlerts(outages) {
    const alerts = [];
    
    outages.currentOutages.forEach(outage => {
      if (outage.customersAffected >= 1000) {
        alerts.push({
          type: 'major_outage',
          priority: 'high',
          title: 'Major Power Outage',
          message: `${outage.customersAffected.toLocaleString()} customers without power in ${outage.location}. Est. restore: ${new Date(outage.estimatedRestore).toLocaleTimeString()}.`,
          location: outage.location,
          outageId: outage.id,
          icon: '⚡',
          timestamp: new Date().toISOString()
        });
      }
      
      if (outage.cause.toLowerCase().includes('storm') || outage.cause.toLowerCase().includes('wind')) {
        alerts.push({
          type: 'weather_outage',
          priority: 'medium',
          title: 'Weather-Related Outage',
          message: `Power outage in ${outage.location} due to ${outage.cause.toLowerCase()}. ${outage.customersAffected} customers affected.`,
          location: outage.location,
          outageId: outage.id,
          icon: '🌪️',
          timestamp: new Date().toISOString()
        });
      }
    });

    return alerts;
  }
}

const outageService = new OutageService();

// Routes
router.get('/current/:location', async (req, res) => {
  try {
    const { location } = req.params;
    const cache = req.app.locals.cache;
    const cacheKey = `outages_${location}`;
    
    // Check cache first (shorter TTL for more current data)
    const cached = cache.get(cacheKey);
    if (cached) {
      return res.json(cached);
    }

    const outages = await outageService.getCurrentOutages(location);
    const alerts = outageService.generateOutageAlerts(outages);
    
    const response = {
      ...outages,
      alerts: alerts,
      summary: await outageService.getOutageSummary(location)
    };

    // Cache for 3 minutes (outage data changes frequently)
    cache.set(cacheKey, response, 180);
    
    res.json(response);
  } catch (error) {
    console.error('Outages API error:', error);
    res.status(500).json({ 
      error: 'Failed to fetch outage data',
      message: error.message 
    });
  }
});

router.get('/summary/:location', async (req, res) => {
  try {
    const { location } = req.params;
    const cache = req.app.locals.cache;
    const cacheKey = `outage_summary_${location}`;
    
    const cached = cache.get(cacheKey);
    if (cached) {
      return res.json(cached);
    }

    const summary = await outageService.getOutageSummary(location);
    
    cache.set(cacheKey, summary, 180);
    res.json(summary);
  } catch (error) {
    console.error('Outage summary API error:', error);
    res.status(500).json({ 
      error: 'Failed to fetch outage summary',
      message: error.message 
    });
  }
});

router.get('/map/:location', async (req, res) => {
  try {
    const { location } = req.params;
    const cache = req.app.locals.cache;
    const cacheKey = `outage_map_${location}`;
    
    const cached = cache.get(cacheKey);
    if (cached) {
      return res.json(cached);
    }

    const outages = await outageService.getCurrentOutages(location);
    const mapData = {
      center: { lat: 43.6532, lon: -79.3832 }, // Toronto center
      zoom: 10,
      markers: outages.currentOutages.map(outage => ({
        id: outage.id,
        position: outage.coordinates,
        type: outage.priority,
        popup: {
          title: outage.location,
          customers: outage.customersAffected,
          cause: outage.cause,
          estimatedRestore: outage.estimatedRestore,
          status: outage.status
        }
      })),
      lastUpdated: outages.lastUpdated
    };

    cache.set(cacheKey, mapData, 180);
    res.json(mapData);
  } catch (error) {
    console.error('Outage map API error:', error);
    res.status(500).json({ 
      error: 'Failed to fetch outage map data',
      message: error.message 
    });
  }
});

module.exports = router;
