const express = require('express');
const router = express.Router();

// Energy cost service for Canadian provinces
class EnergyService {
  constructor() {
    // Current energy rates by province (cents per kWh)
    this.energyRates = {
      'ON': {
        name: 'Ontario',
        currency: 'CAD',
        rates: {
          peak: 0.151,      // 4-9 PM weekdays
          mid: 0.102,       // 7-11 AM and 5-7 PM weekdays
          off: 0.074,       // All other times
          delivery: 0.0403   // Delivery charges
        },
        timeOfUse: true,
        lastUpdated: '2024-01-01'
      },
      'QC': {
        name: 'Quebec',
        currency: 'CAD',
        rates: {
          base: 0.0658,     // First 40 kWh/day
          tier2: 0.1014,    // Above 40 kWh/day
          delivery: 0.0241
        },
        timeOfUse: false,
        lastUpdated: '2024-01-01'
      },
      'BC': {
        name: 'British Columbia',
        currency: 'CAD',
        rates: {
          step1: 0.1012,    // First 1,350 kWh in 2-month period
          step2: 0.1518,    // Above 1,350 kWh
          delivery: 0.0213
        },
        timeOfUse: false,
        lastUpdated: '2024-01-01'
      },
      'AB': {
        name: 'Alberta',
        currency: 'CAD',
        rates: {
          regulated: 0.068, // Regulated Rate Option
          delivery: 0.0321,
          distribution: 0.0156
        },
        timeOfUse: false,
        lastUpdated: '2024-01-01'
      }
    };

    // Average household consumption patterns
    this.consumptionPatterns = {
      heating: {
        electric: 15000,    // kWh per year
        gas: 2500,         // m³ per year
        heatPump: 8000     // kWh per year
      },
      baseload: 6000,      // kWh per year (appliances, lighting, etc.)
      cooling: 800         // kWh per year
    };
  }

  // Get province from postal code
  getProvinceFromPostalCode(postalCode) {
    const firstLetter = postalCode.charAt(0).toUpperCase();
    const provinceMap = {
      'A': 'NL', 'B': 'NS', 'C': 'PE', 'E': 'NB',
      'G': 'QC', 'H': 'QC', 'J': 'QC',
      'K': 'ON', 'L': 'ON', 'M': 'ON', 'N': 'ON', 'P': 'ON',
      'R': 'MB', 'S': 'SK',
      'T': 'AB',
      'V': 'BC',
      'X': 'NU', 'Y': 'YT'
    };
    
    return provinceMap[firstLetter] || 'ON';
  }

  // Calculate current energy costs
  calculateEnergyCosts(province, consumption = null) {
    const rates = this.energyRates[province];
    if (!rates) {
      throw new Error(`Energy rates not available for province: ${province}`);
    }

    // Use default consumption if not provided
    const monthlyConsumption = consumption || 800; // kWh per month (average Canadian household)

    let costs = {
      province: rates.name,
      currency: rates.currency,
      monthlyConsumption: monthlyConsumption,
      costs: {},
      total: 0,
      tips: [],
      lastUpdated: rates.lastUpdated
    };

    // Calculate costs based on province-specific rate structure
    switch (province) {
      case 'ON':
        costs = this.calculateOntarioCosts(rates, monthlyConsumption);
        break;
      case 'QC':
        costs = this.calculateQuebecCosts(rates, monthlyConsumption);
        break;
      case 'BC':
        costs = this.calculateBCCosts(rates, monthlyConsumption);
        break;
      case 'AB':
        costs = this.calculateAlbertaCosts(rates, monthlyConsumption);
        break;
      default:
        costs = this.calculateGenericCosts(rates, monthlyConsumption);
    }

    // Add energy-saving tips
    costs.tips = this.getEnergySavingTips(province, monthlyConsumption);
    costs.comparison = this.getProvincialComparison(province, monthlyConsumption);

    return costs;
  }

  // Ontario Time-of-Use calculation
  calculateOntarioCosts(rates, monthlyConsumption) {
    // Assume typical usage pattern: 40% off-peak, 35% mid-peak, 25% peak
    const offPeakUsage = monthlyConsumption * 0.40;
    const midPeakUsage = monthlyConsumption * 0.35;
    const peakUsage = monthlyConsumption * 0.25;

    const energyCosts = {
      offPeak: offPeakUsage * rates.rates.off,
      midPeak: midPeakUsage * rates.rates.mid,
      peak: peakUsage * rates.rates.peak
    };

    const totalEnergy = energyCosts.offPeak + energyCosts.midPeak + energyCosts.peak;
    const delivery = monthlyConsumption * rates.rates.delivery;
    const hst = (totalEnergy + delivery) * 0.13; // 13% HST in Ontario

    return {
      province: 'Ontario',
      currency: 'CAD',
      monthlyConsumption: monthlyConsumption,
      costs: {
        energy: {
          offPeak: Math.round(energyCosts.offPeak * 100) / 100,
          midPeak: Math.round(energyCosts.midPeak * 100) / 100,
          peak: Math.round(energyCosts.peak * 100) / 100,
          subtotal: Math.round(totalEnergy * 100) / 100
        },
        delivery: Math.round(delivery * 100) / 100,
        taxes: Math.round(hst * 100) / 100
      },
      total: Math.round((totalEnergy + delivery + hst) * 100) / 100,
      rateStructure: 'Time-of-Use',
      peakHours: '4:00 PM - 9:00 PM (weekdays)',
      lastUpdated: rates.lastUpdated
    };
  }

