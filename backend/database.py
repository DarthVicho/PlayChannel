import os
import mysql.connector

# Establece una conexión con la base de datos de PlayChannel.
# Conecta el código a la base de datos de PlayChannel.
def conectar():
    return mysql.connector.connect(
        host="127.0.0.1",
        port=3306,
        user="root",
        password="2904vnrr",
        database="playchannel"
    )

# Obtiene todas las películas registradas.
def obtener_peliculas():
    conexion = conectar()
    cursor = conexion.cursor(dictionary=True)
    try:
        cursor.execute("""
            SELECT id, titulo, anio, duracion, ruta_archivo, saga_id, orden
            FROM peliculas
            ORDER BY titulo
        """)
        return cursor.fetchall()
    finally:
        cursor.close()
        conexion.close()

#Obtiene todas las series registradas.
def obtener_series():
    conexion = conectar()
    cursor = conexion.cursor(dictionary=True)
    try:
        cursor.execute("""
            SELECT id, titulo, anio, descripcion
            FROM series
            ORDER BY titulo
        """)
        return cursor.fetchall()
    finally:
        cursor.close()
        conexion.close()

# Obtiene el resumen de temporadas y episodios de una serie.
def obtener_serie_resumida(serie_id):
    conexion = conectar()
    cursor = conexion.cursor(dictionary=True)
    try:
        consulta = """
            SELECT
                temporadas.numero AS temporada,
                COUNT(episodios.id) AS episodios
            FROM temporadas
            LEFT JOIN episodios
                ON episodios.temporada_id = temporadas.id
            WHERE temporadas.serie_id = %s
            GROUP BY temporadas.id, temporadas.numero
            ORDER BY temporadas.numero
        """
        cursor.execute(consulta, (serie_id,))
        return cursor.fetchall()
    finally:
        cursor.close()
        conexion.close()

#Obtiene las películas y series disponibles para el sistema.
def obtener_contenido():
    conexion = conectar()
    cursor = conexion.cursor(dictionary=True)
    try:
        consulta = """
            SELECT
                id,
                titulo,
                'pelicula' AS tipo
            FROM peliculas
            WHERE ruta_archivo IS NOT NULL
                AND TRIM(ruta_archivo) != ''
            UNION ALL
            SELECT
                id,
                titulo,
                'serie' AS tipo
            FROM series
        """
        cursor.execute(consulta)
        return cursor.fetchall()
    finally:
        cursor.close()
        conexion.close()

#Obtiene los episodios ordenados de una serie.
def obtener_episodios_serie(serie_id):
    conexion = conectar()
    cursor = conexion.cursor(dictionary=True)
    try:
        consulta = """
            SELECT
                episodios.id,
                temporadas.numero AS temporada,
                episodios.numero AS episodio,
                episodios.titulo,
                episodios.duracion,
                episodios.ruta_archivo
            FROM episodios
            INNER JOIN temporadas
                ON episodios.temporada_id = temporadas.id
            WHERE temporadas.serie_id = %s
            ORDER BY temporadas.numero, episodios.numero
        """
        cursor.execute(consulta, (serie_id,))
        return cursor.fetchall()
    finally:
        cursor.close()
        conexion.close()

# Obtiene el siguiente episodio cronológico pendiente de una serie.
def obtener_siguiente_episodio(serie_id):
    conexion = conectar()
    cursor = conexion.cursor(dictionary=True)
    try:
        consulta = """
            SELECT
                e.id,
                t.numero AS temporada,
                e.numero AS episodio,
                e.titulo,
                e.duracion,
                e.ruta_archivo
            FROM episodios e
            INNER JOIN temporadas t
                ON e.temporada_id = t.id
            LEFT JOIN historial_ciclo_episodios h
                ON h.episodio_id = e.id
            WHERE t.serie_id = %s
                AND h.episodio_id IS NULL
                AND e.ruta_archivo IS NOT NULL
                AND TRIM(e.ruta_archivo) != ''
            ORDER BY t.numero, e.numero
            LIMIT 1
        """
        cursor.execute(consulta, (serie_id,))
        return cursor.fetchone()
    finally:
        cursor.close()
        conexion.close()

