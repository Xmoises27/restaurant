
const express = require('express');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const crypto = require('node:crypto');

const {
  usuarios
} = require('../datos/usuarios.cjs');

const {
  correoConfigurado,
  enviarCorreoRecuperacion
} = require('../servicios/correo.cjs');

const router = express.Router();

// Almacenamiento temporal de tokens de recuperación.
const tokensRecuperacion = [];

const DURACION_TOKEN = 15 * 60 * 1000;

function correoValido(correo) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(correo);
}

// REGISTRO DE USUARIOS
router.post('/registro', async (req, res) => {
  try {
    const { nombre, correo, contrasena } = req.body || {};

    if (
      typeof nombre !== 'string' ||
      !nombre.trim() ||
      typeof correo !== 'string' ||
      !correoValido(correo) ||
      typeof contrasena !== 'string' ||
      contrasena.length < 8
    ) {
      return res.status(400).json({
        mensaje: 'Verifica el nombre, correo y contraseña. La contraseña debe tener al menos 8 caracteres.'
      });
    }

    const correoNormalizado = correo.trim().toLowerCase();

    const existente = usuarios.find(
      usuario => usuario.correo === correoNormalizado
    );

    if (existente) {
      return res.status(409).json({
        mensaje: 'Este correo ya está registrado.'
      });
    }

    const hash = await bcrypt.hash(contrasena, 10);

    const nuevoUsuario = {
      id: Math.max(0, ...usuarios.map(u => u.id)) + 1,
      nombre: nombre.trim(),
      correo: correoNormalizado,
      contrasena: hash,
      rol: 'Empleado'
    };

    usuarios.push(nuevoUsuario);

    return res.status(201).json({
      mensaje: 'Usuario registrado correctamente.',
      usuario: {
        id: nuevoUsuario.id,
        nombre: nuevoUsuario.nombre,
        correo: nuevoUsuario.correo,
        rol: nuevoUsuario.rol
      }
    });

  } catch (error) {
    console.error('Error en registro:', error);

    return res.status(500).json({
      mensaje: 'Error al registrar el usuario.'
    });
  }
});

// INICIO DE SESIÓN
router.post('/login', async (req, res) => {
  try {
    const { correo, contrasena } = req.body || {};

    if (
      typeof correo !== 'string' ||
      typeof contrasena !== 'string'
    ) {
      return res.status(400).json({
        mensaje: 'Debes proporcionar correo y contraseña.'
      });
    }

    const correoNormalizado = correo.trim().toLowerCase();

    const usuario = usuarios.find(
      actual => actual.correo === correoNormalizado
    );

    if (!usuario) {
      return res.status(401).json({
        mensaje: 'Correo o contraseña incorrectos.'
      });
    }

    const coincide = await bcrypt.compare(
      contrasena,
      usuario.contrasena
    );

    if (!coincide) {
      return res.status(401).json({
        mensaje: 'Correo o contraseña incorrectos.'
      });
    }

    if (!process.env.JWT_SECRET) {
      throw new Error('Falta configurar JWT_SECRET.');
    }

    const token = jwt.sign(
      {
        id: usuario.id,
        correo: usuario.correo,
        rol: usuario.rol
      },
      process.env.JWT_SECRET,
      {
        expiresIn: '8h'
      }
    );

    return res.json({
      mensaje: 'Inicio de sesión correcto.',
      token,
      usuario: {
        id: usuario.id,
        nombre: usuario.nombre,
        correo: usuario.correo,
        rol: usuario.rol
      }
    });

  } catch (error) {
    console.error('Error en login:', error);

    return res.status(500).json({
      mensaje: 'Error al iniciar sesión.'
    });
  }
});

