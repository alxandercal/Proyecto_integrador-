// Crea (o promueve) una cuenta SuperAdmin. Es la única forma de obtener el primer SuperAdmin,
// porque el registro público solo crea clientes.
//
// Uso (desde la raíz del proyecto):
//   npm run crear-superadmin -w BackEnd -- correo@ejemplo.com "Contraseña" "Nombre" "Apellido"
//
// Si el correo ya existe en Firebase, la contraseña es opcional y esa cuenta se promueve a SuperAdmin.
const { auth, firestore } = require('../src/config/firebase');
const { ROLES } = require('../src/utils/roles');

async function main() {
  const [email, password, nombre, apellido] = process.argv.slice(2);

  if (!email) {
    console.error('Uso: npm run crear-superadmin -w BackEnd -- correo@ejemplo.com "Contraseña" "Nombre" "Apellido"');
    process.exit(1);
  }

  let cuenta;
  try {
    cuenta = await auth.getUserByEmail(email);
    if (cuenta.disabled) await auth.updateUser(cuenta.uid, { disabled: false });
    console.log('La cuenta ya existía en Firebase: se promoverá a SuperAdmin.');
  } catch (error) {
    if (error.code !== 'auth/user-not-found') throw error;
    if (!password || password.length < 6) {
      console.error('Para crear la cuenta indica una contraseña de al menos 6 caracteres.');
      process.exit(1);
    }
    cuenta = await auth.createUser({
      email,
      password,
      displayName: `${nombre || 'Super'} ${apellido || 'Admin'}`,
    });
  }

  const referencia = firestore.collection('usuarios').doc(cuenta.uid);
  const existente = await referencia.get();

  const datos = { uid: cuenta.uid, email: email.toLowerCase(), rol: ROLES.SUPERADMIN, activo: true };
  if (!existente.exists) datos.creadoEn = new Date().toISOString();
  if (nombre || !existente.exists) datos.nombre = nombre || 'Super';
  if (apellido || !existente.exists) datos.apellido = apellido || 'Admin';

  await referencia.set(datos, { merge: true });
  console.log(`Listo: ${email} ahora es SuperAdmin (uid: ${cuenta.uid})`);
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error('Error:', error.message);
    process.exit(1);
  });