# Consulta películas y el siguiente episodio disponible de cada serie.
# En las sagas solo permite participar a la primera película pendiente.
def _consultar_contenido_pendiente(cursor):
    consulta = """
        SELECT
            p.id,
            p.titulo,
            p.anio,
            p.duracion,
            p.ruta_archivo,
            'pelicula' AS tipo,
            NULL AS temporada,
            NULL AS episodio,
            NULL AS serie_id
        FROM catalogo_usuario cu
        INNER JOIN peliculas p
            ON cu.contenido_id = p.id
        LEFT JOIN historial_ciclo_peliculas hp
            ON hp.pelicula_id = p.id
        WHERE cu.tipo_contenido = 'pelicula'
            AND hp.pelicula_id IS NULL
            AND p.ruta_archivo IS NOT NULL
            AND TRIM(p.ruta_archivo) != ''
            AND NOT EXISTS (
                SELECT 1
                FROM saga_usuario_peliculas sup_actual
                INNER JOIN saga_usuario_peliculas sup_anterior
                    ON sup_anterior.saga_id = sup_actual.saga_id
                    AND sup_anterior.orden < sup_actual.orden
                INNER JOIN catalogo_usuario cu_anterior
                    ON cu_anterior.contenido_id = sup_anterior.pelicula_id
                    AND cu_anterior.tipo_contenido = 'pelicula'
                LEFT JOIN historial_ciclo_peliculas hp_anterior
                    ON hp_anterior.pelicula_id = sup_anterior.pelicula_id
                WHERE sup_actual.pelicula_id = p.id
                    AND hp_anterior.pelicula_id IS NULL
            )
        UNION ALL
        SELECT
            e.id,
            CONCAT(s.titulo, ' - ', e.titulo) AS titulo,
            s.anio,
            e.duracion,
            e.ruta_archivo,
            'episodio' AS tipo,
            t.numero AS temporada,
            e.numero AS episodio,
            s.id AS serie_id
        FROM catalogo_usuario cu
        INNER JOIN series s
            ON cu.contenido_id = s.id
        INNER JOIN temporadas t
            ON t.serie_id = s.id
        INNER JOIN episodios e
            ON e.temporada_id = t.id
        LEFT JOIN historial_ciclo_episodios he
            ON he.episodio_id = e.id
        WHERE cu.tipo_contenido = 'serie'
            AND he.episodio_id IS NULL
            AND e.ruta_archivo IS NOT NULL
            AND TRIM(e.ruta_archivo) != ''
            AND NOT EXISTS (
                SELECT 1
                FROM temporadas t2
                INNER JOIN episodios e2
                    ON e2.temporada_id = t2.id
                LEFT JOIN historial_ciclo_episodios he2
                    ON he2.episodio_id = e2.id
                WHERE t2.serie_id = s.id
                    AND he2.episodio_id IS NULL
                    AND e2.ruta_archivo IS NOT NULL
                    AND TRIM(e2.ruta_archivo) != ''
                    AND (
                        t2.numero < t.numero
                        OR (
                            t2.numero = t.numero
                            AND e2.numero < e.numero
                        )
                    )
            )
    """
    cursor.execute(consulta)
    return cursor.fetchall()

# Obtiene los elementos pendientes del ciclo compartido.
# Solo reinicia cuando no queda ninguna película ni episodio pendiente.
def obtener_contenido_pendiente_ciclo():
    conexion = conectar()
    cursor = conexion.cursor(dictionary=True)
    try:
        pendientes = _consultar_contenido_pendiente(cursor)
        if not pendientes:
            print("\n" + "=" * 55)
            print("[FIN] El ciclo completo del canal ha terminado.")
            print("[INICIO] Preparando un nuevo ciclo del canal...")
            print("=" * 55 + "\n")
            cursor.execute("DELETE FROM historial_ciclo_peliculas")
            cursor.execute("DELETE FROM historial_ciclo_episodios")
            pendientes = _consultar_contenido_pendiente(cursor)
            if pendientes:
                print(f"[CICLO] Nuevo ciclo iniciado con {len(pendientes)} contenidos pendientes.\n")
            else:
                print("[AVISO] No hay contenidos disponibles para iniciar el ciclo.\n")
        else:
            print(f"[CICLO] Contenidos pendientes: {len(pendientes)}")
        conexion.commit()
        return pendientes
    except Exception:
        conexion.rollback()
        raise
    finally:
        cursor.close()
        conexion.close()

