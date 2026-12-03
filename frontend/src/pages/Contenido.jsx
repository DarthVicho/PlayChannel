import { useCallback, useEffect, useState } from "react";
import AgregarPelicula from "../components/user/AgregarPelicula";
import AgregarSerie from "../components/user/AgregarSerie";
import "../css/Contenido.css";
import "../css/Sagas.css";

const API_URL = "http://127.0.0.1:5000";

// Muestra y administra el contenido que el usuario tiene en su biblioteca.
function Contenido() {
  const [peliculas, setPeliculas] = useState([]);
  const [series, setSeries] = useState([]);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState("");
  const [mensaje, setMensaje] = useState("");
  const [mostrarFormularioPelicula, setMostrarFormularioPelicula] = useState(false);
  const [mostrarFormularioSerie, setMostrarFormularioSerie] = useState(false);
  const [mostrarBorrar, setMostrarBorrar] = useState(false);
  const [peliculaSeleccionada, setPeliculaSeleccionada] = useState("");
  const [serieSeleccionada, setSerieSeleccionada] = useState("");
  const [eliminando, setEliminando] = useState(false);

  // Estados para las sagas personalizadas.
  const [sagas, setSagas] = useState([]);
  const [sagaSeleccionada, setSagaSeleccionada] = useState("");
  const [peliculasSaga, setPeliculasSaga] = useState([]);
  const [mostrarFormularioSaga, setMostrarFormularioSaga] = useState(false);
  const [nombreSaga, setNombreSaga] = useState("");
  const [descripcionSaga, setDescripcionSaga] = useState("");
  const [peliculaParaSaga, setPeliculaParaSaga] = useState("");
  const [cargandoSagas, setCargandoSagas] = useState(false);
  const [guardandoSaga, setGuardandoSaga] = useState(false);
  const [editandoSaga, setEditandoSaga] = useState(false);
  const [guardandoOrden, setGuardandoOrden] = useState(false);

  // Carga el contenido que pertenece a Mi contenido.
  const cargarContenido = useCallback(async () => {
    try {
      setCargando(true);
      setError("");
      const respuesta = await fetch(`${API_URL}/api/mi-contenido`);
      if (!respuesta.ok) {
        throw new Error("No se pudo cargar Mi contenido.");
      }
      const datos = await respuesta.json();
      setPeliculas(datos.filter((item) => item.tipo_contenido === "pelicula"));
      setSeries(datos.filter((item) => item.tipo_contenido === "serie"));
    } catch (err) {
      setError(err.message || "No se pudo conectar con Flask.");
    } finally {
      setCargando(false);
    }
  }, []);

  // Carga las sagas del usuario.
  const cargarSagas = useCallback(async () => {
    try {
      setCargandoSagas(true);
      const respuesta = await fetch(`${API_URL}/api/sagas`);
      const datos = await respuesta.json();
      if (!respuesta.ok) {
        throw new Error(datos.mensaje || "No se pudieron cargar las sagas.");
      }
      const lista = Array.isArray(datos) ? datos : (datos.sagas || datos.datos || []);
      setSagas(lista);
    } catch (err) {
      setError(err.message || "No se pudieron cargar las sagas.");
    } finally {
      setCargandoSagas(false);
    }
  }, []);

  // Carga las películas de una saga.
  async function cargarPeliculasSaga(sagaId) {
    if (!sagaId) {
      setPeliculasSaga([]);
      return;
    }
    try {
      const respuesta = await fetch(`${API_URL}/api/sagas/${sagaId}/peliculas`);
      const datos = await respuesta.json();
      if (!respuesta.ok) {
        throw new Error(datos.mensaje || "No se pudieron cargar las películas de la saga.");
      }
      const lista = Array.isArray(datos) ? datos : (datos.peliculas || datos.datos || []);
      setPeliculasSaga(lista.sort((a, b) => Number(a.orden || 0) - Number(b.orden || 0)));
    } catch (err) {
      setError(err.message || "No se pudieron cargar las películas de la saga.");
    }
  }

  useEffect(() => {
    cargarContenido();
    cargarSagas();
  }, [cargarContenido, cargarSagas]);

  // Crea una saga.
  async function guardarSaga(e) {
    e.preventDefault();
    if (!nombreSaga.trim()) {
      setError("Escribe un nombre para la saga.");
      return;
    }
    try {
      setGuardandoSaga(true);
      setError("");
      const respuesta = await fetch(`${API_URL}/api/sagas`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          nombre: nombreSaga.trim(),
          descripcion: descripcionSaga.trim() || null
        })
      });
      const datos = await respuesta.json();
      if (!respuesta.ok) {
        throw new Error(datos.mensaje || "No se pudo crear la saga.");
      }
      const sagaNueva = datos.saga || datos.datos || datos;
      await cargarSagas();
      if (sagaNueva.id) {
        setSagaSeleccionada(String(sagaNueva.id));
        await cargarPeliculasSaga(sagaNueva.id);
      }
      setNombreSaga("");
      setDescripcionSaga("");
      setMostrarFormularioSaga(false);
      setMensaje(datos.mensaje || "Saga creada correctamente.");
    } catch (err) {
      setError(err.message || "No se pudo crear la saga.");
    } finally {
      setGuardandoSaga(false);
    }
  }

  // Edita una saga.
  async function guardarEdicionSaga() {
    if (!sagaSeleccionada || !nombreSaga.trim()) {
      setError("Escribe un nombre para la saga.");
      return;
    }
    try {
      setGuardandoSaga(true);
      setError("");
      const respuesta = await fetch(`${API_URL}/api/sagas/${sagaSeleccionada}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          nombre: nombreSaga.trim(),
          descripcion: descripcionSaga.trim() || null
        })
      });
      const datos = await respuesta.json();
      if (!respuesta.ok) {
        throw new Error(datos.mensaje || "No se pudo actualizar la saga.");
      }
      await cargarSagas();
      setEditandoSaga(false);
      setMensaje(datos.mensaje || "Saga actualizada correctamente.");
    } catch (err) {
      setError(err.message || "No se pudo actualizar la saga.");
    } finally {
      setGuardandoSaga(false);
    }
  }

  // Elimina una saga, pero conserva las películas originales.
  async function eliminarSaga() {
    const saga = sagas.find((item) => String(item.id) === String(sagaSeleccionada));
    if (!saga || !window.confirm(`¿Quieres eliminar la saga "${saga.nombre}"? Las películas originales se conservarán.`)) return;
    try {
      const respuesta = await fetch(`${API_URL}/api/sagas/${sagaSeleccionada}`, {
        method: "DELETE"
      });
      const datos = await respuesta.json();
      if (!respuesta.ok) {
        throw new Error(datos.mensaje || "No se pudo eliminar la saga.");
      }
      setSagaSeleccionada("");
      setPeliculasSaga([]);
      setEditandoSaga(false);
      await cargarSagas();
      setMensaje(datos.mensaje || "Saga eliminada. Las películas originales se conservaron.");
    } catch (err) {
      setError(err.message || "No se pudo eliminar la saga.");
    }
  }

  // Agrega a la saga una película que ya está en Mi contenido.
  async function agregarPeliculaSaga() {
    if (!sagaSeleccionada || !peliculaParaSaga) return;
    try {
      setError("");
      const respuesta = await fetch(`${API_URL}/api/sagas/${sagaSeleccionada}/peliculas`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ pelicula_id: Number(peliculaParaSaga) })
      });
      const datos = await respuesta.json();
      if (!respuesta.ok) {
        throw new Error(datos.mensaje || "No se pudo agregar la película a la saga.");
      }
      setPeliculaParaSaga("");
      await cargarPeliculasSaga(sagaSeleccionada);
      await cargarSagas();
      setMensaje(datos.mensaje || "Película agregada a la saga.");
    } catch (err) {
      setError(err.message || "No se pudo agregar la película.");
    }
  }

  // Quita una película de la saga, sin eliminarla de Mi contenido.
  async function quitarPeliculaSaga(peliculaId) {
    if (!window.confirm("¿Quieres quitar esta película de la saga? No se eliminará de Mi contenido.")) return;
    try {
      const respuesta = await fetch(`${API_URL}/api/sagas/${sagaSeleccionada}/peliculas/${peliculaId}`, {
        method: "DELETE"
      });
      const datos = await respuesta.json();
      if (!respuesta.ok) {
        throw new Error(datos.mensaje || "No se pudo quitar la película de la saga.");
      }
      await cargarPeliculasSaga(sagaSeleccionada);
      await cargarSagas();
      setMensaje(datos.mensaje || "Película quitada de la saga.");
    } catch (err) {
      setError(err.message || "No se pudo quitar la película.");
    }
  }

  // Cambia el orden cronológico y lo guarda en MySQL.
  async function moverPeliculaSaga(indice, direccion) {
    const nuevoIndice = indice + direccion;
    if (nuevoIndice < 0 || nuevoIndice >= peliculasSaga.length || guardandoOrden) return;

    const listaOrdenada = [...peliculasSaga];
    [listaOrdenada[indice], listaOrdenada[nuevoIndice]] = [
      listaOrdenada[nuevoIndice],
      listaOrdenada[indice]
    ];

    const listaConOrden = listaOrdenada.map((pelicula, posicion) => ({
      ...pelicula,
      orden: posicion + 1
    }));

    setPeliculasSaga(listaConOrden);
    setGuardandoOrden(true);
    setError("");

    try {
      for (let posicion = 0; posicion < listaConOrden.length; posicion++) {
        const pelicula = listaConOrden[posicion];
        const peliculaId = pelicula.pelicula_id ?? pelicula.id;
        const respuesta = await fetch(
          `${API_URL}/api/sagas/${sagaSeleccionada}/peliculas/${peliculaId}/orden`,
          {
            method: "PUT",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ orden: posicion + 1 })
          }
        );
        const datos = await respuesta.json();
        if (!respuesta.ok) {
          throw new Error(datos.mensaje || "No se pudo guardar el orden cronológico.");
        }
      }
      setMensaje("Orden cronológico actualizado.");
    } catch (err) {
      setError(err.message || "No se pudo guardar el orden cronológico.");
      await cargarPeliculasSaga(sagaSeleccionada);
    } finally {
      setGuardandoOrden(false);
    }
  }

  // Prepara la edición de una saga.
  function prepararEdicionSaga() {
    const saga = sagas.find((item) => String(item.id) === String(sagaSeleccionada));
    if (!saga) return;
    setNombreSaga(saga.nombre || "");
    setDescripcionSaga(saga.descripcion || "");
    setEditandoSaga(true);
    setMostrarFormularioSaga(false);
  }

  // Cierra los formularios y el panel de eliminación.
  function cerrarPaneles() {
    setMostrarFormularioPelicula(false);
    setMostrarFormularioSerie(false);
    setMostrarBorrar(false);
    setError("");
    setMensaje("");
  }

  // Quita una película de Mi contenido sin eliminar su registro original.
  async function borrarPelicula() {
    if (!peliculaSeleccionada) {
      setError("Selecciona una película para eliminar.");
      return;
    }
    const pelicula = peliculas.find(
      (item) => String(item.contenido_id) === String(peliculaSeleccionada)
    );
    if (!pelicula) {
      setError("No se encontró la película seleccionada.");
      return;
    }
    const confirmar = window.confirm(
      `¿Quieres quitar "${pelicula.titulo}" de Mi contenido? El archivo original se conservará.`
    );
    if (!confirmar) return;
    try {
      setEliminando(true);
      setError("");
      setMensaje("");
      const respuesta = await fetch(
        `${API_URL}/api/mi-contenido/pelicula/${pelicula.contenido_id}`,
        { method: "DELETE" }
      );
      const datos = await respuesta.json();
      if (!respuesta.ok) {
        throw new Error(datos.mensaje || "No se pudo quitar la película de Mi contenido.");
      }
      setMensaje(datos.mensaje || "Película quitada de Mi contenido.");
      setPeliculaSeleccionada("");
      setMostrarBorrar(false);
      await cargarContenido();
    } catch (err) {
      setError(err.message || "No se pudo conectar con Flask.");
    } finally {
      setEliminando(false);
    }
  }

  // Quita una serie de Mi contenido sin eliminar su registro original.
  async function borrarSerie() {
    if (!serieSeleccionada) {
      setError("Selecciona una serie para eliminar.");
      return;
    }
    const serie = series.find(
      (item) => String(item.contenido_id) === String(serieSeleccionada)
    );
    if (!serie) {
      setError("No se encontró la serie seleccionada.");
      return;
    }
    const confirmar = window.confirm(
      `¿Quieres quitar "${serie.titulo}" de Mi contenido? La serie y sus episodios se conservarán.`
    );
    if (!confirmar) return;
    try {
      setEliminando(true);
      setError("");
      setMensaje("");
      const respuesta = await fetch(
        `${API_URL}/api/mi-contenido/serie/${serie.contenido_id}`,
        { method: "DELETE" }
      );
      const datos = await respuesta.json();
      if (!respuesta.ok) {
        throw new Error(datos.mensaje || "No se pudo quitar la serie de Mi contenido.");
      }
      setMensaje(datos.mensaje || "Serie quitada de Mi contenido.");
      setSerieSeleccionada("");
      setMostrarBorrar(false);
      await cargarContenido();
    } catch (err) {
      setError(err.message || "No se pudo conectar con Flask.");
    } finally {
      setEliminando(false);
    }
  }

  return (
    <section className="contenido-page">
      <header className="page-header">
        <div>
          <span className="section-label">TU BIBLIOTECA MULTIMEDIA</span>
          <h1>Contenido</h1>
          <p>Administra las películas y series de tu canal.</p>
        </div>

        <div className="contenido-acciones">
          <button type="button" className="boton-agregar" onClick={() => {cerrarPaneles(); setMostrarFormularioPelicula(true); }}>
            + Agregar Película
          </button>

          <button type="button" className="boton-agregar" onClick={() => {cerrarPaneles(); setMostrarFormularioSerie(true); }}>
            + Agregar Serie
          </button>

          <button type="button" className="boton-borrar" onClick={() => {cerrarPaneles(); setMostrarBorrar(true); }}>
            − Quitar Contenido
          </button>
        </div>
      </header>

      {/* Administración de sagas */}
      <section className="sagas-panel">
        <div className="sagas-encabezado">
          <div>
            <h2>Mis sagas</h2>
            <p>Organiza cronológicamente las películas que ya tienes en Mi contenido.</p>
          </div>
          <button type="button" className="boton-agregar"
            onClick={() => {setMostrarFormularioSaga((valor) => !valor); setEditandoSaga(false); setNombreSaga(""); setDescripcionSaga(""); }}>
            {mostrarFormularioSaga ? "Cancelar" : "+ Crear saga"}
          </button>
        </div>

        {mostrarFormularioSaga && (
          <form className="sagas-formulario" onSubmit={guardarSaga}>
            <label htmlFor="nombre-saga">Nombre de la saga</label>
            <input id="nombre-saga" value={nombreSaga} onChange={(e) => setNombreSaga(e.target.value)} placeholder="Ej.: Universo de películas" maxLength={120} required/>
            <label htmlFor="descripcion-saga">Descripción </label>
            <textarea id="descripcion-saga" value={descripcionSaga} onChange={(e) => setDescripcionSaga(e.target.value)} placeholder="Describe brevemente esta saga" rows={2}/>
            <button type="submit" className="boton-agregar" disabled={guardandoSaga}>
              {guardandoSaga ? "Guardando..." : "Guardar saga"}
            </button>
          </form>
        )}

        {editandoSaga && (
          <form className="sagas-formulario" onSubmit={(e) => {e.preventDefault(); guardarEdicionSaga(); }}>
            <h3>Editar saga</h3>
            <label htmlFor="editar-nombre-saga">Nombre</label>
            <input id="editar-nombre-saga" value={nombreSaga} onChange={(e) => setNombreSaga(e.target.value)} maxLength={120} required/>
            <label htmlFor="editar-descripcion-saga">Descripción</label>
            <textarea id="editar-descripcion-saga" value={descripcionSaga} onChange={(e) => setDescripcionSaga(e.target.value)} rows={2}/>
            <div className="sagas-botones">
              <button type="submit" className="boton-agregar" disabled={guardandoSaga}>
                {guardandoSaga ? "Guardando..." : "Guardar cambios"}
              </button>
              <button type="button" onClick={() => setEditandoSaga(false)}>
                Cancelar
              </button>
            </div>
          </form>
        )}

        <div className="sagas-selector">
          <label htmlFor="seleccionar-saga">Selecciona una saga</label>
          <select id="seleccionar-saga" value={sagaSeleccionada} onChange={(e) => {
              const id = e.target.value; setSagaSeleccionada(id); setEditandoSaga(false); setPeliculaParaSaga(""); cargarPeliculasSaga(id); }} disabled={cargandoSagas}>
            <option value="">
              {cargandoSagas ? "Cargando sagas..." : "Selecciona una saga"}
            </option>
            {sagas.map((saga) => (
              <option key={saga.id} value={saga.id}>
                {saga.nombre} ({saga.total_peliculas ?? 0} películas)
              </option>
            ))}
          </select>

          {sagaSeleccionada && (
            <div className="sagas-botones">
              <button type="button" onClick={prepararEdicionSaga}>
                Editar saga
              </button>
              <button type="button" className="boton-borrar" onClick={eliminarSaga}>
                Eliminar saga
              </button>
            </div>
          )}
        </div>

        {sagaSeleccionada && (
          <>
            <div className="sagas-agregar-pelicula">
              <label htmlFor="pelicula-para-saga">
                Agregar película desde Mi contenido
              </label>
              <div className="sagas-fila-agregar">
                <select id="pelicula-para-saga" value={peliculaParaSaga} onChange={(e) => setPeliculaParaSaga(e.target.value)}>
                  <option value="">Selecciona una película</option>
                  {peliculas
                    .filter(
                      (pelicula) => !peliculasSaga.some((item) => String(item.pelicula_id ?? item.id) === String(pelicula.contenido_id))
                    )
                    .map((pelicula) => (
                      <option key={pelicula.contenido_id} value={pelicula.contenido_id}>
                        {pelicula.titulo} ({pelicula.anio || "Año desconocido"})
                      </option>
                    ))}
                </select>
                <button type="button" className="boton-agregar" onClick={agregarPeliculaSaga} disabled={!peliculaParaSaga}>
                  Agregar
                </button>
              </div>
            </div>

            <div className="sagas-listado">
              <h3>Orden cronológico de reproducción</h3>
              {peliculasSaga.length === 0 ? (
                <p className="mensaje-contenido">
                  Esta saga todavía no tiene películas.
                </p>
              ) : (
                <ol>
                  {peliculasSaga.map((pelicula, indice) => (
                    <li key={pelicula.id ?? pelicula.pelicula_id}>
                      <span>
                        {indice + 1}. {pelicula.titulo}
                      </span>
                      <div className="sagas-botones">
                        <button type="button" onClick={() => moverPeliculaSaga(indice, -1)} disabled={indice === 0 || guardandoOrden} aria-label={`Subir ${pelicula.titulo}`}>
                          ↑
                        </button>
                        <button type="button" onClick={() => moverPeliculaSaga(indice, 1)} disabled={indice === peliculasSaga.length - 1 || guardandoOrden} aria-label={`Bajar ${pelicula.titulo}`}>
                          ↓
                        </button>
                        <button type="button" className="boton-borrar" onClick={() => quitarPeliculaSaga(pelicula.pelicula_id ?? pelicula.id)}>
                          Quitar
                        </button>
                      </div>
                    </li>
                  ))}
                </ol>
              )}
            </div>
          </>
        )}

        {!cargandoSagas && sagas.length === 0 && (
          <p className="mensaje-contenido">Todavía no has creado sagas.</p>
        )}
      </section>

      {mostrarFormularioPelicula && (
        <section className="formulario-contenedor">
          <AgregarPelicula onAgregada={async () => {await cargarContenido(); setMostrarFormularioPelicula(false);}} onCerrar={() => setMostrarFormularioPelicula(false)} />
        </section>
      )}

      {mostrarFormularioSerie && (
        <section className="formulario-contenedor">
          <AgregarSerie onAgregada={async () => {await cargarContenido(); setMostrarFormularioSerie(false);}} onCerrar={() => setMostrarFormularioSerie(false)} />
        </section>
      )}

      {mostrarBorrar && (
        <section className="formulario-contenedor">
          <h2>Quitar contenido</h2>
          <p>
            Selecciona la película o serie que deseas quitar de tu biblioteca.
            El registro original y sus archivos se conservarán.
          </p>

          <div className="formulario-eliminar">
            <label htmlFor="pelicula-eliminar">Películas</label>
            <select id="pelicula-eliminar" value={peliculaSeleccionada} onChange={(e) => setPeliculaSeleccionada(e.target.value)} disabled={eliminando}>
              <option value="">Selecciona una película</option>
              {peliculas.map((pelicula) => (
                <option key={pelicula.contenido_id} value={pelicula.contenido_id}>
                  {pelicula.titulo} ({pelicula.anio || "Año desconocido"})
                </option>
              ))}
            </select>

            <button type="button" className="boton-borrar" onClick={borrarPelicula} disabled={eliminando || !peliculaSeleccionada}>
              {eliminando ? "Quitando..." : "Quitar película"}
            </button>
          </div>

          <div className="formulario-eliminar">
            <label htmlFor="serie-eliminar">Series</label>
            <select id="serie-eliminar" value={serieSeleccionada} onChange={(e) => setSerieSeleccionada(e.target.value)} disabled={eliminando}>
              <option value="">Selecciona una serie</option>
              {series.map((serie) => (
                <option key={serie.contenido_id} value={serie.contenido_id}>
                  {serie.titulo} ({serie.anio || "Año desconocido"})
                </option>
              ))}
            </select>

            <button type="button" className="boton-borrar" onClick={borrarSerie} disabled={eliminando || !serieSeleccionada}>
              {eliminando ? "Quitando..." : "Quitar serie"}
            </button>
          </div>

          <div className="formulario-acciones">
            <button type="button" onClick={() => {setMostrarBorrar(false); setPeliculaSeleccionada(""); setSerieSeleccionada("");}} disabled={eliminando}>
              Cerrar
            </button>
          </div>
        </section>
      )}

      {error && <p className="error-contenido">{error}</p>}
      {mensaje && <p className="formulario-exito">{mensaje}</p>}

      <section className="biblioteca-resumen">
        <article className="resumen-card">
          <span>Películas</span>
          <strong>{peliculas.length}</strong>
        </article>
        <article className="resumen-card">
          <span>Series</span>
          <strong>{series.length}</strong>
        </article>
      </section>

      {cargando ? (
        <p className="mensaje-contenido">Cargando Mi contenido...</p>
      ) : (
        <>
          <section className="biblioteca-seccion">
            <h2>Películas</h2>
            {peliculas.length === 0 ? (
              <p className="mensaje-contenido">
                Todavía no tienes películas en Mi contenido.
              </p>
            ) : (
              <div className="biblioteca-grid">
                {peliculas.map((pelicula) => (
                  <article className="biblioteca-card" key={pelicula.contenido_id}>
                    <div className="biblioteca-card-icon">🎬</div>
                    <div className="biblioteca-card-info">
                      <h3>{pelicula.titulo}</h3>
                      <p>{pelicula.anio || "Año desconocido"}</p>
                      <span>Película</span>
                    </div>
                  </article>
                ))}
              </div>
            )}
          </section>

          <section className="biblioteca-seccion">
            <h2>Series</h2>
            {series.length === 0 ? (
              <p className="mensaje-contenido">
                Todavía no tienes series en Mi contenido.
              </p>
            ) : (
              <div className="biblioteca-grid">
                {series.map((serie) => (
                  <article className="biblioteca-card" key={serie.contenido_id}>
                    <div className="biblioteca-card-icon serie-icon">📺</div>
                    <div className="biblioteca-card-info">
                      <h3>{serie.titulo}</h3>
                      <p>{serie.anio || "Año desconocido"}</p>
                      <span>Serie</span>
                    </div>
                  </article>
                ))}
              </div>
            )}
          </section>
        </>
      )}
    </section>
  );
}

export default Contenido;
