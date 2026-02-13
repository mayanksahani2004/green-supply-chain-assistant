/**
 * ================================================================
 * GREEN SUPPLY CHAIN ANALYTICS ENGINE — v2.0 (Predictive Analytics)
 * ================================================================
 *
 * PURPOSE: Provide explainable, predictive estimates for MSME supply chains.
 *
 * METHODS USED:
 *   - Demand Forecasting: Ensemble of Linear Regression + Simple Moving Average
 *     + Exponential Smoothing, with confidence intervals.
 *   - Waste Risk Index: Weighted multi-factor scoring (overstock ratio, demand
 *     volatility, lead-time risk, perishability proxy) with per-factor breakdown.
 *   - Emission Estimation: Coefficients inspired by DEFRA 2023 and GHG Protocol
 *     Scope 3 Category guidance. All values are clearly labeled as estimates.
 *
 * IMPORTANT: All outputs from this engine are **predictive estimates** intended
 * for decision-support. They should NOT be treated as exact measurements.
 * ================================================================
 */

// ~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~
// HELPER: Linear Regression (Ordinary Least Squares)
// ~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~

/**
 * Fits y = slope * x + intercept via OLS on indices [0, 1, 2, …].
 * Returns { slope, intercept, rSquared, predict(x) }
 */
function linearRegression(values) {
    const n = values.length;
    if (n < 2) return { slope: 0, intercept: values[0] || 0, rSquared: 0, predict: () => values[0] || 0 };

    let sumX = 0, sumY = 0, sumXY = 0, sumX2 = 0, sumY2 = 0;
    for (let i = 0; i < n; i++) {
        sumX += i;
        sumY += values[i];
        sumXY += i * values[i];
        sumX2 += i * i;
        sumY2 += values[i] * values[i];
    }

    const denom = n * sumX2 - sumX * sumX;
    const slope = denom !== 0 ? (n * sumXY - sumX * sumY) / denom : 0;
    const intercept = (sumY - slope * sumX) / n;

    // R² (coefficient of determination)
    const yMean = sumY / n;
    const ssTot = values.reduce((s, y) => s + (y - yMean) ** 2, 0);
    const ssRes = values.reduce((s, y, i) => s + (y - (slope * i + intercept)) ** 2, 0);
    const rSquared = ssTot > 0 ? Math.max(0, 1 - ssRes / ssTot) : 0;

    return {
        slope,
        intercept,
        rSquared,
        predict: (x) => slope * x + intercept
    };
}

// ~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~
// HELPER: Simple Moving Average
// ~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~

function simpleMovingAverage(values, windowSize) {
    const sma = [];
    for (let i = 0; i < values.length; i++) {
        const start = Math.max(0, i - windowSize + 1);
        const window = values.slice(start, i + 1);
        sma.push(window.reduce((a, b) => a + b, 0) / window.length);
    }
    return sma;
}

// ~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~
// HELPER: Exponential Smoothing (Single)
// ~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~

function exponentialSmoothing(values, alpha = 0.3) {
    const smoothed = [values[0]];
    for (let i = 1; i < values.length; i++) {
        smoothed.push(alpha * values[i] + (1 - alpha) * smoothed[i - 1]);
    }
    return smoothed;
}

// ~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~
// HELPER: Standard Deviation
// ~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~

function stdDev(values) {
    const n = values.length;
    if (n < 2) return 0;
    const mean = values.reduce((a, b) => a + b, 0) / n;
    return Math.sqrt(values.reduce((s, v) => s + (v - mean) ** 2, 0) / (n - 1));
}

// ============================================
// 1. DEMAND FORECASTING (Ensemble Method)
// ============================================

/**
 * Generates an ensemble demand forecast combining three methods:
 *   1. Linear Regression (captures long-term trend)
 *   2. Simple Moving Average (SMA-3, smooths short-term noise)
 *   3. Exponential Smoothing (α=0.3, adapts to recent changes)
 *
 * The final predicted value is a weighted average:
 *   40% Linear Regression + 30% SMA + 30% Exponential Smoothing
 *
 * Returns an array of { month, actual, predicted, upperBound, lowerBound, type, method }
 * along with metadata about forecast accuracy.
 */
export function generateForecast(salesData) {
    if (!salesData || salesData.length === 0) {
        return { data: generateSampleForecast(), metadata: getSampleMetadata() };
    }

    // ── Extract numeric sales values ──
    const values = salesData
        .map(row => {
            const val = parseFloat(
                row.sales ?? row.Sales ?? row.quantity ?? row.Quantity ??
                row.demand ?? row.Demand ?? row.revenue ?? row.Revenue ??
                Object.values(row).find(v => !isNaN(parseFloat(v)))
            );
            return isNaN(val) ? null : val;
        })
        .filter(v => v !== null);

    if (values.length < 3) {
        return { data: generateSampleForecast(), metadata: getSampleMetadata() };
    }

    const historical = values.slice(-12); // Use last 12 data points max
    const n = historical.length;

    // ── Fit each model on historical data ──
    const lr = linearRegression(historical);
    const sma = simpleMovingAverage(historical, 3);
    const es = exponentialSmoothing(historical, 0.3);

    // ── Ensemble weights ──
    const W_LR = 0.4, W_SMA = 0.3, W_ES = 0.3;

    // ── Calculate residuals for confidence interval ──
    const residuals = historical.map((actual, i) => {
        const ensemblePred = W_LR * lr.predict(i) + W_SMA * sma[i] + W_ES * es[i];
        return actual - ensemblePred;
    });
    const residualStd = stdDev(residuals);

    // ── Mean Absolute Percentage Error (MAPE) ──
    const mape = historical.reduce((sum, actual, i) => {
        const pred = W_LR * lr.predict(i) + W_SMA * sma[i] + W_ES * es[i];
        return sum + Math.abs((actual - pred) / Math.max(actual, 1));
    }, 0) / n * 100;

    // ── Build forecast data ──
    const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
        'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    const currentMonth = new Date().getMonth();
    const forecastData = [];

    // Historical data points
    for (let i = 0; i < n; i++) {
        const monthIdx = (currentMonth - n + i + 12) % 12;
        const ensemblePred = Math.round(W_LR * lr.predict(i) + W_SMA * sma[i] + W_ES * es[i]);
        forecastData.push({
            month: months[monthIdx],
            actual: Math.round(historical[i]),
            predicted: ensemblePred,
            upperBound: Math.round(ensemblePred + 1.96 * residualStd),
            lowerBound: Math.max(0, Math.round(ensemblePred - 1.96 * residualStd)),
            type: 'historical'
        });
    }

    // ── Project forward 6 months ──
    const lastSMA = sma[sma.length - 1];
    const lastES = es[es.length - 1];

    for (let j = 1; j <= 6; j++) {
        const idx = n - 1 + j;
        const lrPred = lr.predict(idx);

        // SMA extends using last known value + trend
        const smaTrend = (sma[sma.length - 1] - sma[Math.max(0, sma.length - 4)]) / Math.min(3, sma.length - 1);
        const smaPred = lastSMA + smaTrend * j;

        // Exponential smoothing extends using trend from last 3 points
        const esTrend = (es[es.length - 1] - es[Math.max(0, es.length - 4)]) / Math.min(3, es.length - 1);
        const esPred = lastES + esTrend * j;

        const ensemblePred = Math.round(W_LR * lrPred + W_SMA * smaPred + W_ES * esPred);

        // Confidence interval widens as we project further out
        const ciWidth = residualStd * 1.96 * (1 + j * 0.15);

        const monthIdx = (currentMonth + j) % 12;
        forecastData.push({
            month: months[monthIdx],
            actual: null,
            predicted: Math.max(0, ensemblePred),
            upperBound: Math.max(0, Math.round(ensemblePred + ciWidth)),
            lowerBound: Math.max(0, Math.round(ensemblePred - ciWidth)),
            type: 'forecast'
        });
    }

    // ── Metadata for explainability ──
    const metadata = {
        method: 'Ensemble (40% Linear Regression + 30% SMA-3 + 30% Exp. Smoothing)',
        dataPointsUsed: n,
        rSquared: Math.round(lr.rSquared * 1000) / 1000,
        mape: Math.round(mape * 10) / 10,
        trendDirection: lr.slope > 0.5 ? 'Upward' : lr.slope < -0.5 ? 'Downward' : 'Stable',
        trendStrength: Math.abs(lr.slope),
        confidenceLevel: '95%',
        residualStd: Math.round(residualStd * 10) / 10,
        disclaimer: 'These are predictive estimates based on historical patterns. Actual demand may differ due to market conditions, seasonality, or external factors not captured in the data.'
    };

    return { data: forecastData, metadata };
}