# Mantiene la función anterior para no romper referencias existentes.
# Ya no reinicia el ciclo de películas por separado.
def obtener_peliculas_ciclo():
    pendientes = obtener_contenido_pendiente_ciclo()
    return [
        contenido
        for contenido in pendientes
        if contenido["tipo"] == "pelicula"
    ]

# Marca una película como emitida durante el ciclo.
def marcar_pelicula_emitida(pelicula_id):
    conexion = conectar()
    cursor = conexion.cursor()
    try:
        cursor.execute(
            """
            INSERT IGNORE INTO historial_ciclo_peliculas (pelicula_id)
            VALUES (%s)
            """,
            (pelicula_id,)
        )
        conexion.commit()
    except Exception:
        conexion.rollback()
        raise
    finally:
        cursor.close()
        conexion.close()

# Marca un episodio como emitido durante el ciclo.
def marcar_episodio_emitido(episodio_id):
    conexion = conectar()
    cursor = conexion.cursor()
    try:
        cursor.execute(
            """
            INSERT IGNORE INTO historial_ciclo_episodios (episodio_id)
            VALUES (%s)
            """,
            (episodio_id,)
        )
        conexion.commit()
    except Exception:
        conexion.rollback()
        raise
    finally:
        cursor.close()
        conexion.close()

#Marca una película como emitida durante el ciclo actual.
def marcar_pelicula_emitida(pelicula_id):
    conexion = conectar()
    cursor = conexion.cursor()
    try:
        cursor.execute(
            """
            INSERT IGNORE INTO historial_ciclo_peliculas (pelicula_id)
            VALUES (%s)
            """,
            (pelicula_id,)
        )
        conexion.commit()
    except Exception:
        conexion.rollback()
        raise
    finally:
        cursor.close()
        conexion.close()

#Obtiene las películas y series que el usuario agregó a Mi contenido.
def obtener_catalogo_usuario():
    conexion = conectar()
    cursor = conexion.cursor(dictionary=True)
    try:
        consulta = """
            SELECT
                cu.id AS registro_id,
                cu.tipo_contenido,
                p.id AS contenido_id,
                p.titulo,
                p.anio,
                p.duracion,
                p.ruta_archivo,
                p.ruta_portada,
                cu.fecha_agregado
            FROM catalogo_usuario cu
            INNER JOIN peliculas p
                ON cu.contenido_id = p.id
            WHERE cu.tipo_contenido = 'pelicula'
            UNION ALL
            SELECT
                cu.id AS registro_id,
                cu.tipo_contenido,
                s.id AS contenido_id,
                s.titulo,
                s.anio,
                NULL AS duracion,
                NULL AS ruta_archivo,
                NULL AS ruta_portada,
                cu.fecha_agregado
            FROM catalogo_usuario cu
            INNER JOIN series s
                ON cu.contenido_id = s.id
            WHERE cu.tipo_contenido = 'serie'
            ORDER BY fecha_agregado DESC
        """
        cursor.execute(consulta)
        return cursor.fetchall()
    finally:
        cursor.close()
        conexion.close()

#Agrega a Mi contenido únicamente películas o series del catálogo preestablecido.
def agregar_catalogo_usuario(tipo_contenido, contenido_id):
    conexion = conectar()
    cursor = conexion.cursor()
    try:
        if tipo_contenido not in ("pelicula", "serie"):
            return False
        cursor.execute(
            """
            SELECT id
            FROM catalogo_preestablecido
            WHERE tipo_contenido = %s
                AND contenido_id = %s
            """,
            (tipo_contenido, contenido_id)
        )
        if cursor.fetchone() is None:
            return False
        cursor.execute(
            """
            INSERT IGNORE INTO catalogo_usuario
                (tipo_contenido, contenido_id)
            VALUES (%s, %s)
            """,
            (tipo_contenido, contenido_id)
        )
        agregado = cursor.rowcount > 0
        conexion.commit()
        return agregado
    except Exception:
        conexion.rollback()
        raise
    finally:
        cursor.close()
        conexion.close()

#Quita una película o serie de Mi contenido sin eliminar su registro original.
def eliminar_catalogo_usuario(tipo_contenido, contenido_id):
    conexion = conectar()
    cursor = conexion.cursor()
    try:
        cursor.execute(
            """
            DELETE FROM catalogo_usuario
            WHERE tipo_contenido = %s
                AND contenido_id = %s
            """,
            (tipo_contenido, contenido_id)
        )
        eliminado = cursor.rowcount > 0
        conexion.commit()
        return eliminado
    except Exception:
        conexion.rollback()
        raise
    finally:
        cursor.close()
        conexion.close()

