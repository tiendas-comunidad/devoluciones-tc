// Datos del proyecto de Firebase. Se llenan al crear el proyecto (consola de Firebase → Configuración del proyecto →
// Tus apps → app web). Mientras apiKey esté vacío, la página funciona en MODO DE PRUEBA con datos de ejemplo.
export const FIREBASE = {
  apiKey: 'AIzaSyBrkQheay8sc8QnI5SR-RMR-z-qF1urXJk',
  authDomain: 'devoluciones-tc.firebaseapp.com',
  projectId: 'devoluciones-tc',
  appId: '1:56905425986:web:3c8f46c38bcedcb71b79db',
};

// Las personas entran con un nombre de usuario (juan, ana.lopez…). Por dentro Firebase lo guarda como
// usuario@DOMINIO; no se manda ningún correo.
export const DOMINIO = 'usuarios.devoluciones-tc.app';