  // Quebec tiered rate calculation
  calculateQuebecCosts(rates, monthlyConsumption) {
    // Quebec has tiered pricing: first 40 kWh/day at lower rate
    const dailyConsumption = monthlyConsumption / 30;
    const tier1Daily = Math.min(dailyConsumption, 40);
    const tier2Daily = Math.max(0, dailyConsumption - 40);
    
    const tier1Monthly = tier1Daily * 30;
    const tier2Monthly = tier2Daily * 30;

    const energyCosts = {
      tier1: tier1Monthly * rates.rates.base,
      tier2: tier2Monthly * rates.rates.tier2
    };

    const totalEnergy = energyCosts.tier1 + energyCosts.tier2;
    const delivery = monthlyConsumption * rates.rates.delivery;
    const taxes = (totalEnergy + delivery) * 0.14975; // Combined taxes in Quebec

    return {
      province: 'Quebec',
      currency: 'CAD',
      monthlyConsumption: monthlyConsumption,
      costs: {
        energy: {
          tier1: Math.round(energyCosts.tier1 * 100) / 100,
          tier2: Math.round(energyCosts.tier2 * 100) / 100,
          subtotal: Math.round(totalEnergy * 100) / 100
        },
        delivery: Math.round(delivery * 100) / 100,
        taxes: Math.round(taxes * 100) / 100
      },
      total: Math.round((totalEnergy + delivery + taxes) * 100) / 100,
      rateStructure: 'Tiered (40 kWh/day threshold)',
      lastUpdated: rates.lastUpdated
    };
  }

  // BC stepped rate calculation
  calculateBCCosts(rates, monthlyConsumption) {
    // BC has 2-month billing periods, step threshold at 1,350 kWh per period
    const bimonthlyConsumption = monthlyConsumption * 2;
    const step1Usage = Math.min(bimonthlyConsumption, 1350) / 2; // Convert back to monthly
    const step2Usage = Math.max(0, bimonthlyConsumption - 1350) / 2;

    const energyCosts = {
      step1: step1Usage * rates.rates.step1,
      step2: step2Usage * rates.rates.step2
    };

    const totalEnergy = energyCosts.step1 + energyCosts.step2;
    const delivery = monthlyConsumption * rates.rates.delivery;
    const taxes = (totalEnergy + delivery) * 0.12; // 12% PST + GST

    return {
      province: 'British Columbia',
      currency: 'CAD',
      monthlyConsumption: monthlyConsumption,
      costs: {
        energy: {
          step1: Math.round(energyCosts.step1 * 100) / 100,
          step2: Math.round(energyCosts.step2 * 100) / 100,
          subtotal: Math.round(totalEnergy * 100) / 100
        },
        delivery: Math.round(delivery * 100) / 100,
        taxes: Math.round(taxes * 100) / 100
      },
      total: Math.round((totalEnergy + delivery + taxes) * 100) / 100,
      rateStructure: 'Stepped (1,350 kWh/2-month threshold)',
      lastUpdated: rates.lastUpdated
    };
  }

  // Alberta regulated rate calculation
  calculateAlbertaCosts(rates, monthlyConsumption) {
    const energyCost = monthlyConsumption * rates.rates.regulated;
    const delivery = monthlyConsumption * rates.rates.delivery;
    const distribution = monthlyConsumption * rates.rates.distribution;
    const taxes = (energyCost + delivery + distribution) * 0.05; // 5% GST

    return {
      province: 'Alberta',
      currency: 'CAD',
      monthlyConsumption: monthlyConsumption,
      costs: {
        energy: Math.round(energyCost * 100) / 100,
        delivery: Math.round(delivery * 100) / 100,
        distribution: Math.round(distribution * 100) / 100,
        taxes: Math.round(taxes * 100) / 100
      },
      total: Math.round((energyCost + delivery + distribution + taxes) * 100) / 100,
      rateStructure: 'Regulated Rate Option',
      lastUpdated: rates.lastUpdated
    };
  }

