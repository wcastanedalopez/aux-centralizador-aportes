/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_SUPABASE_URL?: string;
  readonly VITE_SUPABASE_ANON_KEY?: string;
  /** "1" = Modo Demo explícito en producción, sin base de datos (A3 · SEG-04). */
  readonly VITE_MODO_DEMO?: string;
  /** A4: "1" = despliegue con datos ficticios (aleya-demo). Permite los [PENDIENTE] del responsable y el Escudo compartido. */
  readonly VITE_DATOS_FICTICIOS?: string;
  /** A4: "1" = Escudo compartido entre organizaciones. Solo en la demo ("Función en revisión legal"). */
  readonly VITE_ESCUDO_COMPARTIDO?: string;
  /** S4 · D1: "1" = compila la interfaz V2 (Aleya 2.0). Apagada por defecto. Se lee en src/lib/entorno.ts. */
  readonly VITE_UI_V2?: string;
  /** S4 · D1: "1" = vista previa de la V2 (piezas sin backend, marcadas como demostración). */
  readonly VITE_UI_V2_PREVIEW?: string;
  /** AWS-IA: URL completa del POST de la API de revisión de fotos (salida ApiUrl de infra/). Sin ella no aparece "Revisar foto" (solo V2). */
  readonly VITE_IA_FOTO_URL?: string;
}

/** Constantes de compilación del plugin "aleya-ui-v2" (vite.config.ts). Úsalas solo desde src/lib/entorno.ts. */
declare const __ALEYA_UI_V2__: boolean;
declare const __ALEYA_UI_V2_PREVIEW__: boolean;

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
