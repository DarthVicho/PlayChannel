
import { useEffect, useState } from "react";
import { useOutletContext } from "react-router-dom";
import "../css/Configuracion.css";

const API_URL = "http://127.0.0.1:5000";

function Configuracion() {
  const { setTema } = useOutletContext();
  const [configuracion, setConfiguracion] = useState({
    reproduccion_automatica: "1",
    inicio_modo: "aleatorio",
    incluir_peliculas: "1",
    incluir_series: "1",
    tema: "oscuro"
  });
  const [cargando, setCargando] = useState(true);
  const [guardando, setGuardando] = useState({});
  const [mensaje, setMensaje] = useState("");
  const [error, setError] = useState("");
  const [contenidosDisponibles, setContenidosDisponibles] = useState([]);
  const [cargandoContenidos, setCargandoContenidos] = useState(false);
  const [tipoContenido, setTipoContenido] = useState("ambos");

  useEffect(() => {
    cargarConfiguracion();
    cargarContenidosDisponibles();
  }, []);

  async function cargarConfiguracion() {
    try {
      const respuesta = await fetch(`${API_URL}/api/configuracion/usuario`);
      if (!respuesta.ok) {
        throw new Error("No se pudo cargar la configuración.");
      }
      const datos = await respuesta.json();
      setConfiguracion(previa => ({ ...previa, ...datos }));
      const peliculas = datos.incluir_peliculas_pendiente ?? datos.incluir_peliculas;
      const series = datos.incluir_series_pendiente ?? datos.incluir_series;
      setTipoContenido(
        peliculas === "1"
          ? series === "1" ? "ambos" : "peliculas"
          : "series"
      );
    } catch (err) {
      setError(err.message);
    } finally {
      setCargando(false);
    }
  }

  async function cargarContenidosDisponibles() {
    try {
      setCargandoContenidos(true);
      const respuesta = await fetch(`${API_URL}/api/mi-contenido`);
      if (!respuesta.ok) {
        throw new Error("No se pudieron cargar los contenidos.");
      }
      const datos = await respuesta.json();
      setContenidosDisponibles(datos);
    } catch (err) {
      setError(err.message);
    } finally {
      setCargandoContenidos(false);
    }
  }

  async function actualizarConfiguracion(clave, valor) {
    const valorAnterior = configuracion[clave];
    setConfiguracion(previa => ({ ...previa, [clave]: valor }));
    setGuardando(previa => ({ ...previa, [clave]: true }));
    setMensaje("");
    setError("");

    try {
      const respuesta = await fetch(`${API_URL}/api/configuracion/usuario`, {
        method: "PUT",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify({ clave, valor })
      });
      const datos = await respuesta.json();
      if (!respuesta.ok) {
        throw new Error(datos.mensaje || "No se pudo guardar la configuración.");
      }
      if (clave === "tema") {
        setTema(valor);
      }
      setMensaje("Configuración guardada correctamente.");
      } catch (err) {
        setConfiguracion(previa => ({ ...previa, [clave]: valorAnterior }));
        if (clave === "tema") {
          setTema(valorAnterior);
        }
        setError(err.message);
      } finally {
      setGuardando(previa => ({ ...previa, [clave]: false }));
    }
  }

  async function seleccionarContenidoInicial(tipo, id) {
    const tipoAnterior = configuracion.inicio_tipo;
    const idAnterior = configuracion.inicio_contenido_id;
    setConfiguracion(previa => ({
      ...previa,
      inicio_tipo: tipo,
      inicio_contenido_id: String(id)
    }));
    setGuardando(previa => ({ ...previa, inicio_contenido: true }));
    setMensaje("");
    setError("");
    try {
      const respuestaTipo = await fetch(`${API_URL}/api/configuracion/usuario`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ clave: "inicio_tipo", valor: tipo })
      });
      const datosTipo = await respuestaTipo.json();
      if (!respuestaTipo.ok) {
        throw new Error(datosTipo.mensaje || "No se pudo guardar el tipo.");
      }
      const respuestaId = await fetch(`${API_URL}/api/configuracion/usuario`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ clave: "inicio_contenido_id", valor: id })
      });
      const datosId = await respuestaId.json();
      if (!respuestaId.ok) {
        throw new Error(datosId.mensaje || "No se pudo guardar el contenido.");
      }
      setMensaje("Contenido inicial guardado correctamente.");
    } catch (err) {
      setConfiguracion(previa => ({
        ...previa,
        inicio_tipo: tipoAnterior,
        inicio_contenido_id: idAnterior
      }));
      setError(err.message);
    } finally {
      setGuardando(previa => ({ ...previa, inicio_contenido: false }));
    }
  }

  function cambiarInterruptor(clave) {
    const nuevoValor = configuracion[clave] === "1" ? "0" : "1";
    actualizarConfiguracion(clave, nuevoValor);
  }

  if (cargando) {
    return <section className="configuracion-page"><p>Cargando configuración...</p></section>;
  }

  async function cambiarTipoContenido(tipo) {
    const valores = {
      ambos: { incluir_peliculas: "1", incluir_series: "1" },
      peliculas: { incluir_peliculas: "1", incluir_series: "0" },
      series: { incluir_peliculas: "0", incluir_series: "1" }
    };
    const anterior = tipoContenido;
    const nuevosValores = valores[tipo];
    if (!nuevosValores || tipo === anterior) return;
    setTipoContenido(tipo);
    setGuardando(previa => ({ ...previa, tipo_contenido: true }));
    setMensaje("");
    setError("");
    try {
      const respuesta = await fetch(`${API_URL}/api/configuracion/usuario/contenido`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(nuevosValores)
      });
      const datos = await respuesta.json();
      if (!respuesta.ok) {
        throw new Error(datos.mensaje || "No se pudo programar el cambio.");
      }
      setMensaje(
        datos.pendiente
          ? "Cambio programado. La nueva configuración se aplicará cuando finalice el ciclo actual del canal. Mientras tanto, la reproducción continuará normalmente."
          : datos.mensaje
      );
    } catch (err) {
      setTipoContenido(anterior);
      setError(err.message);
    } finally {
      setGuardando(previa => ({ ...previa, tipo_contenido: false }));
    }
  }

  return (
    <section className={`configuracion-page tema-${configuracion.tema}`}>
      <header className="page-header">
        <div>
          <span className="section-label">PERSONALIZA TU EXPERIENCIA</span>
          <h1>Configuración</h1>
          <p>Administra las preferencias de reproducción y apariencia de PlayChannel.</p>
        </div>
        <div className="config-header-icon">⚙</div>
      </header>

      {mensaje && <p className="config-mensaje">{mensaje}</p>}
      {error && <p className="config-error">{error}</p>}

      <section className="config-section">
        <h2>Personalización</h2>
        <p className="config-description">Adapta la apariencia de PlayChannel a tus preferencias.</p>

        <div className="config-grid">
          <article className="config-card">
            <div className="config-card-icon">🎨</div>
            <h3>Tema visual</h3>
            <p>Selecciona la apariencia de PlayChannel.</p>
            <div className="config-card-control">
              <div className="config-theme-options">
                <button type="button" className={`config-theme-option ${configuracion.tema === "oscuro" ? "seleccionado" : ""}`}
                  onClick={() => actualizarConfiguracion("tema", "oscuro")} disabled={guardando.tema}>
                  🌑 Tema oscuro
                </button>
                <button type="button" className={`config-theme-option ${configuracion.tema === "claro" ? "seleccionado" : ""}`}
                  onClick={() => actualizarConfiguracion("tema", "claro")} disabled={guardando.tema}>
                  ☀️ Tema claro
                </button>
              </div>
            </div>
          </article>
        </div>
      </section>

      <section className="config-section">
        <h2>Preferencias del canal</h2>
        <p className="config-description">Personaliza cómo funciona tu canal y qué contenido quieres disfrutar.</p>

        <div className="config-grid">
          <article className="config-card">
            <div className="config-card-icon">▶</div>
            <h3>Reproducción automática</h3>
            <p>Reproducir automáticamente el siguiente contenido al terminar.</p>
            <div className="config-card-control">
              <button
                className={`setting-toggle ${configuracion.reproduccion_automatica === "1" ? "activo" : ""}`}
                onClick={() => cambiarInterruptor("reproduccion_automatica")}
                disabled={guardando.reproduccion_automatica}
                aria-label="Cambiar reproducción automática"
                type="button"
              >
                {configuracion.reproduccion_automatica === "1" ? "Activada" : "Desactivada"}
              </button>
            </div>
          </article>

          <article className="config-card">
            <div className="config-card-icon">🎬</div>
            <h3>Contenido del canal</h3>
            <p>Selecciona qué tipos de contenido estarán disponibles en la reproducción.</p>
            <div className="config-card-control">
              <div className="setting-radio-group">
                <label className="setting-radio-option">
                  <input
                    type="radio"
                    name="tipoContenido"
                    value="ambos"
                    checked={tipoContenido === "ambos"}
                    onChange={() => cambiarTipoContenido("ambos")}
                    disabled={guardando.tipo_contenido}
                  />
                  <span>Películas y series</span>
                </label>
                <label className="setting-radio-option">
                  <input type="radio" name="tipoContenido" value="peliculas" checked={tipoContenido === "peliculas"}
                    onChange={() => cambiarTipoContenido("peliculas")} disabled={guardando.tipo_contenido}/>
                  <span>Solo películas</span>
                </label>
                <label className="setting-radio-option">
                  <input type="radio" name="tipoContenido" value="series" checked={tipoContenido === "series"}
                    onChange={() => cambiarTipoContenido("series")} disabled={guardando.tipo_contenido}/>
                  <span>Solo series</span>
                </label>
              </div>
            </div>
          </article>

          <article className="config-card">
            <div className="config-card-icon">🔀</div>
            <h3>Inicio del canal</h3>
            <p>Elige cómo comenzará la reproducción de PlayChannel.</p>
            <div className="config-card-control">
              <select value={configuracion.inicio_modo}
                onChange={e => actualizarConfiguracion("inicio_modo", e.target.value)} disabled={guardando.inicio_modo} className="setting-select">
                <option value="aleatorio">Inicio aleatorio</option>
                <option value="elegir">Elegir contenido</option>
              </select>
            </div>
          </article>

          {configuracion.inicio_modo === "elegir" && (
            <article className="config-card">
              <div className="config-card-icon">📺</div>
              <h3>Contenido inicial</h3>
              <p>Selecciona la película o serie con la que comenzará el canal.</p>
              <div className="config-card-control">
                <select
                  className="setting-select"
                  value={
                    configuracion.inicio_tipo && configuracion.inicio_contenido_id
                      ? `${configuracion.inicio_tipo}-${configuracion.inicio_contenido_id}`
                      : ""
                  }
                  onChange={e => {
                    const [tipo, id] = e.target.value.split("-");
                    if (tipo && id) {
                      seleccionarContenidoInicial(tipo, Number(id));
                    }
                  }}
                  disabled={cargandoContenidos || guardando.inicio_contenido}
                >
                  <option value="">
                    {cargandoContenidos ? "Cargando contenidos..." : "Seleccionar contenido"}
                  </option>
                  {contenidosDisponibles.map(item => (
                    <option key={`${item.tipo_contenido}-${item.contenido_id}`} value={`${item.tipo_contenido}-${item.contenido_id}`}>
                      {item.titulo} ({item.tipo_contenido === "pelicula" ? "Película" : "Serie"})
                    </option>
                  ))}
                </select>
              </div>
            </article>
          )}
        </div>
      </section>
    </section>
  );
}

export default Configuracion;