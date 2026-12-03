const assert = require('node:assert/strict');

const puerto = process.env.PORT || 3000;
const urlMesas = `http://localhost:${puerto}/api/v1/mesas`;

// Usamos un número distinto en cada prueba para respetar las mesas existentes.
const numero = Date.now();
const urlMesaDePrueba = `${urlMesas}/${numero}`;

async function probarMesas() {
  // 1. Registrar una mesa para cuatro personas.
  const registro = await fetch(urlMesas, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ number: numero, capacity: 4 })
  });

  assert.equal(registro.status, 201, 'El registro debería responder 201.');
  console.log('1. Registro correcto.');

  // 2. Consultar la mesa y comprobar los datos que guardó el servidor.
  const consulta = await fetch(urlMesaDePrueba);
  assert.equal(consulta.status, 200, 'La consulta debería responder 200.');

  const mesa = await consulta.json();
  assert.equal(mesa.number, numero);
  assert.equal(mesa.capacity, 4);
  assert.equal(mesa.status, 'disponible');
  console.log('2. Consulta correcta: mesa disponible para 4 personas.');

  // 3. Ocupar la mesa y volver a consultarla para verificar el cambio.
  const cambio = await fetch(urlMesaDePrueba, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ status: 'ocupada' })
  });

  assert.equal(cambio.status, 200, 'La actualización debería responder 200.');

  const consultaActualizada = await fetch(urlMesaDePrueba);
  assert.equal(consultaActualizada.status, 200);
  const mesaActualizada = await consultaActualizada.json();
  assert.equal(mesaActualizada.status, 'ocupada');
  console.log('3. Actualización correcta: la mesa ahora está ocupada.');

  // 4. Eliminar la mesa de prueba y comprobar que dejó de existir.
  const eliminacion = await fetch(urlMesaDePrueba, { method: 'DELETE' });
  assert.equal(eliminacion.status, 200, 'La eliminación debería responder 200.');

  const consultaFinal = await fetch(urlMesaDePrueba);
  assert.equal(consultaFinal.status, 404, 'La mesa eliminada debería responder 404.');
  console.log('4. Eliminación correcta: la mesa ya no existe.');

  console.log('CRUD de mesas verificado.');
}

probarMesas().catch((error) => {
  console.error(`Falló la prueba de la mesa ${numero}:`, error.message);
  process.exitCode = 1;
});