#Obtiene exclusivamente las películas y series del catálogo preestablecido.
def obtener_catalogo_preestablecido():
    conexion = conectar()
    cursor = conexion.cursor(dictionary=True)
    try:
        consulta = """
            SELECT
                cp.id AS registro_id,
                cp.tipo_contenido,
                p.id AS contenido_id,
                p.titulo,
                p.anio,
                p.duracion,
                p.ruta_archivo,
                p.ruta_portada,
                cp.fecha_agregado
            FROM catalogo_preestablecido cp
            INNER JOIN peliculas p
                ON cp.contenido_id = p.id
            WHERE cp.tipo_contenido = 'pelicula'
            UNION ALL
            SELECT
                cp.id AS registro_id,
                cp.tipo_contenido,
                s.id AS contenido_id,
                s.titulo,
                s.anio,
                NULL AS duracion,
                NULL AS ruta_archivo,
                s.ruta_portada,
                cp.fecha_agregado
            FROM catalogo_preestablecido cp
            INNER JOIN series s
                ON cp.contenido_id = s.id
            WHERE cp.tipo_contenido = 'serie'
            ORDER BY fecha_agregado DESC
        """
        cursor.execute(consulta)
        return cursor.fetchall()
    finally:
        cursor.close()
        conexion.close()

#Obtiene las estadísticas del catálogo preestablecido.
def obtener_estadisticas_catalogo():
    conexion = conectar()
    cursor = conexion.cursor(dictionary=True)
    try:
        consulta = """
            SELECT
                (SELECT COUNT(*)
                    FROM catalogo_preestablecido
                    WHERE tipo_contenido = 'pelicula') AS total_peliculas,
                (SELECT COUNT(*)
                    FROM catalogo_preestablecido
                    WHERE tipo_contenido = 'serie') AS total_series,
                (SELECT COUNT(*)
                    FROM catalogo_preestablecido cp
                    INNER JOIN temporadas t ON t.serie_id = cp.contenido_id
                    INNER JOIN episodios e ON e.temporada_id = t.id
                    WHERE cp.tipo_contenido = 'serie') AS total_episodios
        """
        cursor.execute(consulta)
        return cursor.fetchone()
    finally:
        cursor.close()
        conexion.close()

#Incorpora una película existente al catálogo preestablecido sin duplicarla.
def agregar_pelicula_catalogo(pelicula_id):
    conexion = conectar()
    cursor = conexion.cursor()
    try:
        cursor.execute(
            """
            INSERT IGNORE INTO catalogo_preestablecido
                (tipo_contenido, contenido_id)
            SELECT 'pelicula', id
            FROM peliculas
            WHERE id = %s
            """,
            (pelicula_id,)
        )
        agregado = cursor.rowcount > 0
        conexion.commit()
        return agregado
    except Exception:
        conexion.rollback()
        raise
    finally:
        cursor.close()
        conexion.close()

#GESTION DE SAGAS PERSONALIZADAS

#Crea una nueva saga personalizada.
def crear_saga_usuario(nombre, descripcion=None):
    conexion = conectar()
    cursor = conexion.cursor()
    try:
        cursor.execute(
            """
            INSERT INTO sagas (nombre, descripcion)
            VALUES (%s, %s)
            """,
            (nombre, descripcion)
        )
        saga_id = cursor.lastrowid
        conexion.commit()
        return saga_id
    except Exception:
        conexion.rollback()
        raise
    finally:
        cursor.close()
        conexion.close()

#Obtiene todas las sagas personalizadas.
def obtener_sagas_usuario():
    conexion = conectar()
    cursor = conexion.cursor(dictionary=True)
    try:
        cursor.execute("""
            SELECT
                s.id,
                s.nombre,
                s.descripcion,
                COUNT(sup.pelicula_id) AS total_peliculas
            FROM sagas s
            LEFT JOIN saga_usuario_peliculas sup
                ON sup.saga_id = s.id
            GROUP BY s.id, s.nombre, s.descripcion
            ORDER BY s.nombre
        """)
        return cursor.fetchall()
    finally:
        cursor.close()
        conexion.close()

