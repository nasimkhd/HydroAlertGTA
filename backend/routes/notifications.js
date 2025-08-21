const express = require('express');
const webpush = require('web-push');
const router = express.Router();

// Push notification service
class NotificationService {
  constructor() {
    // In production, set these from environment variables
    const vapidKeys = {
      publicKey: process.env.VAPID_PUBLIC_KEY || 'mock-public-key',
      privateKey: process.env.VAPID_PRIVATE_KEY || 'mock-private-key',
      subject: process.env.VAPID_SUBJECT || 'mailto:admin@hydroalert.ca'
    };

    // Configure web-push
    webpush.setVapidDetails(
      vapidKeys.subject,
      vapidKeys.publicKey,
      vapidKeys.privateKey
    );

    // In-memory storage (use database in production)
    this.subscriptions = new Map(); // user -> subscription data
    this.notificationHistory = new Map(); // user -> notification history
    this.preferences = new Map(); // user -> notification preferences
    
    // Default notification preferences
    this.defaultPreferences = {
      enabled: true,
      severeWeather: true,
      majorOutages: true,
      localOutages: false,
      energyTips: true,
      peakRates: false,
      quietHours: { start: '22:00', end: '07:00' },
      location: null
    };
  }

  // Subscribe to push notifications
  async subscribe(subscription, location, preferences = {}) {
    try {
      const userId = this.generateUserId(subscription.endpoint);
      
      // Store subscription
      this.subscriptions.set(userId, {
        subscription,
        location,
        subscribedAt: new Date().toISOString(),
        lastSeen: new Date().toISOString()
      });

      // Store preferences
      const userPrefs = { ...this.defaultPreferences, ...preferences };
      userPrefs.location = location;
      this.preferences.set(userId, userPrefs);

      // Send welcome notification
      await this.sendWelcomeNotification(subscription);

      return {
        success: true,
        userId,
        message: 'Successfully subscribed to push notifications'
      };
    } catch (error) {
      console.error('Subscribe error:', error);
      throw new Error('Failed to subscribe to notifications');
    }
  }

  // Unsubscribe from push notifications
  async unsubscribe(subscription) {
    try {
      const userId = this.generateUserId(subscription.endpoint);
      
      this.subscriptions.delete(userId);
      this.preferences.delete(userId);
      this.notificationHistory.delete(userId);

      return {
        success: true,
        message: 'Successfully unsubscribed from push notifications'
      };
    } catch (error) {
      console.error('Unsubscribe error:', error);
      throw new Error('Failed to unsubscribe from notifications');
    }
  }

  // Send notification to specific user
  async sendNotification(userId, notification) {
    try {
      const subscriptionData = this.subscriptions.get(userId);
      if (!subscriptionData) {
        throw new Error('User not subscribed');
      }

      const preferences = this.preferences.get(userId) || this.defaultPreferences;
      
      // Check if user wants this type of notification
      if (!this.shouldSendNotification(notification, preferences)) {
        return { success: false, reason: 'User preferences' };
      }

      // Check quiet hours
      if (this.isQuietHours(preferences.quietHours)) {
        return { success: false, reason: 'Quiet hours' };
      }

      const payload = JSON.stringify({
        title: notification.title,
        body: notification.message,
        icon: '/logo192.png',
        badge: '/favicon.ico',
        tag: notification.tag || notification.type,
        data: {
          type: notification.type,
          location: notification.location,
          url: notification.url || '/',
          timestamp: new Date().toISOString()
        },
        actions: notification.actions || [
          { action: 'view', title: 'View Details' },
          { action: 'dismiss', title: 'Dismiss' }
        ],
        requireInteraction: notification.priority === 'high'
      });

      const result = await webpush.sendNotification(subscriptionData.subscription, payload);
      
      // Store in history
      this.addToHistory(userId, notification);

      return {
        success: true,
        result,
        sentAt: new Date().toISOString()
      };
    } catch (error) {
      console.error('Send notification error:', error);
      
      // Handle expired subscriptions
      if (error.statusCode === 410) {
        this.subscriptions.delete(userId);
      }
      
      throw error;
    }
  }

  // Broadcast notification to all subscribers in area
  async broadcastToArea(location, notification) {
    const results = [];
    
    for (const [userId, subscriptionData] of this.subscriptions) {
      if (this.isLocationMatch(subscriptionData.location, location)) {
        try {
          const result = await this.sendNotification(userId, notification);
          results.push({ userId, ...result });
        } catch (error) {
          results.push({ userId, success: false, error: error.message });
        }
      }
    }

    return {
      totalSent: results.filter(r => r.success).length,
      totalFailed: results.filter(r => !r.success).length,
      results
    };
  }

