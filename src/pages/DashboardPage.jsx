import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
    AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip,
    ResponsiveContainer, PieChart, Pie, Cell, Legend
} from 'recharts';
import {
    generateForecast,
    calculateWasteRisk,
    estimateEmissions,
    generateDecisionIntelligence,
    calculateSummaryMetrics
} from '../engine/analyticsEngine';

// ── Disclaimer banner component ──
function EstimateBanner({ text }) {
    return (
        <div style={{
            display: 'flex',
            alignItems: 'center',
            gap: '8px',
            padding: '8px 14px',
            background: 'rgba(59, 130, 246, 0.08)',
            border: '1px solid rgba(59, 130, 246, 0.2)',
            borderRadius: 'var(--radius-md)',
            fontSize: '0.75rem',
            color: 'var(--info-400)',
            lineHeight: 1.5,
            marginBottom: 'var(--space-4)'
        }}>
            <span style={{ fontSize: '1rem', flexShrink: 0 }}>ℹ️</span>
            <span>{text}</span>
        </div>
    );
}

// ── Methodology pill ──
function MethodologyTag({ text }) {
    return (
        <span style={{
            display: 'inline-block',
            padding: '2px 10px',
            background: 'rgba(255,255,255,0.04)',
            border: '1px solid var(--border-subtle)',
            borderRadius: 'var(--radius-full)',
            fontSize: '0.68rem',
            color: 'var(--text-muted)',
            fontWeight: 500,
            marginTop: '6px'
        }}>
            {text}
        </span>
    );
}

// Custom tooltip for charts
function CustomTooltip({ active, payload, label }) {
    if (!active || !payload || !payload.length) return null;

    return (
        <div style={{
            background: 'rgba(17, 24, 39, 0.95)',
            border: '1px solid rgba(255,255,255,0.1)',
            borderRadius: '12px',
            padding: '12px 16px',
            backdropFilter: 'blur(12px)',
            boxShadow: '0 8px 32px rgba(0,0,0,0.3)'
        }}>
            <p style={{ color: '#9ca3af', fontSize: '0.78rem', marginBottom: '6px' }}>{label}</p>
            {payload.map((entry, i) => (
                <p key={i} style={{ color: entry.color, fontSize: '0.85rem', fontWeight: 600 }}>
                    {entry.name}: {entry.value?.toLocaleString()}
                </p>
            ))}
        </div>
    );
}

// ── Gauge SVG Component ──
function GaugeChart({ score, level, label }) {
    const radius = 70;
    const circumference = 2 * Math.PI * radius;
    const progress = (score / 100) * circumference;
    const colors = { low: '#34d399', medium: '#fbbf24', high: '#f87171' };
    const color = colors[level] || colors.medium;

    return (
        <div className="gauge-container">
            <svg width="180" height="180" viewBox="0 0 180 180">
                <circle cx="90" cy="90" r={radius} fill="none"
                    stroke="rgba(255,255,255,0.06)" strokeWidth="10" />
                <circle cx="90" cy="90" r={radius} fill="none"
                    stroke={color} strokeWidth="10" strokeLinecap="round"
                    strokeDasharray={circumference}
                    strokeDashoffset={circumference - progress}
                    transform="rotate(-90 90 90)"
                    style={{
                        transition: 'stroke-dashoffset 1.5s cubic-bezier(0.4, 0, 0.2, 1)',
                        filter: `drop-shadow(0 0 8px ${color}40)`
                    }} />
                <text x="90" y="82" textAnchor="middle" fill={color}
                    style={{ fontSize: '2.2rem', fontFamily: 'Outfit', fontWeight: 800 }}>
                    {score}
                </text>
                <text x="90" y="105" textAnchor="middle" fill="#6b7280"
                    style={{ fontSize: '0.75rem', fontFamily: 'Inter' }}>
                    out of 100
                </text>
            </svg>
            <div className={`gauge-status ${level}`}>{label}</div>
        </div>
    );
}

