import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { LayoutPainel } from './components/LayoutPainel';
import { LoginPage } from './pages/LoginPage';
import { PedidosPage } from './pages/PedidosPage';
import { PlaceholderPage } from './pages/PlaceholderPage';

export function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/login" element={<LoginPage />} />
        <Route element={<LayoutPainel />}>
          <Route index element={<Navigate to="/pedidos" replace />} />
          <Route path="pedidos" element={<PedidosPage />} />
          <Route
            path="receitas"
            element={
              <PlaceholderPage
                titulo="Receitas"
                descricao="Etapa futura: fila exclusiva do farmacêutico da filial para validar receitas anexadas com registro em log_acesso_receita."
              />
            }
          />
          <Route
            path="produtos"
            element={
              <PlaceholderPage
                titulo="Produtos e Estoque"
                descricao="Etapa futura: gestão do estoque por filial e importação de CSV do A7Pharma via Edge Function importar-estoque."
              />
            }
          />
          <Route
            path="entregadores"
            element={
              <PlaceholderPage
                titulo="Entregadores"
                descricao="Etapa futura: atribuição de entregas, conferência de receita física na entrega e zonas de entrega."
              />
            }
          />
        </Route>
      </Routes>
    </BrowserRouter>
  );
}
