function createMemoryTareasRepository() {
  const tareas = new Map();
  let ultimoId = 0;

  return {
    async listar() {
      return [...tareas.values()];
    },
    async crear(titulo) {
      const tarea = { id: ++ultimoId, titulo, completada: false };
      tareas.set(tarea.id, tarea);
      return tarea;
    },
    async alternar(id) {
      const tarea = tareas.get(id);
      if (!tarea) return null;
      const actualizada = { ...tarea, completada: !tarea.completada };
      tareas.set(id, actualizada);
      return actualizada;
    },
    async eliminar(id) {
      return tareas.delete(id);
    },
    async eliminarTodas() {
      tareas.clear();
    },
    async contar() {
      return tareas.size;
    }
  };
}

module.exports = { createMemoryTareasRepository };
