const express = require('express');

const router = express.Router();

// Los precios se guardan en centavos: 550 centavos equivalen a 5,50 USD.
const platos = [
  { dish_id: 1, name: 'Hamburguesa', precioCentavos: 550 },
  { dish_id: 2, name: 'Pizza margarita', precioCentavos: 825 },
  { dish_id: 3, name: 'Ensalada mixta', precioCentavos: 400 }
];

const pedidos = [];
let siguienteIdPedido = 1;

// Convierte centavos a un importe con dos decimales para la respuesta JSON.
function mostrarImporte(centavos) {
  const unidades = Math.floor(centavos / 100);
  const fraccion = String(centavos % 100).padStart(2, '0');
  return `${unidades}.${fraccion}`;
}

// Construye la respuesta que verá el cliente en Swagger o en el panel.
function presentarPedido(pedido) {
  let totalCentavos = 0;

  const detalles = pedido.detalles.map((detalle) => {
    const subtotalCentavos = detalle.precioCentavos * detalle.quantity;
    totalCentavos += subtotalCentavos;

    return {
      dish_id: detalle.dish_id,
      name: detalle.name,
      quantity: detalle.quantity,
      unit_price: mostrarImporte(detalle.precioCentavos),
      subtotal: mostrarImporte(subtotalCentavos)
    };
  });

  return {
    order_id: pedido.order_id,
    table_id: pedido.table_id,
    status: pedido.status,
    order_date: pedido.order_date,
    notes: pedido.notes,
    currency: 'USD',
    detalles,
    total: mostrarImporte(totalCentavos),
    pago: pedido.pago ?? null
  };
}

// Consultar los pedidos de una mesa.
router.get('/', (req, res) => {
  const pedidosDeLaMesa = pedidos.filter(
    (pedido) => pedido.table_id === req.mesa.table_id
  );

  res.json(pedidosDeLaMesa.map(presentarPedido));
});

// Abrir un pedido.
router.post('/', (req, res) => {
  const { notes = '' } = req.body || {};

  if (typeof notes !== 'string') {
    return res.status(400).json({
      mensaje: 'La observación debe ser un texto.'
    });
  }

  const pedido = {
    order_id: siguienteIdPedido,
    table_id: req.mesa.table_id,
    status: 'abierto',
    order_date: new Date().toISOString(),
    notes: notes.trim(),
    detalles: []
  };

  pedidos.push(pedido);
  siguienteIdPedido += 1;

  res.status(201).json(presentarPedido(pedido));
});

// Agregar unidades de un plato a un pedido de esta mesa.
router.post('/:pedidoId/detalles', (req, res) => {
  const pedidoId = Number(req.params.pedidoId);

  if (!Number.isSafeInteger(pedidoId) || pedidoId < 1) {
    return res.status(400).json({
      mensaje: 'El identificador del pedido debe ser un entero positivo.'
    });
  }

  const pedido = pedidos.find(
    (actual) =>
      actual.order_id === pedidoId &&
      actual.table_id === req.mesa.table_id
  );

  if (!pedido) {
    return res.status(404).json({
      mensaje: 'El pedido indicado no existe en esta mesa.'
    });
  }

  if (pedido.status === 'cerrado') {
  return res.status(409).json({
    mensaje: 'El pedido está cerrado. No se pueden agregar más platos.'
  });
}

const { dish_id, quantity } = req.body || {};

  if (!Number.isSafeInteger(dish_id) || dish_id < 1) {
    return res.status(400).json({
      mensaje: 'El identificador del plato debe ser un entero positivo.'
    });
  }

  if (!Number.isSafeInteger(quantity) || quantity < 1) {
    return res.status(400).json({
      mensaje: 'La cantidad debe ser un entero positivo.'
    });
  }

  const plato = platos.find((actual) => actual.dish_id === dish_id);

  if (!plato) {
    return res.status(404).json({
      mensaje: 'El plato indicado no existe en el menú.'
    });
  }

  const detalle = pedido.detalles.find((actual) => actual.dish_id === dish_id);
  const precioCentavos = detalle?.precioCentavos ?? plato.precioCentavos;

  const totalActual = pedido.detalles.reduce(
    (suma, linea) => suma + linea.precioCentavos * linea.quantity,
    0
  );

  if (!Number.isSafeInteger(totalActual + precioCentavos * quantity)) {
    return res.status(400).json({
      mensaje: 'La cantidad enviada supera el importe que se puede calcular.'
    });
  }

  if (detalle) {
    detalle.quantity += quantity;
  } else {
    pedido.detalles.push({
      dish_id: plato.dish_id,
      name: plato.name,
      quantity,
      precioCentavos
    });
  }

  res.json(presentarPedido(pedido));
});

// Evitar que se elimine una mesa que tiene pedidos registrados.
function tienePedidos(tableId) {
  return pedidos.some((pedido) => pedido.table_id === tableId);
}

// Cerrar un pedido de la mesa seleccionada.
router.patch('/:pedidoId/cerrar', (req, res) => {
  const pedidoId = Number(req.params.pedidoId);

  if (!Number.isSafeInteger(pedidoId) || pedidoId < 1) {
    return res.status(400).json({
      mensaje: 'El identificador del pedido debe ser un entero positivo.'
    });
  }

  const pedido = pedidos.find(
    (actual) =>
      actual.order_id === pedidoId &&
      actual.table_id === req.mesa.table_id
  );

  if (!pedido) {
    return res.status(404).json({
      mensaje: 'El pedido indicado no existe en esta mesa.'
    });
  }

  pedido.status = 'cerrado';
  res.json(presentarPedido(pedido));
});

