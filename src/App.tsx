import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import AppShell from './components/layout/AppShell';
import OverviewPage from './pages/Overview/OverviewPage';
import FinancialStatementsPage from './pages/FinancialStatements/FinancialStatementsPage';
import BankingAnalysisPage from './pages/BankingAnalysis/BankingAnalysisPage';
import CreditRiskPage from './pages/CreditRisk/CreditRiskPage';
import CapitalPage from './pages/Capital/CapitalPage';
import ForecastPage from './pages/Forecast/ForecastPage';
import ValuationPage from './pages/Valuation/ValuationPage';
import DcfPage from './pages/Dcf/DcfPage';
import ScenariosPage from './pages/Scenarios/ScenariosPage';
import PeersPage from './pages/Peers/PeersPage';
import ResearchPage from './pages/Research/ResearchPage';
import SourcesPage from './pages/Sources/SourcesPage';
import SettingsPage from './pages/Settings/SettingsPage';
import { DISCLAIMER } from './types';

function NotFound() {
  return (
    <div className="p-8">
      <div className="num text-terminal-orange text-sm mb-2">404 — COMMAND NOT RECOGNISED</div>
      <p className="text-terminal-muted text-sm mb-4">The requested page does not exist.</p>
      <p className="text-terminal-dim text-xs max-w-xl">{DISCLAIMER}</p>
      <a className="btn mt-4 inline-flex" href="/">
        Return to overview
      </a>
    </div>
  );
}

export default function App() {
  return (
    <BrowserRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
      <Routes>
        <Route element={<AppShell />}>
          <Route path="/" element={<OverviewPage />} />
          <Route path="/statements" element={<FinancialStatementsPage />} />
          <Route path="/banking" element={<BankingAnalysisPage />} />
          <Route path="/credit" element={<CreditRiskPage />} />
          <Route path="/capital" element={<CapitalPage />} />
          <Route path="/forecast" element={<ForecastPage />} />
          <Route path="/valuation" element={<ValuationPage />} />
          <Route path="/dcf" element={<DcfPage />} />
          <Route path="/scenarios" element={<ScenariosPage />} />
          <Route path="/peers" element={<PeersPage />} />
          <Route path="/research" element={<ResearchPage />} />
          <Route path="/sources" element={<SourcesPage />} />
          <Route path="/settings" element={<SettingsPage />} />
          <Route path="/overview" element={<Navigate to="/" replace />} />
          <Route path="*" element={<NotFound />} />
        </Route>
      </Routes>
    </BrowserRouter>
  );
}
