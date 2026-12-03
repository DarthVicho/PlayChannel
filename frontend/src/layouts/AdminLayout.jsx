import { useEffect, useState } from "react";
import { NavLink, Outlet } from "react-router-dom";
import '../css/AdminLayout.css';
import '../css/Admin.css';

const API_URL = "http://127.0.0.1:5000";

function AdminLayout() {
    const [tema, setTema] = useState("oscuro");
    useEffect(() => {
        const cargarTema = async () => {
            try {
                const respuesta = await fetch(`${API_URL}/api/configuracion/admin`);
                if (!respuesta.ok) return;
                const datos = await respuesta.json();
                if (datos.tema === "claro" || datos.tema === "oscuro") {
                    setTema(datos.tema);
                }
            } catch (error) {
                console.error("Error al cargar el tema administrativo:", error);
            }
        };
        cargarTema();
    }, []);

    return (
        <div className={`app-layout-admin tema-${tema}`}>
            <aside className="sidebar-admin">
                <div className="sidebar-brand-admin">
                    <div className="brand-icon-admin">▶</div>
                    <div>
                        <h1>Play Channel</h1>
                        <span>Tu canal personal</span>
                    </div>
                </div>

                <nav className="sidebar-nav">
                    <NavLink to="/admin" end className="nav-link">
                        <span>🏠</span>
                        Inicio
                    </NavLink>

                    <NavLink to="/admin/peliculas" className="nav-link">
                        <span>🎬</span>
                        Películas
                    </NavLink>

                    <NavLink to="/admin/series" className="nav-link">
                        <span>📺</span>
                        Series
                    </NavLink>

                    <NavLink to="/admin/catalogo" className="nav-link">
                        <span>🗃️</span>
                        Catálogo
                    </NavLink>

                    <NavLink to="/admin/funcionalidades" className="nav-link">
                        <span>⚙️</span>
                        Configuración
                    </NavLink>
                </nav>

                <div className="sidebar-footer">
                    <span className="status-dot"></span>
                    Sistema local
                </div>
            </aside>

            <main className="admin-main-content">
                <Outlet context={{ tema, setTema }} />
            </main>
        </div>
    );
}

export default AdminLayout;