function generateSampleForecast() {
    const months = ['Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec', 'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun'];
    const actuals = [120, 135, 142, 128, 155, 168, null, null, null, null, null, null];
    const predicted = [118, 131, 140, 133, 150, 163, 175, 169, 182, 190, 201, 196];
    return months.map((month, i) => ({
        month,
        actual: actuals[i],
        predicted: predicted[i],
        upperBound: Math.round(predicted[i] * 1.12),
        lowerBound: Math.round(predicted[i] * 0.88),
        type: actuals[i] !== null ? 'historical' : 'forecast'
    }));
}

function getSampleMetadata() {
    return {
        method: 'Ensemble (40% Linear Regression + 30% SMA-3 + 30% Exp. Smoothing)',
        dataPointsUsed: 6,
        rSquared: 0.87,
        mape: 4.2,
        trendDirection: 'Upward',
        trendStrength: 8.3,
        confidenceLevel: '95%',
        residualStd: 7.8,
        disclaimer: 'These are predictive estimates based on sample data. Upload your own sales data for personalized forecasts.'
    };
}


// ============================================
// 2. WASTE RISK INDEX (WRI) — Weighted Multi-Factor
// ============================================

/**
 * Calculates a Waste Risk Index (0–100) using weighted scoring across
 * four factors. Each factor produces a sub-score with an explanation.
 *
 * FACTORS & WEIGHTS:
 *   ┌────────────────────────┬────────┬─────────────────────────────────────────┐
 *   │ Factor                 │ Weight │ What it measures                        │
 *   ├────────────────────────┼────────┼─────────────────────────────────────────┤
 *   │ Overstock Ratio        │ 40%    │ Inventory ÷ Avg Forecasted Demand       │
 *   │ Demand Volatility (CV) │ 25%    │ Std Dev ÷ Mean of forecasted values     │
 *   │ Lead-Time Risk         │ 20%    │ Supplier type → longer lead = more risk │
 *   │ Transport Decay Risk   │ 15%    │ Distance → spoilage/damage probability  │
 *   └────────────────────────┴────────┴─────────────────────────────────────────┘
 *
 * Returns { score, level, label, color, factors[] }
 * Each factor includes { name, weight, rawValue, subScore, maxSubScore, explanation }
 */
