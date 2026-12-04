import { ChevronDown, MessageCircle } from 'lucide-react';
import { Link } from 'wouter';
import type { Game } from '../lib/games';
import { GAMES } from '../lib/games';
import { SetupSteps } from './setup-steps';

const steps = [
  {
    image: '/images/profile-guide-register.webp',
    title: 'Create your Reborn account',
    description: <>Open <strong>Com Center → Register</strong>. Choose a login name and a password of at least 12 characters, then click <strong>Create Reborn account</strong>. Already registered? Use <strong>Sign in</strong>.</>,
  },
  {
    image: '/images/profile-guide-recover.webp',
    title: 'Save your recovery code',
    description: <>Save the code privately, then click <strong>I saved it — continue</strong>. You’ll need the code if you forget your password.</>,
  },
  {
    image: '/images/profile-guide-soldier.webp',
    title: 'Add your Battlefield soldier',
    description: <>Under <strong>Create your profile</strong>, choose a public Reborn handle. Enter your exact PC soldier name in the <strong>BF4, BF1, or BF6</strong> field and click <strong>Save profile</strong>. Editing later? Open <strong>Com Center → Profile</strong>.</>,
  },
];

export function ProfileQuickStart({ game, openCommunity }: { game: Game; openCommunity: () => void }) {
  return <details id="profile-setup" className="group panel mb-4 scroll-mt-28">
    <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-2 px-4 py-2.5 font-display font-bold uppercase marker:content-none [&::-webkit-details-marker]:hidden">
      Register and add your Battlefield soldier
      <ChevronDown className="size-4 shrink-0 group-open:rotate-180" aria-hidden />
    </summary>
    <div className="border-t border-line px-4 pb-4 pt-3">
      <div className="flex flex-wrap items-center gap-2">
        <button type="button" className="btn-primary min-h-11" onClick={openCommunity}><MessageCircle size={16} aria-hidden /> Open Com Center</button>
        <Link className="btn min-h-11" to={`/${game}/soldier`}>Find a {GAMES[game].short} soldier</Link>
      </div>
      <SetupSteps label="Reborn profile setup" steps={steps} />
      <p className="mt-4 text-sm text-dim">After saving, go to <strong>Home → Your soldier</strong> to check your stats. If the profile is unavailable, check the exact soldier name and game in Com Center. Reborn looks up public stats using the name you enter.</p>
    </div>
  </details>;
}
