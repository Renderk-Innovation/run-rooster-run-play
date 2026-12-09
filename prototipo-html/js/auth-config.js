/* Run! Rooster Run! — configuración del inicio de sesión con Google y Facebook (Firebase Authentication).
   Estos valores NO son secretos: Firebase los pone en el código de la web a propósito. La seguridad la dan los
   «dominios autorizados» de Firebase y la configuración de cada proveedor (ver docs/login-social.md).
   Mientras apiKey esté vacío, los botones de Google y Facebook no se muestran y todo sigue con cuentas locales. */
window.RR_FIREBASE={
 apiKey:'',
 authDomain:'',      // p. ej. run-rooster-run.firebaseapp.com
 projectId:'',
 appId:''
};
// proveedores que se muestran (quitar 'facebook' mientras la app de Meta no esté aprobada)
window.RR_AUTH_PROVIDERS=['google','facebook'];
