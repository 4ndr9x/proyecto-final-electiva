# Manual de Operaciones y Observabilidad

Guía operativa para levantar, verificar, monitorear y recuperar la aplicación **Tareas DevOps** junto con el stack de observabilidad (**Grafana Alloy + Loki + Grafana**).

---

## 1. Requisitos previos y arranque

### Requisitos
- Docker Engine / Docker Desktop con Docker Compose v2 (`docker compose version`).
- `curl` (o PowerShell `curl.exe`) para pruebas HTTP.
- Puertos libres en el host: `3000` (aplicación) y `3001` (Grafana).

### Opción A: Modo standalone (antes de integrar el Bloque 3)
Levanta la aplicación junto con Alloy, Loki y Grafana:

```bash
docker compose -f compose.observabilidad.yml up -d --build
```

### Opción B: Combinado con el Compose del Bloque 3 (con MongoDB)
Suponiendo que el Compose del Bloque 3 se llama `compose.yml` (o `docker-compose.yml`) y define los servicios `app` y `mongo`:

```bash
docker compose -f compose.yml -f compose.observabilidad.yml up -d --build
```

> **Nota de integración:** Al pasar ambos archivos con `-f`, Docker Compose fusiona los servicios en la misma red interna. Si el servicio de la app en el Bloque 3 tiene el mismo nombre (`app`), conserva automáticamente `MONGODB_URI`, `MONGODB_DB=tareas_devops` y `depends_on: mongo`. Alloy descubre y etiqueta automáticamente todos los contenedores del proyecto (`app`, `mongo`, etc.) usando `com.docker.compose.service`.

Verifica que todos los contenedores estén activos:

```bash
docker compose -f compose.observabilidad.yml ps
```

---

## 2. URLs de acceso y red interna

| Servicio | URL local | Credenciales | Exposición |
| :--- | :--- | :--- | :--- |
| **Aplicación** | `http://localhost:3000` | N/A | Puerto `3000:3000` |
| **Grafana** | `http://localhost:3001` | `admin` / `admin` | Puerto `3001:3000` |
| **Loki** | `http://loki:3100` (solo red interna) | N/A | Sin puerto en host |
| **Alloy** | `http://alloy:12345` (solo red interna) | N/A | Sin puerto en host |

Loki y Alloy permanecen aislados dentro de la red interna de Docker Compose para evitar exposición innecesaria.

---

## 3. Verificación operativa paso a paso

Ejecuta estas llamadas desde la terminal (en Windows PowerShell usa `curl.exe` en lugar del alias `curl`):

### 3.1 Salud del servicio (`GET /health`)
```bash
curl -s http://localhost:3000/health
```
Respuesta esperada (`200 OK`):
```json
{"estado":"ok"}
```

### 3.2 Flujo de tareas (`GET`, `POST`, `PATCH /api/tareas`)
```bash
# Listar tareas
curl -s http://localhost:3000/api/tareas

# Crear una tarea
curl -s -X POST http://localhost:3000/api/tareas \
  -H "Content-Type: application/json" \
  -d '{"titulo":"Verificar monitoreo"}'

# Marcar/desmarcar la tarea 1 (en modo memoria; con MongoDB usa el _id devuelto)
curl -s -X PATCH http://localhost:3000/api/tareas/1
```

### 3.3 Métricas internas (`GET /metrics`)
```bash
curl -s http://localhost:3000/metrics
```
Respuesta esperada:
```json
{"solicitudes":5,"errores":0,"tareas":1,"segundosActivo":42}
```

**Cómo interpretar los campos:**
- `solicitudes`: total acumulado de peticiones HTTP recibidas desde que arrancó el proceso Node.js.
- `errores`: total acumulado de respuestas con código HTTP `>= 500`. En operación normal debe permanecer en `0`.
- `tareas`: cantidad actual de tareas registradas.
- `segundosActivo`: tiempo de actividad (`uptime`) del proceso en segundos; si vuelve a valores cercanos a `0`, indica que el contenedor se reinició.

---

## 4. Consulta y filtrado de logs en Grafana / Loki

La aplicación emite cada petición en `stdout` con formato JSON:
```json
{"nivel":"info","metodo":"GET","ruta":"/health","estado":200,"ms":2}
```

1. Abre **Grafana** en `http://localhost:3001` (`admin` / `admin`).
2. Ve a **Explore** (brújula en el menú izquierdo) y asegúrate de tener seleccionado el datasource **Loki** (configurado por defecto).
3. Usa consultas **LogQL** según lo que necesites investigar:

```logql
# Todos los logs JSON de la aplicación
{service="app"} | json | __error__=""

# Filtrar por ruta específica
{service="app"} | json | __error__="" | ruta="/api/tareas"

# Filtrar por código HTTP exacto (ej. 400 o 503)
{service=~"app|demo-error"} | json | __error__="" | estado=503

# Ver solo errores 5xx (>= 500)
{service=~"app|demo-error"} | json | __error__="" | estado >= 500

# Ver solicitudes lentas (más de 100 ms)
{service="app"} | json | __error__="" | ms > 100

# Ver logs crudos de MongoDB (no son JSON de la app)
{service="mongo"}
```

---