export function calculateWasteRisk(inventoryLevel, forecastData, supplierType, transportDistance) {
    // Use the forecast data (which may be in .data or direct array format)
    const fData = Array.isArray(forecastData) ? forecastData : (forecastData.data || []);

    // ── Compute demand statistics from forecast ──
    const predictedValues = fData.filter(d => d.predicted != null).map(d => d.predicted);
    const futurePredictions = fData.filter(d => d.type === 'forecast').map(d => d.predicted);
    const avgDemand = predictedValues.length > 0
        ? predictedValues.reduce((a, b) => a + b, 0) / predictedValues.length : 1;

    const demandStdDev = stdDev(predictedValues);
    const coeffOfVariation = avgDemand > 0 ? demandStdDev / avgDemand : 0;

    // ── FACTOR 1: Overstock Ratio (weight 40%) ──
    const overstockRatio = inventoryLevel / Math.max(avgDemand, 1);
    let overstockSubScore;
    let overstockExplanation;

    if (overstockRatio > 3.0) {
        overstockSubScore = 100;
        overstockExplanation = `Severe overstock: inventory is ${overstockRatio.toFixed(1)}× the forecasted demand. Immediate action recommended to prevent spoilage and holding cost overruns.`;
    } else if (overstockRatio > 2.0) {
        overstockSubScore = 75;
        overstockExplanation = `High overstock: inventory is ${overstockRatio.toFixed(1)}× demand. Consider promotions, redistribution, or pausing reorders.`;
    } else if (overstockRatio > 1.5) {
        overstockSubScore = 50;
        overstockExplanation = `Moderate overstock: inventory exceeds demand by ${((overstockRatio - 1) * 100).toFixed(0)}%. Monitor closely and adjust reorder points.`;
    } else if (overstockRatio > 1.1) {
        overstockSubScore = 25;
        overstockExplanation = `Slight buffer: inventory is ${((overstockRatio - 1) * 100).toFixed(0)}% above demand. This is a healthy safety stock range for most products.`;
    } else if (overstockRatio > 0.8) {
        overstockSubScore = 10;
        overstockExplanation = `Inventory is well-aligned with demand (ratio: ${overstockRatio.toFixed(2)}×). Minimal waste expected.`;
    } else {
        overstockSubScore = 5;
        overstockExplanation = `Understocked (ratio: ${overstockRatio.toFixed(2)}×). Low waste risk, but potential stockout risk. Consider increasing safety stock.`;
    }

    // ── FACTOR 2: Demand Volatility via Coefficient of Variation (weight 25%) ──
    let volatilitySubScore;
    let volatilityExplanation;

    if (coeffOfVariation > 0.35) {
        volatilitySubScore = 100;
        volatilityExplanation = `Very high demand volatility (CV = ${(coeffOfVariation * 100).toFixed(0)}%). Demand swings make inventory planning extremely difficult — high waste risk from both overstock and understock.`;
    } else if (coeffOfVariation > 0.25) {
        volatilitySubScore = 70;
        volatilityExplanation = `High volatility (CV = ${(coeffOfVariation * 100).toFixed(0)}%). Significant demand fluctuations increase the chance of excess inventory during low-demand periods.`;
    } else if (coeffOfVariation > 0.15) {
        volatilitySubScore = 40;
        volatilityExplanation = `Moderate volatility (CV = ${(coeffOfVariation * 100).toFixed(0)}%). Demand is somewhat predictable but seasonal swings may cause periodic overstock.`;
    } else if (coeffOfVariation > 0.05) {
        volatilitySubScore = 15;
        volatilityExplanation = `Low volatility (CV = ${(coeffOfVariation * 100).toFixed(0)}%). Demand is fairly stable, allowing for accurate inventory planning.`;
    } else {
        volatilitySubScore = 5;
        volatilityExplanation = `Very stable demand (CV = ${(coeffOfVariation * 100).toFixed(0)}%). Inventory planning should be straightforward.`;
    }

    // ── FACTOR 3: Lead-Time Risk from supplier type (weight 20%) ──
    const supplierRiskMap = {
        local: { subScore: 15, explanation: 'Local suppliers enable just-in-time ordering with short lead times (1-3 days), minimizing the need to hold excess stock.' },
        regional: { subScore: 50, explanation: 'Regional suppliers have moderate lead times (5-10 days), requiring larger safety stock buffers that increase waste exposure.' },
        global: { subScore: 90, explanation: 'Global suppliers have long, variable lead times (20-60 days), forcing large inventory buffers. Supply chain disruptions amplify waste risk.' }
    };
    const supplierRisk = supplierRiskMap[supplierType] || supplierRiskMap.regional;

    // ── FACTOR 4: Transport Decay/Damage Risk (weight 15%) ──
    const distanceRiskMap = {
        short: { subScore: 10, distanceKm: 50, explanation: 'Short transport (<100 km) has minimal risk of damage or spoilage. Products arrive quickly in good condition.' },
        medium: { subScore: 45, distanceKm: 300, explanation: 'Medium transport (100-500 km) introduces moderate risk of handling damage and temperature degradation for sensitive goods.' },
        long: { subScore: 85, distanceKm: 1500, explanation: 'Long transport (>500 km) significantly increases damage rate and spoilage risk, especially for perishable or fragile goods.' }
    };
    const distanceRisk = distanceRiskMap[transportDistance] || distanceRiskMap.medium;

    // ── Weighted composite score ──
    const W = { overstock: 0.40, volatility: 0.25, leadTime: 0.20, transport: 0.15 };
    const compositeScore = Math.round(
        W.overstock * overstockSubScore +
        W.volatility * volatilitySubScore +
        W.leadTime * supplierRisk.subScore +
        W.transport * distanceRisk.subScore
    );

    const finalScore = Math.min(100, Math.max(0, compositeScore));

    // ── Risk classification ──
    let level, label, color;
    if (finalScore >= 65) {
        level = 'high'; label = 'High Risk'; color = 'red';
    } else if (finalScore >= 35) {
        level = 'medium'; label = 'Medium Risk'; color = 'amber';
    } else {
        level = 'low'; label = 'Low Risk'; color = 'green';
    }

    return {
        score: finalScore,
        level,
        label,
        color,
        methodology: 'Weighted multi-factor scoring (Overstock 40%, Volatility 25%, Lead-Time 20%, Transport 15%)',
        disclaimer: 'The Waste Risk Index is a predictive estimate. Actual waste depends on product shelf life, storage conditions, and market dynamics not fully captured here.',
        factors: [
            {
                name: 'Overstock Ratio',
                weight: '40%',
                rawValue: overstockRatio,
                rawLabel: `${overstockRatio.toFixed(2)}× demand`,
                subScore: overstockSubScore,
                maxSubScore: 100,
                explanation: overstockExplanation
            },
            {
                name: 'Demand Volatility',
                weight: '25%',
                rawValue: coeffOfVariation,
                rawLabel: `CV = ${(coeffOfVariation * 100).toFixed(1)}%`,
                subScore: volatilitySubScore,
                maxSubScore: 100,
                explanation: volatilityExplanation
            },
            {
                name: 'Lead-Time Risk',
                weight: '20%',
                rawValue: supplierType,
                rawLabel: `${supplierType} supplier`,
                subScore: supplierRisk.subScore,
                maxSubScore: 100,
                explanation: supplierRisk.explanation
            },
            {
                name: 'Transport Decay Risk',
                weight: '15%',
                rawValue: transportDistance,
                rawLabel: `${transportDistance} distance`,
                subScore: distanceRisk.subScore,
                maxSubScore: 100,
                explanation: distanceRisk.explanation
            }
        ],
        // Legacy compatibility
        legacyFactors: {
            inventoryRatio: Math.round(overstockRatio * 100) / 100,
            demandVolatility: Math.round(coeffOfVariation * 100) / 100,
            supplierImpact: supplierRisk.subScore,
            distanceImpact: distanceRisk.subScore
        }
    };
}


// ============================================
// 3. EMISSION ESTIMATION (Realistic Coefficients)
// ============================================

/**
 * Estimates Scope 3 carbon emissions across 4 supply chain segments.
 *
 * COEFFICIENTS (inspired by DEFRA 2023 Conversion Factors & GHG Protocol):
 *
 *   TRANSPORT:
 *     - Road freight (HGV avg): 0.10745 kg CO₂e per tonne-km
 *     - Assumed 5 kg avg weight per unit
 *     - Short = 50 km, Medium = 300 km, Long = 1500 km
 *
 *   WAREHOUSING:
 *     - UK grid electricity: 0.233 kg CO₂e per kWh (DEFRA 2023)
 *     - Avg warehouse: ~0.015 kWh per unit per day for lighting/HVAC
 *     - Holding period assumed: 30 days
 *
 *   SUPPLIER PROCESSING:
 *     - Based on manufacturing intensity by geography
 *     - Local: 0.5 kg CO₂e / unit (cleaner grid, short chain)
 *     - Regional: 1.2 kg CO₂e / unit
 *     - Global: 3.0 kg CO₂e / unit (coal-heavy grids, complex chains)
 *
 *   WASTE DISPOSAL:
 *     - Landfill: 0.586 kg CO₂e per kg waste (DEFRA 2023 mixed waste)
 *     - Assumed 3 kg waste per overstocked unit (packaging + product)
 *
 * All values are ESTIMATES and should be validated with actual supplier data.
 */
