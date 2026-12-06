const request = require('supertest');
const { createApp } = require('../src/app');

describe('API de tareas', () => {
  let app;
  beforeEach(() => { app = createApp(); });

  test('GET /health responde ok', async () => {
    const r = await request(app).get('/health');
    expect(r.status).toBe(200);
    expect(r.body).toEqual({ estado: 'ok' });
  });

  test('GET /api/tareas devuelve una lista vacía al iniciar', async () => {
    const r = await request(app).get('/api/tareas');
    expect(r.status).toBe(200);
    expect(r.body).toEqual([]);
  });

  test('POST crea una tarea y GET la devuelve posteriormente', async () => {
    const creada = await request(app).post('/api/tareas').send({ titulo: 'Configurar pipeline' });
    expect(creada.status).toBe(201);
    expect(creada.body).toEqual({ id: 1, titulo: 'Configurar pipeline', completada: false });
    const listado = await request(app).get('/api/tareas');
    expect(listado.status).toBe(200);
    expect(listado.body).toEqual([creada.body]);
  });

  test('POST recorta los espacios al inicio y al final del título', async () => {
    const r = await request(app).post('/api/tareas').send({ titulo: '   Preparar demo   ' });
    expect(r.status).toBe(201);
    expect(r.body.titulo).toBe('Preparar demo');
  });

  test('POST sin título devuelve 400', async () => {
    const r = await request(app).post('/api/tareas').send({});
    expect(r.status).toBe(400);
    expect(r.body).toEqual({ error: 'El título es obligatorio' });
  });

  test('PATCH alterna el estado dos veces', async () => {
    await request(app).post('/api/tareas').send({ titulo: 'Escribir pruebas' });
    const primera = await request(app).patch('/api/tareas/1');
    expect(primera.status).toBe(200);
    expect(primera.body.completada).toBe(true);
    const segunda = await request(app).patch('/api/tareas/1');
    expect(segunda.status).toBe(200);
    expect(segunda.body.completada).toBe(false);
  });

  test('PATCH de una tarea inexistente devuelve 404', async () => {
    const r = await request(app).patch('/api/tareas/99');
    expect(r.status).toBe(404);
    expect(r.body).toEqual({ error: 'Tarea no encontrada' });
  });

  test('GET /metrics cuenta solicitudes y tareas', async () => {
    await request(app).post('/api/tareas').send({ titulo: 'Medir' });
    const r = await request(app).get('/metrics');
    expect(r.status).toBe(200);
    expect(r.body.tareas).toBe(1);
    expect(r.body.solicitudes).toBeGreaterThanOrEqual(2);
    expect(r.body).toHaveProperty('errores');
    expect(r.body).toHaveProperty('segundosActivo');
  });

  test('los datos de una instancia no aparecen en otra', async () => {
    const otraApp = createApp();
    await request(app).post('/api/tareas').send({ titulo: 'Solo en primera app' });
    const primera = await request(app).get('/api/tareas');
    const segunda = await request(otraApp).get('/api/tareas');
    expect(primera.body).toHaveLength(1);
    expect(segunda.body).toEqual([]);
  });

  test.each(['abc', '0', '1.5'])('PATCH y DELETE rechazan el ID %s', async id => {
    await request(app).patch('/api/tareas/' + id).expect(404);
    await request(app).delete('/api/tareas/' + id).expect(404);
  });

  test('DELETE individual y masivo actualizan el listado y las métricas', async () => {
    await request(app).post('/api/tareas').send({ titulo: 'Primera' }).expect(201);
    const segunda = await request(app).post('/api/tareas').send({ titulo: 'Segunda' }).expect(201);
    await request(app).delete('/api/tareas/1').expect(204);
    await request(app).delete('/api/tareas/1').expect(404);
    await request(app).get('/api/tareas').expect(200, [segunda.body]);
    await request(app).delete('/api/tareas').expect(204);
    await request(app).get('/api/tareas').expect(200, []);
    expect((await request(app).get('/metrics')).body.tareas).toBe(0);
  });
});
