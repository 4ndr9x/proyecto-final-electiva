/*
 * Suite preparada para el adaptador del Bloque 1.
 * Contrato esperado: src/repositories/mongo-tareas-repository.js exporta
 * createMongoTareasRepository({ uri, dbName }) y devuelve el contrato común.
 * No se sustituye esta suite por pruebas en memoria: deben demostrar persistencia real.
 */
const request = require('supertest');

const mongoUri = process.env.MONGODB_TEST_URI;
if (!mongoUri) {
  throw new Error('Falta MONGODB_TEST_URI. Define una URI de MongoDB exclusiva para pruebas antes de ejecutar npm run test:integration.');
}

let mongoose;
let createApp;
let createMongoTareasRepository;
let app;
let repository;
let dbName;

beforeAll(async () => {
  mongoose = require('mongoose');
  ({ createApp } = require('../../src/app'));
  try {
    ({ createMongoTareasRepository } = require('../../src/repositories/mongo-tareas-repository'));
  } catch (error) {
    throw new Error('No está disponible el adaptador MongoDB del Bloque 1 (src/repositories/mongo-tareas-repository.js). Integra ese adaptador para ejecutar las pruebas reales.');
  }
  dbName = `tareas_test_${process.pid}_${Date.now()}`;
  repository = await createMongoTareasRepository({ uri: mongoUri, dbName });
  app = createApp({ tareasRepository: repository });
});

afterAll(async () => {
  // El adaptador debe borrar exclusivamente la base temporal creada por esta suite.
  if (repository && typeof repository.cleanup === 'function') await repository.cleanup();
  if (repository && typeof repository.close === 'function') await repository.close();
  if (mongoose && mongoose.connection.readyState !== 0) await mongoose.disconnect();
});

test('crea, lee y actualiza tareas persistidas', async () => {
  const created = await request(app).post('/api/tareas').send({ titulo: 'Persistencia real' });
  expect(created.status).toBe(201);
  const read = await request(app).get('/api/tareas');
  expect(read.status).toBe(200);
  expect(read.body).toContainEqual(created.body);
  const updated = await request(app).patch(`/api/tareas/${created.body.id}`);
  expect(updated.status).toBe(200);
  expect(updated.body.completada).toBe(true);
});

test('la tarea se puede leer desde una segunda instancia conectada a la misma base', async () => {
  const secondRepository = await createMongoTareasRepository({ uri: mongoUri, dbName });
  try {
    const secondApp = createApp({ tareasRepository: secondRepository });
    const created = await request(app).post('/api/tareas').send({ titulo: 'Visible desde segunda instancia' });
    const read = await request(secondApp).get('/api/tareas');
    expect(read.status).toBe(200);
    expect(read.body).toContainEqual(created.body);
  } finally {
    if (typeof secondRepository.close === 'function') await secondRepository.close();
  }
});
