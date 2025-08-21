import React, { useState, useEffect } from 'react';
import apiService from '../services/api';

const Map = ({ onNavigateBack }) => {
  const [selectedOutage, setSelectedOutage] = useState(null);
  const [loading, setLoading] = useState(true);
  const [outageData, setOutageData] = useState([]);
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

  // Load outage data
  useEffect(() => {
    const loadOutages = async () => {
      setLoading(true);
      try {
        const location = getUserLocation();
        const data = await apiService.getOutageMap(location);
        
        if (data && data.markers) {
          // Convert API data to component format
          const formattedOutages = data.markers.map((marker, index) => ({
            id: marker.id || `outage-${index}`,
            type: marker.type === 'high' ? 'outage' : marker.type,
            x: marker.position?.lon ? convertLonToPercent(marker.position.lon) : 45,
            y: marker.position?.lat ? convertLatToPercent(marker.position.lat) : 35,
            customersAffected: marker.popup?.customers || 0,
            location: marker.popup?.title || 'Unknown location',
            estimatedRestore: marker.popup?.estimatedRestore || null,
            severity: marker.type || 'medium',
            cause: marker.popup?.cause || 'Equipment failure'
          }));
          
          setOutageData(formattedOutages);
        } else {
          setOutageData(getMockOutageData()); // Fallback to mock data
        }
      } catch (err) {
        console.warn('Outage map API failed, using mock data:', err);
        setError(err.message);
        setOutageData(getMockOutageData());
      } finally {
        setLoading(false);
      }
    };

    loadOutages();
    
    // Refresh outages every 3 minutes
    const interval = setInterval(loadOutages, 3 * 60 * 1000);
    return () => clearInterval(interval);
  }, []);

  // Convert lat/lon to percentage positions for the mock map
  const convertLatToPercent = (lat) => {
    // Toronto area: lat 43.5 - 43.9
    return Math.max(10, Math.min(80, (43.9 - lat) / 0.4 * 60 + 20));
  };

  const convertLonToPercent = (lon) => {
    // Toronto area: lon -79.8 to -79.0  
    return Math.max(10, Math.min(80, (lon - (-79.8)) / 0.8 * 60 + 20));
  };

  // Fallback mock outage data
  const getMockOutageData = () => [
    {
      id: 1,
      type: 'outage',
      x: 45, // percentage position
      y: 35,
      customersAffected: 2300,
      location: 'Downtown Toronto',
      estimatedRestore: '11:30 PM',
      severity: 'high', // high, medium, low
      cause: 'High winds'
    },
    {
      id: 2,
      type: 'outage',
      x: 38,
      y: 45,
      customersAffected: 850,
      location: 'Etobicoke',
      estimatedRestore: '9:15 PM',
      severity: 'medium',
      cause: 'Equipment failure'
    },
    {
      id: 3,
      type: 'warning',
      x: 52,
      y: 55,
      customersAffected: 0,
      location: 'Scarborough',
      estimatedRestore: null,
      severity: 'medium',
      cause: 'Preventive maintenance scheduled'
    },
    {
      id: 4,
      type: 'outage',
      x: 42,
      y: 25,
      customersAffected: 1650,
      location: 'North York',
      estimatedRestore: '10:45 PM',
      severity: 'high',
      cause: 'Tree on power lines'
    },
    {
      id: 5,
      type: 'water',
      x: 48,
      y: 70,
      customersAffected: 0,
      location: 'Lake Ontario',
      estimatedRestore: null,
      severity: 'info',
      cause: 'Water advisory area'
    }
  ];

  const handleMarkerClick = (outage) => {
    setSelectedOutage(selectedOutage?.id === outage.id ? null : outage);
  };

  const handleMapClick = (e) => {
    // Close popup if clicking on map background
    if (e.target.classList.contains('map-canvas')) {
      setSelectedOutage(null);
    }
  };

  const getMarkerIcon = (type, severity) => {
    switch (type) {
      case 'outage':
        return severity === 'high' ? '⚡' : '⚡';
      case 'warning':
        return '⚠️';
      case 'water':
        return '🌊';
      default:
        return '⚡';
    }
  };

  const getMarkerClass = (type, severity) => {
    if (type === 'outage') {
      return severity === 'high' ? 'marker-outage-high' : 'marker-outage-medium';
    }
    if (type === 'warning') {
      return 'marker-warning';
    }
    if (type === 'water') {
      return 'marker-water';
    }
    return 'marker-outage-medium';
  };

  return (
    <div className="map-screen">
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
          <h1>Map</h1>
        </div>
      </header>

      {/* Map Container */}
      <main className="map-content">
        <div className="map-container" onClick={handleMapClick}>
          {/* SVG Map Background */}
          <div className="map-canvas">
            {/* Toronto street pattern simulation */}
            <svg className="map-background" viewBox="0 0 100 100" preserveAspectRatio="none">
              {/* Lake Ontario */}
              <path 
                d="M 0 75 Q 30 70 60 75 Q 80 80 100 75 L 100 100 L 0 100 Z" 
                fill="#b3d9ff" 
                opacity="0.6"
              />
              
              {/* Major streets grid */}
              <g stroke="#ddd" strokeWidth="0.3" opacity="0.7">
                {/* Horizontal streets */}
                {[10, 20, 30, 40, 50, 60, 70].map(y => (
                  <line key={`h-${y}`} x1="0" y1={y} x2="100" y2={y} />
                ))}
                
                {/* Vertical streets */}
                {[15, 25, 35, 45, 55, 65, 75, 85].map(x => (
                  <line key={`v-${x}`} x1={x} y1="0" x2={x} y2="75" />
                ))}
              </g>
              
              {/* Major highways */}
              <g stroke="#ccc" strokeWidth="0.8" opacity="0.8">
                <line x1="0" y1="35" x2="100" y2="35" /> {/* 401 */}
                <line x1="0" y1="50" x2="100" y2="50" /> {/* Gardiner */}
                <line x1="45" y1="0" x2="45" y2="75" />   {/* DVP */}
              </g>
              
              {/* Parks/green spaces */}
              <circle cx="30" cy="25" r="3" fill="#90EE90" opacity="0.4" />
              <circle cx="65" cy="40" r="2.5" fill="#90EE90" opacity="0.4" />
              <rect x="35" y="60" width="8" height="4" fill="#90EE90" opacity="0.4" />
            </svg>

            {/* Outage Markers */}
            {outageData.map((outage) => (
              <div key={outage.id}>
                <button
                  className={`map-marker ${getMarkerClass(outage.type, outage.severity)}`}
                  style={{
                    left: `${outage.x}%`,
                    top: `${outage.y}%`
                  }}
                  onClick={() => handleMarkerClick(outage)}
                  aria-label={`${outage.type} in ${outage.location}`}
                >
                  {getMarkerIcon(outage.type, outage.severity)}
                </button>

                {/* Popup */}
                {selectedOutage?.id === outage.id && (
                  <div
                    className="marker-popup"
                    style={{
                      left: `${outage.x}%`,
                      top: `${outage.y - 8}%`
                    }}
                  >
                    <div className="popup-content">
                      <div className="popup-header">
                        <strong>{outage.location}</strong>
                        <button 
                          className="popup-close"
                          onClick={() => setSelectedOutage(null)}
                          aria-label="Close"
                        >
                          ×
                        </button>
                      </div>
                      
                      {outage.type === 'outage' && (
                        <>
                          <div className="popup-customers">
                            {outage.customersAffected.toLocaleString()} customers affected
                          </div>
                          {outage.estimatedRestore && (
                            <div className="popup-restore">
                              Est. restore: {outage.estimatedRestore}
                            </div>
                          )}
                        </>
                      )}
                      
                      <div className="popup-cause">{outage.cause}</div>
                    </div>
                    <div className="popup-arrow"></div>
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>

        {/* Legend */}
        <div className="map-legend">
          <h3 className="legend-title">Legend</h3>
          <div className="legend-items">
            <div className="legend-item">
              <div className="legend-marker marker-outage-high">⚡</div>
              <span className="legend-label">Outage</span>
            </div>
            <div className="legend-item">
              <div className="legend-marker marker-warning">⚠️</div>
              <span className="legend-label">Warning</span>
            </div>
            <div className="legend-item">
              <div className="legend-marker marker-water">🌊</div>
              <span className="legend-label">Water</span>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
};

export default Map;