#Obtiene las películas asociadas a una saga.
def obtener_peliculas_saga_usuario(saga_id):
    conexion = conectar()
    cursor = conexion.cursor(dictionary=True)
    try:
        cursor.execute(
            """
            SELECT
                p.id,
                p.titulo,
                p.anio,
                p.duracion,
                p.ruta_archivo,
                p.ruta_portada,
                sup.orden
            FROM saga_usuario_peliculas sup
            INNER JOIN peliculas p
                ON p.id = sup.pelicula_id
            WHERE sup.saga_id = %s
            ORDER BY sup.orden, p.titulo
            """,
            (saga_id,)
        )
        return cursor.fetchall()
    finally:
        cursor.close()
        conexion.close()

# Agrega a una saga una película existente de Mi contenido.
def agregar_pelicula_saga_usuario(saga_id, pelicula_id):
    conexion = conectar()
    cursor = conexion.cursor()
    try:
        cursor.execute(
            """
            SELECT p.id
            FROM peliculas p
            INNER JOIN catalogo_usuario cu
                ON cu.contenido_id = p.id
                AND cu.tipo_contenido = 'pelicula'
            WHERE p.id = %s
            """,
            (pelicula_id,)
        )
        if cursor.fetchone() is None:
            return False
        cursor.execute(
            """
            SELECT COALESCE(MAX(orden), 0) + 1
            FROM saga_usuario_peliculas
            WHERE saga_id = %s
            """,
            (saga_id,)
        )
        orden = cursor.fetchone()[0]
        cursor.execute(
            """
            INSERT IGNORE INTO saga_usuario_peliculas
                (saga_id, pelicula_id, orden)
            VALUES (%s, %s, %s)
            """,
            (saga_id, pelicula_id, orden)
        )
        agregado = cursor.rowcount > 0
        conexion.commit()
        return agregado
    except Exception:
        conexion.rollback()
        raise
    finally:
        cursor.close()
        conexion.close()

#Quita una película de una saga sin eliminar la película original.
def eliminar_pelicula_saga_usuario(saga_id, pelicula_id):
    conexion = conectar()
    cursor = conexion.cursor()
    try:
        cursor.execute(
            """
            DELETE FROM saga_usuario_peliculas
            WHERE saga_id = %s
                AND pelicula_id = %s
            """,
            (saga_id, pelicula_id)
        )
        eliminado = cursor.rowcount > 0
        conexion.commit()
        return eliminado
    except Exception:
        conexion.rollback()
        raise
    finally:
        cursor.close()
        conexion.close()

#Actualiza el orden de una película dentro de una saga.
def actualizar_orden_saga_usuario(saga_id, pelicula_id, orden):
    conexion = conectar()
    cursor = conexion.cursor()
    try:
        cursor.execute(
            """
            UPDATE saga_usuario_peliculas
            SET orden = %s
            WHERE saga_id = %s
                AND pelicula_id = %s
            """,
            (orden, saga_id, pelicula_id)
        )
        actualizado = cursor.rowcount > 0
        conexion.commit()
        return actualizado
    except Exception:
        conexion.rollback()
        raise
    finally:
        cursor.close()
        conexion.close()

#Edita el nombre y la descripción de una saga.
def editar_saga_usuario(saga_id, nombre, descripcion=None):
    conexion = conectar()
    cursor = conexion.cursor()
    try:
        cursor.execute(
            """
            UPDATE sagas
            SET nombre = %s, descripcion = %s
            WHERE id = %s
            """,
            (nombre, descripcion, saga_id)
        )
        actualizado = cursor.rowcount > 0
        conexion.commit()
        return actualizado
    except Exception:
        conexion.rollback()
        raise
    finally:
        cursor.close()
        conexion.close()

#Elimina una saga y sus relaciones, pero conserva las películas.
def eliminar_saga_usuario(saga_id):
    conexion = conectar()
    cursor = conexion.cursor()
    try:
        cursor.execute(
            "DELETE FROM sagas WHERE id = %s",
            (saga_id,)
        )
        eliminado = cursor.rowcount > 0
        conexion.commit()
        return eliminado
    except Exception:
        conexion.rollback()
        raise
    finally:
        cursor.close()
        conexion.close()