  // Send critical alert to all subscribers
  async sendCriticalAlert(alert) {
    const notification = {
      type: 'critical_alert',
      title: '🚨 ' + alert.title,
      message: alert.message,
      priority: 'high',
      tag: 'critical',
      location: alert.location,
      actions: [
        { action: 'view', title: 'View Alert' },
        { action: 'prepare', title: 'Preparation Tips' }
      ]
    };

    // Send to all subscribers regardless of preferences for critical alerts
    const results = [];
    for (const [userId, subscriptionData] of this.subscriptions) {
      try {
        // Skip location matching and preference checks for critical alerts
        const result = await this.forceSendNotification(userId, notification);
        results.push({ userId, ...result });
      } catch (error) {
        results.push({ userId, success: false, error: error.message });
      }
    }

    return {
      type: 'critical_broadcast',
      totalSent: results.filter(r => r.success).length,
      totalFailed: results.filter(r => !r.success).length,
      results
    };
  }

  // Force send notification (bypasses preferences, for critical alerts)
  async forceSendNotification(userId, notification) {
    const subscriptionData = this.subscriptions.get(userId);
    if (!subscriptionData) return { success: false, reason: 'Not subscribed' };

    const payload = JSON.stringify({
      title: notification.title,
      body: notification.message,
      icon: '/logo192.png',
      badge: '/favicon.ico',
      tag: notification.tag,
      data: {
        type: notification.type,
        location: notification.location,
        timestamp: new Date().toISOString()
      },
      requireInteraction: true,
      silent: false
    });

    try {
      const result = await webpush.sendNotification(subscriptionData.subscription, payload);
      this.addToHistory(userId, notification);
      return { success: true, result };
    } catch (error) {
      if (error.statusCode === 410) {
        this.subscriptions.delete(userId);
      }
      throw error;
    }
  }

  // Send welcome notification
  async sendWelcomeNotification(subscription) {
    const payload = JSON.stringify({
      title: '🇨🇦 Welcome to HydroAlert GTA!',
      body: 'You\'ll receive alerts about power outages, severe weather, and energy-saving tips.',
      icon: '/logo192.png',
      tag: 'welcome',
      data: {
        type: 'welcome',
        timestamp: new Date().toISOString()
      }
    });

    try {
      await webpush.sendNotification(subscription, payload);
    } catch (error) {
      console.error('Welcome notification error:', error);
    }
  }

  // Update user preferences
  updatePreferences(userId, preferences) {
    const currentPrefs = this.preferences.get(userId) || this.defaultPreferences;
    const updatedPrefs = { ...currentPrefs, ...preferences };
    this.preferences.set(userId, updatedPrefs);
    return updatedPrefs;
  }

  // Get user preferences
  getPreferences(userId) {
    return this.preferences.get(userId) || this.defaultPreferences;
  }

  // Check if notification should be sent based on preferences
  shouldSendNotification(notification, preferences) {
    if (!preferences.enabled) return false;

    switch (notification.type) {
      case 'severe_weather':
        return preferences.severeWeather;
      case 'major_outage':
        return preferences.majorOutages;
      case 'local_outage':
        return preferences.localOutages;
      case 'energy_tip':
        return preferences.energyTips;
      case 'peak_rates':
        return preferences.peakRates;
      case 'critical_alert':
        return true; // Always send critical alerts
      default:
        return true;
    }
  }

  // Check if current time is in quiet hours
  isQuietHours(quietHours) {
    const now = new Date();
    const currentTime = now.getHours() * 100 + now.getMinutes(); // HHMM format
    
    const startTime = this.parseTimeString(quietHours.start);
    const endTime = this.parseTimeString(quietHours.end);

    if (startTime <= endTime) {
      return currentTime >= startTime && currentTime <= endTime;
    } else {
      // Quiet hours span midnight
      return currentTime >= startTime || currentTime <= endTime;
    }
  }

  // Parse time string to HHMM number
  parseTimeString(timeStr) {
    const [hours, minutes] = timeStr.split(':').map(Number);
    return hours * 100 + minutes;
  }

  // Check if location matches
  isLocationMatch(userLocation, notificationLocation) {
    if (!userLocation || !notificationLocation) return false;
    
    // Simple postal code matching (first 3 characters)
    return userLocation.substring(0, 3) === notificationLocation.substring(0, 3);
  }

  // Generate user ID from subscription endpoint
  generateUserId(endpoint) {
    return Buffer.from(endpoint).toString('base64').substring(0, 16);
  }

