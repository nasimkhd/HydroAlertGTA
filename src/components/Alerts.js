import React, { useState, useEffect } from 'react';
import apiService from '../services/api';

const Alerts = ({ onNavigateBack }) => {
  const [activeFilter, setActiveFilter] = useState('all');
  const [loading, setLoading] = useState(true);
  const [alertsData, setAlertsData] = useState([]);
  const [error, setError] = useState(null);

  // Get user's location
  const getUserLocation = () => {
    const savedSettings = localStorage.getItem('hydroalert-settings');
    if (savedSettings) {
      const settings = JSON.parse(savedSettings);
      return settings.location?.postalCode || 'M5V 3L9';
    }
    return 'M5V 3L9';
  };

  // Load alerts data
  useEffect(() => {
    const loadAlerts = async () => {
      setLoading(true);
      try {
        const location = getUserLocation();
        const data = await apiService.getAlerts(location);
        
        if (data && data.alerts) {
          // Convert API alerts to component format
          const formattedAlerts = data.alerts.map((alert, index) => ({
            id: alert.id || index,
            type: mapAlertCategory(alert.category || alert.type),
            icon: alert.icon || getDefaultIcon(alert.category || alert.type),
            title: alert.title || alert.message,
            timestamp: formatTimestamp(alert.timestamp),
            priority: alert.priority
          }));
          
          setAlertsData(formattedAlerts);
        } else {
          setAlertsData(getMockAlerts()); // Fallback to mock data
        }
      } catch (err) {
        console.warn('Alerts API failed, using mock data:', err);
        setError(err.message);
        setAlertsData(getMockAlerts());
      } finally {
        setLoading(false);
      }
    };

    loadAlerts();
    
    // Refresh alerts every 2 minutes
    const interval = setInterval(loadAlerts, 2 * 60 * 1000);
    return () => clearInterval(interval);
  }, []);

  // Map API categories to component categories
  const mapAlertCategory = (apiCategory) => {
    const mapping = {
      'weather': 'weather',
      'outages': 'outage', 
      'energy': 'energy',
      'outage': 'outage'
    };
    return mapping[apiCategory] || 'outage';
  };

  // Get default icon for alert type
  const getDefaultIcon = (category) => {
    const icons = {
      'weather': '🌪️',
      'outages': '⚡',
      'outage': '⚡',
      'energy': '💡'
    };
    return icons[category] || '🔔';
  };

  // Format timestamp to relative time
  const formatTimestamp = (timestamp) => {
    if (!timestamp) return 'Just now';
    
    const now = new Date();
    const alertTime = new Date(timestamp);
    const diffMs = now - alertTime;
    const diffHours = Math.floor(diffMs / (1000 * 60 * 60));
    const diffMinutes = Math.floor(diffMs / (1000 * 60));
    
    if (diffMinutes < 60) {
      return `${diffMinutes} minutes ago`;
    } else if (diffHours < 24) {
      return `${diffHours} hours ago`;
    } else {
      return alertTime.toLocaleDateString('en-US', { 
        month: 'short', 
        day: 'numeric',
        hour: 'numeric',
        minute: '2-digit'
      });
    }
  };

  // Fallback mock alerts data
  const getMockAlerts = () => [
    {
      id: 1,
      type: 'outage',
      icon: '🔔',
      title: 'Outage risk HIGH tonight — charge your phone',
      timestamp: 'Today 6:30 PM',
      priority: 'high'
    },
    {
      id: 2,
      type: 'outage',
      icon: '🔔',
      title: 'Hydro-Québec reports 15k customers without power in Laval',
      timestamp: 'Yesterday 10:10 PM',
      priority: 'medium'
    },
    {
      id: 3,
      type: 'weather',
      icon: '🔔',
      title: 'Wind chill -28°C: frostbite risk in 10 minutes',
      timestamp: 'Today 8:45 AM',
      priority: 'high'
    },
    {
      id: 4,
      type: 'energy',
      icon: '💡',
      title: 'Peak usage hours: 4-7 PM. Reduce heating to save $12 today',
      timestamp: 'Today 3:30 PM',
      priority: 'low'
    },
    {
      id: 5,
      type: 'weather',
      icon: '❄️',
      title: 'Blizzard warning: 40cm snow expected by midnight',
      timestamp: 'Today 1:15 PM',
      priority: 'high'
    },
    {
      id: 6,
      type: 'outage',
      icon: '⚡',
      title: 'Power restored to 8,500 customers in Mississauga',
      timestamp: 'Today 11:20 AM',
      priority: 'medium'
    }
  ];

  const filterOptions = [
    { key: 'all', label: 'All', icon: '' },
    { key: 'weather', label: 'Weather', icon: '☁️' },
    { key: 'outage', label: 'Outages', icon: '⚡' },
    { key: 'energy', label: 'Energy', icon: '💡' }
  ];

  const filteredAlerts = activeFilter === 'all' 
    ? alertsData 
    : alertsData.filter(alert => alert.type === activeFilter);

  const getPriorityClass = (priority) => {
    switch (priority) {
      case 'high': return 'alert-high';
      case 'medium': return 'alert-medium';
      case 'low': return 'alert-low';
      default: return 'alert-medium';
    }
  };

  return (
    <div className="alerts">
      {/* Header */}
      <header className="header">
        <div className="header-left">
          <button 
            className="back-button" 
            onClick={onNavigateBack}
            aria-label="Back to Dashboard"
          >
            ←
          </button>
          <h1>Alerts</h1>
        </div>
      </header>

      {/* Main Content */}
      <main className="main-content">
        {/* Alerts List */}
        <div className="alerts-list">
          {filteredAlerts.length > 0 ? (
            filteredAlerts.map((alert) => (
              <div key={alert.id} className={`alert-item ${getPriorityClass(alert.priority)}`}>
                <div className="alert-icon">
                  {alert.icon}
                </div>
                <div className="alert-content">
                  <div className="alert-title">{alert.title}</div>
                  <div className="alert-timestamp">{alert.timestamp}</div>
                </div>
              </div>
            ))
          ) : (
            <div className="empty-state">
              <div className="empty-state-icon">📭</div>
              <div className="empty-state-text">No alerts found</div>
              <div className="empty-state-subtext">
                Try adjusting your filter or check back later
              </div>
            </div>
          )}
        </div>

        {/* Filter Section */}
        <div className="filter-section">
          <h3 className="filter-title">Filter</h3>
          <div className="filter-options">
            {filterOptions.map((option) => (
              <button
                key={option.key}
                className={`filter-option ${activeFilter === option.key ? 'active' : ''}`}
                onClick={() => setActiveFilter(option.key)}
              >
                <span className="filter-icon">{option.icon}</span>
                <span className="filter-label">{option.label}</span>
              </button>
            ))}
          </div>
        </div>
      </main>
    </div>
  );
};

export default Alerts;
