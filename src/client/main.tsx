import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter, Navigate, Route, Routes } from "react-router";
import "./estilos.css";
import { ProveedorSesion, Protegida } from "./sesion";
import { Avisos } from "./componentes";
import Bienvenida from "./paginas/Bienvenida";
import Carta from "./paginas/Carta";
import MisVisitas from "./paginas/MisVisitas";
import Perfil from "./paginas/Perfil";
import AccesoPersonal from "./paginas/AccesoPersonal";
import Mozo from "./paginas/Mozo";
import Atencion from "./paginas/Atencion";
import Cocina from "./paginas/Cocina";
import Admin from "./paginas/Admin";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <BrowserRouter>
      <ProveedorSesion>
        <Avisos />
        <Routes>
          <Route path="/" element={<Bienvenida />} />
          <Route path="/carta" element={<Carta />} />
          <Route path="/visitas" element={<Protegida roles={["cliente"]}><MisVisitas /></Protegida>} />
          <Route path="/perfil" element={<Protegida roles={["cliente"]}><Perfil /></Protegida>} />
          <Route path="/personal" element={<AccesoPersonal />} />
          <Route path="/mozo" element={<Protegida roles={["mozo", "admin"]}><Mozo /></Protegida>} />
          <Route path="/mozo/atencion/:id" element={<Protegida roles={["mozo", "admin"]}><Atencion /></Protegida>} />
          <Route path="/cocina" element={<Protegida roles={["cocinero", "admin"]}><Cocina /></Protegida>} />
          <Route path="/admin" element={<Protegida roles={["admin"]}><Admin /></Protegida>} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </ProveedorSesion>
    </BrowserRouter>
  </StrictMode>,
);
