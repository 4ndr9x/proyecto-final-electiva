# Bloque 2 — Pruebas automatizadas y calidad

## Implementado en esta rama

- Se conserva el conjunto de seis pruebas originales y se amplía la suite HTTP con Supertest.
- `createApp({ tareasRepository })` permite inyectar un repositorio. Si no se inyecta, utiliza el repositorio en memoria.
- El repositorio en memoria implementa `listar()`, `crear(titulo)`, `alternar(id)` y `contar()` como métodos asíncronos.
- Se agregan pruebas unitarias del repositorio y de Express con dependencias simuladas.
- Jest mide `src/app.js` y `src/repositories/in-memory-tareas-repository.js`, incluyendo archivos no importados por los tests. Umbrales globales iniciales: 85 % de líneas y 75 % de ramas.
- La suite MongoDB está separada y se ejecuta con `npm run test:integration`. No simula persistencia: queda pendiente conectar el adaptador real del Bloque 1.

## Comandos

```bash
npm ci
npm run lint
npm test
npm run test:integration
```

`npm test` no requiere MongoDB. La suite de integración requiere `MONGODB_TEST_URI` apuntando a un servidor/base de pruebas. La suite crea un nombre de base exclusivo por proceso y ejecución (`tareas_test_<pid>_<timestamp>`). No debe apuntar a desarrollo ni producción.

Ejemplo PowerShell:

```powershell
$env:MONGODB_TEST_URI = "mongodb://127.0.0.1:27017"
npm run test:integration
```

## Contrato de repositorio

```js
{
  listar(): Promise<Tarea[]>,
  crear(titulo): Promise<Tarea>,
  alternar(id): Promise<Tarea|null>,
  contar(): Promise<number>
}
```

La tarea pública conserva `id` numérico, `titulo` y `completada`.

## Alcance de cobertura

La cobertura de esta rama mide la capa HTTP (`src/app.js`) y el repositorio en memoria. Se excluye `src/server.js` porque es el punto de arranque del proceso y no forma parte de la lógica HTTP aislada. Cuando se integre el adaptador MongoDB, debe añadirse explícitamente al alcance y revisarse el porcentaje resultante.

## Pendientes de integración

1. ESLint: el entorno de preparación no permitió descargar paquetes del registro npm. Se conserva una comprobación sintáctica ejecutable como `npm run lint` y se incluye una configuración ESLint inicial (`.eslintrc.cjs`), pero aún falta incorporar ESLint y sus entradas al `package-lock.json` mediante `npm install --save-dev eslint` con acceso al registro. No considerar este punto como verificado.
2. MongoDB: integrar `src/repositories/mongo-tareas-repository.js` desde el Bloque 1, con exportación `createMongoTareasRepository({ uri, dbName })` y métodos `close()` y `cleanup()`; `cleanup()` debe eliminar únicamente la base temporal recibida en `dbName`. Después ejecutar la suite contra MongoDB real.
3. Coordinar los cambios de `package.json` y `package-lock.json` con el Bloque 1 antes del merge.

## Git / Pull Request

Crear la rama indicada por el mandato:

```bash
git switch -c feature/bloque-2-pruebas-calidad
```

Antes del PR, adjuntar salidas de `npm ci`, `npm run lint`, `npm test`, cobertura y, cuando exista el adaptador, `npm run test:integration`. No se afirma que las suites hayan sido ejecutadas en este entorno porque no fue posible instalar dependencias desde npm.