#Obtiene todas las configuraciones del usuario.
def obtener_configuracion_usuario():
    conexion = conectar()
    cursor = conexion.cursor(dictionary=True)
    try:
        cursor.execute("SELECT clave, valor FROM configuracion_usuario")
        configuraciones = cursor.fetchall()
        resultado = {item["clave"]: item["valor"] for item in configuraciones}
        cursor.execute("""
            SELECT incluir_peliculas, incluir_series
            FROM configuracion_ciclo_pendiente
            WHERE id = 1
        """)
        pendiente = cursor.fetchone()
        if pendiente:
            resultado["incluir_peliculas_pendiente"] = pendiente["incluir_peliculas"]
            resultado["incluir_series_pendiente"] = pendiente["incluir_series"]
            resultado["hay_cambio_pendiente"] = True
        else:
            resultado["incluir_peliculas_pendiente"] = resultado.get("incluir_peliculas", "1")
            resultado["incluir_series_pendiente"] = resultado.get("incluir_series", "1")
            resultado["hay_cambio_pendiente"] = False
        return resultado
    finally:
        cursor.close()
        conexion.close()

#Actualiza una configuración del usuario.
def actualizar_configuracion_usuario(clave, valor):
    valores_permitidos = {
        "reproduccion_automatica": ["0", "1"],
        "inicio_modo": ["aleatorio", "elegir"],
        "inicio_tipo": [None, "pelicula", "serie"],
        "incluir_peliculas": ["0", "1"],
        "incluir_series": ["0", "1"],
        "tema": ["oscuro", "claro"]
    }
    if clave == "inicio_contenido_id":
        if valor is not None and (not str(valor).isdigit() or int(valor) <= 0):
            raise ValueError("El ID del contenido debe ser un número positivo.")
    elif clave not in valores_permitidos:
        raise ValueError("Configuración de usuario no válida.")
    elif str(valor) not in [str(opcion) for opcion in valores_permitidos[clave]]:
        raise ValueError("Valor no permitido para esta configuración.")
    conexion = conectar()
    cursor = conexion.cursor()
    try:
        cursor.execute(
            """
            INSERT INTO configuracion_usuario (clave, valor)
            VALUES (%s, %s)
            ON DUPLICATE KEY UPDATE valor = VALUES(valor)
            """,
            (clave, None if valor is None else str(valor))
        )
        conexion.commit()
        return True
    except Exception:
        conexion.rollback()
        raise
    finally:
        cursor.close()
        conexion.close()

# Programa o cancela un cambio de categorías para el siguiente ciclo.
def programar_configuracion_contenido(incluir_peliculas, incluir_series):
    incluir_peliculas = str(incluir_peliculas)
    incluir_series = str(incluir_series)
    if incluir_peliculas not in ("0", "1") or incluir_series not in ("0", "1"):
        raise ValueError("La selección de contenido no es válida.")
    if incluir_peliculas == "0" and incluir_series == "0":
        raise ValueError("Debes mantener al menos un tipo de contenido activado.")
    conexion = conectar()
    cursor = conexion.cursor(dictionary=True)
    try:
        cursor.execute("""
            SELECT clave, valor
            FROM configuracion_usuario
            WHERE clave IN ('incluir_peliculas', 'incluir_series')
        """)
        activas = {fila["clave"]: fila["valor"] for fila in cursor.fetchall()}
        peliculas_activas = activas.get("incluir_peliculas", "1")
        series_activas = activas.get("incluir_series", "1")
        if incluir_peliculas == peliculas_activas and incluir_series == series_activas:
            cursor.execute("DELETE FROM configuracion_ciclo_pendiente WHERE id = 1")
            conexion.commit()
            return False
        cursor.execute("""
            INSERT INTO configuracion_ciclo_pendiente
                (id, incluir_peliculas, incluir_series)
            VALUES (1, %s, %s)
            ON DUPLICATE KEY UPDATE
                incluir_peliculas = VALUES(incluir_peliculas),
                incluir_series = VALUES(incluir_series)
        """, (incluir_peliculas, incluir_series))
        conexion.commit()
        return True
    except Exception:
        conexion.rollback()
        raise
    finally:
        cursor.close()
        conexion.close()

