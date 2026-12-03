import { useEffect, useState } from "react";

/** Chromium's install-prompt event; not yet in the DOM type definitions. */
interface BeforeInstallPromptEvent extends Event {
  prompt(): Promise<unknown>;
}

export type PwaInstall =
  | { kind: "none" }
  /** The browser offered an install prompt we can open. */
  | { kind: "prompt"; install(): void }
  /** iOS Safari: installing is manual, through the Share menu. */
  | { kind: "ios" };

const installed = (): boolean =>
  (typeof window.matchMedia === "function" && window.matchMedia("(display-mode: standalone)").matches) ||
  (navigator as { standalone?: boolean }).standalone === true;

/** Whether, and how, this page can be kept as an app on the visitor's device. */
export function usePwaInstall(): PwaInstall {
  const [state, setState] = useState<PwaInstall>({ kind: "none" });

  useEffect(() => {
    // Inside the Claude runtime the storage note already offers its own install.
    if ("claude" in window || installed()) return;
    if (/iPhone|iPad|iPod/.test(navigator.userAgent)) setState({ kind: "ios" });

    const onPrompt = (event: Event): void => {
      event.preventDefault();
      const prompt = event as BeforeInstallPromptEvent;
      setState({
        kind: "prompt",
        install() {
          void prompt.prompt().catch(() => undefined);
          setState({ kind: "none" });
        },
      });
    };
    const onInstalled = (): void => setState({ kind: "none" });
    window.addEventListener("beforeinstallprompt", onPrompt);
    window.addEventListener("appinstalled", onInstalled);
    return () => {
      window.removeEventListener("beforeinstallprompt", onPrompt);
      window.removeEventListener("appinstalled", onInstalled);
    };
  }, []);

  return state;
}
