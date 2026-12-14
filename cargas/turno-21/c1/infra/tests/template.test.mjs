/**
 * Revisión estática de infra/template.yaml (AWS-IA).
 * En este equipo no hay AWS SAM CLI, así que `sam validate` corre en CloudShell. Estas pruebas leen la plantilla como texto
 * (sin dependencias nuevas) y fijan lo que no debe cambiar por accidente: runtime, IAM mínimo, CORS, parámetros y salidas.
 */
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const plantilla = readFileSync(new URL("../template.yaml", import.meta.url), "utf8");
const sinComentarios = plantilla
  .split(/\r?\n/)
  .filter((l) => !/^\s*#/.test(l))
  .join("\n");

describe("infra/template.yaml", () => {
  it("es una plantilla SAM", () => {
    expect(sinComentarios).toMatch(/^Transform: AWS::Serverless-2016-10-31$/m);
    expect(sinComentarios).toMatch(/^AWSTemplateFormatVersion: "2010-09-09"$/m);
  });

  it("función revisar-foto: Node.js 22, arm64, 256 MB, 10 s, código en infra/src sin dependencias", () => {
    expect(sinComentarios).toMatch(/Runtime: nodejs22\.x/);
    expect(sinComentarios).toMatch(/Architectures:\s*\n\s*- arm64/);
    expect(sinComentarios).toMatch(/MemorySize: 256/);
    expect(sinComentarios).toMatch(/Timeout: 10\b/);
    expect(sinComentarios).toMatch(/CodeUri: src\//);
    expect(sinComentarios).toMatch(/Handler: revisar-foto\.handler/);
  });

  it("no usa ReservedConcurrentExecutions (las cuentas nuevas solo tienen 10 y el despliegue falla)", () => {
    expect(sinComentarios).not.toMatch(/ReservedConcurrent/i);
    expect(sinComentarios).not.toMatch(/ProvisionedConcurrency/i);
  });

  it("no empaqueta dependencias (sin BuildMethod ni layers)", () => {
    expect(sinComentarios).not.toMatch(/BuildMethod|Layers:|esbuild/);
  });

  it("HttpApi con POST /revisar-foto, throttling 2/5 y CORS solo para AllowedOrigin", () => {
    expect(sinComentarios).toMatch(/Type: AWS::Serverless::HttpApi/);
    expect(sinComentarios).toMatch(/Path: \/revisar-foto/);
    expect(sinComentarios).toMatch(/Method: POST/);
    expect(sinComentarios).toMatch(/ThrottlingRateLimit: 2\b/);
    expect(sinComentarios).toMatch(/ThrottlingBurstLimit: 5\b/);
    expect(sinComentarios).toMatch(/AllowOrigins:\s*\n\s*- !Ref AllowedOrigin/);
    expect(sinComentarios).toMatch(/AllowMethods:\s*\n\s*- POST\n/);
    expect(sinComentarios).toMatch(/AllowHeaders:\s*\n\s*- content-type\n/);
    expect(sinComentarios).not.toMatch(/AllowOrigins:[^\n]*\*|- "?\*"?\s*$/m);
  });

  it("parámetros: AllowedOrigin sin valor por defecto y UsarBedrock en \"false\"", () => {
    const bloque = sinComentarios.split(/^Parameters:\s*$/m)[1]?.split(/^\S/m)[0] ?? "";
    const origen = bloque.split(/^ {2}UsarBedrock:/m)[0];
    expect(origen).toMatch(/AllowedOrigin:/);
    expect(origen).not.toMatch(/Default:/);
    const bedrock = bloque.split(/^ {2}UsarBedrock:/m)[1] ?? "";
    expect(bedrock).toMatch(/Default: "false"/);
  });

  it("los parámetros llegan como variables de entorno", () => {
    expect(sinComentarios).toMatch(/ALLOWED_ORIGIN: !Ref AllowedOrigin/);
    expect(sinComentarios).toMatch(/USAR_BEDROCK: !Ref UsarBedrock/);
  });

  it("IAM mínimo: Rekognition (2 acciones) y Bedrock solo sobre Nova Lite", () => {
    expect(sinComentarios).toMatch(/rekognition:DetectLabels/);
    expect(sinComentarios).toMatch(/rekognition:DetectModerationLabels/);
    const acciones = [...sinComentarios.matchAll(/^\s*- (?:rekognition|bedrock|logs|s3|dynamodb|iam|\*):[\w*]+/gm)].map((m) => m[0].trim());
    expect(acciones.sort()).toEqual(["- bedrock:InvokeModel", "- rekognition:DetectLabels", "- rekognition:DetectModerationLabels"]);
    expect(sinComentarios).not.toMatch(/Action:\s*"?\*"?/);
    expect(sinComentarios).toMatch(/inference-profile\/us\.amazon\.nova-lite-v1:0/);
    for (const region of ["us-east-1", "us-east-2", "us-west-2"]) {
      expect(sinComentarios).toContain(`bedrock:${region}::foundation-model/amazon.nova-lite-v1:0`);
    }
    expect(sinComentarios).not.toMatch(/foundation-model\/\*/);
  });

  it("grupo de registros con retención de 7 días", () => {
    expect(sinComentarios).toMatch(/Type: AWS::Logs::LogGroup/);
    expect(sinComentarios).toMatch(/RetentionInDays: 7\b/);
  });

  it("la salida ApiUrl es la URL completa del POST", () => {
    const salidas = sinComentarios.split(/^Outputs:\s*$/m)[1] ?? "";
    expect(salidas).toMatch(/ApiUrl:/);
    expect(salidas).toMatch(/execute-api\.\$\{AWS::Region\}\.amazonaws\.com\/revisar-foto/);
  });

  it("sin secretos ni claves de acceso", () => {
    expect(plantilla).not.toMatch(/AKIA[0-9A-Z]{16}|aws_secret_access_key/i);
  });
});
