# Tareas DevOps

Proyecto final de Electiva 1 del Instituto Tecnológico de Las Américas (ITLA). La aplicación permite crear, filtrar, completar, reabrir y eliminar tareas desde el navegador. Express sirve la interfaz y la API, y Mongoose guarda las tareas en MongoDB. GitHub Actions valida el código, construye la imagen Docker y publica las versiones aprobadas en GitHub Container Registry (GHCR).

## Preparación en Windows

Necesitas Git y, para el arranque directo, Node.js 26.14.0 y MongoDB local. La versión de Node.js del proyecto está en `.node-version`. Para ejecutar la aplicación en contenedores, usa Docker Desktop con Docker Compose. Ejecuta los bloques en PowerShell desde la carpeta que contiene `package.json` y `compose.yml`.

### 1. Instalar las dependencias

Si ya tienes el repositorio abierto, ejecuta únicamente `npm ci`. Para comenzar desde una carpeta nueva:

```powershell
git clone https://github.com/4ndr9x/proyecto-final-electiva.git
Set-Location .\proyecto-final-electiva
npm ci
```

### 2. Configurar MongoDB

Con MongoDB local iniciado en el puerto `27017`, configura las variables en la misma terminal donde vas a ejecutar la aplicación.

```powershell
if (-not (Test-Path .env)) {
    Copy-Item .env.example .env
}

$env:MONGODB_URI = "mongodb://127.0.0.1:27017"
$env:MONGODB_DB = "tareas_devops"
$env:PORT = "3000"
npm start
```

Express abre el puerto después de conectarse a MongoDB e inicializar la colección de tareas. Abre [http://localhost:3000](http://localhost:3000). Los valores establecidos en PowerShell se aplican a esa terminal. El archivo `.env` está excluido de Git.

## Ejecutar con Docker Compose

Detén cualquier ejecución local de Express que esté usando el puerto `3000`. Con Docker Desktop iniciado, ejecuta:

```powershell
if (-not (Test-Path .env)) {
    Copy-Item .env.example .env
}

$env:MONGODB_URI = "mongodb://mongo:27017"
$env:APP_IMAGE = "tareas-devops:local"
docker compose up -d --build --wait
docker compose ps
```

| Servicio | Función | Acceso |
|---|---|---|
| `app` | Interfaz estática y API Express | [http://localhost:3000](http://localhost:3000) |
| `mongo` | MongoDB 8.0.38 | `mongo:27017` dentro de la red de Compose |

Compose espera a que MongoDB responda al *healthcheck* antes de iniciar Express. La base se guarda en el volumen `mongo-data`. Usa `docker compose down` para detener la demo y conservar los datos.

### Ejecutar la imagen aprobada

Para usar la imagen publicada por el pipeline con los mismos servicios y el mismo volumen:

```powershell
$env:MONGODB_URI = "mongodb://mongo:27017"
$env:APP_IMAGE = "ghcr.io/4ndr9x/proyecto-final-electiva:approved"
docker compose pull app
docker compose up -d --no-build --wait
```

Si GHCR solicita autenticación, inicia sesión con una cuenta que tenga acceso al paquete antes de descargar la imagen.

## Endpoints de la aplicación

| Método y ruta | Resultado |
|---|---|
| `GET /` | Interfaz de tareas. |
| `GET /api/tareas` | Lista de tareas. |
| `POST /api/tareas` | Crea una tarea a partir de `{ "titulo": "Preparar demo" }`. |
| `PATCH /api/tareas/:id` | Alterna el estado de una tarea. |
| `DELETE /api/tareas/:id` | Elimina una tarea. |
| `DELETE /api/tareas` | Elimina todas las tareas de la base configurada. |
| `GET /health` | Devuelve `{ "estado": "ok" }` cuando Express está operativo. |
| `GET /metrics` | Devuelve solicitudes, errores, total de tareas y tiempo de actividad. |

Cada tarea se representa con `id`, `titulo` y `completada`. Para verificar la persistencia durante la demo, crea una tarea, márcala como completada, reinicia Express o el servicio `app` y recarga la página. La tarea debe seguir completada.

## Pipeline de CI/CD

| Etapa | Cuándo se ejecuta | Qué comprueba o entrega |
|---|---|---|
| Validación | PR y push a `main` | Instala dependencias, ejecuta lint y pruebas, construye la imagen, valida Compose y comprueba `/`, `/health` y `/api/tareas` con la aplicación en contenedores. |
| Publicación | Push a `main` después de validar | Publica la imagen en GHCR con el SHA del commit y registra su digest. |
| Promoción | Después de publicar | Actualiza la etiqueta `approved` si el commit aún corresponde al último de `main`. |
| GitHub Pages | Push a `main` con `ENABLE_PAGES=true` | Publica el contenido estático de `public/`. La API y MongoDB se ejecutan mediante Docker Compose o en el entorno local. |

El workflow se encuentra en `.github/workflows/ci.yml`. La [ejecución del merge del bloque de Docker y CI/CD](https://github.com/4ndr9x/proyecto-final-electiva/actions/runs/47581271922) muestra la validación, la publicación y la promoción completadas.

## Salud, métricas y logs

Con la aplicación en ejecución, consulta los endpoints desde PowerShell:

```powershell
Invoke-RestMethod http://localhost:3000/health
Invoke-RestMethod http://localhost:3000/metrics
docker compose logs --tail 30 app
```

El último comando aplica al arranque con Docker. Usa `/health` para comprobar Express y `/api/tareas` para verificar también la lectura de MongoDB. La aplicación registra método, ruta, estado HTTP y tiempo de respuesta. En una terminal interactiva, los logs se muestran en formato legible. En contenedores, se emiten como JSON.

## Pruebas automatizadas

Desde la raíz, con las dependencias instaladas:

```powershell
npm run lint
npm test
```

| Comando | Alcance |
|---|---|
| `npm run lint` | Ejecuta ESLint sobre la aplicación, el JavaScript del frontend, las pruebas y las configuraciones. |
| `npm test` | Ejecuta las pruebas HTTP y unitarias con un repositorio en memoria. Exige 85 % de cobertura de líneas y 75 % de ramas en la capa HTTP y el repositorio en memoria. |
| `npm run test:integration` | Ejecuta únicamente las pruebas HTTP con el adaptador MongoDB real. |

Para ejecutar la integración, inicia una instancia de MongoDB exclusiva para pruebas. Ajusta el puerto a esa instancia. El workflow habilita su propio MongoDB y exige que la suite pase antes de publicar.

```powershell
$env:MONGODB_TEST_URI = "mongodb://127.0.0.1:37027"
$env:MONGODB_TEST_DB = "tareas_test_local"
npm run test:integration
```

`MONGODB_TEST_DB` es un prefijo opcional. Debe comenzar por `tareas_test_` y tener de 1 a 30 caracteres adicionales (letras, números o guiones bajos). La suite añade un sufijo único, comprueba la persistencia al reconectar y elimina únicamente su base al terminar. La cobertura de `npm test` mide Express y el repositorio en memoria. La integración comprueba el adaptador MongoDB por separado.

## Integrantes del proyecto

- Andres Perez | Matrícula: `2025-2077` - Sección: 7 (SDE-7-V)
- Jhan Bautista | Matrícula: `2025-2084` - Sección: 7 (SDE-7-V)
- Racherd Matos | Matrícula: `2025-2013` - Sección: 7 (SDE-7-V)
- Asael Abreu | Matrícula: `2025-1982` - Sección: 6 (SDE-6-V)