// Registrar el pago completo de un pedido cerrado.
router.post('/:pedidoId/pagos', (req, res) => {
  const pedidoId = Number(req.params.pedidoId);

  if (!Number.isSafeInteger(pedidoId) || pedidoId < 1) {
    return res.status(400).json({
      mensaje: 'El identificador del pedido debe ser un entero positivo.'
    });
  }

  const pedido = pedidos.find(
    (actual) =>
      actual.order_id === pedidoId &&
      actual.table_id === req.mesa.table_id
  );

  if (!pedido) {
    return res.status(404).json({
      mensaje: 'El pedido indicado no existe en esta mesa.'
    });
  }

  if (pedido.pago) {
    return res.status(409).json({
      mensaje: 'Este pedido ya tiene un pago registrado.'
    });
  }

  if (pedido.status !== 'cerrado') {
    return res.status(409).json({
      mensaje: 'Debes cerrar el pedido antes de registrar el pago.'
    });
  }

  if (pedido.detalles.length === 0) {
    return res.status(409).json({
      mensaje: 'El pedido está vacío. No hay un importe que cobrar.'
    });
  }

  const { method } = req.body || {};

  if (method !== 'efectivo' && method !== 'tarjeta') {
    return res.status(400).json({
      mensaje: 'El método de pago debe ser efectivo o tarjeta.'
    });
  }

  const cuenta = presentarPedido(pedido);

  pedido.pago = {
    order_id: pedido.order_id,
    method,
    amount: cuenta.total,
    currency: cuenta.currency,
    payment_date: new Date().toISOString()
  };

  res.status(201).json(pedido.pago);
});

// Resumir los pagos registrados durante la ejecución del servidor.
function obtenerResumenCaja() {
  let cantidadPagos = 0;
  const centavosPorMetodo = {
    efectivo: 0n,
    tarjeta: 0n
  };

  for (const pedido of pedidos) {
    const pago = pedido.pago;

    if (!pago) {
      continue;
    }

    // El módulo de pagos guarda el importe con dos decimales.
    // Por ejemplo, "19.25" se convierte en 1925 centavos.
    const centavos = BigInt(pago.amount.replace('.', ''));

    centavosPorMetodo[pago.method] += centavos;
    cantidadPagos += 1;
  }

  const totalCentavos = centavosPorMetodo.efectivo + centavosPorMetodo.tarjeta;

  function formatearCentavos(centavos) {
    const unidades = centavos / 100n;
    const fraccion = String(centavos % 100n).padStart(2, '0');
    return `${unidades}.${fraccion}`;
  }

  return {
    moneda: 'USD',
    cantidad_pagos: cantidadPagos,
    por_metodo: {
      efectivo: formatearCentavos(centavosPorMetodo.efectivo),
      tarjeta: formatearCentavos(centavosPorMetodo.tarjeta)
    },
    total_cobrado: formatearCentavos(totalCentavos)
  };
}

// Preparar el menú que verá el mesero.
function obtenerMenu() {
  return platos.map((plato) => ({
    dish_id: plato.dish_id,
    name: plato.name,
    unit_price: mostrarImporte(plato.precioCentavos),
    currency: 'USD'
  }));
}

// Los tres platos iniciales tienen los identificadores 1, 2 y 3.
let siguienteIdPlato = Math.max(...platos.map((plato) => plato.dish_id)) + 1;

function registrarPlato(req, res) {
  const { name, unit_price } = req.body || {};

  if (typeof name !== 'string' || name.trim().length === 0) {
    return res.status(400).json({
      mensaje: 'Escribe el nombre del plato.'
    });
  }

  // Acepta precios como "2.75", "2.50" o "10.00".
  if (typeof unit_price !== 'string' || !/^\d+\.\d{2}$/.test(unit_price)) {
    return res.status(400).json({
      mensaje: 'Escribe el precio como texto con dos decimales. Ejemplo: "2.75".'
    });
  }

  const precioCentavos = Number(unit_price.replace('.', ''));

  if (!Number.isSafeInteger(precioCentavos) || precioCentavos <= 0) {
    return res.status(400).json({
      mensaje: 'El precio debe ser mayor que cero y estar dentro del rango permitido.'
    });
  }

  const nombre = name.trim();
  const yaExiste = platos.some(
    (plato) => plato.name.toLowerCase() === nombre.toLowerCase()
  );

  if (yaExiste) {
    return res.status(409).json({
      mensaje: `Ya existe un plato con el nombre ${nombre}.`
    });
  }

  const nuevoPlato = {
    dish_id: siguienteIdPlato,
    name: nombre,
    precioCentavos
  };

  platos.push(nuevoPlato);
  siguienteIdPlato += 1;

  return res.status(201).json({
    dish_id: nuevoPlato.dish_id,
    name: nuevoPlato.name,
    unit_price: mostrarImporte(nuevoPlato.precioCentavos),
    currency: 'USD'
  });
}

module.exports = {
  router,
  tienePedidos,
  obtenerResumenCaja,
  obtenerMenu,
  registrarPlato
};