import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { LayoutPainel } from './components/LayoutPainel';
import { EntregadoresPage } from './pages/EntregadoresPage';
import { LoginPage } from './pages/LoginPage';
import { LojaPage } from './pages/LojaPage';
import { PedidosPage } from './pages/PedidosPage';
import { ProdutosPage } from './pages/ProdutosPage';
import { ReceitasPage } from './pages/ReceitasPage';

export function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/login" element={<LoginPage />} />
        <Route element={<LayoutPainel />}>
          <Route index element={<Navigate to="/pedidos" replace />} />
          <Route path="pedidos" element={<PedidosPage />} />
          <Route path="receitas" element={<ReceitasPage />} />
          <Route path="produtos" element={<ProdutosPage />} />
          <Route path="entregadores" element={<EntregadoresPage />} />
          <Route path="loja" element={<LojaPage />} />
        </Route>
      </Routes>
    </BrowserRouter>
  );
}
