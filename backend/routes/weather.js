const express = require('express');
const axios = require('axios');
const router = express.Router();

// Weather service using Open-Meteo API (free, no API key required)
class WeatherService {
  constructor() {
    this.baseUrl = 'https://api.open-meteo.com/v1';
    this.geocodingUrl = 'https://geocoding-api.open-meteo.com/v1';
  }

  // Get coordinates for Canadian postal code or city
  async getCoordinates(location) {
    try {
      // Handle postal codes (Toronto area focus)
      const postalCodeMap = {
        'M5V': { lat: 43.6426, lon: -79.3871, name: 'Toronto Downtown' },
        'M4B': { lat: 43.7101, lon: -79.3147, name: 'Toronto East York' },
        'M1S': { lat: 43.7869, lon: -79.2186, name: 'Toronto Scarborough' },
        'M9A': { lat: 43.6671, lon: -79.5322, name: 'Toronto Etobicoke' },
        'M2N': { lat: 43.7709, lon: -79.4136, name: 'Toronto North York' },
        'M6K': { lat: 43.6364, lon: -79.4292, name: 'Toronto West' }
      };

      const postalPrefix = location.substring(0, 3).toUpperCase();
      if (postalCodeMap[postalPrefix]) {
        return postalCodeMap[postalPrefix];
      }

      // Fallback to geocoding API for other locations
      const response = await axios.get(`${this.geocodingUrl}/search`, {
        params: {
          name: location,
          count: 1,
          language: 'en',
          format: 'json'
        }
      });

      if (response.data.results && response.data.results.length > 0) {
        const result = response.data.results[0];
        return {
          lat: result.latitude,
          lon: result.longitude,
          name: result.name
        };
      }

      throw new Error('Location not found');
    } catch (error) {
      throw new Error(`Geocoding failed: ${error.message}`);
    }
  }

  // Fetch current weather and forecast
  async getCurrentWeather(lat, lon) {
    try {
      const response = await axios.get(`${this.baseUrl}/forecast`, {
        params: {
          latitude: lat,
          longitude: lon,
          current: [
            'temperature_2m',
            'relative_humidity_2m', 
            'apparent_temperature',
            'precipitation',
            'weather_code',
            'cloud_cover',
            'surface_pressure',
            'wind_speed_10m',
            'wind_direction_10m',
            'wind_gusts_10m'
          ].join(','),
          hourly: [
            'temperature_2m',
            'weather_code',
            'wind_speed_10m',
            'wind_gusts_10m',
            'precipitation_probability',
            'precipitation'
          ].join(','),
          daily: [
            'weather_code',
            'temperature_2m_max',
            'temperature_2m_min',
            'precipitation_sum',
            'wind_speed_10m_max',
            'wind_gusts_10m_max'
          ].join(','),
          timezone: 'America/Toronto',
          forecast_days: 3
        }
      });

      return this.formatWeatherData(response.data);
    } catch (error) {
      throw new Error(`Weather API failed: ${error.message}`);
    }
  }

  // Format weather data for frontend consumption
  formatWeatherData(data) {
    const current = data.current;
    const hourly = data.hourly;
    const daily = data.daily;

    return {
      current: {
        temperature: Math.round(current.temperature_2m),
        apparentTemperature: Math.round(current.apparent_temperature),
        humidity: current.relative_humidity_2m,
        windSpeed: Math.round(current.wind_speed_10m),
        windDirection: current.wind_direction_10m,
        windGusts: Math.round(current.wind_gusts_10m || 0),
        precipitation: current.precipitation || 0,
        cloudCover: current.cloud_cover,
        pressure: current.surface_pressure,
        weatherCode: current.weather_code,
        condition: this.getWeatherCondition(current.weather_code),
        icon: this.getWeatherIcon(current.weather_code),
        timestamp: new Date().toISOString()
      },
      forecast: {
        next24Hours: this.getNext24Hours(hourly),
        daily: this.getDailyForecast(daily)
      },
      alerts: this.generateWeatherAlerts(current, hourly),
      outageRisk: this.calculateOutageRisk(current, hourly)
    };
  }

