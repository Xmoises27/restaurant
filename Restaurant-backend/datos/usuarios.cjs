
const bcrypt = require('bcryptjs');

const usuarios = [];

let siguienteId = 1;

// Crear un usuario administrador ficticio al iniciar.
async function inicializarUsuarios() {
  if (usuarios.length > 0) return;

  const contrasenaHash = await bcrypt.hash('Admin12345', 10);

  usuarios.push({
    id: siguienteId++,
    nombre: 'Administrador',
    correo: 'admin@restaurante.com',
    contrasena: contrasenaHash,
    rol: 'Administrador'
  });

  console.log('Usuario administrador de prueba creado.');
}

module.exports = {
  usuarios,
  inicializarUsuarios
};
