
const nodemailer = require('nodemailer');

function correoConfigurado() {
  return Boolean(
    process.env.SMTP_HOST &&
    process.env.SMTP_USER &&
    process.env.SMTP_PASS
  );
}

async function enviarCorreoRecuperacion(destino, nombre, enlace) {
  if (!correoConfigurado()) {
    throw new Error('El servicio de correo no está configurado.');
  }

  const transporter = nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port: Number(process.env.SMTP_PORT || 587),
    secure: Number(process.env.SMTP_PORT) === 465,
    auth: {
      user: process.env.SMTP_USER,
      pass: process.env.SMTP_PASS
    }
  });

  await transporter.sendMail({
    from: process.env.SMTP_FROM || process.env.SMTP_USER,
    to: destino,
    subject: 'Recuperación de contraseña - Restaurante',
    text: `Hola ${nombre}. Para cambiar tu contraseña abre este enlace: ${enlace}. El enlace vence en 15 minutos.`,
    html: `
      <div style="font-family: Arial, sans-serif; padding: 20px;">
        <h2>Recuperación de contraseña</h2>
        <p>Hola ${nombre},</p>
        <p>Hemos recibido una solicitud para cambiar tu contraseña.</p>
        <p>
          <a href="${enlace}"
             style="background:#0033A0;color:white;padding:12px 20px;
             text-decoration:none;border-radius:6px;">
            Restablecer contraseña
          </a>
        </p>
        <p>Este enlace vence en 15 minutos.</p>
        <p>Si no solicitaste este cambio, ignora este mensaje.</p>
      </div>
    `
  });
}

module.exports = {
  correoConfigurado,
  enviarCorreoRecuperacion
};
