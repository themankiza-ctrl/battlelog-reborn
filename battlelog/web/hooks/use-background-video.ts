import { useEffect, useState } from "react";

const QUERY = "(min-width: 768px) and (prefers-reduced-motion: no-preference) and (prefers-reduced-data: no-preference)";
const FALLBACK = "(min-width: 768px) and (prefers-reduced-motion: no-preference)";

function saveData() {
  return (navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData === true;
}

/**
 * Whether the decorative background video should be in the page at all. CSS can
 * hide a video but not stop its download, so phones, reduced-motion and
 * data-saver visitors must never get the element.
 */
export function useBackgroundVideo(wanted: boolean) {
  const [allowed, setAllowed] = useState(false);
  useEffect(() => {
    if (!wanted) return setAllowed(false);
    // Browsers without prefers-reduced-data report the whole query as "not all".
    const known = matchMedia("(prefers-reduced-data: no-preference), (prefers-reduced-data: reduce)").matches;
    const media = matchMedia(known ? QUERY : FALLBACK);
    const update = () => setAllowed(media.matches && !saveData());
    update();
    media.addEventListener("change", update);
    return () => media.removeEventListener("change", update);
  }, [wanted]);
  return allowed;
}