export function estimateEmissions(inventoryLevel, transportDistance, supplierType, forecastData) {
    const fData = Array.isArray(forecastData) ? forecastData : (forecastData.data || []);
    const predictedValues = fData.filter(d => d.predicted != null).map(d => d.predicted);
    const avgDemand = predictedValues.length > 0
        ? predictedValues.reduce((a, b) => a + b, 0) / predictedValues.length : 1;

    // ── TRANSPORT ──
    const UNIT_WEIGHT_KG = 5; // assumed
    const ROAD_FACTOR = 0.10745; // kg CO₂e per tonne-km (DEFRA HGV avg)

    const distanceMap = {
        short: { km: 50, mode: 'Road (local truck)' },
        medium: { km: 300, mode: 'Road (regional HGV)' },
        long: { km: 1500, mode: 'Road + Sea freight (mixed)' }
    };
    const dist = distanceMap[transportDistance] || distanceMap.medium;

    // For long distance, blend road + sea (sea is ~0.016 kg CO₂e/tonne-km)
    let transportFactor = ROAD_FACTOR;
    if (transportDistance === 'long') {
        transportFactor = 0.4 * ROAD_FACTOR + 0.6 * 0.016; // 40% road, 60% sea
    }

    const transportTonneKm = (avgDemand * UNIT_WEIGHT_KG / 1000) * dist.km;
    const transportEmissions = transportTonneKm * transportFactor;

    // ── WAREHOUSING ──
    const KWH_PER_UNIT_DAY = 0.015;
    const GRID_FACTOR = 0.233; // kg CO₂e per kWh
    const HOLDING_DAYS = 30;

    const warehouseEmissions = inventoryLevel * KWH_PER_UNIT_DAY * HOLDING_DAYS * GRID_FACTOR;

    // ── SUPPLIER PROCESSING ──
    const processingFactors = {
        local: { factor: 0.5, assumption: 'Clean grid, minimal transport within supply chain' },
        regional: { factor: 1.2, assumption: 'Mixed grid, moderate complexity' },
        global: { factor: 3.0, assumption: 'Coal-heavy grids in manufacturing regions, multi-tier supply chain' }
    };
    const processing = processingFactors[supplierType] || processingFactors.regional;
    const processingEmissions = avgDemand * processing.factor;

    // ── WASTE DISPOSAL ──
    const WASTE_KG_PER_UNIT = 3;    // packaging + product waste
    const LANDFILL_FACTOR = 0.586;   // kg CO₂e per kg (DEFRA mixed waste)

    const excessUnits = Math.max(0, inventoryLevel - avgDemand);
    const wasteRate = inventoryLevel > 0 ? excessUnits / inventoryLevel : 0;
    const estimatedWasteUnits = excessUnits * wasteRate; // not all excess becomes waste
    const wasteEmissions = estimatedWasteUnits * WASTE_KG_PER_UNIT * LANDFILL_FACTOR;

    // ── Totals ──
    const total = transportEmissions + warehouseEmissions + processingEmissions + wasteEmissions;
    const safeTotal = Math.max(total, 0.01); // prevent division by zero

    return {
        transport: Math.round(transportEmissions),
        warehousing: Math.round(warehouseEmissions),
        processing: Math.round(processingEmissions),
        waste: Math.round(wasteEmissions),
        total: Math.round(total),
        disclaimer: 'All emission values are predictive estimates based on industry-average coefficients (inspired by DEFRA 2023 & GHG Protocol). Actual emissions depend on vehicle types, energy sources, and operational specifics.',
        methodology: {
            transport: `${dist.mode}, ${dist.km} km, ${transportFactor.toFixed(4)} kg CO₂e/tonne-km, ${UNIT_WEIGHT_KG} kg/unit assumed`,
            warehousing: `${KWH_PER_UNIT_DAY} kWh/unit/day × ${HOLDING_DAYS} days × ${GRID_FACTOR} kg CO₂e/kWh (grid avg)`,
            processing: `${processing.factor} kg CO₂e/unit (${processing.assumption})`,
            waste: `${WASTE_KG_PER_UNIT} kg waste/unit × ${LANDFILL_FACTOR} kg CO₂e/kg (landfill), waste rate: ${(wasteRate * 100).toFixed(1)}%`
        },
        breakdown: [
            {
                label: 'Transportation',
                value: Math.round(transportEmissions),
                percentage: Math.round((transportEmissions / safeTotal) * 100),
                color: 'blue',
                detail: `${dist.km} km via ${dist.mode}`
            },
            {
                label: 'Warehousing & Storage',
                value: Math.round(warehouseEmissions),
                percentage: Math.round((warehouseEmissions / safeTotal) * 100),
                color: 'green',
                detail: `${inventoryLevel} units × ${HOLDING_DAYS} days`
            },
            {
                label: 'Supplier Processing',
                value: Math.round(processingEmissions),
                percentage: Math.round((processingEmissions / safeTotal) * 100),
                color: 'amber',
                detail: `${supplierType} sourcing @ ${processing.factor} kg/unit`
            },
            {
                label: 'Waste Disposal',
                value: Math.round(wasteEmissions),
                percentage: Math.round((wasteEmissions / safeTotal) * 100),
                color: 'red',
                detail: `~${Math.round(estimatedWasteUnits)} units at risk of landfill`
            }
        ]
    };
}


// ============================================
// 4. DECISION INTELLIGENCE LAYER
// ============================================

/**
 * Generates structured, actionable decisions using rule-based logic derived
 * from forecast, WRI, and emissions data. Each decision includes:
 *
 *   - directive:        Concrete action (e.g. "Reduce next shipment by 35%")
 *   - wasteReduction:   { percent, explanation }
 *   - emissionReduction: { kgCO2e, explanation }
 *   - confidence:       'high' | 'medium' | 'low'
 *   - reasoning:        Array of "Why?" steps tracing the logic chain
 *   - triggerRules:     Which data thresholds triggered this decision
 */
