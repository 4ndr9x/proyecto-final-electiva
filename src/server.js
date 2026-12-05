require('dotenv').config({ quiet: true });
const mongoose = require('mongoose');
const { createApp } = require('./app');
const { createMongoTareasRepository } = require('./repositories/mongoTareasRepository');

async function start() {
  const uri = process.env.MONGODB_URI;
  const dbName = process.env.MONGODB_DB || 'tareas_devops';
  const port = process.env.PORT || 3000;

  if (!uri) {
    console.error('Falta MONGODB_URI. Configúrala en .env o en el entorno.');
    process.exitCode = 1;
    return;
  }

  let tareasRepository;
  try {
    await mongoose.connect(uri, { dbName, serverSelectionTimeoutMS: 5000 });
    tareasRepository = await createMongoTareasRepository();
  } catch {
    console.error('No se pudo conectar a MongoDB o inicializar la colección tareas. Revisa el servicio, MONGODB_URI y los permisos.');
    process.exit(1);
  }

  createApp({ tareasRepository }).listen(port, () => console.log(`Servidor escuchando en http://localhost:${port}`));
}

start();
