import { t } from '../lib/i18n';
import { Link } from 'wouter';
import { useGame } from '../components/provider';
export default function Page() {
    const game = useGame();
    return <section className="panel p-6 space-y-5"><h1 className="text-3xl font-display uppercase">{t("Weapon mechanics")}</h1><p className="text-dim">{t("How the Reborn comparison calculator works. Values describe its model, not a guarantee of live-match results.")}</p>{[
            [t("Damage and range"), t("Damage changes with distance according to the weapon snapshot. The calculator uses the stored damage curve. Body multipliers, armor and game-specific rules can change the actual result.")],
            [t("Shots to kill"), t("The ideal number of hits is the target health divided by damage, rounded up. Misses and healing are not included.")],
            [t("Time to kill"), t("The first hit occurs at time zero. For automatic fire, firing time is (shots − 1) × 60 / rounds per minute. Projectile travel is shown separately.")],
            [t("Projectile travel"), t("The simple travel estimate is distance / muzzle velocity. It does not simulate full drag, gravity, network delay or moving targets.")],
            [t("Recoil, spread and attachments"), t("Compare stored recoil and spread values together with rate of fire and damage. Attachment modifiers are applied only where the snapshot provides supported values.")],
            [t("Source versions"), t("BF4, BF1 and BF6 data may come from different snapshots. A live patch can change balance before the archive updates. Check the weapon source note before drawing conclusions.")]
        ].map(([title, body]) => <article key={title} className="border-t border-line pt-4"><h2 className="text-xl mb-2">{title}</h2><p className="text-dim">{body}</p></article>)}<Link className="btn-primary" to={`/${game}/compare`}>{t("Open weapon comparison →")}</Link></section>;
}
