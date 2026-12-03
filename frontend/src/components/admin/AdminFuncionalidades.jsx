import { useEffect, useState } from "react";
import { useOutletContext } from "react-router-dom";

const API_URL = "http://127.0.0.1:5000";

function AdminFuncionalidades() {
    const contexto = useOutletContext() || {};
    const setTema = contexto.setTema;
    const [configuracion, setConfiguracion] = useState({
        catalogo_peliculas_activo: "1",
        catalogo_series_activo: "1",
        tema: "oscuro"
    });
    const [cargando, setCargando] = useState(true);
    const [guardando, setGuardando] = useState(false);
    const [eliminando, setEliminando] = useState(false);
    const [mensaje, setMensaje] = useState("");
    const [tipoMensaje, setTipoMensaje] = useState("");

    useEffect(() => {
        cargarConfiguracion();
    }, []);

    const cargarConfiguracion = async () => {
        try {
            const respuesta = await fetch(`${API_URL}/api/configuracion/admin`);
            if (!respuesta.ok) throw new Error("No se pudo cargar la configuración.");
            const datos = await respuesta.json();
            setConfiguracion(prev => ({ ...prev, ...datos }));
            if (setTema && datos.tema) setTema(datos.tema);
        } catch (error) {
            mostrarMensaje(error.message, "error");
        } finally {
            setCargando(false);
        }
    };

    const mostrarMensaje = (texto, tipo) => {
        setMensaje(texto);
        setTipoMensaje(tipo);
    };

    const actualizarConfiguracion = async (clave, valor) => {
        setGuardando(true);
        setMensaje("");
        try {
            const respuesta = await fetch(`${API_URL}/api/configuracion/admin`, {
                method: "PUT",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ clave, valor })
            });
            const datos = await respuesta.json();
            if (!respuesta.ok) throw new Error(datos.mensaje || "No se pudo guardar la configuración.");
            setConfiguracion(prev => ({ ...prev, [clave]: valor }));
            if (clave === "tema" && setTema) setTema(valor);
            mostrarMensaje("Configuración actualizada correctamente.", "success");
        } catch (error) {
            mostrarMensaje(error.message, "error");
        } finally {
            setGuardando(false);
        }
    };

    const obtenerListado = async (tipo) => {
        const ruta = tipo === "pelicula" ? "/api/admin/peliculas" : "/api/admin/series";
        const respuesta = await fetch(`${API_URL}${ruta}`);
        if (!respuesta.ok) throw new Error(`No se pudo obtener el listado de ${tipo === "pelicula" ? "películas" : "series"}.`);
        return respuesta.json();
    };

    const eliminarListado = async (tipo, elementos) => {
        let eliminados = 0;
        let errores = 0;
        for (const elemento of elementos) {
            const id = tipo === "pelicula" ? elemento.contenido_id : elemento.id;
            try {
                const respuesta = await fetch(`${API_URL}/api/admin/${tipo === "pelicula" ? "peliculas" : "series"}/${id}`, {
                    method: "DELETE"
                });
                if (respuesta.ok) {
                    eliminados++;
                } else {
                    errores++;
                }
            } catch {
                errores++;
            }
        }
        return { eliminados, errores };
    };

    const eliminarCategoria = async (tipo) => {
        if (eliminando) return;
        setEliminando(true);
        setMensaje("");
        try {
            const elementos = await obtenerListado(tipo);
            const nombre = tipo === "pelicula" ? "películas" : "series";
            if (elementos.length === 0) {
                mostrarMensaje(`No hay ${nombre} en el catálogo para eliminar.`, "error");
                return;
            }
            const confirmado = window.confirm(
                `¿Estás seguro de eliminar definitivamente las ${nombre} del catálogo? También se quitarán de Mi contenido de todos los usuarios y se eliminarán sus archivos y progreso. Esta acción no se puede deshacer.`
            );
            if (!confirmado) return;
            const resultado = await eliminarListado(tipo, elementos);
            if (resultado.errores === 0) {
                mostrarMensaje(`Se eliminaron ${resultado.eliminados} ${nombre} correctamente.`, "success");
            } else {
                mostrarMensaje(`Se eliminaron ${resultado.eliminados} ${nombre}, pero ${resultado.errores} no pudieron eliminarse. Revisa el catálogo.`, "error");
            }
        } catch (error) {
            mostrarMensaje(error.message, "error");
        } finally {
            setEliminando(false);
        }
    };

    const eliminarTodoCatalogo = async () => {
        if (eliminando) return;
        setEliminando(true);
        setMensaje("");
        try {
            const [peliculas, series] = await Promise.all([
                obtenerListado("pelicula"),
                obtenerListado("serie")
            ]);
            if (peliculas.length === 0 && series.length === 0) {
                mostrarMensaje("El catálogo ya está vacío.", "error");
                return;
            }
            const confirmado = window.confirm(
                `¿Estás seguro de eliminar todo el catálogo? Se eliminarán ${peliculas.length} películas y ${series.length} series. También se quitarán de Mi contenido de todos los usuarios y se eliminarán sus archivos y progreso. Esta acción no se puede deshacer.`
            );
            if (!confirmado) return;
            const resultadoPeliculas = await eliminarListado("pelicula", peliculas);
            const resultadoSeries = await eliminarListado("serie", series);
            const eliminados = resultadoPeliculas.eliminados + resultadoSeries.eliminados;
            const errores = resultadoPeliculas.errores + resultadoSeries.errores;
            if (errores === 0) {
                mostrarMensaje(`Se eliminaron correctamente los ${eliminados} contenidos del catálogo.`, "success");
            } else {
                mostrarMensaje(`Se eliminaron ${eliminados} contenidos, pero ${errores} no pudieron eliminarse. Revisa el catálogo.`, "error");
            }
        } catch (error) {
            mostrarMensaje(error.message, "error");
        } finally {
            setEliminando(false);
        }
    };

    if (cargando) {
        return <div className="admin-page">Cargando configuración...</div>;
    }
    return (
        <div className="admin-page">
            <header className="admin-header">
                <div>
                    <span className="admin-subtitle">PLAYCHANNEL / CONFIGURACIONES</span>
                    <h1>Configuraciones Generales</h1>
                    <p>Administra la disponibilidad y el comportamiento del catálogo.</p>
                </div>
                <div className="admin-header-icon">⚙</div>
            </header>

            {mensaje && (
                <div className={`admin-message ${tipoMensaje}`}>
                    {mensaje}
                </div>
            )}

            <section className="admin-section">
                <h2>Apariencia del administrador</h2>
                <p className="admin-description">
                    Selecciona el tema visual del panel administrativo. Esta configuración es independiente de la apariencia de los usuarios.
                </p>
                <div className="admin-tema-selector">
                    <button className={`admin-tema-option ${configuracion.tema === "oscuro" ? "seleccionado" : ""}`} 
                        disabled={guardando || eliminando} onClick={() => actualizarConfiguracion("tema", "oscuro")}>
                        🌑 Tema oscuro
                    </button>
                    <button className={`admin-tema-option ${configuracion.tema === "claro" ? "seleccionado" : ""}`}
                        disabled={guardando || eliminando} onClick={() => actualizarConfiguracion("tema", "claro")}>
                        ☀️ Tema claro
                    </button>
                </div>
            </section>

            <section className="admin-section">
                <h2>Disponibilidad del catálogo</h2>
                <p className="admin-description">
                    Controla qué categorías del catálogo preestablecido estarán disponibles para los usuarios.
                    Desactivarlas no elimina los contenidos que los usuarios ya tienen en Mi contenido.
                </p>

                <div className="admin-funcionalidades-grid">
                    <div className="admin-funcionalidad-card">
                        <div className="admin-funcionalidad-icon">🎬</div>
                        <div className="admin-funcionalidad-info">
                            <h3>Películas</h3>
                            <p>
                                Controla la visibilidad de las películas del catálogo preestablecido.
                            </p>
                            <span className={`admin-funcionalidad-estado ${configuracion.catalogo_peliculas_activo === "1" ? "activo" : "inactivo"}`}>
                                {configuracion.catalogo_peliculas_activo === "1" ? "Activadas" : "Desactivadas"}
                            </span>
                        </div>
                        <button
                            className={`admin-toggle-button ${configuracion.catalogo_peliculas_activo === "1" ? "encendido" : ""}`}
                            disabled={guardando || eliminando} onClick={() => actualizarConfiguracion(
                                "catalogo_peliculas_activo", configuracion.catalogo_peliculas_activo === "1" ? "0" : "1")}>
                            {configuracion.catalogo_peliculas_activo === "1" ? "Desactivar" : "Activar"}
                        </button>
                    </div>

                    <div className="admin-funcionalidad-card">
                        <div className="admin-funcionalidad-icon">📺</div>
                        <div className="admin-funcionalidad-info">
                            <h3>Series</h3>
                            <p>
                                Controla la visibilidad de las series del catálogo preestablecido.
                            </p>
                            <span className={`admin-funcionalidad-estado ${configuracion.catalogo_series_activo === "1" ? "activo" : "inactivo"}`}>
                                {configuracion.catalogo_series_activo === "1" ? "Activadas" : "Desactivadas"}
                            </span>
                        </div>
                        <button
                            className={`admin-toggle-button ${configuracion.catalogo_series_activo === "1" ? "encendido" : ""}`}
                            disabled={guardando || eliminando} onClick={() => actualizarConfiguracion(
                                "catalogo_series_activo", configuracion.catalogo_series_activo === "1" ? "0" : "1")}>
                            {configuracion.catalogo_series_activo === "1" ? "Desactivar" : "Activar"}
                        </button>
                    </div>
                </div>
            </section>
            <section className="admin-section">
                <h2>Administración del catálogo</h2>
                <p className="admin-description">
                    Estas opciones eliminan definitivamente contenidos del catálogo y de las bibliotecas personales de los usuarios.
                </p>
                <div className="admin-funcionalidades-grid admin-eliminacion-grid">
                    <div className="admin-funcionalidad-card admin-funcionalidad-peligro">
                        <div className="admin-funcionalidad-icon">🎬</div>
                        <div className="admin-funcionalidad-info">
                            <h3>Eliminar películas</h3>
                            <p>Elimina todas las películas del catálogo, incluyendo sus referencias, archivos y progreso.</p>
                        </div>
                        <button className="admin-delete-button" disabled={eliminando || guardando} onClick={() => eliminarCategoria("pelicula")}>
                            {eliminando ? "Procesando..." : "Eliminar películas"}
                        </button>
                    </div>
                    <div className="admin-funcionalidad-card admin-funcionalidad-peligro">
                        <div className="admin-funcionalidad-icon">📺</div>
                        <div className="admin-funcionalidad-info">
                            <h3>Eliminar series</h3>
                            <p>Elimina todas las series, sus temporadas, episodios, archivos y progreso.</p>
                        </div>
                        <button className="admin-delete-button" disabled={eliminando || guardando} onClick={() => eliminarCategoria("serie")}>
                            {eliminando ? "Procesando..." : "Eliminar series"}
                        </button>
                    </div>
                    <div className="admin-funcionalidad-card admin-funcionalidad-peligro admin-funcionalidad-todo">
                        <div className="admin-funcionalidad-icon">🗑️</div>
                        <div className="admin-funcionalidad-info">
                            <h3>Eliminar todo el catálogo</h3>
                            <p>Elimina todas las películas y series del catálogo preestablecido y de las bibliotecas de los usuarios.</p>
                        </div>
                        <button className="admin-delete-button admin-delete-all-button" disabled={eliminando || guardando} onClick={eliminarTodoCatalogo}>
                            {eliminando ? "Procesando..." : "Eliminar todo"}
                        </button>
                    </div>
                </div>
            </section>
        </div>
    );
}

export default AdminFuncionalidades;