  // Get next 24 hours forecast
  getNext24Hours(hourly) {
    const next24 = [];
    const now = new Date();
    
    for (let i = 0; i < Math.min(24, hourly.time.length); i++) {
      const time = new Date(hourly.time[i]);
      if (time >= now) {
        next24.push({
          time: time.toISOString(),
          temperature: Math.round(hourly.temperature_2m[i]),
          windSpeed: Math.round(hourly.wind_speed_10m[i]),
          windGusts: Math.round(hourly.wind_gusts_10m[i] || 0),
          precipitation: hourly.precipitation[i] || 0,
          precipitationProbability: hourly.precipitation_probability[i] || 0,
          condition: this.getWeatherCondition(hourly.weather_code[i]),
          icon: this.getWeatherIcon(hourly.weather_code[i])
        });
      }
    }
    
    return next24.slice(0, 24);
  }

  // Get daily forecast
  getDailyForecast(daily) {
    const forecast = [];
    
    for (let i = 0; i < Math.min(3, daily.time.length); i++) {
      forecast.push({
        date: daily.time[i],
        temperatureMax: Math.round(daily.temperature_2m_max[i]),
        temperatureMin: Math.round(daily.temperature_2m_min[i]),
        precipitation: daily.precipitation_sum[i] || 0,
        windSpeedMax: Math.round(daily.wind_speed_10m_max[i]),
        windGustsMax: Math.round(daily.wind_gusts_10m_max[i] || 0),
        condition: this.getWeatherCondition(daily.weather_code[i]),
        icon: this.getWeatherIcon(daily.weather_code[i])
      });
    }
    
    return forecast;
  }

  // Calculate outage risk based on weather conditions
  calculateOutageRisk(current, hourly) {
    let riskLevel = 'low';
    let riskScore = 0;
    const factors = [];

    // Wind risk
    if (current.wind_gusts_10m > 70) {
      riskScore += 40;
      factors.push('Extreme wind gusts over 70km/h');
      riskLevel = 'high';
    } else if (current.wind_gusts_10m > 50) {
      riskScore += 25;
      factors.push('Strong wind gusts over 50km/h');
      riskLevel = 'medium';
    }

    // Temperature risk (ice storms, extreme cold)
    if (current.temperature_2m < -20) {
      riskScore += 20;
      factors.push('Extreme cold below -20°C');
      riskLevel = riskLevel === 'high' ? 'high' : 'medium';
    }

    // Precipitation risk
    if (current.precipitation > 10 && current.temperature_2m < 2) {
      riskScore += 30;
      factors.push('Heavy precipitation with near-freezing temperatures');
      riskLevel = 'high';
    }

    // Check next 6 hours for developing conditions
    const next6Hours = hourly.time.slice(0, 6);
    let maxWindGusts = Math.max(...hourly.wind_gusts_10m.slice(0, 6));
    
    if (maxWindGusts > current.wind_gusts_10m && maxWindGusts > 60) {
      riskScore += 20;
      factors.push(`Wind gusts expected to reach ${Math.round(maxWindGusts)}km/h`);
      riskLevel = 'high';
    }

    // Final risk determination
    if (riskScore >= 50) riskLevel = 'high';
    else if (riskScore >= 25) riskLevel = 'medium';
    else riskLevel = 'low';

    return {
      level: riskLevel,
      score: riskScore,
      factors: factors,
      description: this.getRiskDescription(riskLevel, factors),
      nextUpdate: new Date(Date.now() + 15 * 60 * 1000).toISOString() // 15 minutes
    };
  }

  // Generate weather alerts
  generateWeatherAlerts(current, hourly) {
    const alerts = [];

    // Severe wind alert
    if (current.wind_gusts_10m > 70) {
      alerts.push({
        type: 'severe_wind',
        priority: 'high',
        title: 'Severe Wind Warning',
        message: `Wind gusts of ${Math.round(current.wind_gusts_10m)}km/h detected. Power outages likely.`,
        icon: '💨',
        timestamp: new Date().toISOString()
      });
    }

    // Extreme cold alert
    if (current.temperature_2m < -25) {
      alerts.push({
        type: 'extreme_cold',
        priority: 'high', 
        title: 'Extreme Cold Alert',
        message: `Temperature ${Math.round(current.temperature_2m)}°C. Increased heating demand may strain grid.`,
        icon: '🥶',
        timestamp: new Date().toISOString()
      });
    }

    // Ice storm potential
    if (current.precipitation > 2 && current.temperature_2m > -2 && current.temperature_2m < 2) {
      alerts.push({
        type: 'ice_storm',
        priority: 'high',
        title: 'Ice Storm Risk',
        message: 'Freezing rain conditions. Ice accumulation on power lines possible.',
        icon: '🧊',
        timestamp: new Date().toISOString()
      });
    }

    return alerts;
  }

