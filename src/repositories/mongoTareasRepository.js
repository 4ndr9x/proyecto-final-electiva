const { Tarea } = require('../models/tarea');

function tareaPublica({ id, titulo, completada }) {
  return { id, titulo, completada };
}

async function createMongoTareasRepository() {
  await Tarea.init();
  const contadores = Tarea.db.collection('contadores');
  const contadorTareas = { _id: 'tareas' };
  const ultimaTarea = await Tarea.findOne().sort({ id: -1 }).select('id').lean();
  // Conserva los IDs existentes al inicializar el contador.
  await contadores.updateOne(contadorTareas, { $max: { ultimoId: ultimaTarea?.id ?? 0 } }, { upsert: true });

  return {
    async listar() {
      const tareas = await Tarea.find().sort({ id: 1 }).lean();
      return tareas.map(tareaPublica);
    },
    async crear(titulo) {
      const { ultimoId } = await contadores.findOneAndUpdate(
        contadorTareas, { $inc: { ultimoId: 1 } }, { returnDocument: 'after' }
      );
      return tareaPublica(await Tarea.create({ id: ultimoId, titulo }));
    },
    async alternar(id) {
      const tarea = await Tarea.findOneAndUpdate(
        { id }, [{ $set: { completada: { $not: ['$completada'] } } }],
        { returnDocument: 'after', updatePipeline: true }
      ).lean();
      return tarea ? tareaPublica(tarea) : null;
    },
    async eliminar(id) {
      const { deletedCount } = await Tarea.deleteOne({ id });
      return deletedCount === 1;
    },
    async eliminarTodas() {
      await Tarea.deleteMany({});
    },
    async contar() {
      return Tarea.countDocuments();
    }
  };
}

module.exports = { createMongoTareasRepository };