#Obtiene todas las configuraciones del administrador.
def obtener_configuracion_admin():
    conexion = conectar()
    cursor = conexion.cursor(dictionary=True)
    try:
        cursor.execute("SELECT clave, valor FROM configuracion_admin")
        configuraciones = cursor.fetchall()
        return {item["clave"]: item["valor"] for item in configuraciones}
    finally:
        cursor.close()
        conexion.close()

#Actualiza una configuración del administrador.
def actualizar_configuracion_admin(clave, valor):
    valores_permitidos = {
        "catalogo_peliculas_activo": ["0", "1"],
        "catalogo_series_activo": ["0", "1"],
        "tema": ["oscuro", "claro"]
    }
    if clave not in valores_permitidos:
        raise ValueError("Configuración de administrador no válida.")
    if str(valor) not in valores_permitidos[clave]:
        raise ValueError("Valor no permitido para esta configuración.")
    conexion = conectar()
    cursor = conexion.cursor()
    try:
        cursor.execute(
            """
            INSERT INTO configuracion_admin (clave, valor)
            VALUES (%s, %s)
            ON DUPLICATE KEY UPDATE valor = VALUES(valor)
            """,
            (clave, str(valor))
        )
        conexion.commit()
        return True
    except Exception:
        conexion.rollback()
        raise
    finally:
        cursor.close()
        conexion.close()


# Marca que la preferencia de inicio debe aplicarse en el próximo ciclo.
def marcar_inicio_canal_pendiente():
    conexion = conectar()
    cursor = conexion.cursor()
    try:
        cursor.execute(
            """
            UPDATE estado_inicio_canal
            SET inicio_pendiente = TRUE
            WHERE id = 1
            """
        )
        conexion.commit()
    except Exception:
        conexion.rollback()
        raise
    finally:
        cursor.close()
        conexion.close()

# Obtiene el contenido elegido para iniciar el próximo ciclo.
def _obtener_contenido_inicio(cursor, tipo, contenido_id):
    if tipo == "pelicula":
        cursor.execute(
            """
            SELECT
                p.id, p.titulo, p.anio, p.duracion, p.ruta_archivo,
                'pelicula' AS tipo,
                NULL AS temporada, NULL AS episodio, NULL AS serie_id
            FROM catalogo_usuario cu
            INNER JOIN peliculas p ON p.id = cu.contenido_id
            WHERE cu.tipo_contenido = 'pelicula'
                AND cu.contenido_id = %s
                AND p.ruta_archivo IS NOT NULL
                AND TRIM(p.ruta_archivo) != ''
            LIMIT 1
            """,
            (contenido_id,)
        )
        return cursor.fetchone()
    if tipo == "serie":
        cursor.execute(
            """
            SELECT
                e.id,
                CONCAT(s.titulo, ' - ', e.titulo) AS titulo,
                s.anio, e.duracion, e.ruta_archivo,
                'episodio' AS tipo,
                t.numero AS temporada,
                e.numero AS episodio,
                s.id AS serie_id
            FROM catalogo_usuario cu
            INNER JOIN series s ON s.id = cu.contenido_id
            INNER JOIN temporadas t ON t.serie_id = s.id
            INNER JOIN episodios e ON e.temporada_id = t.id
            WHERE cu.tipo_contenido = 'serie'
                AND cu.contenido_id = %s
                AND t.numero = 1
                AND e.numero = 1
                AND e.ruta_archivo IS NOT NULL
                AND TRIM(e.ruta_archivo) != ''
            LIMIT 1
            """,
            (contenido_id,)
        )
        return cursor.fetchone()
    return None