  // Get weather condition from WMO code
  getWeatherCondition(code) {
    const conditions = {
      0: 'Clear sky',
      1: 'Mainly clear',
      2: 'Partly cloudy', 
      3: 'Overcast',
      45: 'Fog',
      48: 'Depositing rime fog',
      51: 'Light drizzle',
      53: 'Moderate drizzle',
      55: 'Dense drizzle',
      61: 'Slight rain',
      63: 'Moderate rain',
      65: 'Heavy rain',
      71: 'Slight snow',
      73: 'Moderate snow',
      75: 'Heavy snow',
      77: 'Snow grains',
      80: 'Slight rain showers',
      81: 'Moderate rain showers',
      82: 'Violent rain showers',
      85: 'Slight snow showers',
      86: 'Heavy snow showers',
      95: 'Thunderstorm',
      96: 'Thunderstorm with hail',
      99: 'Thunderstorm with heavy hail'
    };
    
    return conditions[code] || 'Unknown';
  }

  // Get weather icon
  getWeatherIcon(code) {
    const icons = {
      0: '☀️', 1: '🌤️', 2: '⛅', 3: '☁️',
      45: '🌫️', 48: '🌫️',
      51: '🌦️', 53: '🌧️', 55: '🌧️',
      61: '🌦️', 63: '🌧️', 65: '🌧️',
      71: '🌨️', 73: '❄️', 75: '❄️', 77: '🌨️',
      80: '🌦️', 81: '🌧️', 82: '⛈️',
      85: '🌨️', 86: '❄️',
      95: '⛈️', 96: '⛈️', 99: '⛈️'
    };
    
    return icons[code] || '🌡️';
  }

  getRiskDescription(level, factors) {
    if (level === 'high') {
      return `High outage risk due to severe weather conditions. ${factors.join('. ')}.`;
    } else if (level === 'medium') {
      return `Moderate outage risk. ${factors.join('. ')}.`;
    }
    return 'Low outage risk. Weather conditions are favorable.';
  }
}

const weatherService = new WeatherService();

// Routes
router.get('/current/:location', async (req, res) => {
  try {
    const { location } = req.params;
    const cache = req.app.locals.cache;
    const cacheKey = `weather_${location}`;
    
    // Check cache first
    const cached = cache.get(cacheKey);
    if (cached) {
      return res.json(cached);
    }

    // Get coordinates
    const coords = await weatherService.getCoordinates(location);
    
    // Fetch weather data
    const weatherData = await weatherService.getCurrentWeather(coords.lat, coords.lon);
    weatherData.location = coords;

    // Cache for 5 minutes
    cache.set(cacheKey, weatherData, 300);
    
    res.json(weatherData);
  } catch (error) {
    console.error('Weather API error:', error);
    res.status(500).json({ 
      error: 'Failed to fetch weather data',
      message: error.message 
    });
  }
});

router.get('/forecast/:location', async (req, res) => {
  try {
    const { location } = req.params;
    const cache = req.app.locals.cache;
    const cacheKey = `forecast_${location}`;
    
    const cached = cache.get(cacheKey);
    if (cached) {
      return res.json(cached);
    }

    const coords = await weatherService.getCoordinates(location);
    const weatherData = await weatherService.getCurrentWeather(coords.lat, coords.lon);
    
    const forecastData = {
      location: coords,
      forecast: weatherData.forecast,
      alerts: weatherData.alerts,
      lastUpdated: new Date().toISOString()
    };

    cache.set(cacheKey, forecastData, 300);
    res.json(forecastData);
  } catch (error) {
    console.error('Forecast API error:', error);
    res.status(500).json({ 
      error: 'Failed to fetch forecast data',
      message: error.message 
    });
  }
});

module.exports = router;