  // Add notification to user history
  addToHistory(userId, notification) {
    const history = this.notificationHistory.get(userId) || [];
    history.unshift({
      ...notification,
      sentAt: new Date().toISOString(),
      id: `${notification.type}_${Date.now()}`
    });
    
    // Keep only last 100 notifications
    this.notificationHistory.set(userId, history.slice(0, 100));
  }

  // Get notification history for user
  getHistory(userId, limit = 20) {
    const history = this.notificationHistory.get(userId) || [];
    return history.slice(0, limit);
  }

  // Get subscription stats
  getStats() {
    const stats = {
      totalSubscriptions: this.subscriptions.size,
      byLocation: {},
      notificationsSent: 0
    };

    for (const [userId, data] of this.subscriptions) {
      const location = data.location.substring(0, 3); // Group by first 3 postal code chars
      stats.byLocation[location] = (stats.byLocation[location] || 0) + 1;
    }

    for (const history of this.notificationHistory.values()) {
      stats.notificationsSent += history.length;
    }

    return stats;
  }
}

const notificationService = new NotificationService();

// Routes
router.post('/subscribe', async (req, res) => {
  try {
    const { subscription, location, preferences } = req.body;

    if (!subscription || !subscription.endpoint) {
      return res.status(400).json({ error: 'Invalid subscription data' });
    }

    if (!location) {
      return res.status(400).json({ error: 'Location is required' });
    }

    const result = await notificationService.subscribe(subscription, location, preferences);
    res.json(result);
  } catch (error) {
    console.error('Subscribe route error:', error);
    res.status(500).json({ 
      error: 'Failed to subscribe',
      message: error.message 
    });
  }
});

router.post('/unsubscribe', async (req, res) => {
  try {
    const { subscription } = req.body;

    const result = await notificationService.unsubscribe(subscription);
    res.json(result);
  } catch (error) {
    console.error('Unsubscribe route error:', error);
    res.status(500).json({ 
      error: 'Failed to unsubscribe',
      message: error.message 
    });
  }
});

router.post('/send/:userId', async (req, res) => {
  try {
    const { userId } = req.params;
    const notification = req.body;

    const result = await notificationService.sendNotification(userId, notification);
    res.json(result);
  } catch (error) {
    console.error('Send notification route error:', error);
    res.status(500).json({ 
      error: 'Failed to send notification',
      message: error.message 
    });
  }
});

router.post('/broadcast/:location', async (req, res) => {
  try {
    const { location } = req.params;
    const notification = req.body;

    const result = await notificationService.broadcastToArea(location, notification);
    res.json(result);
  } catch (error) {
    console.error('Broadcast route error:', error);
    res.status(500).json({ 
      error: 'Failed to broadcast notification',
      message: error.message 
    });
  }
});

router.post('/critical', async (req, res) => {
  try {
    const alert = req.body;
    
    const result = await notificationService.sendCriticalAlert(alert);
    res.json(result);
  } catch (error) {
    console.error('Critical alert route error:', error);
    res.status(500).json({ 
      error: 'Failed to send critical alert',
      message: error.message 
    });
  }
});

router.get('/preferences/:userId', async (req, res) => {
  try {
    const { userId } = req.params;
    
    const preferences = notificationService.getPreferences(userId);
    res.json({ userId, preferences });
  } catch (error) {
    console.error('Get preferences route error:', error);
    res.status(500).json({ 
      error: 'Failed to get preferences',
      message: error.message 
    });
  }
});

router.put('/preferences/:userId', async (req, res) => {
  try {
    const { userId } = req.params;
    const preferences = req.body;

    const updated = notificationService.updatePreferences(userId, preferences);
    res.json({ userId, preferences: updated });
  } catch (error) {
    console.error('Update preferences route error:', error);
    res.status(500).json({ 
      error: 'Failed to update preferences',
      message: error.message 
    });
  }
});

router.get('/history/:userId', async (req, res) => {
  try {
    const { userId } = req.params;
    const { limit } = req.query;

    const history = notificationService.getHistory(userId, limit ? parseInt(limit) : 20);
    res.json({ userId, history, count: history.length });
  } catch (error) {
    console.error('Get history route error:', error);
    res.status(500).json({ 
      error: 'Failed to get notification history',
      message: error.message 
    });
  }
});

router.get('/stats', async (req, res) => {
  try {
    const stats = notificationService.getStats();
    res.json(stats);
  } catch (error) {
    console.error('Get stats route error:', error);
    res.status(500).json({ 
      error: 'Failed to get notification stats',
      message: error.message 
    });
  }
});

// Public VAPID key endpoint for frontend
router.get('/vapid-public-key', (req, res) => {
  res.json({ 
    publicKey: process.env.VAPID_PUBLIC_KEY || 'mock-public-key' 
  });
});

module.exports = router;