# Obtiene los pendientes respetando las categorías activadas y el inicio configurado.
def obtener_contenido_ciclo_con_inicio():
    conexion = conectar()
    cursor = conexion.cursor(dictionary=True)
    try:
        cursor.execute(
            """
            SELECT clave, valor
            FROM configuracion_usuario
            WHERE clave IN (
                'incluir_peliculas',
                'incluir_series',
                'inicio_modo',
                'inicio_tipo',
                'inicio_contenido_id'
            )
            """
        )
        configuracion = {
            fila["clave"]: fila["valor"]
            for fila in cursor.fetchall()
        }
        incluir_peliculas = configuracion.get("incluir_peliculas", "1") == "1"
        incluir_series = configuracion.get("incluir_series", "1") == "1"
        if not incluir_peliculas and not incluir_series:
            print("[AVISO] Películas y series están desactivadas.")
            conexion.commit()
            return [], None
        pendientes_completos = _consultar_contenido_pendiente(cursor)
        pendientes = [
            item for item in pendientes_completos
            if (
                (item["tipo"] == "pelicula" and incluir_peliculas)
                or (item["tipo"] == "episodio" and incluir_series)
            )
        ]
        nuevo_ciclo = not pendientes
        if nuevo_ciclo:
            print("\n" + "=" * 55)
            print("[FIN] El ciclo de las categorías activadas ha terminado.")
            print("[INICIO] Preparando un nuevo ciclo del canal...")
            print("=" * 55)
            cursor.execute("""
                SELECT incluir_peliculas, incluir_series
                FROM configuracion_ciclo_pendiente
                WHERE id = 1
            """)
            cambio_pendiente = cursor.fetchone()
            if cambio_pendiente:
                incluir_peliculas = cambio_pendiente["incluir_peliculas"] == "1"
                incluir_series = cambio_pendiente["incluir_series"] == "1"
                cursor.execute("""
                    INSERT INTO configuracion_usuario (clave, valor)
                    VALUES
                        ('incluir_peliculas', %s),
                        ('incluir_series', %s)
                    ON DUPLICATE KEY UPDATE valor = VALUES(valor)
                """, (
                    cambio_pendiente["incluir_peliculas"],
                    cambio_pendiente["incluir_series"]
                ))
                cursor.execute("""
                    DELETE FROM configuracion_ciclo_pendiente
                    WHERE id = 1
                """)
                print("[CONFIGURACIÓN] Se aplicaron las nuevas categorías para este ciclo.")
            if incluir_peliculas:
                cursor.execute("DELETE FROM historial_ciclo_peliculas")
            if incluir_series:
                cursor.execute("DELETE FROM historial_ciclo_episodios")
            pendientes_completos = _consultar_contenido_pendiente(cursor)
            pendientes = [
                item for item in pendientes_completos
                if (
                    (item["tipo"] == "pelicula" and incluir_peliculas)
                    or (item["tipo"] == "episodio" and incluir_series)
                )
            ]
            if pendientes:
                print(f"[CICLO] Nuevo ciclo iniciado con {len(pendientes)} contenidos pendientes.")
            else:
                print("[AVISO] No hay contenidos disponibles en las categorías activadas.")
        else:
            print(f"[CICLO] Contenidos pendientes: {len(pendientes)}")
        cursor.execute(
            "SELECT inicio_pendiente FROM estado_inicio_canal WHERE id = 1"
        )
        estado = cursor.fetchone()
        inicio = None
        if nuevo_ciclo and estado and estado["inicio_pendiente"]:
            inicio_modo = configuracion.get("inicio_modo")
            if inicio_modo == "elegir":
                tipo = configuracion.get("inicio_tipo")
                contenido_id = configuracion.get("inicio_contenido_id")
                categoria_activa = (
                    (tipo == "pelicula" and incluir_peliculas)
                    or (tipo == "serie" and incluir_series)
                )
                if categoria_activa and contenido_id:
                    inicio = _obtener_contenido_inicio(
                        cursor, tipo, int(contenido_id)
                    )
            if inicio:
                pendientes = [
                    item for item in pendientes
                    if not (
                        item["tipo"] == inicio["tipo"]
                        and item["id"] == inicio["id"]
                    )
                ]
                print(f"[INICIO PERSONALIZADO] Se iniciará con: {inicio['titulo']}")
            elif inicio_modo == "aleatorio":
                print("[INICIO ALEATORIO] El canal comenzará con contenido aleatorio.")
            elif inicio_modo == "elegir":
                print("[AVISO] El contenido inicial elegido no está disponible o su categoría está desactivada.")
            if inicio or inicio_modo == "aleatorio":
                cursor.execute(
                    """
                    UPDATE estado_inicio_canal
                    SET inicio_pendiente = FALSE
                    WHERE id = 1
                    """
                )
        conexion.commit()
        return pendientes, inicio
    except Exception:
        conexion.rollback()
        raise
    finally:
        cursor.close()
        conexion.close()



#Ejecuta una prueba de consulta de Mi contenido.
if __name__ == "__main__":
    contenido = obtener_catalogo_usuario()
    print("Contenido de Mi contenido:")
    for item in contenido:
        print(
            f"{item['tipo_contenido']} - "
            f"{item['titulo']}"
        )
