/** Tipos de scripts/alcance-v2.mjs (plugin de PostCSS que limita la hoja V2 a [data-tema]). */
import type { Plugin } from "postcss";
export declare const ALCANCE: string;
export declare function conAlcance(selector: string): string;
export declare function alcanceV2(): Plugin;
