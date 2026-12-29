import { BrowserRouter, Navigate, Routes, Route } from "react-router-dom";
import Layout from "./components/Layout";
import AuthGate from "./components/AuthGate";
import { Entrada } from "./components/PrismaInicio";
import ExpensesPage from "./components/ExpensesPage";
import TransactionsPage from "./components/TransactionsPage";
import ChartsPage from "./components/ChartsPage";
import SaldosPage from "./components/SaldosPage";
import SavingsPage from "./components/SavingsPage";
import SuggestionsPage from "./components/SuggestionsPage";
import FixedExpensesPage from "./components/FixedExpensesPage";
import CardsPage from "./components/CardsPage";
import CambiarPage from "./components/CambiarPage";
import RepasoPage from "./components/RepasoPage";
import ReinicioPage from "./components/ReinicioPage";
import ConnectPage from "./components/ConnectPage";
import ImportPage from "./components/ImportPage";
import AssistantPage from "./components/AssistantPage";
import NotificationsPage from "./components/NotificationsPage";

export default function App() {
  return (
    <>
    <AuthGate>
    <BrowserRouter>
      <Routes>
        <Route element={<Layout />}>
          <Route index element={<ExpensesPage />} />
          <Route path="asistente" element={<AssistantPage />} />
          <Route path="avisos" element={<NotificationsPage />} />
          <Route path="movimientos" element={<TransactionsPage />} />
          <Route path="importar" element={<ImportPage />} />
          <Route path="graficos" element={<ChartsPage />} />
          <Route path="gastos-fijos" element={<FixedExpensesPage />} />
          <Route path="tarjetas" element={<CardsPage />} />
          <Route path="saldos" element={<SaldosPage />} />
          <Route path="cambiar" element={<CambiarPage />} />
          <Route path="repaso" element={<RepasoPage />} />
          <Route path="reinicio" element={<ReinicioPage />} />
          <Route path="conectar" element={<ConnectPage />} />
          <Route path="conectar-uala" element={<ConnectPage />} />
          <Route path="ahorro" element={<SavingsPage />} />
          <Route path="sugerencias" element={<SuggestionsPage />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Route>
      </Routes>
    </BrowserRouter>
    </AuthGate>
    <Entrada />
    </>
  );
}
