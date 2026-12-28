import { useState, type MouseEvent } from 'react';
import { createRoot } from 'react-dom/client';
import { BridgeQuickStart } from '../battlelog/web/components/bridge-quick-start';
import { LanguageSwitch } from '../battlelog/web/components/language-switch';
import { t } from '../battlelog/web/lib/i18n';
import './styles.css';
import './bridge-preview.css';

document.title = t("Reborn Bridge — preview");

function BridgePreview() {
  const [notice, setNotice] = useState(false);

  // The panel is the real component, but its buttons do nothing here.
  function onClickCapture(event: MouseEvent) {
    if (!(event.target as Element).closest('a, button')) return;
    event.preventDefault();
    event.stopPropagation();
    setNotice(true);
  }

  return <div className="bridge-preview"><main>
    <div className="mb-3 flex justify-end"><LanguageSwitch /></div>
    <div onClickCapture={onClickCapture}><BridgeQuickStart /></div>
    <p role="status" className="bridge-preview-note">{notice
      ? t("Pairing checks require signing in on the published Reborn site. This HTML shows how the panel looks.")
      : t("HTML preview of the interface. Download, settings and pairing checks work on the published Reborn site.")}</p>
  </main></div>;
}

createRoot(document.getElementById('root')!).render(<BridgePreview />);
