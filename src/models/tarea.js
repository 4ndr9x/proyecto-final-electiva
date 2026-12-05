const mongoose = require('mongoose');

const tareaSchema = new mongoose.Schema({
  id: { type: Number, required: true, unique: true, validate: Number.isSafeInteger, min: 1 },
  titulo: { type: String, required: true, trim: true },
  completada: { type: Boolean, required: true, default: false }
}, { collection: 'tareas', versionKey: false });

module.exports = { Tarea: mongoose.model('Tarea', tareaSchema) };
