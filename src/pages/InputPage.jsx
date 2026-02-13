import { useState, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import Papa from 'papaparse';

// Sample CSV data for demo
const SAMPLE_CSV = `month,sales
January,120
February,135
March,142
April,128
May,155
June,168
July,175
August,160
September,180
October,192
November,205
December,198`;

export default function InputPage({ onAnalyze }) {
    const navigate = useNavigate();
    const [csvData, setCsvData] = useState(null);
    const [fileName, setFileName] = useState('');
    const [fileSize, setFileSize] = useState('');
    const [inventoryLevel, setInventoryLevel] = useState('');
    const [transportDistance, setTransportDistance] = useState('medium');
    const [supplierType, setSupplierType] = useState('regional');
    const [isDragging, setIsDragging] = useState(false);
    const [errors, setErrors] = useState({});
    const [isLoading, setIsLoading] = useState(false);

    const parseCSV = useCallback((file) => {
        Papa.parse(file, {
            header: true,
            skipEmptyLines: true,
            complete: (results) => {
                if (results.data && results.data.length > 0) {
                    setCsvData(results.data);
                    setFileName(file.name);
                    setFileSize((file.size / 1024).toFixed(1) + ' KB');
                    setErrors(prev => ({ ...prev, csv: null }));
                } else {
                    setErrors(prev => ({ ...prev, csv: 'CSV file appears to be empty or invalid.' }));
                }
            },
            error: () => {
                setErrors(prev => ({ ...prev, csv: 'Failed to parse CSV file.' }));
            }
        });
    }, []);

    const handleFileChange = (e) => {
        const file = e.target.files[0];
        if (file) {
            if (!file.name.endsWith('.csv')) {
                setErrors(prev => ({ ...prev, csv: 'Please upload a .csv file.' }));
                return;
            }
            parseCSV(file);
        }
    };

    const handleDragOver = (e) => {
        e.preventDefault();
        setIsDragging(true);
    };

    const handleDragLeave = () => {
        setIsDragging(false);
    };

    const handleDrop = (e) => {
        e.preventDefault();
        setIsDragging(false);
        const file = e.dataTransfer.files[0];
        if (file) {
            if (!file.name.endsWith('.csv')) {
                setErrors(prev => ({ ...prev, csv: 'Please upload a .csv file.' }));
                return;
            }
            parseCSV(file);
        }
    };

    const loadSampleData = () => {
        const blob = new Blob([SAMPLE_CSV], { type: 'text/csv' });
        const file = new File([blob], 'sample_sales_data.csv', { type: 'text/csv' });
        parseCSV(file);
    };

    const handleAnalyze = () => {
        const newErrors = {};

        if (!csvData) {
            newErrors.csv = 'Please upload a CSV file with sales data.';
        }

        if (!inventoryLevel || isNaN(inventoryLevel) || Number(inventoryLevel) <= 0) {
            newErrors.inventory = 'Please enter a valid inventory level (positive number).';
        }

        if (Object.keys(newErrors).length > 0) {
            setErrors(newErrors);
            return;
        }

        setIsLoading(true);

        // Simulate processing delay for UX
        setTimeout(() => {
            onAnalyze({
                salesData: csvData,
                inventoryLevel: Number(inventoryLevel),
                transportDistance,
                supplierType
            });
            setIsLoading(false);
            navigate('/dashboard');
        }, 1500);
    };

    return (
        <>
            {isLoading && (
                <div className="spinner-overlay">
                    <div className="spinner" />
                    <div className="spinner-text">Analyzing your supply chain data...</div>
                </div>
            )}

            <div className="input-page-wrapper">
                <div className="container">
                    <div className="input-page-header animate-slide-up">
                        <div className="section-label">
                            <span>📋</span> Data Input
                        </div>
                        <h1>Configure Your Analysis</h1>
                        <p>
                            Upload your historical sales data and set supply chain parameters
                            to get comprehensive sustainability insights.
                        </p>
                    </div>

                    <div className="input-grid">
                        {/* Left Column - CSV Upload */}
                        <div className="card animate-slide-up" style={{ animationDelay: '0.1s' }}>
                            <div className="input-section-title">
                                <span className="section-num">1</span>
                                Upload Sales Data
                            </div>

                            <div
                                className={`upload-zone ${isDragging ? 'active' : ''} ${csvData ? '' : ''}`}
                                id="upload-zone"
                                onDragOver={handleDragOver}
                                onDragLeave={handleDragLeave}
                                onDrop={handleDrop}
                            >
                                <input
                                    type="file"
                                    accept=".csv"
                                    onChange={handleFileChange}
                                    id="csv-input"
                                />
                                <span className="upload-icon">📄</span>
                                <div className="upload-text">
                                    Drag & drop your CSV file here, or <strong>click to browse</strong>
                                </div>
                                <div className="upload-hint">
                                    Supports .csv files with columns like: month, sales, quantity, demand
                                </div>
                            </div>

                            {csvData && (
                                <div className="upload-success" id="upload-success">
                                    <span className="check-icon">✅</span>
                                    <span className="file-name">{fileName}</span>
                                    <span className="file-size">{fileSize} · {csvData.length} rows</span>
                                </div>
                            )}

                            {errors.csv && (
                                <p style={{ color: 'var(--danger-400)', fontSize: '0.85rem', marginTop: 'var(--space-2)' }}>
                                    {errors.csv}
                                </p>
                            )}

                            <div style={{ marginTop: 'var(--space-4)', textAlign: 'center' }}>
                                <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)', marginRight: '8px' }}>
                                    No data? Try our
                                </span>
                                <button
                                    className="sample-data-btn"
                                    onClick={loadSampleData}
                                    id="load-sample-btn"
                                >
                                    📥 Load Sample Data
                                </button>
                            </div>

                            {/* Preview table */}
                            {csvData && csvData.length > 0 && (
                                <div style={{ marginTop: 'var(--space-5)', overflowX: 'auto' }}>
                                    <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)', marginBottom: 'var(--space-2)' }}>
                                        Preview (first 5 rows):
                                    </p>
                                    <table style={{
                                        width: '100%',
                                        borderCollapse: 'collapse',
                                        fontSize: '0.8rem'
                                    }}>
                                        <thead>
                                            <tr>
                                                {Object.keys(csvData[0]).map((key) => (
                                                    <th key={key} style={{
                                                        padding: '8px 12px',
                                                        textAlign: 'left',
                                                        borderBottom: '1px solid var(--border-default)',
                                                        color: 'var(--text-accent)',
                                                        fontWeight: 600,
                                                        textTransform: 'uppercase',
                                                        letterSpacing: '0.05em',
                                                        fontSize: '0.7rem'
                                                    }}>
                                                        {key}
                                                    </th>
                                                ))}
                                            </tr>
                                        </thead>
                                        <tbody>
                                            {csvData.slice(0, 5).map((row, i) => (
                                                <tr key={i}>
                                                    {Object.values(row).map((val, j) => (
                                                        <td key={j} style={{
                                                            padding: '6px 12px',
                                                            borderBottom: '1px solid var(--border-subtle)',
                                                            color: 'var(--text-secondary)'
                                                        }}>
                                                            {val}
                                                        </td>
                                                    ))}
                                                </tr>
                                            ))}
                                        </tbody>
                                    </table>
                                </div>
                            )}
                        </div>

                        {/* Right Column - Parameters */}
                        <div className="card animate-slide-up" style={{ animationDelay: '0.2s' }}>
                            <div className="input-section-title">
                                <span className="section-num">2</span>
                                Supply Chain Parameters
                            </div>

                            <div className="form-group">
                                <label className="form-label" htmlFor="inventory-input">
                                    Current Inventory Level
                                </label>
                                <p className="form-sublabel">
                                    Total units currently in stock
                                </p>
                                <input
                                    type="number"
                                    className="form-input"
                                    id="inventory-input"
                                    placeholder="e.g., 500"
                                    value={inventoryLevel}
                                    onChange={(e) => {
                                        setInventoryLevel(e.target.value);
                                        setErrors(prev => ({ ...prev, inventory: null }));
                                    }}
                                    min="1"
                                />
                                {errors.inventory && (
                                    <p style={{ color: 'var(--danger-400)', fontSize: '0.85rem', marginTop: 'var(--space-1)' }}>
                                        {errors.inventory}
                                    </p>
                                )}
                            </div>

                            <div className="form-group">
                                <label className="form-label" htmlFor="transport-select">
                                    Transport Distance
                                </label>
                                <p className="form-sublabel">
                                    Average distance from supplier to your warehouse
                                </p>
                                <select
                                    className="form-select"
                                    id="transport-select"
                                    value={transportDistance}
                                    onChange={(e) => setTransportDistance(e.target.value)}
                                >
                                    <option value="short">Short (&lt; 100 km)</option>
                                    <option value="medium">Medium (100–500 km)</option>
                                    <option value="long">Long (&gt; 500 km)</option>
                                </select>
                            </div>

                            <div className="form-group">
                                <label className="form-label" htmlFor="supplier-select">
                                    Supplier Type
                                </label>
                                <p className="form-sublabel">
                                    Primary sourcing geography
                                </p>
                                <select
                                    className="form-select"
                                    id="supplier-select"
                                    value={supplierType}
                                    onChange={(e) => setSupplierType(e.target.value)}
                                >
                                    <option value="local">Local (same city/region)</option>
                                    <option value="regional">Regional (same country)</option>
                                    <option value="global">Global (international)</option>
                                </select>
                            </div>

                            {/* Info cards */}
                            <div style={{
                                marginTop: 'var(--space-6)',
                                padding: 'var(--space-4)',
                                background: 'rgba(16, 185, 129, 0.06)',
                                border: '1px solid var(--border-accent)',
                                borderRadius: 'var(--radius-md)'
                            }}>
                                <p style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', lineHeight: 1.6 }}>
                                    💡 <strong style={{ color: 'var(--text-primary)' }}>Tip:</strong> For best results,
                                    upload at least 6 months of sales data. The more historical data you provide,
                                    the more accurate the demand forecast will be.
                                </p>
                            </div>
                        </div>
                    </div>

                    {/* Analyze Button */}
                    <div className="analyze-section animate-slide-up" style={{ animationDelay: '0.3s' }}>
                        <button
                            className="btn btn-primary btn-lg"
                            id="analyze-btn"
                            onClick={handleAnalyze}
                            style={{ minWidth: '280px' }}
                        >
                            <span className="btn-icon">🚀</span>
                            Analyze Supply Chain
                        </button>
                        <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)', marginTop: 'var(--space-3)' }}>
                            All analysis runs locally in your browser — no data is sent to any server.
                        </p>
                    </div>
                </div>
            </div>
        </>
    );
}
