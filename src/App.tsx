import { lazy } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import AppShell from './components/layout/AppShell';
import ErrorBoundary from './components/ui/ErrorBoundary';
import { DISCLAIMER } from './types';

const OverviewPage = lazy(() => import('./pages/Overview/OverviewPage'));
const FinancialStatementsPage = lazy(() => import('./pages/FinancialStatements/FinancialStatementsPage'));
const BankingAnalysisPage = lazy(() => import('./pages/BankingAnalysis/BankingAnalysisPage'));
const CreditRiskPage = lazy(() => import('./pages/CreditRisk/CreditRiskPage'));
const CapitalPage = lazy(() => import('./pages/Capital/CapitalPage'));
const ForecastPage = lazy(() => import('./pages/Forecast/ForecastPage'));
const ValuationPage = lazy(() => import('./pages/Valuation/ValuationPage'));
const DcfPage = lazy(() => import('./pages/Dcf/DcfPage'));
const ScenariosPage = lazy(() => import('./pages/Scenarios/ScenariosPage'));
const PeersPage = lazy(() => import('./pages/Peers/PeersPage'));
const ResearchPage = lazy(() => import('./pages/Research/ResearchPage'));
const SourcesPage = lazy(() => import('./pages/Sources/SourcesPage'));
const SettingsPage = lazy(() => import('./pages/Settings/SettingsPage'));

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
      <ErrorBoundary>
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
      </ErrorBoundary>
    </BrowserRouter>
  );
}