export function generateDecisionIntelligence(forecastResult, wasteRisk, emissions, inventoryLevel, supplierType, transportDistance) {
    const decisions = [];

    // ── Extract key analytics values ──
    const fData = Array.isArray(forecastResult) ? forecastResult : (forecastResult.data || []);
    const metadata = forecastResult.metadata || {};

    const predictedValues = fData.filter(d => d.predicted != null).map(d => d.predicted);
    const futureValues = fData.filter(d => d.type === 'forecast').map(d => d.predicted);
    const avgDemand = predictedValues.length > 0
        ? predictedValues.reduce((a, b) => a + b, 0) / predictedValues.length : 1;
    const avgFutureDemand = futureValues.length > 0
        ? futureValues.reduce((a, b) => a + b, 0) / futureValues.length : avgDemand;

    const factors = wasteRisk.factors || [];
    const overstockFactor = factors.find(f => f.name === 'Overstock Ratio');
    const volatilityFactor = factors.find(f => f.name === 'Demand Volatility');
    const overstockRatio = overstockFactor ? overstockFactor.rawValue : inventoryLevel / Math.max(avgDemand, 1);
    const cv = volatilityFactor ? volatilityFactor.rawValue : 0;
    const excessUnits = Math.max(0, inventoryLevel - avgFutureDemand);
    const trendDirection = metadata.trendDirection || 'Stable';

    // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
    // DECISION 1: Shipment Quantity Adjustment
    // RULE: IF overstock ratio > 1.2, reduce next order
    //       IF overstock ratio < 0.8, increase next order
    // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

    if (overstockRatio > 1.2) {
        // Calculate optimal reduction percentage
        const optimalInventory = avgFutureDemand * 1.15; // target 15% safety buffer
        const reductionNeeded = inventoryLevel - optimalInventory;
        const reductionPercent = Math.min(80, Math.max(10, Math.round((reductionNeeded / inventoryLevel) * 100)));

        const wasteReductionPct = Math.round(Math.min(60, reductionPercent * 0.75));
        const emissionSaving = Math.round(emissions.waste * (reductionPercent / 100) * 0.8 + emissions.warehousing * (reductionPercent / 100) * 0.3);

        decisions.push({
            id: 'shipment-reduce',
            priority: overstockRatio > 2.0 ? 'high' : 'medium',
            icon: '📉',
            category: 'Inventory',
            directive: `Reduce next shipment by ${reductionPercent}%`,
            subtitle: `Target order: ~${Math.round(avgFutureDemand * (1 - reductionPercent / 100))} units (down from ~${Math.round(avgFutureDemand)} units)`,
            wasteReduction: {
                percent: wasteReductionPct,
                label: `~${wasteReductionPct}% waste reduction`,
                explanation: `Reducing order volume by ${reductionPercent}% aligns inventory closer to the forecasted demand of ${Math.round(avgFutureDemand)} units/month. Currently ${Math.round(excessUnits)} excess units are at risk of becoming waste.`
            },
            emissionReduction: {
                kgCO2e: emissionSaving,
                label: `~${emissionSaving} kg CO₂e saved`,
                explanation: `Lower inventory reduces warehousing energy (${Math.round(emissions.warehousing * reductionPercent / 100 * 0.3)} kg) and waste disposal emissions (${Math.round(emissions.waste * reductionPercent / 100 * 0.8)} kg).`
            },
            confidence: metadata.rSquared > 0.7 ? 'high' : metadata.rSquared > 0.4 ? 'medium' : 'low',
            reasoning: [
                {
                    step: 'Forecast Signal',
                    detail: `The ensemble forecast (R²=${metadata.rSquared?.toFixed(2) || '—'}) predicts avg. monthly demand of ${Math.round(avgFutureDemand)} units with a ${trendDirection.toLowerCase()} trend.`
                },
                {
                    step: 'Overstock Detection',
                    detail: `Current inventory (${inventoryLevel} units) is ${overstockRatio.toFixed(1)}× the forecasted demand. The WRI overstock factor scored ${overstockFactor?.subScore || '—'}/100.`
                },
                {
                    step: 'Risk Assessment',
                    detail: `With ${Math.round(excessUnits)} excess units and a waste risk score of ${wasteRisk.score}/100 (${wasteRisk.label}), the overstock is likely to result in waste and unnecessary holding costs.`
                },
                {
                    step: 'Decision Logic',
                    detail: `To reach the optimal safety stock level of ~${Math.round(optimalInventory)} units (1.15× demand), the next shipment should be reduced by ${reductionPercent}%.`
                }
            ],
            triggerRules: [
                `Overstock ratio (${overstockRatio.toFixed(2)}×) > 1.2× threshold`,
                `WRI score (${wasteRisk.score}) indicates ${wasteRisk.label.toLowerCase()}`,
                `Excess units: ${Math.round(excessUnits)} above demand`
            ]
        });

    } else if (overstockRatio < 0.8) {
        const increasePercent = Math.round(Math.min(60, ((1.15 / overstockRatio) - 1) * 100));

        decisions.push({
            id: 'shipment-increase',
            priority: 'high',
            icon: '📈',
            category: 'Inventory',
            directive: `Increase next shipment by ${increasePercent}%`,
            subtitle: `Target order: ~${Math.round(avgFutureDemand * (1 + increasePercent / 100))} units to prevent stockouts`,
            wasteReduction: {
                percent: 0,
                label: 'Minimal waste impact',
                explanation: 'Increasing stock does slightly raise waste exposure, but preventing stockouts is the higher priority.'
            },
            emissionReduction: {
                kgCO2e: 0,
                label: 'Neutral emission impact',
                explanation: 'Marginal increase in holding emissions, offset by avoiding emergency rush shipments which have higher per-unit emissions.'
            },
            confidence: 'medium',
            reasoning: [
                {
                    step: 'Forecast Signal',
                    detail: `Demand forecast shows avg. ${Math.round(avgFutureDemand)} units/month, but current inventory is only ${inventoryLevel} units (${(overstockRatio * 100).toFixed(0)}% of demand).`
                },
                {
                    step: 'Stockout Risk',
                    detail: `At current levels, a ${((1 - overstockRatio) * 100).toFixed(0)}% demand shortfall is expected. This could result in lost sales and customer dissatisfaction.`
                },
                {
                    step: 'Decision Logic',
                    detail: `Increasing the next order by ${increasePercent}% achieves a target safety buffer of ~1.15× demand, balancing service level with holding cost.`
                }
            ],
            triggerRules: [
                `Overstock ratio (${overstockRatio.toFixed(2)}×) < 0.8× threshold`,
                `Service level at risk: current fill rate est. ${Math.round(overstockRatio * 100)}%`
            ]
        });
    }

    // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
    // DECISION 2: Replenishment Timing
    // RULE: IF trend is downward AND overstock > 1.3, delay replenishment
    //       IF demand volatility is high, shorten replenishment cycle
    // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

    if (trendDirection === 'Downward' && overstockRatio > 1.3) {
        const delayWeeks = overstockRatio > 2.0 ? 4 : overstockRatio > 1.6 ? 3 : 2;
        const holdingSaved = Math.round(emissions.warehousing * (delayWeeks / 4) * 0.25);
        const wasteSaved = Math.round(15 + (overstockRatio - 1.3) * 20);

        decisions.push({
            id: 'delay-replenishment',
            priority: overstockRatio > 1.8 ? 'high' : 'medium',
            icon: '⏸️',
            category: 'Replenishment',
            directive: `Delay next replenishment by ${delayWeeks} weeks`,
            subtitle: `Allow current stock to deplete before reordering • Demand trend is declining`,
            wasteReduction: {
                percent: Math.min(40, wasteSaved),
                label: `~${Math.min(40, wasteSaved)}% waste reduction`,
                explanation: `Delaying replenishment allows the ${Math.round(excessUnits)} excess units to be sold through the normal channel instead of accumulating further.`
            },
            emissionReduction: {
                kgCO2e: holdingSaved,
                label: `~${holdingSaved} kg CO₂e saved`,
                explanation: `Avoiding one replenishment cycle saves transport emissions and ${delayWeeks} weeks of additional warehousing energy.`
            },
            confidence: metadata.rSquared > 0.6 ? 'medium' : 'low',
            reasoning: [
                {
                    step: 'Trend Analysis',
                    detail: `The demand forecast shows a ${trendDirection.toLowerCase()} trend (slope strength: ${metadata.trendStrength?.toFixed(1) || '—'}). Demand is expected to decrease in coming months.`
                },
                {
                    step: 'Current Stock Buffer',
                    detail: `Inventory (${inventoryLevel} units) exceeds forecast by ${((overstockRatio - 1) * 100).toFixed(0)}%. At the current declining demand rate, existing stock covers ~${Math.round(overstockRatio * 4)} weeks of demand.`
                },
                {
                    step: 'Cost-Benefit',
                    detail: `Delaying ${delayWeeks} weeks avoids ordering ~${Math.round(avgFutureDemand * delayWeeks / 4)} additional units that would increase overstock. Holding cost savings offset any marginal stockout risk.`
                },
                {
                    step: 'Decision Logic',
                    detail: `With declining demand and ${overstockRatio.toFixed(1)}× overstock, the optimal strategy is to deplete existing inventory before reordering, reducing both waste and emissions.`
                }
            ],
            triggerRules: [
                `Demand trend: ${trendDirection}`,
                `Overstock ratio (${overstockRatio.toFixed(2)}×) > 1.3× threshold`,
                `Current stock covers ${Math.round(overstockRatio * 4)} weeks of demand`
            ]
        });

    } else if (cv > 0.2 && overstockRatio > 0.9) {
        decisions.push({
            id: 'shorten-cycle',
            priority: 'medium',
            icon: '🔄',
            category: 'Replenishment',
            directive: 'Switch to weekly replenishment cycles',
            subtitle: `High demand volatility (CV=${(cv * 100).toFixed(0)}%) requires more responsive ordering`,
            wasteReduction: {
                percent: Math.round(cv * 50),
                label: `~${Math.round(cv * 50)}% waste reduction`,
                explanation: `Shorter order cycles with smaller batches reduce the chance of large overstock events during demand dips.`
            },
            emissionReduction: {
                kgCO2e: Math.round(emissions.warehousing * 0.2),
                label: `~${Math.round(emissions.warehousing * 0.2)} kg CO₂e saved`,
                explanation: 'Smaller, more frequent orders mean lower average inventory levels, producing less warehousing energy use.'
            },
            confidence: 'medium',
            reasoning: [
                {
                    step: 'Volatility Detected',
                    detail: `Demand coefficient of variation is ${(cv * 100).toFixed(0)}% — classified as ${cv > 0.35 ? 'very high' : 'high'}. Monthly ordering cannot react fast enough to demand swings.`
                },
                {
                    step: 'Overstock Cycles',
                    detail: `With variable demand, fixed monthly orders alternate between overstock (waste risk) and understock (stockout risk). Weekly cycles smooth this out.`
                },
                {
                    step: 'Decision Logic',
                    detail: 'Moving from monthly to weekly replenishment reduces order quantity per cycle by ~75%, keeping inventory aligned with actual demand within a tighter window.'
                }
            ],
            triggerRules: [
                `Demand CV (${(cv * 100).toFixed(0)}%) > 20% threshold`,
                `WRI volatility factor scored ${volatilityFactor?.subScore || '—'}/100`
            ]
        });
    }

    // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
    // DECISION 3: Supplier Strategy
    // RULE: IF supplier = global AND WRI > 50, switch to regional/local
    //       IF supplier = regional AND transport = long, switch to local
    // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

    if (supplierType === 'global') {
        const processingDiff = 3.0 - 0.5; // global vs local factor
        const transportSaved = Math.round(emissions.transport * 0.65);
        const processingSaved = Math.round(emissions.processing * 0.5);
        const totalSaved = transportSaved + processingSaved;

        decisions.push({
            id: 'switch-local',
            priority: 'high',
            icon: '🌍',
            category: 'Supplier',
            directive: 'Switch to local or regional supplier',
            subtitle: `Shift 50% of volume to regional/local sourcing for significant emission and risk reduction`,
            wasteReduction: {
                percent: Math.round(Math.min(35, wasteRisk.score * 0.25)),
                label: `~${Math.round(Math.min(35, wasteRisk.score * 0.25))}% waste reduction`,
                explanation: `Local suppliers enable just-in-time ordering with 1-3 day lead times (vs 20-60 days for global), dramatically reducing the safety stock buffer needed and therefore overstock waste risk.`
            },
            emissionReduction: {
                kgCO2e: totalSaved,
                label: `~${totalSaved} kg CO₂e saved`,
                explanation: `Transport savings: ~${transportSaved} kg CO₂e (shorter distances). Processing savings: ~${processingSaved} kg CO₂e (cleaner manufacturing grids). Total: ~${totalSaved} kg CO₂e (${Math.round(totalSaved / Math.max(emissions.total, 1) * 100)}% of current emissions).`
            },
            confidence: 'high',
            reasoning: [
                {
                    step: 'Emission Analysis',
                    detail: `Global suppliers contribute ${processingDiff.toFixed(1)} kg CO₂e/unit more than local suppliers (3.0 vs 0.5 kg CO₂e/unit), accounting for ${Math.round(emissions.processing / Math.max(emissions.total, 1) * 100)}% of total emissions.`
                },
                {
                    step: 'Lead-Time Impact',
                    detail: `Global lead times (20-60 days) force maintaining ${Math.round(avgFutureDemand * 1.5)}+ units of safety stock. Local suppliers (1-3 days) require only ${Math.round(avgFutureDemand * 0.15)} units of buffer — an ${Math.round((1 - 0.15 / 1.5) * 100)}% reduction.`
                },
                {
                    step: 'WRI Connection',
                    detail: `The WRI lead-time risk factor scored ${factors.find(f => f.name === 'Lead-Time Risk')?.subScore || '—'}/100. Switching to local sourcing would drop this to ~15/100, reducing overall WRI by ~15 points.`
                },
                {
                    step: 'Decision Logic',
                    detail: `A 50% volume shift to local/regional sourcing is recommended as the first step. This maintains supply chain diversification while capturing the majority of emission and risk benefits.`
                }
            ],
            triggerRules: [
                `Supplier type: global (processing factor: 3.0 kg CO₂e/unit)`,
                `Transport distance: ${transportDistance} (${emissions.transport} kg CO₂e)`,
                `WRI lead-time risk score: ${factors.find(f => f.name === 'Lead-Time Risk')?.subScore || '—'}/100`
            ]
        });

    } else if (supplierType === 'regional' && transportDistance !== 'short') {
        const transportSaved = Math.round(emissions.transport * 0.4);
        const processingSaved = Math.round(emissions.processing * 0.3);

        decisions.push({
            id: 'explore-local',
            priority: 'medium',
            icon: '🤝',
            category: 'Supplier',
            directive: 'Explore local supplier partnerships',
            subtitle: 'Shift 30% of volume to local sourcing for faster lead times and lower emissions',
            wasteReduction: {
                percent: Math.round(Math.min(20, wasteRisk.score * 0.15)),
                label: `~${Math.round(Math.min(20, wasteRisk.score * 0.15))}% waste reduction`,
                explanation: 'Local suppliers allow smaller, more frequent orders, reducing overstock exposure per cycle.'
            },
            emissionReduction: {
                kgCO2e: transportSaved + processingSaved,
                label: `~${transportSaved + processingSaved} kg CO₂e saved`,
                explanation: `Shorter transport distance (transport: -${transportSaved} kg) and cleaner manufacturing (processing: -${processingSaved} kg).`
            },
            confidence: 'medium',
            reasoning: [
                {
                    step: 'Current Setup',
                    detail: `Regional suppliers with ${transportDistance} transport produce ${emissions.processing} kg CO₂e in processing and ${emissions.transport} kg CO₂e in transport.`
                },
                {
                    step: 'Opportunity',
                    detail: 'Local sourcing for 30% of volume could reduce average lead time from 5-10 days to 2-4 days for that portion, enabling more responsive inventory management.'
                },
                {
                    step: 'Decision Logic',
                    detail: 'A gradual shift starting with 30% of volume minimizes supply chain disruption risk while testing local supplier quality and reliability.'
                }
            ],
            triggerRules: [
                `Supplier type: regional (processing: 1.2 kg CO₂e/unit)`,
                `Transport distance: ${transportDistance}`,
                `Potential emission saving: ${transportSaved + processingSaved} kg CO₂e`
            ]
        });
    }

    // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
    // DECISION 4: Transport Mode Optimization
    // RULE: IF distance = long, switch to intermodal
    // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

    if (transportDistance === 'long') {
        const intermodalSaving = Math.round(emissions.transport * 0.55);

        decisions.push({
            id: 'intermodal-transport',
            priority: 'medium',
            icon: '🚢',
            category: 'Transport',
            directive: 'Switch to intermodal transport (rail/sea + road)',
            subtitle: `Current road-heavy transport emits ${emissions.transport} kg CO₂e per cycle`,
            wasteReduction: {
                percent: Math.round(5),
                label: '~5% waste reduction',
                explanation: 'Intermodal transport is slower but more reliable, reducing damage-related waste from rough road handling over long distances.'
            },
            emissionReduction: {
                kgCO2e: intermodalSaving,
                label: `~${intermodalSaving} kg CO₂e saved`,
                explanation: `Sea freight emits ~0.016 kg CO₂e/tonne-km vs ~0.107 for road freight — a 85% reduction per tonne-km. Mixed intermodal is ~55% lower overall.`
            },
            confidence: 'high',
            reasoning: [
                {
                    step: 'Current Emissions',
                    detail: `Transport accounts for ${emissions.transport} kg CO₂e (${Math.round(emissions.transport / Math.max(emissions.total, 1) * 100)}% of total). Road freight over 1500+ km range is highly emission-intensive.`
                },
                {
                    step: 'Modal Comparison',
                    detail: 'DEFRA 2023 factors: Road HGV = 0.10745 kg CO₂e/tonne-km. Rail = 0.028. Sea = 0.016. Switching to 30% road + 70% rail/sea cuts per-km emissions by ~55%.'
                },
                {
                    step: 'Trade-Off',
                    detail: 'Intermodal adds ~3-7 days transit time. This requires slightly higher safety stock but the emission savings significantly outweigh the additional holding costs.'
                },
                {
                    step: 'Decision Logic',
                    detail: `At ${emissions.transport} kg CO₂e, transport is a significant emission source. Intermodal saves ~${intermodalSaving} kg CO₂e per cycle with manageable lead-time impact.`
                }
            ],
            triggerRules: [
                `Transport distance: long (>500 km)`,
                `Current transport emissions: ${emissions.transport} kg CO₂e`,
                `Road freight factor: 0.10745 kg CO₂e/tonne-km`
            ]
        });
    }

    // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
    // DECISION 5: Green Warehousing (if significant)
    // RULE: IF warehousing > 20% of total emissions
    // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

    const warehouseShare = emissions.total > 0 ? emissions.warehousing / emissions.total : 0;
    if (warehouseShare > 0.2 || emissions.warehousing > 80) {
        const saving = Math.round(emissions.warehousing * 0.35);
        decisions.push({
            id: 'green-warehouse',
            priority: 'low',
            icon: '🏭',
            category: 'Operations',
            directive: 'Invest in green warehousing upgrades',
            subtitle: `Warehousing is ${Math.round(warehouseShare * 100)}% of emissions — reduce with energy efficiency`,
            wasteReduction: {
                percent: 0,
                label: 'Indirect waste benefit',
                explanation: 'Green warehousing doesn\'t directly reduce waste, but better climate control can extend product shelf life for perishable goods.'
            },
            emissionReduction: {
                kgCO2e: saving,
                label: `~${saving} kg CO₂e saved`,
                explanation: `LED lighting, solar panels, and smart HVAC typically reduce warehouse energy by 30-40%, saving ~${saving} kg CO₂e.`
            },
            confidence: 'high',
            reasoning: [
                {
                    step: 'Energy Footprint',
                    detail: `Warehousing emits ${emissions.warehousing} kg CO₂e (${Math.round(warehouseShare * 100)}% of total), driven by ${inventoryLevel} units stored for ~30 days at 0.015 kWh/unit/day.`
                },
                {
                    step: 'Retrofit Potential',
                    detail: 'IEA benchmarks show typical warehouse energy efficiency retrofits achieve 30-40% reduction. Solar PV can offset an additional 20-50% depending on location.'
                },
                {
                    step: 'Decision Logic',
                    detail: `At ${emissions.warehousing} kg CO₂e, warehousing is a worthwhile optimization target. ROI on LED and HVAC upgrades is typically 2-4 years.`
                }
            ],
            triggerRules: [
                `Warehousing share: ${Math.round(warehouseShare * 100)}% of total emissions`,
                `Absolute warehousing emissions: ${emissions.warehousing} kg CO₂e`,
                `Inventory: ${inventoryLevel} units`
            ]
        });
    }

    // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
    // DECISION 6: Waste Diversion (always included)
    // RULE: Always applicable — circular economy backstop
    // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

    if (emissions.waste > 0 || excessUnits > 0) {
        const divertSaving = Math.round(emissions.waste * 0.6);
        decisions.push({
            id: 'waste-diversion',
            priority: excessUnits > avgDemand * 0.5 ? 'medium' : 'low',
            icon: '♻️',
            category: 'Circular Economy',
            directive: 'Set up waste diversion partnerships (recycling, donation)',
            subtitle: `~${Math.round(excessUnits)} excess units can be diverted from landfill`,
            wasteReduction: {
                percent: Math.min(50, Math.round(excessUnits / Math.max(inventoryLevel, 1) * 100 * 0.6)),
                label: `~${Math.min(50, Math.round(excessUnits / Math.max(inventoryLevel, 1) * 100 * 0.6))}% waste diverted`,
                explanation: `Redirecting ${Math.round(excessUnits * 0.6)} units to recycling/donation channels instead of landfill prevents product waste.`
            },
            emissionReduction: {
                kgCO2e: divertSaving,
                label: `~${divertSaving} kg CO₂e saved`,
                explanation: `Each diverted unit avoids 3 kg × 0.586 kg CO₂e/kg = 1.76 kg CO₂e in landfill emissions. Total saving: ~${divertSaving} kg CO₂e.`
            },
            confidence: 'high',
            reasoning: [
                {
                    step: 'Excess Identified',
                    detail: `${Math.round(excessUnits)} units exceed forecasted demand. Without intervention, these units are at risk of becoming waste.`
                },
                {
                    step: 'Landfill Impact',
                    detail: `Waste disposal emits ${emissions.waste} kg CO₂e (DEFRA factor: 0.586 kg CO₂e/kg × 3 kg/unit). Landfill also produces methane, a potent greenhouse gas.`
                },
                {
                    step: 'Diversion Options',
                    detail: 'Recycling recovers materials, donation serves communities, and refurbishment creates secondary revenue. Each option is preferable to landfill in both emission and social impact terms.'
                },
                {
                    step: 'Decision Logic',
                    detail: `Even diverting 60% of excess units saves ~${divertSaving} kg CO₂e and reduces effective waste risk.`
                }
            ],
            triggerRules: [
                `Excess units: ${Math.round(excessUnits)} above demand`,
                `Waste disposal emissions: ${emissions.waste} kg CO₂e`,
                `DEFRA landfill factor: 0.586 kg CO₂e/kg`
            ]
        });
    }

    // ── Sort by priority ranking ──
    const priorityOrder = { high: 0, medium: 1, low: 2 };
    decisions.sort((a, b) => (priorityOrder[a.priority] ?? 1) - (priorityOrder[b.priority] ?? 1));

    // ── Compute aggregate impact summary ──
    const totalWasteReduction = Math.min(80, decisions.reduce((s, d) => s + d.wasteReduction.percent, 0));
    const totalEmissionReduction = decisions.reduce((s, d) => s + d.emissionReduction.kgCO2e, 0);

    return {
        decisions: decisions.slice(0, 6),
        impactSummary: {
            totalWasteReductionPercent: totalWasteReduction,
            totalEmissionReductionKg: totalEmissionReduction,
            totalEmissionReductionPercent: Math.round(totalEmissionReduction / Math.max(emissions.total, 1) * 100),
            decisionCount: decisions.length,
            highPriorityCount: decisions.filter(d => d.priority === 'high').length,
            disclaimer: 'Impact estimates assume all decisions are implemented. Actual results depend on execution, market conditions, and supplier cooperation.'
        }
    };
}