  // Get energy-saving tips based on province and usage
  getEnergySavingTips(province, monthlyConsumption) {
    const tips = [];

    // Universal tips
    if (monthlyConsumption > 900) {
      tips.push({
        tip: 'Lower your thermostat by 2°C to save up to $20 per month',
        savings: '$20/month',
        effort: 'easy',
        category: 'heating'
      });
    }

    if (province === 'ON') {
      tips.push({
        tip: 'Run dishwasher and laundry during off-peak hours (11 PM - 7 AM)',
        savings: '$15/month',
        effort: 'easy',
        category: 'time_of_use'
      });
    }

    tips.push({
      tip: 'Switch to LED bulbs - save $5-8 per bulb per year',
      savings: '$40/year',
      effort: 'easy',
      category: 'lighting'
    });

    if (monthlyConsumption > 1200) {
      tips.push({
        tip: 'Upgrade to ENERGY STAR appliances for 10-20% savings',
        savings: '$200/year',
        effort: 'medium',
        category: 'appliances'
      });
    }

    return tips;
  }

  // Compare costs across provinces
  getProvincialComparison(currentProvince, monthlyConsumption) {
    const comparisons = {};
    
    Object.keys(this.energyRates).forEach(province => {
      if (province !== currentProvince) {
        try {
          const costs = this.calculateEnergyCosts(province, monthlyConsumption);
          comparisons[province] = {
            name: this.energyRates[province].name,
            total: costs.total,
            difference: costs.total - this.calculateEnergyCosts(currentProvince, monthlyConsumption).total
          };
        } catch (error) {
          // Skip if calculation fails
        }
      }
    });

    return comparisons;
  }

  // Get seasonal energy impact
  getSeasonalImpact(province, currentTemp, season = 'winter') {
    const baseConsumption = 800; // kWh
    let multiplier = 1;
    let message = '';

    if (season === 'winter' && currentTemp < -10) {
      multiplier = 1.4; // 40% increase for heating
      message = `Extreme cold (${currentTemp}°C) increases heating costs by ~40%`;
    } else if (season === 'winter' && currentTemp < 0) {
      multiplier = 1.2; // 20% increase
      message = `Cold weather increases heating costs by ~20%`;
    } else if (season === 'summer' && currentTemp > 25) {
      multiplier = 1.15; // 15% increase for cooling
      message = `Hot weather increases cooling costs by ~15%`;
    }

    const adjustedConsumption = baseConsumption * multiplier;
    const baseCosts = this.calculateEnergyCosts(province, baseConsumption);
    const adjustedCosts = this.calculateEnergyCosts(province, adjustedConsumption);

    return {
      season: season,
      temperature: currentTemp,
      baseConsumption: baseConsumption,
      adjustedConsumption: Math.round(adjustedConsumption),
      baseCosts: baseCosts.total,
      adjustedCosts: adjustedCosts.total,
      increase: Math.round((adjustedCosts.total - baseCosts.total) * 100) / 100,
      message: message
    };
  }
}

const energyService = new EnergyService();

// Routes
router.get('/costs/:location', async (req, res) => {
  try {
    const { location } = req.params;
    const { consumption } = req.query;
    const cache = req.app.locals.cache;
    const cacheKey = `energy_costs_${location}_${consumption || 'default'}`;
    
    // Check cache first (energy rates don't change frequently)
    const cached = cache.get(cacheKey);
    if (cached) {
      return res.json(cached);
    }

    const province = energyService.getProvinceFromPostalCode(location);
    const costs = energyService.calculateEnergyCosts(province, consumption ? parseInt(consumption) : null);
    
    // Cache for 30 minutes
    cache.set(cacheKey, costs, 1800);
    
    res.json(costs);
  } catch (error) {
    console.error('Energy costs API error:', error);
    res.status(500).json({ 
      error: 'Failed to calculate energy costs',
      message: error.message 
    });
  }
});

router.get('/seasonal/:location', async (req, res) => {
  try {
    const { location } = req.params;
    const { temperature, season } = req.query;
    
    const province = energyService.getProvinceFromPostalCode(location);
    const impact = energyService.getSeasonalImpact(
      province, 
      temperature ? parseFloat(temperature) : -8,
      season || 'winter'
    );
    
    res.json(impact);
  } catch (error) {
    console.error('Seasonal energy API error:', error);
    res.status(500).json({ 
      error: 'Failed to calculate seasonal energy impact',
      message: error.message 
    });
  }
});

router.get('/tips/:location', async (req, res) => {
  try {
    const { location } = req.params;
    const { consumption } = req.query;
    
    const province = energyService.getProvinceFromPostalCode(location);
    const costs = energyService.calculateEnergyCosts(province, consumption ? parseInt(consumption) : null);
    
    res.json({
      province: costs.province,
      tips: costs.tips,
      currentConsumption: costs.monthlyConsumption,
      potentialSavings: costs.tips.reduce((sum, tip) => {
        const match = tip.savings.match(/\$(\d+)/);
        return sum + (match ? parseInt(match[1]) : 0);
      }, 0)
    });
  } catch (error) {
    console.error('Energy tips API error:', error);
    res.status(500).json({ 
      error: 'Failed to get energy tips',
      message: error.message 
    });
  }
});

module.exports = router;
