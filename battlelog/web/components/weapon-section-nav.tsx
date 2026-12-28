import { t } from '../lib/i18n';
import { Link } from "wouter";
import type { Game } from "../lib/games";

export function WeaponSectionNav({ game, view, selected }: { game: Game; view: "weapons" | "compare"; selected: number }) {
  return (
    <nav className="mb-4 flex flex-wrap gap-2" aria-label={t("Weapon tools")}>
      <Link className="section-tab" to={`/${game}/weapons`} aria-current={view === "weapons" ? "page" : undefined}>
        {t("Weapons")}
      </Link>
      <Link className="section-tab" to={`/${game}/compare`} aria-current={view === "compare" ? "page" : undefined}>
        {t("Compare")}{selected > 0 && ` (${selected})`}
      </Link>
    </nav>
  );
}