// ── WRI Factor Breakdown Row ──
function WRIFactorRow({ factor }) {
    const barColor = factor.subScore >= 70 ? 'var(--danger-400)' :
        factor.subScore >= 40 ? 'var(--warning-400)' : 'var(--primary-400)';

    return (
        <div style={{
            padding: 'var(--space-3)',
            background: 'rgba(255,255,255,0.02)',
            borderRadius: 'var(--radius-md)',
            border: '1px solid var(--border-subtle)',
            marginBottom: 'var(--space-2)'
        }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '4px' }}>
                <span style={{ fontSize: '0.78rem', fontWeight: 600, color: 'var(--text-primary)' }}>
                    {factor.name} <span style={{ color: 'var(--text-muted)', fontWeight: 400 }}>({factor.weight})</span>
                </span>
                <span style={{ fontSize: '0.78rem', fontWeight: 700, color: barColor }}>
                    {factor.subScore}/{factor.maxSubScore}
                </span>
            </div>
            <div style={{
                height: '4px',
                background: 'rgba(255,255,255,0.06)',
                borderRadius: '99px',
                overflow: 'hidden',
                marginBottom: '6px'
            }}>
                <div style={{
                    height: '100%',
                    width: `${factor.subScore}%`,
                    background: barColor,
                    borderRadius: '99px',
                    transition: 'width 1s ease'
                }} />
            </div>
            <p style={{ fontSize: '0.7rem', color: 'var(--text-muted)', lineHeight: 1.5 }}>
                <strong style={{ color: 'var(--text-secondary)' }}>{factor.rawLabel}</strong> — {factor.explanation}
            </p>
        </div>
    );
}


