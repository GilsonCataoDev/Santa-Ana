import { BrowserRouter, Route, Routes } from 'react-router-dom';
import { LayoutCliente } from './components/LayoutCliente';
import { BuscaPage } from './pages/BuscaPage';
import { InicioPage } from './pages/InicioPage';
import { PlaceholderPage } from './pages/PlaceholderPage';
import { ProdutoPage } from './pages/ProdutoPage';

export function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route element={<LayoutCliente />}>
          <Route index element={<InicioPage />} />
          <Route path="busca" element={<BuscaPage />} />
          <Route path="produto/:id" element={<ProdutoPage />} />
          <Route
            path="sacola"
            element={
              <PlaceholderPage
                titulo="Sacola"
                descricao="Etapa futura: resumo de itens por filial, cálculo de frete por zona_entrega, upload de receita e checkout."
              />
            }
          />
          <Route
            path="pedidos"
            element={
              <PlaceholderPage
                titulo="Meus pedidos"
                descricao="Etapa futura: acompanhamento de status do pedido em tempo real e histórico."
              />
            }
          />
          <Route
            path="perfil"
            element={
              <PlaceholderPage
                titulo="Meu perfil"
                descricao="Etapa futura: autenticação do cliente, endereços salvos e consentimentos LGPD."
              />
            }
          />
        </Route>
      </Routes>
    </BrowserRouter>
  );
}
