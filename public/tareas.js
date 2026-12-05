const api = '/api/tareas';
const formulario = document.querySelector('#formulario');
const titulo = document.querySelector('#titulo');
const agregar = document.querySelector('#agregar');
const filtros = document.querySelector('#filtros');
const lista = document.querySelector('#lista');
const estado = document.querySelector('#estado');
const avance = document.querySelector('#avance');
const pieLista = document.querySelector('#pie-lista');
const eliminarTodas = document.querySelector('#eliminar-todas');
const aviso = document.querySelector('#aviso');
const error = document.querySelector('#error');
const reintentar = document.querySelector('#reintentar');

let tareas = [];
let filtro = 'todas';
let cargada = false;
let conectada = false;
let ocupada = false;

async function solicitar(url, opciones) {
  const respuesta = await fetch(url, { ...opciones, signal: AbortSignal.timeout(8000) });
  if (!respuesta.ok) throw new Error('La API no pudo atender la solicitud');
  if (respuesta.status === 204) return;
  return respuesta.json();
}

function actualizarControles() {
  const bloqueadas = ocupada || !conectada;
  agregar.disabled = bloqueadas;
  eliminarTodas.disabled = bloqueadas || !tareas.length;
  reintentar.disabled = ocupada;
  lista.querySelectorAll('input, button').forEach(control => {
    control.setAttribute('aria-disabled', String(bloqueadas));
  });
}

function pintarResumen() {
  const completadas = tareas.filter(tarea => tarea.completada).length;
  pieLista.hidden = false;
  avance.textContent = `${completadas} de ${tareas.length} completadas`;
}

function crearFila(tarea) {
  const fila = document.createElement('li');
  fila.className = tarea.completada ? 'tarea completada' : 'tarea';

  const etiqueta = document.createElement('label');
  const nombre = document.createElement('span');
  nombre.textContent = tarea.titulo;
  const casilla = document.createElement('input');
  casilla.type = 'checkbox';
  casilla.checked = tarea.completada;
  casilla.dataset.id = tarea.id;
  casilla.addEventListener('click', evento => {
    // La casilla refleja el estado confirmado por la API.
    evento.preventDefault();
    alternar(tarea);
  });

  etiqueta.append(casilla, nombre);
  const eliminar = document.createElement('button');
  eliminar.type = 'button';
  eliminar.className = 'eliminar';
  eliminar.dataset.id = tarea.id;
  eliminar.textContent = 'Eliminar';
  eliminar.setAttribute('aria-label', 'Eliminar: ' + tarea.titulo);
  eliminar.addEventListener('click', () => eliminarTarea(tarea.id));
  fila.append(etiqueta, eliminar);
  return fila;
}

function pintarLista() {
  const visibles = tareas.filter(tarea =>
    filtro === 'todas' || tarea.completada === (filtro === 'completadas')
  );
  const idEnFoco = lista.contains(document.activeElement) && document.activeElement.dataset.id;
  lista.replaceChildren(...visibles.map(crearFila));
  if (idEnFoco) {
    const siguiente = lista.querySelector('[data-id="' + idEnFoco + '"]')
      || filtros.querySelector('[aria-pressed="true"]');
    siguiente.focus();
  }

  if (!cargada || visibles.length || !aviso.hidden) {
    estado.textContent = '';
  } else {
    estado.textContent = tareas.length ? 'No hay tareas en este filtro.' : 'No hay tareas todavía.';
  }
  actualizarControles();
}

function mostrarError(mensaje) {
  conectada = false;
  aviso.hidden = false;
  error.textContent = mensaje;
}

async function cargar() {
  if (ocupada) return;
  ocupada = true;
  const focoEnReintentar = document.activeElement === reintentar;
  aviso.hidden = true;
  estado.textContent = 'Cargando tareas…';
  actualizarControles();
  try {
    const resultado = await solicitar(api, { cache: 'no-store' });
    if (!Array.isArray(resultado)) throw new Error('Respuesta inesperada');
    tareas = resultado;
    cargada = true;
    conectada = true;
    pintarResumen();
  } catch {
    mostrarError('No se pudo cargar la lista. Comprueba la conexión con la API y vuelve a intentarlo. En GitHub Pages, abre la aplicación desde el servidor Express para gestionar tareas.');
  } finally {
    ocupada = false;
    pintarLista();
    if (focoEnReintentar) (conectada ? titulo : reintentar).focus();
  }
}

async function guardar(operacion, mensajeError) {
  ocupada = true;
  actualizarControles();
  try {
    await operacion();
    pintarResumen();
  } catch {
    mostrarError(mensajeError);
  } finally {
    ocupada = false;
    pintarLista();
  }
}

formulario.addEventListener('submit', async evento => {
  evento.preventDefault();
  if (!conectada || ocupada) return;
  const texto = titulo.value.trim();
  if (!texto) {
    titulo.setCustomValidity('Escribe un título para la tarea.');
    titulo.reportValidity();
    return;
  }
  titulo.readOnly = true;
  const focoEnFormulario = formulario.contains(document.activeElement);
  await guardar(async () => {
    const tarea = await solicitar(api, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ titulo: texto })
    });
    tareas.push(tarea);
    titulo.value = '';
  }, 'No se pudo confirmar la creación. El texto se conservó. Reintenta cargar la lista para comprobar si la tarea se guardó.');
  titulo.readOnly = false;
  if (focoEnFormulario && document.activeElement === document.body) titulo.focus();
});

titulo.addEventListener('input', () => titulo.setCustomValidity(''));
reintentar.addEventListener('click', cargar);

async function alternar(tarea) {
  if (!conectada || ocupada) return;
  await guardar(async () => {
    const actualizada = await solicitar(api + '/' + tarea.id, { method: 'PATCH' });
    tareas = tareas.map(item => item.id === actualizada.id ? actualizada : item);
  }, 'No se pudo confirmar el cambio. La lista muestra el último estado confirmado. Reintenta cargarla para actualizarla.');
}

async function eliminarTarea(id) {
  if (!conectada || ocupada) return;
  await guardar(async () => {
    await solicitar(api + '/' + id, { method: 'DELETE' });
    tareas = tareas.filter(tarea => tarea.id !== id);
  }, 'No se pudo confirmar la eliminación. Reintenta cargar la lista para actualizarla.');
}

eliminarTodas.addEventListener('click', async () => {
  if (!conectada || ocupada || !tareas.length) return;
  if (!window.confirm('¿Eliminar todas las tareas, incluidas las que no muestra el filtro actual?')) return;
  await guardar(async () => {
    await solicitar(api, { method: 'DELETE' });
    tareas = [];
  }, 'No se pudo confirmar el borrado de la lista. Reintenta cargarla para actualizarla.');
  if (document.activeElement === document.body) (conectada ? titulo : reintentar).focus();
});

filtros.addEventListener('click', evento => {
  const boton = evento.target.closest('button[data-filtro]');
  if (!boton) return;
  filtro = boton.dataset.filtro;
  filtros.querySelectorAll('button').forEach(control => {
    control.setAttribute('aria-pressed', String(control === boton));
  });
  if (!ocupada || conectada) pintarLista();
});

cargar();
