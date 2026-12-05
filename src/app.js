// Aplicación web mínima: lista de tareas + endpoints de salud y métricas.
const express = require('express');
const path = require('path');
const { createMemoryTareasRepository } = require('./repositories/memoryTareasRepository');

function registrarSolicitud({ nivel, metodo, ruta, estado, ms }) {
  if (process.env.NODE_ENV === 'test') return;
  if (!process.stdout.isTTY) {
    console.log(JSON.stringify({ nivel, metodo, ruta, estado, ms }));
    return;
  }

  const color = estado >= 500 ? 31 : estado >= 400 ? 33 : estado >= 300 ? 36 : 32;
  const codigo = process.env.NO_COLOR ? estado : `\x1b[${color}m${estado}\x1b[0m`;
  const hora = new Date().toTimeString().slice(0, 8);
  console.log(`${hora}  ${metodo.padEnd(7)} ${codigo}  ${String(ms).padStart(4)} ms  ${JSON.stringify(ruta)}`);
}

// Express 4 requiere manejar explícitamente los rechazos de rutas asíncronas.
const asyncRoute = handler => (req, res) => handler(req, res).catch(() => {
  res.status(500).json({ error: 'Error interno del servidor' });
});

function createApp({ tareasRepository = createMemoryTareasRepository() } = {}) {
  const app = express();
  const metricas = { solicitudes: 0, errores: 0, inicio: Date.now() };

  app.use((req, res, next) => {
    metricas.solicitudes++;
    const t0 = Date.now();
    res.on('finish', () => {
      if (res.statusCode >= 500) metricas.errores++;
      registrarSolicitud({ nivel: 'info', metodo: req.method, ruta: req.path, estado: res.statusCode, ms: Date.now() - t0 });
    });
    next();
  });

  app.use(express.json());
  app.use(express.static(path.join(__dirname, '..', 'public')));

  app.get('/health', (req, res) => res.json({ estado: 'ok' }));

  app.get('/metrics', asyncRoute(async (req, res) => res.json({
    solicitudes: metricas.solicitudes,
    errores: metricas.errores,
    tareas: await tareasRepository.contar(),
    segundosActivo: Math.round((Date.now() - metricas.inicio) / 1000)
  })));

  app.get('/api/tareas', asyncRoute(async (req, res) => res.json(await tareasRepository.listar())));

  app.post('/api/tareas', asyncRoute(async (req, res) => {
    const titulo = (req.body && typeof req.body.titulo === 'string') ? req.body.titulo.trim() : '';
    if (!titulo) return res.status(400).json({ error: 'El título es obligatorio' });
    const tarea = await tareasRepository.crear(titulo);
    res.status(201).json(tarea);
  }));

  app.patch('/api/tareas/:id', asyncRoute(async (req, res) => {
    const id = Number(req.params.id);
    const tarea = Number.isSafeInteger(id) && id > 0 ? await tareasRepository.alternar(id) : null;
    if (!tarea) return res.status(404).json({ error: 'Tarea no encontrada' });
    res.json(tarea);
  }));

  app.delete('/api/tareas/:id', asyncRoute(async (req, res) => {
    const id = Number(req.params.id);
    const eliminada = Number.isSafeInteger(id) && id > 0 && await tareasRepository.eliminar(id);
    if (!eliminada) return res.status(404).json({ error: 'Tarea no encontrada' });
    res.status(204).end();
  }));

  app.delete('/api/tareas', asyncRoute(async (req, res) => {
    await tareasRepository.eliminarTodas();
    res.status(204).end();
  }));

  return app;
}

module.exports = { createApp };
