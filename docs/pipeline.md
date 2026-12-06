# Pipeline CI/CD - Proyecto Final Electiva

## Objetivo

Automatizar la validación, construcción, publicación y
despliegue de la aplicación Express con MongoDB.

## Arquitectura del pipeline

```mermaid
flowchart TD
    A[Push o Pull Request] --> B[npm ci]
    B --> C[Lint]
    C --> D[Pruebas automatizadas]
    D --> E[Docker Build]
    E --> F{Validacion exitosa}
    F -->|No| G[Pipeline bloqueado]
    F -->|Si| H{Push a main}
    H -->|No| I[PR validado]
    H -->|Si| J[Publicar imagen GHCR]
    J --> K[Promover etiqueta approved]
    K --> L[Despliegue automatico]
    L --> M{Verificaciones HTTP}
    M -->|Correctas| N[Despliegue exitoso]
    M -->|Incorrectas| O[Rollback]
```

## Infraestructura

Docker Compose administra dos servicios:

- app: aplicación Node.js y Express.
- mongo: servidor MongoDB 8.0.12.

Los servicios se comunican mediante una red privada.

MongoDB utiliza un volumen denominado mongo-data,
montado en /data/db, para conservar los datos.

La aplicación se ejecuta con el usuario node,
sin privilegios de administrador.

## Integración continua

GitHub Actions realiza las siguientes validaciones:

- Instalación reproducible mediante npm ci.
- Análisis estático mediante npm run lint.
- Pruebas automatizadas mediante npm test.
- Pruebas de integración cuando estén disponibles.
- Construcción de la imagen Docker.
- Validación de Docker Compose.
- Comprobación de endpoints HTTP.
- Verificación del usuario sin privilegios.

Una validación fallida impide publicar nuevas imágenes.

Las pruebas de integración deberán ser obligatorias
cuando se complete el bloque 2.

## Publicación en GHCR

Las imágenes se publican en:

ghcr.io/4ndr9x/proyecto-final-electiva

Cada imagen se identifica mediante:

- SHA del commit.
- Digest SHA-256.
- Etiqueta approved para versiones autorizadas.

El workflow utiliza GITHUB_TOKEN con permiso
packages: write.

## Instalación local

Ejecutar desde CMD:

```cmd
copy .env.example .env
docker compose config
docker compose up -d --build
docker compose ps
```

## URL de demostración

http://localhost:3000

Endpoints de comprobación:

- GET /health
- GET /api/tareas

## Despliegue automático

El script scripts/deploy.ps1 realiza las siguientes acciones:

1. Consulta la imagen approved de GHCR.
2. Descarga la imagen.
3. Obtiene el digest.
4. Compara la imagen con la versión instalada.
5. Conserva una referencia de la versión anterior.
6. Actualiza exclusivamente el servicio app.
7. Comprueba los endpoints HTTP.
8. Ejecuta rollback si falla el despliegue.

La ejecución periódica se configura mediante el
Programador de tareas de Windows.

## Rollback manual

```cmd
set APP_IMAGE=tareas-devops:rollback
docker compose up -d --no-deps --no-build --pull never --force-recreate app
curl -i http://localhost:3000/health
curl -i http://localhost:3000/api/tareas
set APP_IMAGE=
```

Después de verificar el rollback, actualizar APP_IMAGE
en el archivo .env.

Desactivar temporalmente el despliegue automático si
la versión aprobada todavía presenta problemas.

## Persistencia

La actualización del servicio app conserva el volumen
de MongoDB.

No ejecutar docker compose down -v en el entorno
de demostración, ya que elimina los volúmenes.

La persistencia definitiva se verificará después de
integrar el bloque 1.

## Configuración del administrador

- Habilitar GitHub Actions.
- Permitir la publicación de paquetes en GHCR.
- Configurar el paquete como público.
- Proteger la rama main.
- Exigir las validaciones antes del merge.
- Instalar Docker Desktop en la máquina de demostración.
- Configurar la ejecución periódica del script.

## GitHub Pages

GitHub Pages es opcional y aloja únicamente contenido
estático. La demostración funcional utiliza Docker Compose.

## Evidencias

| Verificación | Estado |
| --- | --- |
| Docker build | Pendiente de registrar |
| Usuario sin privilegios | Pendiente de registrar |
| Docker Compose | Pendiente de registrar |
| MongoDB operativo | Pendiente de registrar |
| Pipeline exitoso | Verificado |
| Pipeline fallido | Pendiente |
| Despliegue local | Pendiente de registrar |
| Rollback automático | Pendiente de registrar |
| Publicación GHCR | Pendiente |
| Promoción approved | Pendiente |
| Despliegue periódico | Pendiente |
| Persistencia definitiva | Pendiente |

## Integración con el bloque 4

Los servicios de monitoreo podrán incorporarse mediante
un archivo Compose adicional.

La aplicación conserva los endpoints /health y /metrics
y los registros JSON en stdout.

## Dependencia del bloque 2

El pipeline se encuentra preparado para ejecutar pruebas
de integración con MongoDB.

Actualmente, el comando npm run test:integration está
pendiente de incorporación por parte del bloque 2.

Una vez integrado, su ejecución deberá ser obligatoria
para permitir la publicación de imágenes en GHCR.