const { createMemoryTareasRepository } = require('../../src/repositories/memoryTareasRepository');

describe('Repositorio en memoria', () => {
  let repository;
  beforeEach(() => { repository = createMemoryTareasRepository(); });

  test('lista sin tareas al iniciar', async () => {
    await expect(repository.listar()).resolves.toEqual([]);
    await expect(repository.contar()).resolves.toBe(0);
  });

  test('crea tareas con identificadores numéricos consecutivos', async () => {
    await expect(repository.crear('Primera')).resolves.toEqual({ id: 1, titulo: 'Primera', completada: false });
    await expect(repository.crear('Segunda')).resolves.toMatchObject({ id: 2, titulo: 'Segunda' });
    await expect(repository.contar()).resolves.toBe(2);
  });

  test('alterna el estado y devuelve null cuando no existe', async () => {
    await repository.crear('Prueba');
    await expect(repository.alternar(1)).resolves.toMatchObject({ completada: true });
    await expect(repository.alternar(1)).resolves.toMatchObject({ completada: false });
    await expect(repository.alternar(100)).resolves.toBeNull();
  });

  test('elimina por ID y conserva la secuencia al vaciar el repositorio', async () => {
    await repository.crear('Primera');
    await repository.crear('Segunda');
    await expect(repository.eliminar(1)).resolves.toBe(true);
    await expect(repository.eliminar(1)).resolves.toBe(false);
    await expect(repository.contar()).resolves.toBe(1);
    await repository.eliminarTodas();
    await expect(repository.listar()).resolves.toEqual([]);
    await expect(repository.crear('Tercera')).resolves.toMatchObject({ id: 3 });
  });
});
