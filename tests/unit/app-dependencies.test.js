const request = require('supertest');
const { createApp } = require('../../src/app');

describe('Express con repositorio simulado', () => {
  test('delega el listado en el repositorio inyectado', async () => {
    const tareasRepository = {
      listar: jest.fn().mockResolvedValue([{ id: 7, titulo: 'Mock', completada: false }]),
      crear: jest.fn(), alternar: jest.fn(), contar: jest.fn().mockResolvedValue(1)
    };
    const response = await request(createApp({ tareasRepository })).get('/api/tareas');
    expect(response.status).toBe(200);
    expect(response.body).toEqual([{ id: 7, titulo: 'Mock', completada: false }]);
    expect(tareasRepository.listar).toHaveBeenCalledTimes(1);
  });

  test('devuelve 500 si el repositorio falla', async () => {
    const tareasRepository = {
      listar: jest.fn().mockRejectedValue(new Error('fallo simulado')),
      crear: jest.fn(), alternar: jest.fn(), contar: jest.fn()
    };
    const app = createApp({ tareasRepository });
    const response = await request(app).get('/api/tareas');
    expect(response.status).toBe(500);
    expect(response.body).toEqual({ error: 'Error interno del servidor' });
    expect((await request(app).get('/metrics')).body.errores).toBe(1);
  });
});
