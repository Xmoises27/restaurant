const express = require('express');
const pedidos = require('./pedidos.cjs');

const router = express.Router();

const mesas = [
  { table_id: 1, number: 10, capacity: 4, status: 'disponible' },
  { table_id: 2, number: 11, capacity: 2, status: 'ocupada' },
  { table_id: 3, number: 12, capacity: 6, status: 'disponible' }
];

let siguienteId = 4;

// Buscar la mesa que corresponde al número de la URL.
router.param('numero', (req, res, next, valor) => {
  const numero = Number(valor);

  if (!Number.isSafeInteger(numero) || numero < 1) {
    return res.status(400).json({
      mensaje: 'El número de mesa debe ser un entero positivo.'
    });
  }

  const mesa = mesas.find((mesaActual) => mesaActual.number === numero);

  if (!mesa) {
    return res.status(404).json({
      mensaje: `No existe una mesa con el número ${numero}.`
    });
  }

  req.mesa = mesa;
  next();
});

// Consultar todas las mesas.
router.get('/', (req, res) => {
  res.json(mesas);
});

// Consultar una mesa por su número.
router.get('/:numero', (req, res) => {
  res.json(req.mesa);
});

// Registrar una mesa.
router.post('/', (req, res) => {
  const { number, capacity } = req.body || {};

  if (!Number.isSafeInteger(number) || number < 1) {
    return res.status(400).json({
      mensaje: 'El número de mesa debe ser un entero positivo.'
    });
  }

  if (!Number.isSafeInteger(capacity) || capacity < 1) {
    return res.status(400).json({
      mensaje: 'La capacidad debe ser un entero positivo.'
    });
  }

  if (mesas.some((mesa) => mesa.number === number)) {
    return res.status(409).json({
      mensaje: `La mesa ${number} ya está registrada.`
    });
  }

  const nuevaMesa = {
    table_id: siguienteId,
    number,
    capacity,
    status: 'disponible'
  };

  mesas.push(nuevaMesa);
  siguienteId += 1;

  res.status(201).json(nuevaMesa);
});

// Cambiar el estado de una mesa.
router.patch('/:numero', (req, res) => {
  const { status } = req.body || {};

  if (status !== 'disponible' && status !== 'ocupada') {
    return res.status(400).json({
      mensaje: 'El estado debe ser disponible u ocupada.'
    });
  }

  req.mesa.status = status;
  res.json(req.mesa);
});

// Atender los pedidos de una mesa existente.
router.use('/:numero/pedidos', pedidos.router);

// Eliminar una mesa.
router.delete('/:numero', (req, res) => {
  if (pedidos.tienePedidos(req.mesa.table_id)) {
    return res.status(409).json({
      mensaje: 'La mesa tiene pedidos registrados y no se puede eliminar.'
    });
  }

  const posicion = mesas.indexOf(req.mesa);
  mesas.splice(posicion, 1);

  res.json({
    mensaje: `La mesa ${req.mesa.number} fue eliminada.`
  });
});

module.exports = router;