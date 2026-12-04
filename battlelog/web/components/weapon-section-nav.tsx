import { Link } from "wouter";
import type { Game } from "../lib/games";

export function WeaponSectionNav({ game, view, selected }: { game: Game; view: "weapons" | "compare"; selected: number }) {
  return (
    <nav className="mb-4 flex flex-wrap gap-2" aria-label="Weapon tools">
      <Link className="section-tab" to={`/${game}/weapons`} aria-current={view === "weapons" ? "page" : undefined}>
        Weapons
      </Link>
      <Link className="section-tab" to={`/${game}/compare`} aria-current={view === "compare" ? "page" : undefined}>
        Compare{selected > 0 && ` (${selected})`}
      </Link>
    </nav>
  );
}
