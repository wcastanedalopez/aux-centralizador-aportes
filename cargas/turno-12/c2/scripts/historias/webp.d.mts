export function chunksWebp(bytes: Uint8Array): Array<{ id: string; largo: number; inicio: number }>;
export function dimensionesWebp(bytes: Uint8Array): { ancho: number; alto: number };
export const CHUNKS_DE_METADATOS: string[];
export function metadatosEnWebp(bytes: Uint8Array): string[];
