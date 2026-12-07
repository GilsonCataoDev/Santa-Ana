import { BrowserRouter, Route, Routes } from 'react-router-dom';
import { LayoutCliente } from './components/LayoutCliente';
import { BuscaPage } from './pages/BuscaPage';
import { InicioPage } from './pages/InicioPage';
import { PedidosPage } from './pages/PedidosPage';
import { PerfilPage } from './pages/PerfilPage';
import { ProdutoPage } from './pages/ProdutoPage';
import { SacolaPage } from './pages/SacolaPage';

export function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route element={<LayoutCliente />}>
          <Route index element={<InicioPage />} />
          <Route path="busca" element={<BuscaPage />} />
          <Route path="produto/:id" element={<ProdutoPage />} />
          <Route path="sacola" element={<SacolaPage />} />
          <Route path="pedidos" element={<PedidosPage />} />
          <Route path="perfil" element={<PerfilPage />} />
        </Route>
      </Routes>
    </BrowserRouter>
  );
}
