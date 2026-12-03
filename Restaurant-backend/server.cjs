
require('dotenv').config();

const express = require('express');
const swaggerUi = require('swagger-ui-express');

const documentoOpenApi = require('./openapi.json');
const rutasMesas = require('./rutas/mesas.cjs');
const rutasAutenticacion = require('./rutas/autenticacion.cjs');

const { inicializarUsuarios } = require('./datos/usuarios.cjs');

const {
  obtenerResumenCaja,
  obtenerMenu,
  registrarPlato
} = require('./rutas/pedidos.cjs');

const app = express();
const puerto = process.env.PORT || 3000;

app.use(express.json());

// Estado del servidor.
app.get('/api/v1/estado', (req, res) => {
  res.json({
    aplicacion: 'Panel administrativo del restaurante',
    estado: 'En funcionamiento'
  });
});

// Rutas de autenticación.
app.use('/api/v1/auth', rutasAutenticacion);

// Rutas de mesas.
app.use('/api/v1/mesas', rutasMesas);

// Rutas del menú.
app.get('/api/v1/menu', (req, res) => {
  res.json(obtenerMenu());
});

app.post('/api/v1/menu', registrarPlato);

// Reportes.
app.get('/api/v1/reportes/caja', (req, res) => {
  res.json(obtenerResumenCaja());
});

// Documentación Swagger.
app.use('/docs', swaggerUi.serve, swaggerUi.setup(documentoOpenApi));

// Iniciar el servidor después de preparar los datos.
async function iniciarServidor() {
  try {
    await inicializarUsuarios();

    app.listen(puerto, () => {
      console.log('Servidor iniciado correctamente.');
      console.log(`Estado: http://localhost:${puerto}/api/v1/estado`);
      console.log(`Mesas: http://localhost:${puerto}/api/v1/mesas`);
      console.log(`Autenticación: http://localhost:${puerto}/api/v1/auth`);
      console.log(`Swagger: http://localhost:${puerto}/docs/`);
    });
  } catch (error) {
    console.error('No se pudo iniciar el servidor:', error);
    process.exit(1);
  }
}

iniciarServidor();
