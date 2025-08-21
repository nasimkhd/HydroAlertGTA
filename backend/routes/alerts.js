const express = require('express');
const router = express.Router();

// Alerts aggregation service
class AlertsService {
  constructor() {
    this.alertHistory = new Map(); // In production, use database
    this.alertPriorities = {
      'critical': 4,
      'high': 3,
      'medium': 2,
      'low': 1,
      'info': 0
    };
  }

  // Aggregate alerts from all services
  async aggregateAlerts(location, weatherService, outageService, energyService) {
    const alerts = [];
    const now = new Date();

    try {
      // Get weather alerts
      const weatherData = await weatherService.getCurrentWeather(location);
      if (weatherData && weatherData.alerts) {
        weatherData.alerts.forEach(alert => {
          alerts.push({
            ...alert,
            id: `weather_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
            source: 'weather',
            location: location,
            category: 'weather'
          });
        });
      }

      // Get outage alerts
      const outageData = await outageService.getCurrentOutages(location);
      if (outageData && outageData.alerts) {
        outageData.alerts.forEach(alert => {
          alerts.push({
            ...alert,
            id: `outage_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
            source: 'outages',
            location: location,
            category: 'outages'
          });
        });
      }

      // Generate energy alerts
      const energyAlerts = await this.generateEnergyAlerts(location, energyService, weatherData?.current?.temperature);
      alerts.push(...energyAlerts);

      // Sort by priority and timestamp
      alerts.sort((a, b) => {
        const priorityDiff = this.alertPriorities[b.priority] - this.alertPriorities[a.priority];
        if (priorityDiff !== 0) return priorityDiff;
        return new Date(b.timestamp) - new Date(a.timestamp);
      });

      // Store in history and deduplicate
      const uniqueAlerts = this.deduplicateAlerts(alerts);
      
      return {
        alerts: uniqueAlerts,
        summary: this.generateAlertSummary(uniqueAlerts),
        lastUpdated: now.toISOString(),
        location: location
      };

    } catch (error) {
      console.error('Error aggregating alerts:', error);
      return {
        alerts: [],
        summary: { total: 0, byPriority: {} },
        error: 'Failed to aggregate alerts',
        lastUpdated: now.toISOString(),
        location: location
      };
    }
  }

