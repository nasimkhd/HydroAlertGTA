import React, { useState, useEffect } from 'react';

const Settings = ({ onNavigateBack }) => {
  // Settings state
  const [settings, setSettings] = useState({
    location: {
      autoDetect: true,
      postalCode: 'M5V 3L9'
    },
    theme: 'dark', // light, dark
    notifications: {
      enabled: true,
      severeWeather: true,
      localOutages: true,
      energyTips: true
    },
    units: 'metric', // metric, imperial
    language: 'english' // english, french
  });

  const [isDetectingLocation, setIsDetectingLocation] = useState(false);

  // Load settings from localStorage on mount
  useEffect(() => {
    const savedSettings = localStorage.getItem('hydroalert-settings');
    if (savedSettings) {
      setSettings(JSON.parse(savedSettings));
    }
  }, []);

  // Save settings to localStorage whenever settings change
  useEffect(() => {
    localStorage.setItem('hydroalert-settings', JSON.stringify(settings));
  }, [settings]);

  const updateSetting = (path, value) => {
    setSettings(prev => {
      const newSettings = { ...prev };
      const keys = path.split('.');
      let current = newSettings;
      
      for (let i = 0; i < keys.length - 1; i++) {
        current = current[keys[i]];
      }
      
      current[keys[keys.length - 1]] = value;
      return newSettings;
    });
  };

  const handleLocationDetect = () => {
    setIsDetectingLocation(true);
    
    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        (position) => {
          // Mock reverse geocoding - in real app would use API
          const mockPostalCodes = ['M5V 3L9', 'M4B 2T2', 'M1S 3A3', 'M9A 4K8'];
          const randomCode = mockPostalCodes[Math.floor(Math.random() * mockPostalCodes.length)];
          
          updateSetting('location.postalCode', randomCode);
          setIsDetectingLocation(false);
        },
        (error) => {
          console.error('Geolocation error:', error);
          setIsDetectingLocation(false);
          alert('Unable to detect location. Please enter manually.');
        }
      );
    } else {
      setIsDetectingLocation(false);
      alert('Geolocation is not supported by this browser.');
    }
  };

  const getLanguageText = (key) => {
    const texts = {
      english: {
        settings: 'Settings',
        personalization: 'Personalization',
        location: 'Location',
        autoDetect: 'Auto-detect location',
        postalCode: 'Postal Code',
        theme: 'Theme',
        light: 'Light',
        dark: 'Dark',
        notifications: 'Notifications',
        enableNotifications: 'Enable notifications',
        severeWeather: 'Severe weather alerts',
        localOutages: 'Local outage updates',
        energyTips: 'Energy-saving tips',
        units: 'Units',
        metric: 'Metric',
        imperial: 'Imperial',
        language: 'Language',
        english: 'English',
        french: 'Français',
        about: 'About',
        detecting: 'Detecting...'
      },
      french: {
        settings: 'Paramètres',
        personalization: 'Personnalisation',
        location: 'Emplacement',
        autoDetect: 'Détection automatique',
        postalCode: 'Code postal',
        theme: 'Thème',
        light: 'Clair',
        dark: 'Sombre',
        notifications: 'Notifications',
        enableNotifications: 'Activer les notifications',
        severeWeather: 'Alertes météo sévères',
        localOutages: 'Mises à jour des pannes',
        energyTips: 'Conseils énergétiques',
        units: 'Unités',
        metric: 'Métrique',
        imperial: 'Impérial',
        language: 'Langue',
        english: 'English',
        french: 'Français',
        about: 'À propos',
        detecting: 'Détection...'
      }
    };
    
    return texts[settings.language][key] || key;
  };

  return (
    <div className="settings-screen">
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
          <h1>{getLanguageText('settings')}</h1>
        </div>
      </header>

      {/* Settings Content */}
      <main className="settings-content">
        
        {/* Personalization Section */}
        <section className="settings-section">
          <h2 className="section-title">{getLanguageText('personalization')}</h2>
          
          {/* Location */}
          <div className="setting-group">
            <h3 className="setting-title">{getLanguageText('location')}</h3>
            
            <div className="setting-item">
              <label className="checkbox-label">
                <input
                  type="checkbox"
                  checked={settings.location.autoDetect}
                  onChange={(e) => updateSetting('location.autoDetect', e.target.checked)}
                  className="checkbox-input"
                />
                <span className="checkbox-custom"></span>
                <span className="checkbox-text">{getLanguageText('autoDetect')}</span>
              </label>
            </div>
            
            <div className="setting-item">
              <label className="input-label">
                {getLanguageText('postalCode')}
                <div className="input-group">
                  <input
                    type="text"
                    value={settings.location.postalCode}
                    onChange={(e) => updateSetting('location.postalCode', e.target.value)}
                    placeholder="M5V 3L9"
                    className="text-input"
                    disabled={settings.location.autoDetect}
                  />
                  {settings.location.autoDetect && (
                    <button
                      className="detect-button"
                      onClick={handleLocationDetect}
                      disabled={isDetectingLocation}
                    >
                      {isDetectingLocation ? getLanguageText('detecting') : '📍'}
                    </button>
                  )}
                </div>
              </label>
            </div>
          </div>
          
          {/* Theme */}
          <div className="setting-group">
            <h3 className="setting-title">{getLanguageText('theme')}</h3>
            
            <div className="radio-group">
              <label className="radio-label">
                <input
                  type="radio"
                  name="theme"
                  value="light"
                  checked={settings.theme === 'light'}
                  onChange={(e) => updateSetting('theme', e.target.value)}
                  className="radio-input"
                />
                <span className="radio-custom"></span>
                <span className="radio-text">{getLanguageText('light')}</span>
              </label>
              
              <label className="radio-label">
                <input
                  type="radio"
                  name="theme"
                  value="dark"
                  checked={settings.theme === 'dark'}
                  onChange={(e) => updateSetting('theme', e.target.value)}
                  className="radio-input"
                />
                <span className="radio-custom"></span>
                <span className="radio-text">{getLanguageText('dark')}</span>
              </label>
            </div>
          </div>
        </section>

        {/* Notifications Section */}
        <section className="settings-section">
          <h2 className="section-title">{getLanguageText('notifications')}</h2>
          
          <div className="setting-item">
            <label className="toggle-label">
              <span className="toggle-text">{getLanguageText('enableNotifications')}</span>
              <div className="toggle-switch">
                <input
                  type="checkbox"
                  checked={settings.notifications.enabled}
                  onChange={(e) => updateSetting('notifications.enabled', e.target.checked)}
                  className="toggle-input"
                />
                <span className="toggle-slider"></span>
              </div>
            </label>
          </div>
          
          {settings.notifications.enabled && (
            <>
              <div className="setting-item">
                <label className="checkbox-label">
                  <input
                    type="checkbox"
                    checked={settings.notifications.severeWeather}
                    onChange={(e) => updateSetting('notifications.severeWeather', e.target.checked)}
                    className="checkbox-input"
                  />
                  <span className="checkbox-custom"></span>
                  <span className="checkbox-text">{getLanguageText('severeWeather')}</span>
                </label>
              </div>
              
              <div className="setting-item">
                <label className="checkbox-label">
                  <input
                    type="checkbox"
                    checked={settings.notifications.localOutages}
                    onChange={(e) => updateSetting('notifications.localOutages', e.target.checked)}
                    className="checkbox-input"
                  />
                  <span className="checkbox-custom"></span>
                  <span className="checkbox-text">{getLanguageText('localOutages')}</span>
                </label>
              </div>
              
              <div className="setting-item">
                <label className="checkbox-label">
                  <input
                    type="checkbox"
                    checked={settings.notifications.energyTips}
                    onChange={(e) => updateSetting('notifications.energyTips', e.target.checked)}
                    className="checkbox-input"
                  />
                  <span className="checkbox-custom"></span>
                  <span className="checkbox-text">{getLanguageText('energyTips')}</span>
                </label>
              </div>
            </>
          )}
        </section>

        {/* Units Section */}
        <section className="settings-section">
          <h2 className="section-title">{getLanguageText('units')}</h2>
          
          <div className="radio-group">
            <label className="radio-label">
              <input
                type="radio"
                name="units"
                value="metric"
                checked={settings.units === 'metric'}
                onChange={(e) => updateSetting('units', e.target.value)}
                className="radio-input"
              />
              <span className="radio-custom"></span>
              <span className="radio-text">{getLanguageText('metric')}</span>
            </label>
            
            <label className="radio-label">
              <input
                type="radio"
                name="units"
                value="imperial"
                checked={settings.units === 'imperial'}
                onChange={(e) => updateSetting('units', e.target.value)}
                className="radio-input"
              />
              <span className="radio-custom"></span>
              <span className="radio-text">{getLanguageText('imperial')}</span>
            </label>
          </div>
        </section>

        {/* Language Section */}
        <section className="settings-section">
          <h2 className="section-title">{getLanguageText('language')}</h2>
          
          <div className="radio-group">
            <label className="radio-label">
              <input
                type="radio"
                name="language"
                value="english"
                checked={settings.language === 'english'}
                onChange={(e) => updateSetting('language', e.target.value)}
                className="radio-input"
              />
              <span className="radio-custom"></span>
              <span className="radio-text">{getLanguageText('english')}</span>
            </label>
            
            <label className="radio-label">
              <input
                type="radio"
                name="language"
                value="french"
                checked={settings.language === 'french'}
                onChange={(e) => updateSetting('language', e.target.value)}
                className="radio-input"
              />
              <span className="radio-custom"></span>
              <span className="radio-text">{getLanguageText('french')}</span>
            </label>
          </div>
        </section>

        {/* About Section */}
        <section className="settings-section">
          <h2 className="section-title">{getLanguageText('about')}</h2>
          <div className="about-content">
            <p className="app-info">HydroAlert GTA v1.0</p>
            <p className="app-description">
              {settings.language === 'french' 
                ? 'Application dédiée aux alertes de pannes électriques et aux conseils énergétiques pour la région du Grand Toronto.'
                : 'Your dedicated app for power outage alerts and energy tips in the Greater Toronto Area.'}
            </p>
          </div>
        </section>

      </main>
    </div>
  );
};

export default Settings;
