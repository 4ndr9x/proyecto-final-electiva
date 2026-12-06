const request = require('supertest');
const { createApp } = require('../../src/app');

describe('Registro HTTP', () => {
  const descriptorTTY = Object.getOwnPropertyDescriptor(process.stdout, 'isTTY');

  beforeEach(() => {
    const env = { ...process.env, NODE_ENV: 'production' };
    delete env.NO_COLOR;
    jest.replaceProperty(process, 'env', env);
    jest.spyOn(console, 'log').mockImplementation(() => {});
  });

  afterEach(() => {
    jest.restoreAllMocks();
    if (descriptorTTY) Object.defineProperty(process.stdout, 'isTTY', descriptorTTY);
    else delete process.stdout.isTTY;
  });

  function setTTY(value) {
    Object.defineProperty(process.stdout, 'isTTY', { value, configurable: true });
  }

  test('emite JSON sin incluir parámetros de consulta cuando la salida se redirige', async () => {
    setTTY(false);
    await request(createApp()).get('/health?ejemplo=valor').expect(200);
    expect(JSON.parse(console.log.mock.calls[0][0])).toEqual({
      nivel: 'info', metodo: 'GET', ruta: '/health', estado: 200, ms: expect.any(Number)
    });
  });

  test('muestra el código HTTP con color en una terminal y respeta NO_COLOR', async () => {
    setTTY(true);
    const app = createApp();
    await request(app).get('/no-existe').expect(404);
    expect(console.log).toHaveBeenLastCalledWith(expect.stringContaining('\x1b[33m404\x1b[0m'));
    process.env.NO_COLOR = '1';
    await request(app).get('/health').expect(200);
    const log = console.log.mock.lastCall[0];
    expect(log).toContain('200');
    expect(log).not.toContain('\x1b');
  });
});