// Legacy wrapper: keep old function signature working for backward compatibility
export function generateRecommendations(wasteRisk, emissions, inventoryLevel, supplierType, transportDistance) {
    // This is now a thin wrapper that generates the old format from decision intelligence
    const factors = wasteRisk.factors || [];
    const overstockFactor = factors.find(f => f.name === 'Overstock Ratio');
    const overstockRatio = overstockFactor ? overstockFactor.rawValue : 1;
    const recommendations = [];

    if (overstockRatio > 1.5) {
        recommendations.push({ priority: 'high', title: 'Reduce Excess Inventory', description: `Overstock ratio: ${overstockRatio.toFixed(1)}×. Align orders with demand forecast.`, impact: `~${Math.round((overstockRatio - 1) * 15)}% waste reduction`, icon: '📦' });
    }
    if (supplierType === 'global') {
        recommendations.push({ priority: 'high', title: 'Diversify to Local Suppliers', description: 'Global sourcing has highest emissions & lead-time risk.', impact: `~${Math.round(emissions.processing * 0.5)} kg CO₂e saved`, icon: '🌍' });
    }
    if (transportDistance === 'long') {
        recommendations.push({ priority: 'medium', title: 'Switch to Intermodal Transport', description: 'Sea/rail freight emits 85% less than road per tonne-km.', impact: `~${Math.round(emissions.transport * 0.5)} kg CO₂e saved`, icon: '🚢' });
    }
    recommendations.push({ priority: 'low', title: 'Circular Economy', description: 'Divert waste from landfill via recycling and donation.', impact: `~${Math.round(emissions.waste * 0.5)} kg CO₂e`, icon: '♻️' });

    return recommendations.slice(0, 4);
}