  // Generate energy-related alerts
  async generateEnergyAlerts(location, energyService, currentTemp) {
    const alerts = [];
    const now = new Date();

    try {
      // Get seasonal impact
      const seasonalImpact = energyService.getSeasonalImpact(
        energyService.getProvinceFromPostalCode(location),
        currentTemp || -8,
        this.getCurrentSeason()
      );

      // Cold weather cost alert
      if (seasonalImpact.increase > 15) {
        alerts.push({
          id: `energy_cold_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
          type: 'energy_cost_increase',
          priority: 'medium',
          title: 'Heating Cost Alert',
          message: `${seasonalImpact.message}. Expected increase: $${seasonalImpact.increase} this month.`,
          source: 'energy',
          category: 'energy',
          location: location,
          icon: '💡',
          timestamp: now.toISOString(),
          actionable: true,
          actions: [
            { text: 'View Energy Tips', action: 'show_tips' },
            { text: 'Adjust Settings', action: 'settings' }
          ]
        });
      }

      // Peak usage alert (Ontario only)
      const province = energyService.getProvinceFromPostalCode(location);
      if (province === 'ON') {
        const hour = now.getHours();
        const isWeekday = now.getDay() >= 1 && now.getDay() <= 5;
        
        if (isWeekday && hour >= 16 && hour < 21) { // Peak hours
          alerts.push({
            id: `energy_peak_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
            type: 'peak_usage',
            priority: 'low',
            title: 'Peak Rate Hours',
            message: 'Ontario peak rates active until 9 PM. Delay high-energy tasks to save money.',
            source: 'energy',
            category: 'energy',
            location: location,
            icon: '⏰',
            timestamp: now.toISOString(),
            actionable: true,
            expiresAt: new Date(now.getFullYear(), now.getMonth(), now.getDate(), 21, 0, 0).toISOString()
          });
        }
      }

      // Monthly budget alert (mock - in production, integrate with user usage data)
      const monthlyBudget = 120; // $120 budget
      const estimatedBill = seasonalImpact.adjustedCosts;
      
      if (estimatedBill > monthlyBudget * 1.1) {
        alerts.push({
          id: `energy_budget_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
          type: 'budget_exceeded',
          priority: 'medium',
          title: 'Monthly Budget Alert',
          message: `Estimated bill $${Math.round(estimatedBill)} exceeds your $${monthlyBudget} budget by $${Math.round(estimatedBill - monthlyBudget)}.`,
          source: 'energy',
          category: 'energy',
          location: location,
          icon: '💰',
          timestamp: now.toISOString(),
          actionable: true
        });
      }

    } catch (error) {
      console.error('Error generating energy alerts:', error);
    }

    return alerts;
  }

  // Deduplicate similar alerts
  deduplicateAlerts(alerts) {
    const seen = new Set();
    return alerts.filter(alert => {
      const key = `${alert.type}_${alert.location}_${alert.title}`;
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
  }

  // Generate alert summary
  generateAlertSummary(alerts) {
    const summary = {
      total: alerts.length,
      byPriority: {},
      byCategory: {},
      actionable: alerts.filter(a => a.actionable).length,
      newest: alerts[0]?.timestamp || null,
      oldest: alerts[alerts.length - 1]?.timestamp || null
    };

    alerts.forEach(alert => {
      // Count by priority
      summary.byPriority[alert.priority] = (summary.byPriority[alert.priority] || 0) + 1;
      
      // Count by category
      summary.byCategory[alert.category] = (summary.byCategory[alert.category] || 0) + 1;
    });

    return summary;
  }

  // Get current season
  getCurrentSeason() {
    const month = new Date().getMonth();
    if (month >= 2 && month <= 4) return 'spring';
    if (month >= 5 && month <= 7) return 'summer';
    if (month >= 8 && month <= 10) return 'fall';
    return 'winter';
  }

  // Filter alerts by category
  filterAlerts(alerts, category = null, priority = null) {
    return alerts.filter(alert => {
      if (category && alert.category !== category) return false;
      if (priority && alert.priority !== priority) return false;
      return true;
    });
  }

  // Get alert history for user
  getAlertHistory(location, limit = 50) {
    const history = this.alertHistory.get(location) || [];
    return history.slice(0, limit);
  }

  // Mark alert as read
  markAsRead(alertId, location) {
    const history = this.alertHistory.get(location) || [];
    const alert = history.find(a => a.id === alertId);
    if (alert) {
      alert.readAt = new Date().toISOString();
      alert.read = true;
    }
    return alert;
  }

  // Generate smart recommendations
  generateRecommendations(alerts, location) {
    const recommendations = [];

    // Weather-based recommendations
    const weatherAlerts = alerts.filter(a => a.category === 'weather');
    if (weatherAlerts.some(a => a.type === 'severe_wind')) {
      recommendations.push({
        type: 'preparation',
        title: 'Prepare for Power Outages',
        description: 'Charge devices, prepare flashlights, and have backup heating ready.',
        urgency: 'high',
        category: 'weather'
      });
    }

    // Outage-based recommendations
    const outageAlerts = alerts.filter(a => a.category === 'outages');
    if (outageAlerts.length > 0) {
      recommendations.push({
        type: 'monitoring',
        title: 'Monitor Outage Updates',
        description: 'Stay updated on restoration times and affected areas.',
        urgency: 'medium',
        category: 'outages'
      });
    }

    // Energy-based recommendations
    const energyAlerts = alerts.filter(a => a.category === 'energy');
    if (energyAlerts.some(a => a.type === 'energy_cost_increase')) {
      recommendations.push({
        type: 'savings',
        title: 'Reduce Heating Costs',
        description: 'Lower thermostat 2°C, seal windows, use programmable settings.',
        urgency: 'medium',
        category: 'energy',
        potentialSavings: '$20-40/month'
      });
    }

    return recommendations;
  }
}

const alertsService = new AlertsService();

// Mock service imports (in production, these would be proper imports)
const mockWeatherService = {
  getCurrentWeather: async (location) => ({
    current: { temperature: -8 },
    alerts: [{
      type: 'severe_wind',
      priority: 'high',
      title: 'Severe Wind Warning',
      message: 'Wind gusts of 72km/h detected. Power outages likely.',
      icon: '💨',
      timestamp: new Date().toISOString()
    }]
  })
};

const mockOutageService = {
  getCurrentOutages: async (location) => ({
    alerts: [{
      type: 'major_outage',
      priority: 'high',
      title: 'Major Power Outage',
      message: '2,300 customers without power in Downtown Toronto. Est. restore: 11:30 PM.',
      icon: '⚡',
      timestamp: new Date().toISOString()
    }]
  })
};

const mockEnergyService = {
  getProvinceFromPostalCode: (code) => 'ON',
  getSeasonalImpact: (province, temp, season) => ({
    increase: 25,
    adjustedCosts: 145,
    message: 'Extreme cold increases heating costs by 40%'
  })
};

// Routes
router.get('/:location', async (req, res) => {
  try {
    const { location } = req.params;
    const { category, priority } = req.query;
    const cache = req.app.locals.cache;
    const cacheKey = `alerts_${location}_${category || 'all'}_${priority || 'all'}`;
    
    // Check cache first
    const cached = cache.get(cacheKey);
    if (cached) {
      return res.json(cached);
    }

    // Aggregate all alerts
    const alertData = await alertsService.aggregateAlerts(
      location,
      mockWeatherService,
      mockOutageService,
      mockEnergyService
    );

    // Filter if requested
    if (category || priority) {
      alertData.alerts = alertsService.filterAlerts(alertData.alerts, category, priority);
      alertData.summary = alertsService.generateAlertSummary(alertData.alerts);
    }

    // Add recommendations
    alertData.recommendations = alertsService.generateRecommendations(alertData.alerts, location);

    // Cache for 2 minutes
    cache.set(cacheKey, alertData, 120);
    
    res.json(alertData);
  } catch (error) {
    console.error('Alerts API error:', error);
    res.status(500).json({ 
      error: 'Failed to fetch alerts',
      message: error.message 
    });
  }
});

router.post('/:location/read/:alertId', async (req, res) => {
  try {
    const { location, alertId } = req.params;
    
    const alert = alertsService.markAsRead(alertId, location);
    
    if (alert) {
      res.json({ success: true, alert });
    } else {
      res.status(404).json({ error: 'Alert not found' });
    }
  } catch (error) {
    console.error('Mark alert as read error:', error);
    res.status(500).json({ 
      error: 'Failed to mark alert as read',
      message: error.message 
    });
  }
});

router.get('/:location/history', async (req, res) => {
  try {
    const { location } = req.params;
    const { limit } = req.query;
    
    const history = alertsService.getAlertHistory(location, limit ? parseInt(limit) : 50);
    
    res.json({
      location,
      history,
      count: history.length,
      lastUpdated: new Date().toISOString()
    });
  } catch (error) {
    console.error('Alert history API error:', error);
    res.status(500).json({ 
      error: 'Failed to fetch alert history',
      message: error.message 
    });
  }
});

router.get('/:location/recommendations', async (req, res) => {
  try {
    const { location } = req.params;
    
    // Get current alerts to generate recommendations
    const alertData = await alertsService.aggregateAlerts(
      location,
      mockWeatherService,
      mockOutageService,
      mockEnergyService
    );
    
    const recommendations = alertsService.generateRecommendations(alertData.alerts, location);
    
    res.json({
      location,
      recommendations,
      basedOnAlerts: alertData.alerts.length,
      lastUpdated: new Date().toISOString()
    });
  } catch (error) {
    console.error('Recommendations API error:', error);
    res.status(500).json({ 
      error: 'Failed to generate recommendations',
      message: error.message 
    });
  }
});

module.exports = router;
