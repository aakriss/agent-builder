import { useEffect } from 'react';
import { BrowserRouter, Routes, Route } from 'react-router-dom';
import { DashboardPage } from './pages/DashboardPage';
import { BuilderPage } from './pages/BuilderPage';
import { LoginPage } from './pages/LoginPage';
import { RegisterPage } from './pages/RegisterPage';
import { OrchestratorPage } from './pages/OrchestratorPage';
import { AgentsPage } from './pages/AgentsPage';
import { useAuthStore } from './stores/authStore';
import { ToastContainer } from './components/UI/Toast';

function App() {
  const { loadFromStorage } = useAuthStore();

  useEffect(() => {
    loadFromStorage();
  }, [loadFromStorage]);

  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<DashboardPage />} />
        <Route path="/builder/:id" element={<BuilderPage />} />
        <Route path="/builder" element={<BuilderPage />} />
        <Route path="/orchestrator" element={<OrchestratorPage />} />
        <Route path="/agents" element={<AgentsPage />} />
        <Route path="/login" element={<LoginPage />} />
        <Route path="/register" element={<RegisterPage />} />
      </Routes>
      <ToastContainer />
    </BrowserRouter>
  );
}

export default App;
