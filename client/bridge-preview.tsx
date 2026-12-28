import { useEffect, useState, type MouseEvent } from 'react';
import { createRoot } from 'react-dom/client';
import { BridgeQuickStart } from '../battlelog/web/components/bridge-quick-start';
import en from '../battlelog/web/locales/en.json';
import sr from '../battlelog/web/locales/sr.json';
import './styles.css';
import './bridge-preview.css';

const strings = { en: en.bridgePreview, sr: sr.bridgePreview };
type Language = keyof typeof strings;

const initial: Language = new URLSearchParams(location.search).get('lang') === 'sr' ? 'sr' : 'en';

function BridgePreview() {
  const [language, setLanguage] = useState<Language>(initial);
  const [notice, setNotice] = useState(false);
  const text = strings[language];

  useEffect(() => {
    document.documentElement.lang = language === 'sr' ? 'sr-Latn' : 'en';
    document.title = text.title;
    history.replaceState(null, '', '?lang=' + language);
  }, [language, text]);

  // The panel is the real component. Only its language buttons work here.
  function onClickCapture(event: MouseEvent) {
    const control = (event.target as Element).closest<HTMLElement>('a, button');
    if (!control) return;
    const chosen = control.dataset.language;
    if (chosen === 'en' || chosen === 'sr') {
      setLanguage(chosen);
      setNotice(false);
      return;
    }
    event.preventDefault();
    event.stopPropagation();
    setNotice(true);
  }

  return <div className="bridge-preview"><main>
    <div onClickCapture={onClickCapture}><BridgeQuickStart language={initial} /></div>
    <p role="status" className="bridge-preview-note">{notice ? text.inert : text.note}</p>
  </main></div>;
}

createRoot(document.getElementById('root')!).render(<BridgePreview />);
