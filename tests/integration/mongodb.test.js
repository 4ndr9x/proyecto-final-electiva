const { randomUUID } = require('node:crypto');
const os = require('node:os');
const mongoose = require('mongoose');
const request = require('supertest');
const { createApp } = require('../../src/app');
const { createMongoTareasRepository } = require('../../src/repositories/mongoTareasRepository');

const uri = process.env.MONGODB_TEST_URI;
const prefijo = process.env.MONGODB_TEST_DB || 'tareas_test_local';
if (!uri) throw new Error('Define MONGODB_TEST_URI con una instancia exclusiva para pruebas.');
if (!/^tareas_test_[a-zA-Z0-9_]{1,30}$/.test(prefijo)) {
  throw new Error('MONGODB_TEST_DB debe comenzar por tareas_test_ y tener hasta 30 caracteres adicionales.');
}

const dbName = prefijo + '_' + randomUUID().replaceAll('-', '').slice(0, 16);
// Jest no proporciona la importación dinámica que usa el driver (NODE-7832).
const opcionesMongo = { dbName, serverSelectionTimeoutMS: 5000, runtimeAdapters: { os } };
let app;
let baseAbierta = false;

async function conectar() {
  await mongoose.connect(uri, opcionesMongo);
  baseAbierta = true;
  app = createApp({ tareasRepository: await createMongoTareasRepository() });
}

beforeAll(conectar);

afterAll(async () => {
  try {
    if (baseAbierta) {
      if (mongoose.connection.readyState !== 1) {
        await mongoose.connect(uri, opcionesMongo);
      }
      await mongoose.connection.dropDatabase();
    }
  } finally {
    await mongoose.disconnect();
  }
});

test('persiste una tarea completada al cerrar y reabrir la conexion', async () => {
  const creada = await request(app).post('/api/tareas').send({ titulo: 'Persistencia real' }).expect(201);
  const actualizada = await request(app).patch('/api/tareas/' + creada.body.id).expect(200);
  expect(actualizada.body).toEqual({ ...creada.body, completada: true });

  await mongoose.disconnect();
  await conectar();

  const lista = await request(app).get('/api/tareas').expect(200);
  expect(lista.body).toContainEqual(actualizada.body);
});

test('crea IDs unicos en paralelo y conserva el contador al vaciar la lista', async () => {
  const creadas = await Promise.all(Array.from({ length: 6 }, (_, indice) =>
    request(app).post('/api/tareas').send({ titulo: 'Concurrente ' + indice }).expect(201)
  ));
  const ids = creadas.map(({ body }) => body.id);
  expect(ids.every(Number.isSafeInteger)).toBe(true);
  expect(new Set(ids).size).toBe(ids.length);

  await request(app).delete('/api/tareas/' + ids[0]).expect(204);
  await request(app).delete('/api/tareas/' + ids[0]).expect(404);
  const lista = await request(app).get('/api/tareas').expect(200);
  expect(lista.body).toEqual(expect.arrayContaining(creadas.slice(1).map(({ body }) => body)));
  expect(lista.body.map(tarea => tarea.id)).not.toContain(ids[0]);
  await request(app).delete('/api/tareas').expect(204);
  await request(app).get('/api/tareas').expect(200, []);
  const siguiente = await request(app).post('/api/tareas').send({ titulo: 'Nueva' }).expect(201);
  expect(siguiente.body.id).toBeGreaterThan(Math.max(...ids));
});
