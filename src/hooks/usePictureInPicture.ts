import { useCallback, useRef, useState } from "react";

/** Document picture-in-picture (Chrome/Edge); not yet in the DOM type definitions. */
interface DocumentPip {
  requestWindow(options?: { width?: number; height?: number }): Promise<Window>;
}
declare global {
  interface Window {
    documentPictureInPicture?: DocumentPip;
  }
}

export interface PipApi {
  supported: boolean;
  /** The floating window while it is open; render into its document's body with a portal. */
  pipWindow: Window | null;
  open(): void;
}

/** Copies the page's styles, so the mini counter looks like the app. */
function copyStyles(pip: Window): void {
  for (const sheet of Array.from(document.styleSheets)) {
    try {
      const style = pip.document.createElement("style");
      style.textContent = Array.from(sheet.cssRules)
        .map((rule) => rule.cssText)
        .join("\n");
      pip.document.head.appendChild(style);
    } catch {
      // A cross-origin sheet (the web fonts) hides its rules: link it instead.
      if (sheet.href) {
        const link = pip.document.createElement("link");
        link.rel = "stylesheet";
        link.href = sheet.href;
        pip.document.head.appendChild(link);
      }
    }
  }
  const theme = document.documentElement.getAttribute("data-theme");
  if (theme) pip.document.documentElement.setAttribute("data-theme", theme);
}

/** A small always-on-top window for the counter, where the browser offers one. */
export function usePictureInPicture(): PipApi {
  const [pipWindow, setPipWindow] = useState<Window | null>(null);
  const current = useRef<Window | null>(null);
  const supported = typeof window !== "undefined" && "documentPictureInPicture" in window;

  const open = useCallback((): void => {
    const api = window.documentPictureInPicture;
    if (!api) return;
    if (current.current) {
      current.current.focus();
      return;
    }
    void api
      .requestWindow({ width: 300, height: 250 })
      .then((pip) => {
        copyStyles(pip);
        pip.document.body.className = "pip";
        pip.addEventListener("pagehide", () => {
          current.current = null;
          setPipWindow(null);
        });
        current.current = pip;
        setPipWindow(pip);
      })
      .catch(() => undefined);
  }, []);

  return { supported, pipWindow, open };
}
