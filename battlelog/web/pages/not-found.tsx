import { t } from '../lib/i18n';
import { Link } from "wouter";
import { useGame } from "../components/provider";
export default function NotFound() {
  const game = useGame();
  return <section className="panel px-6 py-16 text-center"><p className="font-display text-sm text-accent">{t("404 · OUT OF BOUNDS")}</p><h1 className="my-4 font-display text-4xl uppercase">{t("This page is off the map.")}</h1><p className="mb-6 text-dim">{t("The game, page or item you requested could not be found.")}</p><div className="flex flex-wrap justify-center gap-3"><Link className="btn btn-accent" to={`/${game}`}>{t("Return home")}</Link><Link className="btn" to={`/${game}/weapons`}>{t("Weapon database")}</Link></div></section>;
}
