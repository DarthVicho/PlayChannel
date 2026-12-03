# PlayChannel

Sistema de canal multimedia personalizado que reproduce películas y series de forma automática, mantiene el orden cronológico de los episodios y guarda el progreso de reproducción.

## Tecnologías

- **Frontend:** React, JavaScript y Vite.
- **Backend:** Python y Flask.
- **Base de datos:** MySQL.
- **Comunicación:** API REST y Flask-CORS.

## Requisitos previos

Instala las siguientes herramientas:

1. [Node.js LTS](https://nodejs.org/)
2. [Python 3](https://www.python.org/downloads/) (en Windows marca **Add Python to PATH**).
3. [MySQL Server](https://dev.mysql.com/downloads/mysql/).
4. [MySQL Workbench](https://dev.mysql.com/downloads/workbench/) (opcional, recomendado para administrar e importar la base de datos).

Comprueba las instalaciones en una terminal nueva:

```powershell
node -v
npm -v
python --version
python -m pip --version
```

## Estructura general

```text
PlayChannel/
├── backend/
│   ├── app.py
│   ├── database.py
│   ├── random_engine.py
│   └── state_manager.py
├── frontend/
│   ├── package.json
│   └── src/
├── media/
├── playChannel.sql
└── README.md
```

Los nombres de archivos pueden variar según la versión del proyecto. Utiliza el respaldo SQL que corresponda a esa misma versión.

## 1. Instalar dependencias del frontend

Abre una terminal en la carpeta `frontend`:

```powershell
cd frontend
npm install
```

Este comando instala las dependencias declaradas en `package.json`, incluyendo React, Vite y las demás librerías utilizadas por el frontend.

Para consultar los comandos disponibles:

```powershell
npm run
```

Como el proyecto utiliza Vite, inicia el frontend con:

```powershell
npm run dev
```

## 2. Instalar dependencias de Python

PlayChannel utiliza Python para ejecutar el backend desarrollado con Flask.

Las dependencias se instalan directamente en Python, sin utilizar un entorno virtual.

Desde la carpeta raíz `PlayChannel`, ejecuta:

```powershell
python -m pip install Flask Flask-Cors Werkzeug mysql-connector-python
```

| Dependencia | Función |
|---|---|
| `Flask` | Servidor y API del backend. |
| `Flask-Cors` | Permite solicitudes entre React y Flask. |
| `Werkzeug` | Herramientas utilizadas para gestionar archivos y solicitudes. |
| `mysql-connector-python` | Conexión de Python con MySQL. |

Si el proyecto utiliza variables de entorno mediante archivos `.env`, también instala:

```powershell
python -m pip install python-dotenv
```

Comprueba la instalación:

```powershell
python -m pip show Flask Flask-Cors Werkzeug mysql-connector-python
```

**Importante:** las dependencias se instalarán en la instalación global de Python del equipo. Esto significa que podrán ser utilizadas por otros proyectos y que podrían existir conflictos entre versiones de librerías.

## 3. Configurar la base de datos MySQL

1. Inicia MySQL Server.
2. Abre MySQL Workbench y conéctate al servidor local.
3. Revisa en `backend/database.py` el nombre de la base de datos configurada.
4. Crea un esquema con ese mismo nombre si todavía no existe.
5. Importa el respaldo `.sql` correspondiente a la versión del proyecto:
   - Abre **Server → Data Import**.
   - Selecciona **Import from Self-Contained File**.
   - Busca el archivo `.sql`.
   - En **Default Target Schema**, selecciona el esquema correcto.
   - Presiona **Start Import**.

Haz una copia de seguridad antes de importar sobre una base de datos que ya contenga información que quieras conservar.

### Error `ERROR 1046 (3D000): No database selected`

MySQL no tiene seleccionada una base de datos de destino. En la ventana de importación, selecciona el esquema correcto en **Default Target Schema**.

### Consideraciones sobre las tablas de sagas

La funcionalidad de sagas utiliza las tablas:

- `sagas`: almacena las sagas creadas.
- `saga_usuario_peliculas`: relaciona las películas con cada saga y almacena su posición dentro del orden establecido.

Si la base de datos corresponde a una versión anterior que no contiene estas tablas, será necesario aplicar la estructura SQL correspondiente antes de utilizar esta funcionalidad.

## 4. Iniciar PlayChannel

Para ejecutar el proyecto se necesitan dos terminales.

### Terminal 1: Backend

Desde la carpeta raíz del proyecto:

Inicia Flask:

```powershell
python -m backend.app
```

El servidor debería ejecutarse en:

```text
http://127.0.0.1:5000
```

### Terminal 2: Frontend

Desde la carpeta `frontend`:

```powershell
npm run dev
```

Abre en el navegador la dirección local que indique la terminal, habitualmente:

```text
http://localhost:5173
```

**Importante:** el backend y el frontend deben permanecer ejecutándose mientras se utiliza PlayChannel.

## 5. Comunicación entre frontend y backend (CORS)

PlayChannel utiliza Flask-CORS para permitir que el frontend React se comunique con el backend Flask.

Durante el desarrollo, las direcciones utilizadas son:

- Frontend: `http://localhost:5173`
- Backend: `http://127.0.0.1:5000`

Si aparece un error relacionado con CORS en la consola del navegador, revisa la configuración de Flask-CORS en `backend/app.py` y verifica que el origen del frontend esté autorizado.

No es necesario agregar configuraciones CORS duplicadas.

## 6. Funcionalidades principales

### Reproducción automática del canal

El sistema selecciona contenido de manera aleatoria entre las películas y los episodios disponibles en Mi contenido.

La selección mantiene las siguientes reglas:

- Las películas independientes pueden reproducirse aleatoriamente.
- Los episodios de una serie respetan su orden cronológico.
- Las películas pertenecientes a una saga respetan el orden establecido.
- El contenido puede intercalarse sin necesidad de reproducir una saga de manera consecutiva.

### Gestión de sagas

El usuario puede crear sagas personalizadas y establecer el orden de las películas que las componen.

Se pueden incorporar:

- Películas provenientes del catálogo preestablecido que hayan sido agregadas a Mi contenido.
- Películas propias registradas directamente desde Mi contenido.

Las películas se relacionan mediante sus identificadores existentes en la base de datos. No se duplican los registros ni los archivos multimedia.

El orden establecido en cada saga determina qué películas pueden participar en la selección del canal: una película posterior no puede aparecer antes de que se haya reproducido la película anterior correspondiente.

### Ciclos del canal

PlayChannel administra un ciclo compartido de reproducción.

- El sistema identifica las películas y los episodios pendientes.
- Una vez que se ha reproducido todo el contenido disponible, el ciclo se considera finalizado.
- Se reinician los historiales correspondientes.
- Comienza un nuevo ciclo de reproducción.

La terminal muestra mensajes que permiten identificar el inicio, el progreso y el término de cada ciclo.

### Progreso de reproducción

El sistema almacena el progreso de reproducción para permitir recuperar la posición correspondiente cuando se vuelve a reproducir un contenido.

## 7. Archivos multimedia

El backend utiliza la carpeta `media` para almacenar los videos.

Las extensiones admitidas son:

- `.mp4`
- `.mkv`
- `.webm`
- `.avi`
- `.mov`

El límite de carga configurado en el backend puede alcanzar 2 GB por archivo.

Mantén la carpeta `media` y las rutas configuradas en el proyecto. Si trasladas el proyecto a otro computador, también debes trasladar los archivos multimedia y revisar sus rutas.

## 8. Solución de problemas

### `npm` no se reconoce

Instala Node.js LTS, cierra y vuelve a abrir VS Code y comprueba:

```powershell
node -v
npm -v
```

### PowerShell bloquea `npm.ps1`

Puedes invocar npm mediante el ejecutable CMD:

```powershell
npm.cmd install
```

### `ModuleNotFoundError: No module named 'flask'`

Instala las dependencias directamente en Python:

```powershell
python -m pip install Flask Flask-Cors Werkzeug mysql-connector-python
```

### `ModuleNotFoundError: No module named 'mysql'`

Instala el conector de MySQL:

```powershell
python -m pip install mysql-connector-python
```

### Advertencias de imports en VS Code

Si VS Code indica que no puede resolver las importaciones de Flask, Werkzeug u otras dependencias:

1. Presiona `Ctrl + Shift + P`.
2. Busca `Python: Select Interpreter`.
3. Selecciona la instalación de Python donde instalaste las dependencias.
4. Recarga VS Code si las advertencias continúan.

### Error de CORS en el navegador

Si aparece:

```text
Access to fetch has been blocked by CORS policy
```

Revisa que Flask-CORS esté instalado en Python, que esté inicializado en `app.py` y que permita el origen del frontend.

### Error `AttributeError: 'NoneType' object has no attribute 'strip'`

Puede ocurrir cuando un campo opcional llega como `None` en lugar de una cadena vacía.

Para manejarlo en Python:

```python
descripcion = (datos.get("descripcion") or "").strip()
```

### Error `ImportError: cannot import name 'nombre_funcion' from 'backend.database'`

`backend/app.py` está intentando importar una función que no está disponible con ese nombre en `backend/database.py`.

Comprueba que ambos archivos pertenezcan a la misma versión del proyecto y que la función exista.

Por ejemplo:

```powershell
Select-String -Path .\backend\app.py -Pattern "obtener_estadisticas_catalogo"
Select-String -Path .\backend\database.py -Pattern "def obtener_estadisticas_catalogo"
```

No elimines la importación ni agregues una función vacía para ocultar el error. Debes sincronizar los archivos o recuperar la implementación correcta.

### `npm install` informa vulnerabilidades

Consulta primero el detalle:

```powershell
npm audit
```

No ejecutes `npm audit fix --force` sin revisar el impacto: podría instalar versiones incompatibles.

### Advertencia de scripts de instalación de npm

Si npm avisa que un paquete tiene un script de instalación pendiente de aprobación, revisa el paquete y su procedencia antes de aprobarlo. No es necesario aprobar scripts a ciegas.

## 9. Preparar el proyecto para otro computador

1. Instala Node.js, Python y MySQL.
2. Clona o copia el proyecto PlayChannel.
3. Abre una terminal en la carpeta raíz.
4. Instala las dependencias del backend:

```powershell
python -m pip install Flask Flask-Cors Werkzeug mysql-connector-python
```

5. Instala las dependencias del frontend:

```powershell
cd frontend
npm install
```

6. Crea el esquema e importa el respaldo SQL correspondiente.
7. Revisa la configuración de conexión MySQL en `backend/database.py`.
8. Copia los archivos multimedia a la carpeta `media` y revisa sus rutas.
9. Inicia el backend y el frontend en terminales separadas.

**Importante:** no es necesario crear ni copiar una carpeta `.venv`. Las dependencias del backend se instalan directamente en Python.

## 10. Dependencias Python reproducibles

Para facilitar la instalación de las dependencias en otros computadores, se recomienda mantener un archivo `requirements.txt` con las librerías utilizadas por PlayChannel.

El archivo debe contener las dependencias necesarias del backend, por ejemplo:

```text
Flask
Flask-Cors
Werkzeug
mysql-connector-python
```

Si el proyecto utiliza `python-dotenv`, también debe incluirse:

```text
python-dotenv
```

En otro computador, las dependencias se pueden instalar con:

```powershell
python -m pip install -r requirements.txt
```

Mantén actualizado `requirements.txt` cuando se agreguen o cambien dependencias del proyecto.

---

**PlayChannel — Proyecto de título**