import { useNavigate } from 'react-router-dom';

export default function LandingPage() {
    const navigate = useNavigate();

    return (
        <>
            {/* Hero Section */}
            <section className="hero-section" id="hero">
                <div className="hero-bg" />
                <div className="hero-content">
                    <div className="hero-left">
                        <div className="hero-badge">
                            <span className="pulse-dot" />
                            Sustainability Analytics for MSMEs
                        </div>

                        <h1 className="hero-title">
                            Make Your Supply Chain{' '}
                            <span className="highlight">Greener</span> &{' '}
                            <span className="highlight">Smarter</span>
                        </h1>

                        <p className="hero-description">
                            Analyze demand patterns, identify waste risks, estimate carbon emissions,
                            and get actionable recommendations to build a more sustainable and efficient
                            supply chain — all without complex tools or expensive consultants.
                        </p>

                        <div className="hero-actions">
                            <button
                                className="btn btn-primary btn-lg"
                                id="cta-upload"
                                onClick={() => navigate('/input')}
                            >
                                <span className="btn-icon">📊</span>
                                Upload Data & Analyze
                            </button>
                            <a href="#problems" className="btn btn-secondary btn-lg" id="cta-learn">
                                Learn More ↓
                            </a>
                        </div>
                    </div>

                    <div className="hero-visual">
                        <div className="hero-stats-grid">
                            <div className="hero-stat-card">
                                <span className="hero-stat-icon">🌍</span>
                                <div className="hero-stat-value" style={{ color: 'var(--primary-400)' }}>8.1B</div>
                                <div className="hero-stat-label">Tons of CO₂ from supply chains annually</div>
                            </div>
                            <div className="hero-stat-card">
                                <span className="hero-stat-icon">📦</span>
                                <div className="hero-stat-value" style={{ color: 'var(--warning-400)' }}>30%</div>
                                <div className="hero-stat-label">Of inventory wasted in MSMEs due to overstock</div>
                            </div>
                            <div className="hero-stat-card">
                                <span className="hero-stat-icon">🏭</span>
                                <div className="hero-stat-value" style={{ color: 'var(--info-400)' }}>60%</div>
                                <div className="hero-stat-label">Of emissions from Scope 3 (supply chain)</div>
                            </div>
                            <div className="hero-stat-card">
                                <span className="hero-stat-icon">💡</span>
                                <div className="hero-stat-value" style={{ color: 'var(--accent-400)' }}>45%</div>
                                <div className="hero-stat-label">Waste reduction possible with analytics</div>
                            </div>
                        </div>
                    </div>
                </div>
            </section>

            {/* Problems Section */}
            <section className="problems-section" id="problems">
                <div className="container">
                    <div className="section-header">
                        <div className="section-label">
                            <span>🔍</span> The Problem
                        </div>
                        <h2 className="section-title">
                            Supply Chains Are a Hidden Sustainability Crisis
                        </h2>
                        <p className="section-description">
                            Micro, Small & Medium Enterprises (MSMEs) face unique challenges in building
                            sustainable supply chains. Limited resources, fragmented data, and complex
                            logistics create a perfect storm for waste and emissions.
                        </p>
                    </div>

                    <div className="grid grid-3 stagger-children">
                        <div className="problem-card" id="problem-waste">
                            <span className="problem-icon">🗑️</span>
                            <h4>Inventory Waste</h4>
                            <p>
                                Without accurate demand forecasting, MSMEs routinely overstock by 20-40%,
                                leading to expired products, dead stock, and massive financial losses.
                                This waste ends up in landfills, generating methane emissions.
                            </p>
                        </div>

                        <div className="problem-card" id="problem-emissions">
                            <span className="problem-icon">💨</span>
                            <h4>Hidden Emissions</h4>
                            <p>
                                Transportation, warehousing, and supplier operations generate significant
                                carbon emissions that most MSMEs don't track. These Scope 3 emissions often
                                account for 60-80% of a company's total carbon footprint.
                            </p>
                        </div>

                        <div className="problem-card" id="problem-visibility">
                            <span className="problem-icon">🔗</span>
                            <h4>Lack of Visibility</h4>
                            <p>
                                Most MSMEs operate with siloed data and manual processes, making it nearly
                                impossible to identify waste hotspots, optimize routes, or make
                                data-driven decisions for sustainability improvements.
                            </p>
                        </div>
                    </div>
                </div>
            </section>

            {/* Features Section */}
            <section className="section" id="features">
                <div className="container">
                    <div className="section-header">
                        <div className="section-label">
                            <span>✨</span> Our Solution
                        </div>
                        <h2 className="section-title">
                            Analytics That Drive Real Impact
                        </h2>
                        <p className="section-description">
                            Upload your sales data and get instant insights into demand patterns,
                            waste risks, and emission hotspots — with actionable recommendations.
                        </p>
                    </div>

                    <div className="grid grid-4 stagger-children">
                        <div className="card" id="feature-forecast">
                            <div className="card-header">
                                <div className="card-icon green">📈</div>
                                <div>
                                    <div className="card-title">Demand Forecasting</div>
                                    <div className="card-subtitle">Predict future demand</div>
                                </div>
                            </div>
                            <p style={{ fontSize: '0.88rem' }}>
                                Exponential smoothing algorithms analyze your historical sales data to
                                predict future demand, helping you order the right quantities.
                            </p>
                        </div>

                        <div className="card" id="feature-waste">
                            <div className="card-header">
                                <div className="card-icon amber">⚠️</div>
                                <div>
                                    <div className="card-title">Waste Risk Index</div>
                                    <div className="card-subtitle">Identify waste hotspots</div>
                                </div>
                            </div>
                            <p style={{ fontSize: '0.88rem' }}>
                                Multi-factor risk scoring considers inventory levels, demand volatility,
                                supplier type, and transport distance to quantify your waste exposure.
                            </p>
                        </div>

                        <div className="card" id="feature-emissions">
                            <div className="card-header">
                                <div className="card-icon blue">🌿</div>
                                <div>
                                    <div className="card-title">Emission Estimation</div>
                                    <div className="card-subtitle">Track carbon footprint</div>
                                </div>
                            </div>
                            <p style={{ fontSize: '0.88rem' }}>
                                Estimate CO₂ emissions across transport, warehousing, processing, and
                                waste disposal segments of your supply chain.
                            </p>
                        </div>

                        <div className="card" id="feature-actions">
                            <div className="card-header">
                                <div className="card-icon teal">🎯</div>
                                <div>
                                    <div className="card-title">Smart Actions</div>
                                    <div className="card-subtitle">Prioritized roadmap</div>
                                </div>
                            </div>
                            <p style={{ fontSize: '0.88rem' }}>
                                Get tailored, prioritized recommendations based on your specific data
                                to reduce waste, cut emissions, and improve efficiency.
                            </p>
                        </div>
                    </div>
                </div>
            </section>

            {/* CTA Section */}
            <section className="cta-section" id="cta">
                <div className="container">
                    <div className="cta-box">
                        <h2>Ready to Green Your Supply Chain?</h2>
                        <p>
                            Upload your sales data and get comprehensive sustainability analytics
                            in seconds. No sign-up required, no external APIs — everything runs locally.
                        </p>
                        <button
                            className="btn btn-primary btn-lg"
                            id="cta-bottom-upload"
                            onClick={() => navigate('/input')}
                        >
                            <span className="btn-icon">🚀</span>
                            Get Started Now
                        </button>
                    </div>
                </div>
            </section>
        </>
    );
}
