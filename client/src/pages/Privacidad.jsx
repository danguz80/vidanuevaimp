import React from "react";

const Seccion = ({ titulo, children }) => (
  <section className="space-y-2">
    <h2 className="text-xl font-bold text-violet-900">{titulo}</h2>
    <div className="space-y-2 text-slate-700 leading-relaxed">{children}</div>
  </section>
);

export default function Privacidad() {
  return (
    <div className="bg-gradient-to-br from-violet-50 via-white to-indigo-50 px-4 py-16">
      <article className="mx-auto max-w-3xl space-y-8 rounded-2xl bg-white p-6 shadow-sm sm:p-10">
        <header className="space-y-2">
          <h1 className="text-3xl font-bold text-violet-900 sm:text-4xl" style={{ fontFamily: '"Playfair Display", Georgia, serif' }}>
            Política de privacidad
          </h1>
          <p className="text-sm text-slate-500">Iglesia Misión Pentecostés Templo Vida Nueva · vidanuevaimp.com</p>
        </header>

        <Seccion titulo="Qué datos tratamos">
          <p>
            Este sitio lo administra la Iglesia Misión Pentecostés Templo Vida Nueva. Solo tratamos los datos necesarios
            para la vida de la congregación:
          </p>
          <ul className="list-disc space-y-1 pl-6">
            <li>Los datos de los miembros registrados (nombre, contacto, fecha de nacimiento y datos de la iglesia), que ingresa la secretaría o el propio miembro.</li>
            <li>Los mensajes enviados desde el formulario de contacto, para poder responderlos.</li>
            <li>Los datos de las donaciones, para emitir los comprobantes.</li>
            <li>Los saludos de cumpleaños que los miembros escriben entre sí.</li>
          </ul>
        </Seccion>

        <Seccion titulo="Inicio de sesión con Google">
          <p>
            Si inicias sesión con tu cuenta de Google, solo usamos tu nombre y tu correo electrónico para identificarte
            como miembro. No accedemos a otros datos de tu cuenta.
          </p>
        </Seccion>

        <Seccion titulo="Conexión con YouTube">
          <p>
            La administración de la iglesia puede conectar la cuenta de YouTube del canal de la iglesia. Esa conexión se
            usa únicamente para leer los subtítulos de las transmisiones de los cultos y calcular en qué minuto comienza
            la predicación, para mostrar los sermones en este sitio. No publicamos, modificamos ni borramos nada en el
            canal, y la conexión se puede desconectar en cualquier momento desde el panel de administración o desde la
            cuenta de Google.
          </p>
          <p>
            El uso de la información recibida de las API de Google se ajusta a la{" "}
            <a className="text-violet-700 underline" href="https://developers.google.com/terms/api-services-user-data-policy" target="_blank" rel="noopener noreferrer">
              Política de datos de usuario de los servicios de API de Google
            </a>
            , incluidos sus requisitos de uso limitado.
          </p>
        </Seccion>

        <Seccion titulo="Con quién compartimos los datos">
          <p>
            No vendemos ni compartimos los datos con terceros para fines comerciales. Los datos se guardan en los
            servicios que usamos para alojar el sitio y solo los ven las personas de la iglesia que los necesitan para
            su labor (pastores, secretaría, tesorería y encargados de cada área).
          </p>
        </Seccion>

        <Seccion titulo="Tus derechos">
          <p>
            Puedes pedir ver, corregir o eliminar tus datos escribiendo a{" "}
            <a className="text-violet-700 underline" href="mailto:vidanuevaimp@gmail.com">vidanuevaimp@gmail.com</a>.
          </p>
        </Seccion>
      </article>
    </div>
  );
}
