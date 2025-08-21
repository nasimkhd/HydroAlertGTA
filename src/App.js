import React, { useState } from 'react';
import Dashboard from './components/Dashboard';
import Alerts from './components/Alerts';
import Map from './components/Map';
import Settings from './components/Settings';
import './App.css';

function App() {
  const [currentScreen, setCurrentScreen] = useState('dashboard');

  const navigateToAlerts = () => {
    setCurrentScreen('alerts');
  };

  const navigateToMap = () => {
    setCurrentScreen('map');
  };

  const navigateToSettings = () => {
    setCurrentScreen('settings');
  };

  const navigateBack = () => {
    setCurrentScreen('dashboard');
  };

  return (
    <div className="app">
      {currentScreen === 'dashboard' && (
        <Dashboard 
          onNavigateToAlerts={navigateToAlerts}
          onNavigateToMap={navigateToMap}
          onNavigateToSettings={navigateToSettings}
        />
      )}
      {currentScreen === 'alerts' && (
        <Alerts onNavigateBack={navigateBack} />
      )}
      {currentScreen === 'map' && (
        <Map onNavigateBack={navigateBack} />
      )}
      {currentScreen === 'settings' && (
        <Settings onNavigateBack={navigateBack} />
      )}
    </div>
  );
}

export default App;
