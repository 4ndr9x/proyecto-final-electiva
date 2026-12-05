// Aplicación Express. El repositorio puede inyectarse para aislar las pruebas.
const express = require('express');
const path = require('path');
const { createInMemoryTareasRepository } = require('./repositories/in-memory-tareas-repository');

function createApp({ tareasRepository = createInMemoryTareasRepository() } = {}) {
  const app = express();
  app.use(express.json());
  app.use(express.static(path.join(__dirname, '..', 'public')));

  const metricas = { solicitudes: 0, errores: 0, inicio: Date.now() };

  app.use((req, res, next) => {
    metricas.solicitudes++;
    const t0 = Date.now();
    res.on('finish', () => {
      if (res.statusCode >= 500) metricas.errores++;
      if (process.env.NODE_ENV !== 'test') {
        console.log(JSON.stringify({ nivel: 'info', metodo: req.method, ruta: req.path, estado: res.statusCode, ms: Date.now() - t0 }));
      }
    });
    next();
  });

  app.get('/health', (req, res) => res.status(200).json({ estado: 'ok' }));

  app.get('/metrics', async (req, res, next) => {
    try {
      res.json({
        solicitudes: metricas.solicitudes,
        errores: metricas.errores,
        tareas: await tareasRepository.contar(),
        segundosActivo: Math.round((Date.now() - metricas.inicio) / 1000)
      });
    } catch (error) { next(error); }
  });

  app.get('/api/tareas', async (req, res, next) => {
    try { res.status(200).json(await tareasRepository.listar()); }
    catch (error) { next(error); }
  });

  app.post('/api/tareas', async (req, res, next) => {
    try {
      const titulo = (req.body && typeof req.body.titulo === 'string') ? req.body.titulo.trim() : '';
      if (!titulo) return res.status(400).json({ error: 'El título es obligatorio' });
      return res.status(201).json(await tareasRepository.crear(titulo));
    } catch (error) { return next(error); }
  });

  app.patch('/api/tareas/:id', async (req, res, next) => {
    try {
      const tarea = await tareasRepository.alternar(Number(req.params.id));
      if (!tarea) return res.status(404).json({ error: 'Tarea no encontrada' });
      return res.status(200).json(tarea);
    } catch (error) { return next(error); }
  });

  app.use((error, req, res, next) => {
    if (res.headersSent) return next(error);
    return res.status(500).json({ error: 'Error interno del servidor' });
  });

  return app;
}

module.exports = { createApp };
