import { useCallback, useEffect, useState, useRef } from "react";
import { useOutletContext } from "react-router-dom";
import Reproductor from "../components/user/Reproductor";
import AdvertenciaDerechos from "../components/user/AdvertenciaDerechos";
import "../css/Index.css";

const API_URL = "http://127.0.0.1:5000";

function Inicio() {
  const { contenidoActual: contenido, setContenidoActual: setContenido } = useOutletContext();
  const inicializandoRef = useRef(false);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState("");
  const [reproduccionAutomatica, setReproduccionAutomatica] = useState(true);
  const [configuracionCargada, setConfiguracionCargada] = useState(false);

  //Solicita el siguiente contenido al canal.
  const cargarSiguienteContenido = useCallback(async () => {
    try {
      setCargando(true);
      setError("");
      const respuesta = await fetch(
        `${API_URL}/api/canal/siguiente`
      );
      const resultado = await respuesta.json();
      if (!respuesta.ok) {
        throw new Error(
          resultado.mensaje || "No se pudo obtener el siguiente contenido."
        );
      }
      setContenido(resultado);
    } catch (err) {
      console.error("Error al cargar contenido:", err);
      setContenido(null);
      setError(err.message || "Error de conexión con el servidor.");
    } finally {
      setCargando(false);
    }
  }, []);

//Carga las preferencias cada vez que se monta Inicio.
useEffect(() => {
  let cancelado = false;
  async function cargarPreferencias() {
    try {
      const respuesta = await fetch(`${API_URL}/api/configuracion/usuario`);
      if (!respuesta.ok) throw new Error("No se pudo cargar la configuración");
      const configuracion = await respuesta.json();
      if (!cancelado) {
        setReproduccionAutomatica(configuracion.reproduccion_automatica === "1");
      }
    } catch (err) {
      console.error("No se pudo cargar la preferencia de reproducción:", err);
    } finally {
      if (!cancelado) setConfiguracionCargada(true);
    }
  }
  cargarPreferencias();
  return () => {
    cancelado = true;
  };
}, []);

//Carga contenido solamente si todavía no existe uno guardado.
useEffect(() => {
  if (contenido) {
    setCargando(false);
    return;
  }
  if (inicializandoRef.current) return;
  inicializandoRef.current = true;
  cargarSiguienteContenido();
}, [contenido, cargarSiguienteContenido]);

  const esPelicula = contenido?.tipo === "pelicula";
  const esEpisodio = contenido?.tipo === "episodio";

  return (
    <main>
      <AdvertenciaDerechos/>
      <section className="inicio-page">
        <header className="page-header">
          <div>
            <span className="section-label">
              TU EXPERIENCIA MULTIMEDIA
            </span>
            {/*<h1>Inicio</h1>*/}
            <p>Tu canal personal, listo para reproducir.</p>
          </div>

          <div className="channel-status">
            <span className="status-dot"></span>
            Canal automático
          </div>
        </header>

        <section className="welcome-section">
          <span className="section-label">TU CANAL, A TU MANERA</span>
          <p>
            Play Channel organiza tu biblioteca multimedia y selecciona automáticamente el contenido que se transmitirá.
          </p>
        </section>

        <section className="player-container">
          {cargando ? (
            <div className="player-placeholder">
              <h2>Preparando tu canal...</h2>
              <p>Buscando el próximo contenido.</p>
            </div>
          ) : error ? (
            <div className="player-placeholder">
              <h2>No se pudo cargar el canal</h2>
              <p>{error}</p>
              <button onClick={cargarSiguienteContenido}>
                Intentar nuevamente
              </button>
            </div>
          ) : configuracionCargada && (esPelicula || esEpisodio) && contenido.ruta_archivo ? (
            <Reproductor
              key={`${contenido.tipo}-${contenido.id}`}
              pelicula={{
                ...contenido,
                tipo: contenido.tipo
              }}
              onTerminado={cargarSiguienteContenido}
              reproduccionAutomatica={reproduccionAutomatica}
            />
          ) : (
            <div className="player-placeholder">
              <div className="play-icon">▶</div>
              <h2>{contenido?.titulo || "Tu canal está listo"}</h2>
              <p>
                {contenido?.tipo === "serie"
                  ? "La selección corresponde a una serie. La reproducción de episodios se integrará después."
                  : "Este contenido todavía no tiene un archivo de video disponible."}
              </p>
            </div>
          )}
        </section>
      </section>
    </main>
  );
}

export default Inicio;