function createInMemoryTareasRepository(initialTasks = []) {
  const tareas = initialTasks.map((tarea) => ({ ...tarea }));
  let siguienteId = tareas.reduce((max, tarea) => Math.max(max, tarea.id), 0) + 1;

  return {
    async listar() { return tareas.map((tarea) => ({ ...tarea })); },
    async crear(titulo) {
      const tarea = { id: siguienteId++, titulo, completada: false };
      tareas.push(tarea);
      return { ...tarea };
    },
    async alternar(id) {
      const tarea = tareas.find((item) => item.id === id);
      if (!tarea) return null;
      tarea.completada = !tarea.completada;
      return { ...tarea };
    },
    async contar() { return tareas.length; }
  };
}

module.exports = { createInMemoryTareasRepository };
