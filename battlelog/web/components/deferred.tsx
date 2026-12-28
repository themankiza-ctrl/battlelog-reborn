import { t } from '../lib/i18n';
import { Component, lazy, Suspense, type ComponentType, type ReactNode } from "react";

class ChunkBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  render() {
    if (!this.state.failed) return this.props.children;
    return <p role="alert" className="p-4 text-sm">{t("This part of the page could not load.")}{" "}<button type="button" className="underline" onClick={() => location.reload()}>{t("Reload")}</button></p>;
  }
}

/**
 * Loads part of the page shell in its own file. The shell sits outside the page
 * error boundary, so a failed download is contained here instead of blanking the app.
 */
export function deferred<Props extends object>(load: () => Promise<ComponentType<Props>>) {
  const Lazy = lazy(() => load().then(component => ({ default: component })));
  return {
    preload: () => { load().catch(() => { /* Reported when the part is opened. */ }); },
    Component: (props: Props) => <ChunkBoundary><Suspense fallback={null}><Lazy {...props} /></Suspense></ChunkBoundary>,
  };
}
