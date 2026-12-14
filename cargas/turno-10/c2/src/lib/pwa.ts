/**
 * Registro del Service Worker, actualización controlada e instalación PWA.
 * - Solo se registra en producción (en `npm run dev` el SW estorbaría).
 * - Nunca recarga la app sola mientras alguien llena un formulario: avisa
 *   "Nueva versión disponible" y la persona decide cuándo actualizar.
 */

export interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

type Listener = () => void;

const state = {
  installEvent: null as BeforeInstallPromptEvent | null,
  waitingWorker: null as ServiceWorker | null,
  listeners: new Set<Listener>(),
};

function emit() {
  state.listeners.forEach((l) => l());
}

export function subscribePwa(l: Listener): () => void {
  state.listeners.add(l);
  return () => state.listeners.delete(l);
}

export function getPwaState() {
  return { canInstall: state.installEvent !== null, updateReady: state.waitingWorker !== null };
}

export async function promptInstall(): Promise<boolean> {
  const ev = state.installEvent;
  if (!ev) return false;
  await ev.prompt();
  const choice = await ev.userChoice;
  state.installEvent = null;
  emit();
  return choice.outcome === "accepted";
}

export function applyUpdate(): void {
  const worker = state.waitingWorker;
  if (!worker) return;
  worker.postMessage({ type: "SKIP_WAITING" });
}

export function isIosSafariWithoutInstall(): boolean {
  const ua = navigator.userAgent;
  const isIos = /iPhone|iPad|iPod/.test(ua);
  const standalone = window.matchMedia("(display-mode: standalone)").matches || (navigator as Navigator & { standalone?: boolean }).standalone === true;
  return isIos && !standalone;
}

export function initPwa(): void {
  window.addEventListener("beforeinstallprompt", (e) => {
    e.preventDefault();
    state.installEvent = e as BeforeInstallPromptEvent;
    emit();
  });
  window.addEventListener("appinstalled", () => {
    state.installEvent = null;
    emit();
  });

  if (!import.meta.env.PROD || !("serviceWorker" in navigator)) return;

  // PERF-02: en la PRIMERA visita, clients.claim() del SW nuevo dispara
  // "controllerchange" sin que haya una versión anterior: recargar ahí borraba
  // lo que la persona estaba escribiendo. Solo se recarga si ya había un SW
  // controlando la página (es decir, una actualización aceptada con "Actualizar").
  const hadController = Boolean(navigator.serviceWorker.controller);
  let reloading = false;
  navigator.serviceWorker.addEventListener("controllerchange", () => {
    if (!hadController || reloading) return;
    reloading = true;
    window.location.reload();
  });

  window.addEventListener("load", () => {
    navigator.serviceWorker
      .register("/sw.js", { scope: "/" })
      .then((reg) => {
        const track = (worker: ServiceWorker | null) => {
          if (!worker) return;
          worker.addEventListener("statechange", () => {
            if (worker.state === "installed" && navigator.serviceWorker.controller) {
              state.waitingWorker = worker;
              emit();
            }
          });
        };
        if (reg.waiting && navigator.serviceWorker.controller) {
          state.waitingWorker = reg.waiting;
          emit();
        }
        reg.addEventListener("updatefound", () => track(reg.installing));
        // Revisa actualizaciones cada hora mientras la app esté abierta.
        setInterval(() => reg.update().catch(() => undefined), 60 * 60 * 1000);
      })
      .catch(() => {
        /* sin SW la app sigue funcionando online */
      });
  });
}