// ============================================
// 5. SUMMARY METRICS
// ============================================

export function calculateSummaryMetrics(forecastResult, wasteRisk, emissions, inventoryLevel) {
    const forecastData = Array.isArray(forecastResult) ? forecastResult : (forecastResult.data || []);
    const metadata = forecastResult.metadata || {};

    const forecastedDemand = forecastData
        .filter(d => d.type === 'forecast')
        .reduce((sum, d) => sum + d.predicted, 0);

    const forecastCount = forecastData.filter(d => d.type === 'forecast').length;
    const avgMonthlyDemand = Math.round(forecastedDemand / Math.max(forecastCount, 1));

    // Sustainability score: composite of waste risk, emission intensity, and forecast accuracy
    const emissionIntensity = emissions.total / Math.max(avgMonthlyDemand, 1);
    const emissionPenalty = emissionIntensity > 50 ? 25 : emissionIntensity > 20 ? 15 : emissionIntensity > 5 ? 8 : 3;
    const accuracyBonus = (metadata.rSquared || 0) > 0.7 ? 5 : 0; // reward good data quality

    const sustainabilityScore = Math.max(0, Math.min(100,
        100 - wasteRisk.score * 0.55 - emissionPenalty + accuracyBonus
    ));

    const overstockFactor = (wasteRisk.factors || []).find(f => f.name === 'Overstock Ratio');
    const invRatio = overstockFactor ? overstockFactor.rawValue : inventoryLevel / Math.max(avgMonthlyDemand, 1);

    return {
        forecastedDemand: avgMonthlyDemand,
        wasteRiskScore: wasteRisk.score,
        totalEmissions: emissions.total,
        sustainabilityScore: Math.round(sustainabilityScore),
        inventoryHealth: invRatio <= 1.2 ? 'Optimal' : invRatio <= 2.0 ? 'Moderate' : 'Critical',
        forecastAccuracy: metadata.mape ? `±${metadata.mape}%` : 'N/A',
        trendDirection: metadata.trendDirection || 'Unknown',
        confidenceLevel: metadata.confidenceLevel || '95%',
        disclaimer: 'All scores are predictive estimates for decision-support only.'
    };
}