## 5. Lectura del dashboard provisionado

1. En Grafana ve a **Dashboards → Observabilidad → Observabilidad - App Tareas DevOps**.
2. Usa los filtros superiores:
   - **Servicio (`service`)**: selecciona `app`, `demo-error`, `mongo` o `All`.
   - **Ruta (`ruta`)**: filtra por `/health`, `/metrics`, `/api/tareas`, `/` o `All`.
   - **Código HTTP (`estado`)**: filtra por códigos puntuales (`200`, `201`, `400`, `404`, `500`, `503`) o patrón `5..`.
3. Paneles disponibles:
   - **Errores HTTP 5xx (últimos 2m)**: indicador verde en `0` cuando todo está sano; cambia a rojo al registrar `>= 1` error `5xx`.
   - **Volumen de solicitudes por código HTTP**: barras apiladas con el tráfico por intervalo, diferenciando respuestas `2xx`, `4xx` y `5xx`.
   - **Respuestas HTTP 5xx por servicio y ruta**: desglose de errores graves para identificar de inmediato qué endpoint falla.
   - **Latencia observada (promedio y p95)**: tiempo de respuesta en milisegundos (`ms`); un salto en `p95` suele anticipar lentitud en base de datos o saturación.
   - **Logs centralizados (JSON)**: listado en tiempo real con los filtros activos y detalle expandible de cada evento.

---

## 6. Prueba, respuesta y recuperación ante la alerta HTTP 5xx

La regla **Errores HTTP 5xx detectados** (en **Alerting → Alert rules → Observabilidad**) evalúa cada `10s` si existe **al menos un error HTTP `>= 500` en los últimos 2 minutos** (`for: 0s`, `noDataState: OK`).

### Escenario A: Antes de integrar MongoDB (evento `503` simulado)

1. **Emitir el error simulado**:
   ```bash
   docker compose -f compose.observabilidad.yml --profile demo-error run --rm demo-error
   ```
   Este contenedor temporal espera 5 segundos para ser descubierto por Alloy, escribe un log JSON idéntico al de la app con `"estado": 503` y finaliza limpiamente.
2. **Verificar la alerta activa**:
   - En Grafana ve a **Alerting → Alert rules → Observabilidad → Errores HTTP 5xx detectados**.
   - En ~10-20 segundos el estado cambiará de `Normal` a **`Firing`** (activa).
   - En el dashboard, el panel **Errores HTTP 5xx (últimos 2m)** mostrará `1` en rojo y el log `503` aparecerá en el panel de logs.
3. **Verificar recuperación automática**:
   - Sin generar nuevos errores `5xx`, espera **2 minutos** (ventana de evaluación de la regla).
   - Al no haber errores `5xx` en la ventana y estar configurado `noDataState: OK`, la alerta regresará automáticamente a **`Normal`**.

### Escenario B: Con MongoDB integrado (fallo real de base de datos)

1. **Simular caída de MongoDB**:
   ```bash
   docker compose -f compose.yml -f compose.observabilidad.yml stop mongo
   ```
2. **Provocar error `5xx` en la aplicación**:
   ```bash
   curl -i http://localhost:3000/api/tareas
   ```
   La aplicación responderá con un código `5xx` (por ejemplo `500` o `503`) y registrará el evento en JSON por `stdout`.
3. **Confirmar detección en Grafana**:
   - Verifica en **Alerting → Alert rules** que **Errores HTTP 5xx detectados** pasa a **`Firing`**.
   - Confirma en el dashboard o en **Explore** (`{service="app"} | json | estado >= 500`) la ruta afectada (`/api/tareas`) y verifica `errores` en `GET /metrics`.
4. **Restaurar MongoDB**:
   ```bash
   docker compose -f compose.yml -f compose.observabilidad.yml start mongo
   ```
5. **Confirmar recuperación operativa**:
   - Verifica `GET /health` (`200 OK`) y `GET /api/tareas` (`200 OK` con las tareas persistidas).
   - Espera **2 minutos** sin nuevos errores `5xx` y confirma en Grafana que la alerta vuelve a **`Normal`**.

---

## 7. Reinicio y restablecimiento conservando los datos de MongoDB

> **ADVERTENCIA:** **NO ejecutes `docker compose down -v`**. La bandera `-v` elimina todos los volúmenes nombrados, incluido el volumen de datos de **MongoDB**, provocando pérdida permanente de las tareas almacenadas.

### Reiniciar servicios sin recrear contenedores
```bash
# Standalone
docker compose -f compose.observabilidad.yml restart

# Combinado con Bloque 3
docker compose -f compose.yml -f compose.observabilidad.yml restart
```

### Detener y volver a levantar conservando todos los volúmenes (incluyendo MongoDB)
```bash
# Standalone
docker compose -f compose.observabilidad.yml down
docker compose -f compose.observabilidad.yml up -d --build

# Combinado con Bloque 3
docker compose -f compose.yml -f compose.observabilidad.yml down
docker compose -f compose.yml -f compose.observabilidad.yml up -d --build
```

`docker compose down` (sin `-v`) detiene y elimina contenedores y redes temporales, pero **preserva intactos** el volumen de MongoDB, `loki_data` y `grafana_data`.
