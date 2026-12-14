/**
 * ZONA SEGURA DE LA PSICÓLOGA · Textos para el adoptante agregados en la fase A2.
 * Puedes cambiar las frases entre comillas sin miedo. Si cambias el CONSENTIMIENTO,
 * avisa: hay que subir CONSENT_VERSION en src/config/brand.ts.
 *
 * Estado de validación:
 * - consentimiento (CUM-04) ............ PENDIENTE VALIDACIÓN PSICÓLOGA Y LEGAL (A4)
 * - mayorDeEdad.ayudaMenores (CUM-05) .. PENDIENTE VALIDACIÓN PSICÓLOGA Y LEGAL (A4)
 * - mayorDeEdad.casilla (CUM-05) ....... PENDIENTE VALIDACIÓN PSICÓLOGA
 * - avisoPerfil (SEG-08) ............... PENDIENTE VALIDACIÓN PSICÓLOGA
 * - soloApadrinar (S2 · DOM-02) ........ PENDIENTE VALIDACIÓN PSICÓLOGA
 * - guardaTest (S2 · catálogo tras test)  PENDIENTE VALIDACIÓN PSICÓLOGA
 *
 * Tono: cálido, nunca "rechazado", sin rojo hacia el adoptante.
 */
export const TEXTOS_ADOPTANTE = {
  /** Casilla obligatoria, desmarcada por defecto, junto al consentimiento. */
  mayorDeEdad: {
    casilla: "Soy mayor de 18 años.",
    ayudaMenores: "¿Tienes menos de 18 años? Pídele a un adulto de tu casa que se postule: es quien firmará el acta y responderá por el animal.",
  },
  /**
   * Consentimiento Ley 1581 ampliado (CUM-04). Se arma así:
   * antesDelEnlace + [enlace a /privacidad] + despuesDelEnlace
   */
  consentimiento: {
    antesDelEnlace:
      "Autorizo de forma previa, expresa e informada el tratamiento de mis datos para gestionar esta solicitud y su seguimiento, y para verificar, de forma confidencial, si existen reportes comprobados de maltrato asociados a este número en otras organizaciones aliadas, según la ",
    enlace: "política de tratamiento de datos",
    despuesDelEnlace: " (Ley 1581 de 2012).",
  },
  /** Aviso en Inicio y Catálogo cuando este celular guarda el resultado del test (SEG-08). */
  avisoPerfil: {
    mensaje: "Este celular recuerda tu test",
    detalle: "Si el celular es prestado o compartido, bórralo al terminar. Se borra solo a los 30 días.",
    boton: "Borrar",
    confirmacion: "Listo: borramos tu test de este celular.",
  },
  /**
   * Ficha de la mascota cuando el test tiene una bandera de bienestar (DOM-02): solo se
   * ofrece "Apadrinar". {nombre} se reemplaza por el nombre del animal.
   */
  soloApadrinar: {
    titulo: "Tu forma de ayudar hoy: apadrinar",
    detalle:
      "Por lo que nos contaste en el test, hoy la mejor manera de acompañar a {nombre} es apadrinarlo: tu aporte cubre su comida, sus vacunas y sus cuidados mientras encuentra su hogar. Eso también le cambia la vida.",
    /** Si alguien intenta enviar otro tipo de solicitud (p. ej. con la app desactualizada). */
    envio: "Con lo que respondiste en el test, hoy puedes acompañar a este animal apadrinándolo. Elige «Apadrinar» para enviar tu solicitud.",
  },
  /** Aviso en el test cuando la persona quiso entrar al catálogo o a una ficha sin haberlo hecho. */
  guardaTest: {
    titulo: "Primero, conozcámonos",
    detalle:
      "Antes de conocer a los rescatados te hacemos 7 preguntas sobre tu hogar y tu rutina (unos 2 minutos). Así te mostramos con quién pueden ser felices juntos. Al terminar te llevamos a donde ibas.",
  },
} as const;
