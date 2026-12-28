import { t } from '../lib/i18n';
import { ChevronDown, MessageCircle } from 'lucide-react';
import { Link } from 'wouter';
import type { Game } from '../lib/games';
import { GAMES } from '../lib/games';
import { SetupSteps } from './setup-steps';

const steps = [
  {
    image: '/images/profile-guide-register.webp',
    title: t("Create your Reborn account"),
    description: <>{t("Open")}{" "}<strong>{t("Com Center → Register")}</strong>{t(". Choose a login name and a password of at least 12 characters, then click")}{" "}<strong>{t("Create Reborn account")}</strong>{t(". Already registered? Use")}{" "}<strong>{t("Sign in")}</strong>.</>,
  },
  {
    image: '/images/profile-guide-recover.webp',
    title: t("Save your recovery code"),
    description: <>{t("Save the code privately, then click")}{" "}<strong>{t("I saved it — continue")}</strong>{t(". You’ll need the code if you forget your password.")}</>,
  },
  {
    image: '/images/profile-guide-soldier.webp',
    title: t("Add your Battlefield soldier"),
    description: <>{t("Under")}{" "}<strong>{t("Create your profile")}</strong>{t(", choose a public Reborn handle. Enter your exact PC soldier name in the")}{" "}<strong>{t("BF4, BF1, or BF6")}</strong>{" "}{t("field and click")}{" "}<strong>{t("Save profile")}</strong>{t(". Editing later? Open")}{" "}<strong>{t("Com Center → Profile")}</strong>.</>,
  },
];

export function ProfileQuickStart({ game, openCommunity }: { game: Game; openCommunity: () => void }) {
  return <details id="profile-setup" className="group panel mb-4 scroll-mt-28">
    <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-2 px-4 py-2.5 font-display font-bold uppercase marker:content-none [&::-webkit-details-marker]:hidden">
      {t("Register and add your Battlefield soldier")}
      <ChevronDown className="size-4 shrink-0 group-open:rotate-180" aria-hidden />
    </summary>
    <div className="border-t border-line px-4 pb-4 pt-3">
      <div className="flex flex-wrap items-center gap-2">
        <button type="button" className="btn-primary min-h-11" onClick={openCommunity}><MessageCircle size={16} aria-hidden />{" "}{t("Open Com Center")}</button>
        <Link className="btn min-h-11" to={`/${game}/soldier`}>{t("Find a {0} soldier", GAMES[game].short)}</Link>
      </div>
      <SetupSteps label={t("Reborn profile setup")} steps={steps} />
      <p className="mt-4 text-sm text-dim">{t("After saving, go to")}{" "}<strong>{t("Home → Your soldier")}</strong>{" "}{t("to check your stats. If the profile is unavailable, check the exact soldier name and game in Com Center. Reborn looks up public stats using the name you enter.")}</p>
    </div>
  </details>;
}
