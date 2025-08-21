import React, { useState, useEffect, useRef } from 'react';
import apiService from '../services/api';

const Dashboard = ({ onNavigateToAlerts, onNavigateToMap, onNavigateToSettings }) => {
  const [showMenu, setShowMenu] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [dashboardData, setDashboardData] = useState({
    weather: null,
    outages: null,
    energy: null,
    alerts: null
  });
  const menuRef = useRef(null);

  // Get user's location from settings or default to Toronto M5V
  const getUserLocation = () => {
    const savedSettings = localStorage.getItem('hydroalert-settings');
    if (savedSettings) {
      const settings = JSON.parse(savedSettings);
      return settings.location?.postalCode || 'M5V 3L9';
    }
    return 'M5V 3L9';
  };

  // Close menu when clicking outside
  useEffect(() => {
    const handleClickOutside = (event) => {
      if (menuRef.current && !menuRef.current.contains(event.target)) {
        setShowMenu(false);
      }
    };

    if (showMenu) {
      document.addEventListener('mousedown', handleClickOutside);
    }

    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [showMenu]);

  // Load dashboard data from APIs
  useEffect(() => {
    const loadDashboardData = async () => {
      setLoading(true);
      setError(null);
      
      try {
        const location = getUserLocation();
        
        // Fetch data from all APIs in parallel
        const [weatherData, outageData, energyData, alertsData] = await Promise.all([
          apiService.getCurrentWeather(location).catch(err => {
            console.warn('Weather API failed, using fallback:', err);
            return null;
          }),
          apiService.getCurrentOutages(location).catch(err => {
            console.warn('Outages API failed, using fallback:', err);
            return null;
          }),
          apiService.getEnergyCosts(location).catch(err => {
            console.warn('Energy API failed, using fallback:', err);
            return null;
          }),
          apiService.getAlerts(location).catch(err => {
            console.warn('Alerts API failed, using fallback:', err);
            return null;
          })
        ]);

        setDashboardData({
          weather: weatherData,
          outages: outageData,
          energy: energyData,
          alerts: alertsData
        });
      } catch (error) {
        console.error('Dashboard data loading error:', error);
        setError(error.message);
      } finally {
        setLoading(false);
      }
    };

    loadDashboardData();

    // Refresh data every 5 minutes
    const interval = setInterval(loadDashboardData, 5 * 60 * 1000);
    return () => clearInterval(interval);
  }, []);

  // Fallback data when APIs are unavailable
  const getFallbackData = () => ({
    locationData: {
      city: "Toronto",
      postalCode: "M5V",
      temperature: -8,
      weatherIcon: "❄️",
      condition: "Snow Showers"
    },
    riskData: {
      level: "HIGH",
      description: "Heavy snow + 70km/h winds expected. Backend connecting...",
      severity: "high"
    },
    forecastData: {
      nextEvent: "Backend connecting...",
      time: ""
    },
    outageData: {
      affected: "Loading...",
      area: "GTA"
    },
    energyTip: {
      tip: "Connecting to backend services...",
      savings: ""
    }
  });

  // Process API data for display
  const getDisplayData = () => {
    if (loading || error || !dashboardData.weather) {
      return getFallbackData();
    }

    const weather = dashboardData.weather;
    const outages = dashboardData.outages;
    const alerts = dashboardData.alerts;
    const energy = dashboardData.energy;

    return {
      locationData: {
        city: weather.location?.name?.split(' ')[0] || "Toronto",
        postalCode: getUserLocation().substring(0, 3),
        temperature: weather.current?.temperature || -8,
        weatherIcon: weather.current?.icon || "❄️",
        condition: weather.current?.condition || "Loading..."
      },
      riskData: {
        level: weather.outageRisk?.level?.toUpperCase() || "MEDIUM",
        description: weather.outageRisk?.description || "Assessing current conditions...",
        severity: weather.outageRisk?.level || "medium"
      },
      forecastData: {
        nextEvent: weather.forecast?.next24Hours?.[0]?.condition || "Checking forecast...",
        time: weather.forecast?.next24Hours?.[0]?.time ? 
          new Date(weather.forecast.next24Hours[0].time).toLocaleTimeString('en-US', { 
            hour: 'numeric', 
            minute: '2-digit', 
            hour12: true 
          }) : ""
      },
      outageData: {
        affected: outages?.summary?.customersAffected?.toLocaleString() || "0",
        area: outages?.serviceArea || "GTA"
      },
      energyTip: {
        tip: energy?.tips?.[0]?.tip || "Lower thermostat by 2°C to save on heating costs.",
        savings: energy?.tips?.[0]?.savings || "$20/month"
      }
    };
  };

  const { locationData, riskData, forecastData, outageData, energyTip } = getDisplayData();

  // Get alert count for menu badge
  const getAlertCount = () => {
    if (!dashboardData.alerts?.alerts) return 0;
    return dashboardData.alerts.alerts.filter(a => a.priority === 'high' || a.priority === 'medium').length;
  };

  return (
    <div className="dashboard">
      {/* Header */}
      <header className="header">
        <div className="header-left">
          <h1>Hydro Alert</h1>
          <div className="location">
            {locationData.city} {locationData.postalCode}
          </div>
        </div>
        <div className="header-right">
          <div className="weather-info">
            <span className="weather-icon">{locationData.weatherIcon}</span>
            <span className="temperature">{locationData.temperature}°C</span>
          </div>
          <div className="menu-container" ref={menuRef}>
            <button 
              className="menu-button" 
              aria-label="Menu"
              onClick={() => setShowMenu(!showMenu)}
              title="Open Menu"
            >
              <span className="menu-icon">☰</span>
              <span className="alert-badge">{getAlertCount()}</span>
            </button>
            
            {showMenu && (
              <div className="dropdown-menu">
                <button 
                  className="menu-item"
                  onClick={() => {
                    setShowMenu(false);
                    onNavigateToAlerts();
                  }}
                >
                  <span className="menu-item-icon">🔔</span>
                  <span className="menu-item-text">Alerts</span>
                  <span className="menu-item-badge">{getAlertCount()}</span>
                </button>
                <button 
                  className="menu-item"
                  onClick={() => {
                    setShowMenu(false);
                    onNavigateToMap();
                  }}
                >
                  <span className="menu-item-icon">🗺️</span>
                  <span className="menu-item-text">Map</span>
                </button>
                <button 
                  className="menu-item"
                  onClick={() => {
                    setShowMenu(false);
                    onNavigateToSettings();
                  }}
                >
                  <span className="menu-item-icon">⚙️</span>
                  <span className="menu-item-text">Settings</span>
                </button>
              </div>
            )}
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="main-content">
        {/* Risk Alert Card */}
        <div className={`risk-alert ${riskData.severity}`}>
          <div className="risk-header">Outage Risk</div>
          <div className="risk-level">{riskData.level}</div>
          <div className="risk-description">{riskData.description}</div>
        </div>

        {/* Info Grid */}
        <div className="info-grid">
          {/* Next 24h Forecast */}
          <div className="info-card">
            <div className="info-card-header">
              <span className="info-icon">⏱</span>
              <span className="info-title">Next 24h</span>
            </div>
            <div className="info-content">{forecastData.nextEvent}</div>
          </div>

          {/* Current Outages */}
          <div className="info-card">
            <div className="info-card-header">
              <span className="info-icon">⚡</span>
              <span className="info-title">Current outages</span>
            </div>
            <div className="info-content">
              {outageData.affected} customers affected in {outageData.area}
            </div>
          </div>
        </div>

        {/* Energy Tip Card */}
        <div className="energy-tip">
          <div className="info-card-header">
            <span className="info-icon">💡</span>
            <span className="info-title">Energy tip</span>
          </div>
          <div className="info-content">{energyTip.tip}</div>
        </div>
      </main>
    </div>
  );
};

export default Dashboard;