// ── Decision Intelligence Card ──
function DecisionCard({ decision, index }) {
    const [expanded, setExpanded] = useState(false);

    const priorityStyles = {
        high: { bg: 'rgba(239, 68, 68, 0.06)', border: 'rgba(239, 68, 68, 0.2)', accent: 'var(--danger-400)', badge: 'URGENT' },
        medium: { bg: 'rgba(245, 158, 11, 0.06)', border: 'rgba(245, 158, 11, 0.2)', accent: 'var(--warning-400)', badge: 'RECOMMENDED' },
        low: { bg: 'rgba(16, 185, 129, 0.06)', border: 'rgba(16, 185, 129, 0.2)', accent: 'var(--primary-400)', badge: 'CONSIDER' }
    };
    const ps = priorityStyles[decision.priority] || priorityStyles.medium;

    const confidenceColors = { high: '#34d399', medium: '#fbbf24', low: '#f87171' };
    const confColor = confidenceColors[decision.confidence] || confidenceColors.medium;

    return (
        <div
            className="di-card"
            id={`decision-${decision.id}`}
            style={{
                background: ps.bg,
                border: `1px solid ${ps.border}`,
                borderRadius: 'var(--radius-xl)',
                padding: 'var(--space-5)',
                transition: 'all 0.3s ease',
                animationDelay: `${index * 0.1}s`
            }}
        >
            {/* Header */}
            <div style={{ display: 'flex', alignItems: 'flex-start', gap: 'var(--space-3)', marginBottom: 'var(--space-4)' }}>
                <div style={{
                    width: '44px', height: '44px', borderRadius: '12px',
                    background: ps.bg, border: `1px solid ${ps.border}`,
                    display: 'flex', alignItems: 'center', justifyContent: 'center',
                    fontSize: '1.4rem', flexShrink: 0
                }}>
                    {decision.icon}
                </div>
                <div style={{ flex: 1 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-2)', marginBottom: '4px', flexWrap: 'wrap' }}>
                        <span style={{
                            padding: '2px 8px', borderRadius: '99px', fontSize: '0.6rem',
                            fontWeight: 700, letterSpacing: '0.05em', textTransform: 'uppercase',
                            background: ps.bg, border: `1px solid ${ps.border}`, color: ps.accent
                        }}>
                            {ps.badge}
                        </span>
                        <span style={{
                            padding: '2px 8px', borderRadius: '99px', fontSize: '0.6rem',
                            fontWeight: 600, background: 'rgba(255,255,255,0.04)',
                            border: '1px solid var(--border-subtle)', color: 'var(--text-muted)'
                        }}>
                            {decision.category}
                        </span>
                    </div>
                    <h4 style={{
                        fontFamily: 'var(--font-display)', fontSize: '1.05rem',
                        fontWeight: 700, color: 'var(--text-primary)', lineHeight: 1.3
                    }}>
                        {decision.directive}
                    </h4>
                    <p style={{ fontSize: '0.78rem', color: 'var(--text-muted)', marginTop: '2px', lineHeight: 1.4 }}>
                        {decision.subtitle}
                    </p>
                </div>
            </div>

            {/* Impact Metrics */}
            <div style={{
                display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 'var(--space-2)',
                marginBottom: 'var(--space-4)'
            }}>
                {/* Waste Reduction */}
                <div className="di-impact-box">
                    <div className="di-impact-icon">🗑️</div>
                    <div className="di-impact-value" style={{ color: 'var(--primary-400)' }}>
                        {decision.wasteReduction.label}
                    </div>
                    <div className="di-impact-label">Waste Reduction</div>
                </div>

                {/* Emission Reduction */}
                <div className="di-impact-box">
                    <div className="di-impact-icon">🌿</div>
                    <div className="di-impact-value" style={{ color: 'var(--info-400)' }}>
                        {decision.emissionReduction.label}
                    </div>
                    <div className="di-impact-label">Emission Saving</div>
                </div>

                {/* Confidence */}
                <div className="di-impact-box">
                    <div className="di-impact-icon">🎯</div>
                    <div className="di-impact-value" style={{ color: confColor, textTransform: 'capitalize' }}>
                        {decision.confidence}
                    </div>
                    <div className="di-impact-label">Confidence</div>
                </div>
            </div>

            {/* Trigger rules as small tags */}
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '4px', marginBottom: 'var(--space-3)' }}>
                {decision.triggerRules.map((rule, i) => (
                    <span key={i} style={{
                        padding: '2px 8px', borderRadius: '99px', fontSize: '0.62rem',
                        background: 'rgba(255,255,255,0.03)', border: '1px solid var(--border-subtle)',
                        color: 'var(--text-muted)', fontWeight: 500
                    }}>
                        {rule}
                    </span>
                ))}
            </div>

            {/* Expand/Collapse "Why?" Button */}
            <button
                onClick={() => setExpanded(!expanded)}
                className="di-why-toggle"
                style={{
                    width: '100%', padding: 'var(--space-2) var(--space-3)',
                    background: expanded ? 'rgba(255,255,255,0.04)' : 'transparent',
                    border: `1px solid ${expanded ? 'var(--border-default)' : 'var(--border-subtle)'}`,
                    borderRadius: 'var(--radius-md)', cursor: 'pointer',
                    display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                    color: ps.accent, fontSize: '0.82rem', fontWeight: 600,
                    fontFamily: 'var(--font-display)',
                    transition: 'all 0.2s ease'
                }}
            >
                <span>💡 Why this recommendation?</span>
                <span style={{
                    transform: expanded ? 'rotate(180deg)' : 'rotate(0deg)',
                    transition: 'transform 0.3s ease', fontSize: '0.8rem'
                }}>▼</span>
            </button>

            {/* Reasoning Chain (expandable) */}
            {expanded && (
                <div className="di-reasoning" style={{
                    marginTop: 'var(--space-3)',
                    animation: 'fadeInUp 0.3s ease-out'
                }}>
                    {/* Reasoning Steps */}
                    <div className="di-reasoning-chain">
                        {decision.reasoning.map((r, i) => (
                            <div key={i} className="di-reasoning-step">
                                <div className="di-step-connector">
                                    <div className="di-step-dot" style={{ background: ps.accent }}>{i + 1}</div>
                                    {i < decision.reasoning.length - 1 && <div className="di-step-line" />}
                                </div>
                                <div className="di-step-content">
                                    <div className="di-step-title">{r.step}</div>
                                    <p className="di-step-detail">{r.detail}</p>
                                </div>
                            </div>
                        ))}
                    </div>

                    {/* Impact explanations */}
                    <div style={{
                        marginTop: 'var(--space-4)',
                        padding: 'var(--space-3)',
                        background: 'rgba(255,255,255,0.02)',
                        borderRadius: 'var(--radius-md)',
                        border: '1px solid var(--border-subtle)'
                    }}>
                        <h6 style={{
                            fontSize: '0.72rem', fontWeight: 700, color: 'var(--text-secondary)',
                            textTransform: 'uppercase', letterSpacing: '0.05em',
                            marginBottom: 'var(--space-2)'
                        }}>
                            Impact Breakdown
                        </h6>
                        <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)', lineHeight: 1.6 }}>
                            <div style={{ marginBottom: '4px' }}>
                                <strong style={{ color: 'var(--primary-400)' }}>Waste:</strong> {decision.wasteReduction.explanation}
                            </div>
                            <div>
                                <strong style={{ color: 'var(--info-400)' }}>Emissions:</strong> {decision.emissionReduction.explanation}
                            </div>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}


// ============================================
// MAIN DASHBOARD COMPONENT
// ============================================

export default function DashboardPage({ analysisData }) {
    const navigate = useNavigate();

    const analytics = useMemo(() => {
        if (!analysisData) return null;

        const { salesData, inventoryLevel, transportDistance, supplierType } = analysisData;

        const forecastResult = generateForecast(salesData);
        const wasteRisk = calculateWasteRisk(inventoryLevel, forecastResult, supplierType, transportDistance);
        const emissions = estimateEmissions(inventoryLevel, transportDistance, supplierType, forecastResult);
        const decisionIntelligence = generateDecisionIntelligence(forecastResult, wasteRisk, emissions, inventoryLevel, supplierType, transportDistance);
        const summary = calculateSummaryMetrics(forecastResult, wasteRisk, emissions, inventoryLevel);

        return { forecastResult, wasteRisk, emissions, decisionIntelligence, summary };
    }, [analysisData]);

    // ── Empty state ──
    if (!analysisData || !analytics) {
        return (
            <div className="page-wrapper" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <div className="container text-center">
                    <div style={{ fontSize: '4rem', marginBottom: 'var(--space-6)' }}>📊</div>
                    <h2>No Analysis Data</h2>
                    <p style={{ marginTop: 'var(--space-3)', marginBottom: 'var(--space-6)' }}>
                        Please upload your supply chain data first to see the analytics dashboard.
                    </p>
                    <button className="btn btn-primary btn-lg" onClick={() => navigate('/input')} id="go-to-input-btn">
                        <span className="btn-icon">📋</span>
                        Upload Data
                    </button>
                </div>
            </div>
        );
    }

    const { forecastResult, wasteRisk, emissions, decisionIntelligence, summary } = analytics;
    const forecast = forecastResult.data || forecastResult;
    const metadata = forecastResult.metadata || {};
    const { decisions, impactSummary } = decisionIntelligence;

    // Emission pie data
    const pieData = emissions.breakdown.map(item => ({ name: item.label, value: item.value }));
    const PIE_COLORS = ['#3b82f6', '#10b981', '#f59e0b', '#ef4444'];

    return (
        <div className="dashboard-wrapper">
            <div className="container">

                {/* ── Dashboard Header ── */}
                <div className="dashboard-header animate-slide-up">
                    <div className="dashboard-header-inner">
                        <div className="dashboard-title-group">
                            <h2>🌿 Supply Chain Predictive Analytics</h2>
                            <p>
                                Analysis for {analysisData.inventoryLevel} units inventory ·{' '}
                                {analysisData.supplierType} supplier · {analysisData.transportDistance} distance
                                {metadata.dataPointsUsed && ` · ${metadata.dataPointsUsed} data points`}
                            </p>
                        </div>
                        <div className="dashboard-actions">
                            <button className="btn btn-secondary btn-sm" onClick={() => navigate('/input')} id="edit-params-btn">
                                ✏️ Edit Parameters
                            </button>
                            <button className="btn btn-primary btn-sm" onClick={() => window.print()} id="export-btn">
                                📥 Export Report
                            </button>
                        </div>
                    </div>
                </div>

                {/* ── Global Disclaimer ── */}
                <EstimateBanner text={summary.disclaimer || 'All values shown are predictive estimates for decision-support. They are based on historical patterns and industry-average coefficients, not exact measurements.'} />

                {/* ── Metric Cards ── */}
                <div className="metrics-row stagger-children">
                    <div className="metric-card green" id="metric-demand">
                        <div className="metric-label">📈 Avg. Forecasted Demand</div>
                        <div className="metric-value-row">
                            <span className="metric-value" style={{ color: 'var(--primary-400)' }}>
                                {summary.forecastedDemand.toLocaleString()}
                            </span>
                            <span className="metric-unit">units/mo</span>
                        </div>
                        <div className="metric-change positive">{summary.trendDirection} trend · {summary.forecastAccuracy} MAPE</div>
                    </div>

                    <div className={`metric-card ${wasteRisk.color}`} id="metric-waste">
                        <div className="metric-label">⚠️ Waste Risk Index</div>
                        <div className="metric-value-row">
                            <span className="metric-value" style={{
                                color: wasteRisk.color === 'green' ? 'var(--primary-400)' :
                                    wasteRisk.color === 'amber' ? 'var(--warning-400)' : 'var(--danger-400)'
                            }}>
                                {summary.wasteRiskScore}
                            </span>
                            <span className="metric-unit">/ 100</span>
                        </div>
                        <div className={`metric-change ${wasteRisk.level === 'low' ? 'positive' : 'negative'}`}>
                            {wasteRisk.label} · {summary.inventoryHealth}
                        </div>
                    </div>

                    <div className="metric-card blue" id="metric-emissions">
                        <div className="metric-label">🌿 Est. Total Emissions</div>
                        <div className="metric-value-row">
                            <span className="metric-value" style={{ color: 'var(--info-400)' }}>
                                {summary.totalEmissions.toLocaleString()}
                            </span>
                            <span className="metric-unit">kg CO₂e</span>
                        </div>
                        <div className="metric-change negative">Scope 3 estimate (DEFRA-based)</div>
                    </div>

                    <div className="metric-card green" id="metric-sustainability">
                        <div className="metric-label">🏆 Sustainability Score</div>
                        <div className="metric-value-row">
                            <span className="metric-value" style={{ color: 'var(--primary-400)' }}>
                                {summary.sustainabilityScore}
                            </span>
                            <span className="metric-unit">/ 100</span>
                        </div>
                        <div className={`metric-change ${summary.sustainabilityScore > 60 ? 'positive' : 'negative'}`}>
                            Composite index
                        </div>
                    </div>
                </div>


                {/* ── DEMAND FORECAST CHART ── */}
                <div className="charts-grid animate-slide-up" style={{ animationDelay: '0.2s' }}>
                    <div className="chart-card" id="forecast-chart">
                        <div className="chart-card-header">
                            <div>
                                <h3 className="chart-card-title">📈 Demand Forecast — Predictive Estimate</h3>
                                <MethodologyTag text={metadata.method || 'Ensemble forecast method'} />
                            </div>
                            <div className="chart-legend">
                                <div className="legend-item">
                                    <div className="legend-dot" style={{ background: 'var(--primary-400)' }} /> Actual
                                </div>
                                <div className="legend-item">
                                    <div className="legend-dot" style={{ background: 'var(--accent-400)' }} /> Predicted
                                </div>
                                <div className="legend-item">
                                    <div className="legend-dot" style={{ background: 'rgba(34,211,238,0.2)' }} /> 95% CI
                                </div>
                            </div>
                        </div>

                        <ResponsiveContainer width="100%" height={300}>
                            <AreaChart data={forecast} margin={{ top: 5, right: 20, bottom: 5, left: 0 }}>
                                <defs>
                                    <linearGradient id="gradActual" x1="0" y1="0" x2="0" y2="1">
                                        <stop offset="0%" stopColor="#10b981" stopOpacity={0.3} />
                                        <stop offset="100%" stopColor="#10b981" stopOpacity={0} />
                                    </linearGradient>
                                    <linearGradient id="gradPredicted" x1="0" y1="0" x2="0" y2="1">
                                        <stop offset="0%" stopColor="#22d3ee" stopOpacity={0.15} />
                                        <stop offset="100%" stopColor="#22d3ee" stopOpacity={0} />
                                    </linearGradient>
                                </defs>
                                <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" />
                                <XAxis dataKey="month" stroke="#6b7280" fontSize={12} tickLine={false} />
                                <YAxis stroke="#6b7280" fontSize={12} tickLine={false} axisLine={false} />
                                <Tooltip content={<CustomTooltip />} />

                                <Area type="monotone" dataKey="upperBound" stroke="none"
                                    fill="rgba(34,211,238,0.08)" name="Upper CI" />
                                <Area type="monotone" dataKey="lowerBound" stroke="none"
                                    fill="var(--bg-base)" name="Lower CI" />

                                <Area type="monotone" dataKey="actual" stroke="#10b981" strokeWidth={2.5}
                                    fill="url(#gradActual)" name="Actual Sales"
                                    connectNulls={false}
                                    dot={{ r: 4, fill: '#10b981', strokeWidth: 0 }} />

                                <Area type="monotone" dataKey="predicted" stroke="#22d3ee" strokeWidth={2}
                                    strokeDasharray="6 3" fill="url(#gradPredicted)" name="Predicted"
                                    dot={{ r: 3, fill: '#22d3ee', strokeWidth: 0 }} />
                            </AreaChart>
                        </ResponsiveContainer>

                        {/* Forecast quality metrics */}
                        <div style={{
                            display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)',
                            gap: 'var(--space-3)', marginTop: 'var(--space-4)',
                            paddingTop: 'var(--space-4)', borderTop: '1px solid var(--border-subtle)'
                        }}>
                            {[
                                { label: 'R² (Goodness of Fit)', value: metadata.rSquared?.toFixed(3) || '—' },
                                { label: 'MAPE (Accuracy)', value: metadata.mape ? `±${metadata.mape}%` : '—' },
                                { label: 'Trend', value: metadata.trendDirection || '—' },
                                { label: 'Confidence', value: metadata.confidenceLevel || '95%' }
                            ].map((m, i) => (
                                <div key={i} style={{
                                    padding: 'var(--space-2) var(--space-3)',
                                    background: 'rgba(255,255,255,0.02)',
                                    borderRadius: 'var(--radius-md)',
                                    border: '1px solid var(--border-subtle)',
                                    textAlign: 'center'
                                }}>
                                    <div style={{ fontSize: '0.68rem', color: 'var(--text-muted)', marginBottom: '2px' }}>{m.label}</div>
                                    <div style={{ fontSize: '0.9rem', fontWeight: 700, color: 'var(--text-primary)', fontFamily: 'Outfit' }}>{m.value}</div>
                                </div>
                            ))}
                        </div>
                    </div>

                    {/* ── WASTE RISK INDEX ── */}
                    <div className="chart-card" id="waste-risk-gauge" style={{ display: 'flex', flexDirection: 'column' }}>
                        <div className="chart-card-header">
                            <h3 className="chart-card-title">⚠️ Waste Risk Index</h3>
                        </div>

                        <GaugeChart score={wasteRisk.score} level={wasteRisk.level} label={wasteRisk.label} />

                        <div style={{ marginTop: 'var(--space-3)', fontSize: '0.7rem', color: 'var(--text-muted)', textAlign: 'center', lineHeight: 1.5, padding: '0 var(--space-2)' }}>
                            Weighted composite of 4 risk factors. Higher = more waste likely.
                        </div>

                        <div style={{ marginTop: 'var(--space-4)', flex: 1, overflowY: 'auto' }}>
                            {wasteRisk.factors && wasteRisk.factors.map((factor, i) => (
                                <WRIFactorRow key={i} factor={factor} />
                            ))}
                        </div>
                    </div>
                </div>


                {/* ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━ */}
                {/* ── DECISION INTELLIGENCE SECTION (NEW) ── */}
                {/* ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━ */}
                <div className="di-section animate-slide-up" style={{ animationDelay: '0.3s' }}>
                    {/* Section Header */}
                    <div className="di-section-header">
                        <div>
                            <h3 className="di-section-title">
                                <span style={{ fontSize: '1.3rem' }}>🧠</span> Decision Intelligence
                            </h3>
                            <p className="di-section-subtitle">
                                Actionable decisions derived from forecast, risk, and emission analysis
                            </p>
                        </div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-3)' }}>
                            <MethodologyTag text="Rule-based logic • Forecast + WRI + Emissions" />
                        </div>
                    </div>

                    {/* Aggregate Impact Banner */}
                    <div className="di-impact-banner" id="impact-summary">
                        <div className="di-impact-banner-title">
                            Combined Impact if All Implemented
                        </div>
                        <div className="di-impact-banner-metrics">
                            <div className="di-impact-banner-metric">
                                <span className="di-banner-value" style={{ color: 'var(--primary-400)' }}>
                                    ~{impactSummary.totalWasteReductionPercent}%
                                </span>
                                <span className="di-banner-label">Est. Waste Reduction</span>
                            </div>
                            <div className="di-impact-banner-divider" />
                            <div className="di-impact-banner-metric">
                                <span className="di-banner-value" style={{ color: 'var(--info-400)' }}>
                                    ~{impactSummary.totalEmissionReductionKg.toLocaleString()} kg
                                </span>
                                <span className="di-banner-label">Est. CO₂e Saved</span>
                            </div>
                            <div className="di-impact-banner-divider" />
                            <div className="di-impact-banner-metric">
                                <span className="di-banner-value" style={{ color: 'var(--accent-400)' }}>
                                    {impactSummary.decisionCount}
                                </span>
                                <span className="di-banner-label">Decisions Generated</span>
                            </div>
                            <div className="di-impact-banner-divider" />
                            <div className="di-impact-banner-metric">
                                <span className="di-banner-value" style={{ color: 'var(--danger-400)' }}>
                                    {impactSummary.highPriorityCount}
                                </span>
                                <span className="di-banner-label">High Priority</span>
                            </div>
                        </div>
                        <div style={{ marginTop: 'var(--space-2)', fontSize: '0.65rem', color: 'var(--text-muted)' }}>
                            ⚠️ {impactSummary.disclaimer}
                        </div>
                    </div>

                    {/* Decision Cards Grid */}
                    <div className="di-cards-grid stagger-children" id="decision-cards">
                        {decisions.map((decision, i) => (
                            <DecisionCard key={decision.id} decision={decision} index={i} />
                        ))}
                    </div>
                </div>


                {/* ── EMISSION BREAKDOWN ── */}
                <div className="chart-card animate-slide-up" style={{ animationDelay: '0.4s', marginTop: 'var(--space-6)' }} id="emissions-breakdown">
                    <div className="chart-card-header" style={{ flexDirection: 'column', alignItems: 'flex-start', gap: '4px' }}>
                        <h3 className="chart-card-title">🌿 Emission Breakdown — Predictive Estimate</h3>
                        <MethodologyTag text="Coefficients: DEFRA 2023 & GHG Protocol Scope 3" />
                    </div>

                    <EstimateBanner text={emissions.disclaimer} />

                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 'var(--space-6)', alignItems: 'start' }}>
                        <div>
                            {emissions.breakdown.map((item, i) => (
                                <div className="emission-bar-group" key={i}>
                                    <div className="emission-bar-label">
                                        <span>{item.label}</span>
                                        <span>{item.value.toLocaleString()} kg</span>
                                    </div>
                                    <div className="emission-bar-track">
                                        <div className={`emission-bar-fill ${item.color}`}
                                            style={{ width: `${item.percentage}%` }} />
                                    </div>
                                    <p style={{ fontSize: '0.65rem', color: 'var(--text-muted)', marginTop: '2px', marginBottom: '6px' }}>
                                        {item.detail}
                                    </p>
                                </div>
                            ))}

                            <div className="emission-total">
                                <span className="emission-total-label">Total Est. Emissions</span>
                                <span className="emission-total-value">
                                    {emissions.total.toLocaleString()}{' '}
                                    <span style={{ fontSize: '0.8rem', fontWeight: 400, color: 'var(--text-muted)' }}>kg CO₂e</span>
                                </span>
                            </div>
                        </div>

                        <div>
                            <ResponsiveContainer width="100%" height={220}>
                                <PieChart>
                                    <Pie data={pieData} cx="50%" cy="50%"
                                        innerRadius={50} outerRadius={80} paddingAngle={3}
                                        dataKey="value" strokeWidth={0}>
                                        {pieData.map((_, i) => (
                                            <Cell key={i} fill={PIE_COLORS[i]} opacity={0.85} />
                                        ))}
                                    </Pie>
                                    <Tooltip content={<CustomTooltip />} />
                                    <Legend wrapperStyle={{ fontSize: '0.72rem', color: '#9ca3af' }}
                                        iconType="circle" iconSize={8} />
                                </PieChart>
                            </ResponsiveContainer>

                            {emissions.methodology && (
                                <div style={{
                                    marginTop: 'var(--space-3)',
                                    padding: 'var(--space-3)',
                                    background: 'rgba(255,255,255,0.02)',
                                    borderRadius: 'var(--radius-md)',
                                    border: '1px solid var(--border-subtle)',
                                    fontSize: '0.65rem',
                                    color: 'var(--text-muted)',
                                    lineHeight: 1.6
                                }}>
                                    <strong style={{ color: 'var(--text-secondary)', display: 'block', marginBottom: '4px' }}>
                                        Assumptions Used:
                                    </strong>
                                    {Object.entries(emissions.methodology).map(([key, val]) => (
                                        <div key={key}>• <strong>{key}:</strong> {val}</div>
                                    ))}
                                </div>
                            )}
                        </div>
                    </div>
                </div>


                {/* ── DETAILED FORECAST TABLE ── */}
                <div className="chart-card animate-slide-up" style={{ animationDelay: '0.5s', marginTop: 'var(--space-6)', marginBottom: 'var(--space-8)' }}>
                    <div className="chart-card-header">
                        <h3 className="chart-card-title">📋 Detailed Forecast Data</h3>
                        <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>
                            {metadata.confidenceLevel || '95%'} confidence intervals shown
                        </span>
                    </div>

                    <div style={{ overflowX: 'auto' }}>
                        <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.85rem' }}>
                            <thead>
                                <tr>
                                    {['Month', 'Actual', 'Predicted', 'Lower CI', 'Upper CI', 'Type'].map(h => (
                                        <th key={h} style={{
                                            padding: '10px 16px', textAlign: 'left',
                                            borderBottom: '1px solid var(--border-default)',
                                            color: 'var(--text-accent)', fontWeight: 600,
                                            textTransform: 'uppercase', letterSpacing: '0.05em',
                                            fontSize: '0.72rem'
                                        }}>
                                            {h}
                                        </th>
                                    ))}
                                </tr>
                            </thead>
                            <tbody>
                                {forecast.map((row, i) => (
                                    <tr key={i} style={{
                                        background: row.type === 'forecast' ? 'rgba(34, 211, 238, 0.03)' : 'transparent'
                                    }}>
                                        <td style={{ padding: '8px 16px', borderBottom: '1px solid var(--border-subtle)', fontWeight: 500 }}>
                                            {row.month}
                                        </td>
                                        <td style={{ padding: '8px 16px', borderBottom: '1px solid var(--border-subtle)', color: 'var(--text-secondary)' }}>
                                            {row.actual !== null ? row.actual.toLocaleString() : '—'}
                                        </td>
                                        <td style={{
                                            padding: '8px 16px', borderBottom: '1px solid var(--border-subtle)',
                                            color: row.type === 'forecast' ? 'var(--accent-400)' : 'var(--text-secondary)',
                                            fontWeight: row.type === 'forecast' ? 600 : 400
                                        }}>
                                            {row.predicted.toLocaleString()}
                                        </td>
                                        <td style={{ padding: '8px 16px', borderBottom: '1px solid var(--border-subtle)', color: 'var(--text-muted)', fontSize: '0.8rem' }}>
                                            {row.lowerBound != null ? row.lowerBound.toLocaleString() : '—'}
                                        </td>
                                        <td style={{ padding: '8px 16px', borderBottom: '1px solid var(--border-subtle)', color: 'var(--text-muted)', fontSize: '0.8rem' }}>
                                            {row.upperBound != null ? row.upperBound.toLocaleString() : '—'}
                                        </td>
                                        <td style={{ padding: '8px 16px', borderBottom: '1px solid var(--border-subtle)' }}>
                                            <span style={{
                                                padding: '2px 10px', borderRadius: '9999px',
                                                fontSize: '0.72rem', fontWeight: 600,
                                                background: row.type === 'forecast'
                                                    ? 'rgba(34, 211, 238, 0.1)' : 'rgba(16, 185, 129, 0.1)',
                                                color: row.type === 'forecast'
                                                    ? 'var(--accent-400)' : 'var(--primary-400)'
                                            }}>
                                                {row.type === 'forecast' ? 'Predicted' : 'Historical'}
                                            </span>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>

                    <div style={{
                        marginTop: 'var(--space-4)',
                        padding: 'var(--space-3) var(--space-4)',
                        background: 'rgba(245, 158, 11, 0.06)',
                        border: '1px solid rgba(245, 158, 11, 0.15)',
                        borderRadius: 'var(--radius-md)',
                        fontSize: '0.72rem',
                        color: 'var(--warning-400)',
                        lineHeight: 1.5
                    }}>
                        ⚠️ <strong>Note:</strong> {metadata.disclaimer || 'Forecast values are predictive estimates. Actual demand may vary due to factors not captured in historical data.'}
                    </div>
                </div>

            </div>
        </div>
    );
}
