import { useState } from 'react';
import { Routes, Route } from 'react-router-dom';
import Navbar from './components/Navbar';
import Footer from './components/Footer';
import LandingPage from './pages/LandingPage';
import InputPage from './pages/InputPage';
import DashboardPage from './pages/DashboardPage';

export default function App() {
  const [analysisData, setAnalysisData] = useState(null);

  const handleAnalyze = (data) => {
    setAnalysisData(data);
  };

  return (
    <>
      <Navbar />
      <main style={{ flex: 1 }}>
        <Routes>
          <Route path="/" element={<LandingPage />} />
          <Route path="/input" element={<InputPage onAnalyze={handleAnalyze} />} />
          <Route path="/dashboard" element={<DashboardPage analysisData={analysisData} />} />
        </Routes>
      </main>
      <Footer />
    </>
  );
}