// SOLICITAR RECUPERACIÓN DE CONTRASEÑA
router.post('/solicitar-recuperacion', async (req, res) => {
  try {
    const { correo } = req.body || {};

    if (typeof correo !== 'string' || !correoValido(correo)) {
      return res.status(400).json({
        mensaje: 'Introduce un correo electrónico válido.'
      });
    }

    const correoNormalizado = correo.trim().toLowerCase();

    const usuario = usuarios.find(
      actual => actual.correo === correoNormalizado
    );

    // Misma respuesta para evitar revelar si existe una cuenta.
    const respuesta = {
      mensaje: 'Si el correo está registrado, recibirás instrucciones para recuperar tu contraseña.'
    };

    if (!usuario) {
      return res.json(respuesta);
    }

    // Eliminar solicitudes anteriores de este usuario.
    const anteriores = tokensRecuperacion.filter(
      item => item.usuarioId === usuario.id
    );

    for (const anterior of anteriores) {
      const indice = tokensRecuperacion.indexOf(anterior);
      if (indice !== -1) tokensRecuperacion.splice(indice, 1);
    }

    // Crear token aleatorio.
    const token = crypto.randomBytes(32).toString('hex');

    // Guardar solamente el hash del token.
    const tokenHash = crypto
      .createHash('sha256')
      .update(token)
      .digest('hex');

    tokensRecuperacion.push({
      usuarioId: usuario.id,
      tokenHash,
      expira: Date.now() + DURACION_TOKEN
    });

    const enlace = `${process.env.FRONTEND_URL || 'http://localhost:5173'}/restablecer-contrasena?token=${token}`;

    if (correoConfigurado()) {
      try {
        await enviarCorreoRecuperacion(
          usuario.correo,
          usuario.nombre,
          enlace
        );
      } catch (error) {
        const indice = tokensRecuperacion.findIndex(
          item => item.tokenHash === tokenHash
        );

        if (indice !== -1) {
          tokensRecuperacion.splice(indice, 1);
        }

        throw error;
      }
    } else if (process.env.NODE_ENV !== 'production') {
      // Solo para pruebas locales, sin correo configurado.
      respuesta.tokenPrueba = token;
      respuesta.enlacePrueba = enlace;

      console.log('TOKEN DE PRUEBA:', token);
      console.log('ENLACE DE PRUEBA:', enlace);
    } else {
      throw new Error('El correo no está configurado.');
    }

    return res.json(respuesta);

  } catch (error) {
    console.error('Error en recuperación:', error);

    return res.status(500).json({
      mensaje: 'No fue posible procesar la solicitud.'
    });
  }
});

// RESTABLECER CONTRASEÑA
router.post('/restablecer-contrasena', async (req, res) => {
  try {
    const { token, nuevaContrasena } = req.body || {};

    if (
      typeof token !== 'string' ||
      !/^[a-f0-9]{64}$/i.test(token) ||
      typeof nuevaContrasena !== 'string' ||
      nuevaContrasena.length < 8
    ) {
      return res.status(400).json({
        mensaje: 'Token inválido o contraseña demasiado corta.'
      });
    }

    const tokenHash = crypto
      .createHash('sha256')
      .update(token)
      .digest('hex');

    const indice = tokensRecuperacion.findIndex(
      item => item.tokenHash === tokenHash
    );

    if (indice === -1) {
      return res.status(400).json({
        mensaje: 'El enlace no existe o ya fue utilizado.'
      });
    }

    const solicitud = tokensRecuperacion[indice];

    if (Date.now() > solicitud.expira) {
      tokensRecuperacion.splice(indice, 1);

      return res.status(400).json({
        mensaje: 'El enlace ha caducado. Solicita uno nuevo.'
      });
    }

    const usuario = usuarios.find(
      actual => actual.id === solicitud.usuarioId
    );

    if (!usuario) {
      tokensRecuperacion.splice(indice, 1);

      return res.status(404).json({
        mensaje: 'No se encontró el usuario.'
      });
    }

    usuario.contrasena = await bcrypt.hash(
      nuevaContrasena,
      10
    );

    // Consumir el token para impedir que se reutilice.
    tokensRecuperacion.splice(indice, 1);

    return res.json({
      mensaje: 'Tu contraseña fue actualizada correctamente.'
    });

  } catch (error) {
    console.error('Error al restablecer contraseña:', error);

    return res.status(500).json({
      mensaje: 'No se pudo actualizar la contraseña.'
    });
  }
});

module.exports = router;
