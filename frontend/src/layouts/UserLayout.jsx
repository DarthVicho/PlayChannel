import { NavLink, Outlet } from "react-router-dom";
import { useEffect, useState } from "react";
import "../css/UserLayout.css";
import "../css/Index.css";

const API_URL = "http://127.0.0.1:5000";

function UserLayout() {
  const [tema, setTema] = useState("oscuro");
  const [cargandoTema, setCargandoTema] = useState(true);
  const [contenidoActual, setContenidoActual] = useState(null);

  useEffect(() => {
    async function cargarTema() {
      try {
        const respuesta = await fetch(`${API_URL}/api/configuracion/usuario`);
        if (!respuesta.ok) throw new Error("No se pudo cargar el tema");
        const datos = await respuesta.json();
        setTema(datos.tema === "claro" ? "claro" : "oscuro");
      } catch (error) {
        console.error("Error al cargar el tema:", error);
      } finally {
        setCargandoTema(false);
      }
    }
    cargarTema();
  }, []);

  if (cargandoTema) {
    return <div className="app-layout">Cargando PlayChannel...</div>;
  }

  return (
    <div className={`app-layout tema-${tema}`}>
      <aside className="sidebar">
        <div className="sidebar-brand">
          <div className="brand-icon">▶</div>
          <div>
            <h1>Play Channel</h1>
            <span>Tu canal personal</span>
          </div>
        </div>
        <nav className="sidebar-nav">
          <NavLink to="/" end className="nav-link">
            <span>🏠</span>
            Inicio
          </NavLink>
          <NavLink to="user/mi-contenido" className="nav-link">
            <span>🎞️</span>
            Mi Contenido
          </NavLink>
          <NavLink to="user/catalogo" className="nav-link">
            <span>🗃️</span>
            Catálogo
          </NavLink>
          <NavLink to="user/configuracion" className="nav-link">
            <span>⚙️</span>
            Configuración
          </NavLink>
        </nav>
        <div className="sidebar-footer">
          <span className="status-dot"></span>
          Sistema local
        </div>
      </aside>
      <main className="main-content">
        <Outlet context={{ tema, setTema, contenidoActual, setContenidoActual }} />
      </main>
    </div>
  );
}

export default UserLayout;
