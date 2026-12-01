import { damageAt, rpmOf, type Weapon } from './weapons';

export const HIT_PATTERNS = ['body', 'opening-head', 'head'] as const;
export type HitPattern = typeof HIT_PATTERNS[number];

export type LoadoutScenario = { health: number; hitPattern: HitPattern; distance: number; travel: boolean };

export function scenarioDamage(weapon: Weapon, { health, hitPattern, distance, travel }: LoadoutScenario) {
  const body = damageAt(weapon, distance) * Math.max(1, weapon.pellets);
  if (!Number.isFinite(body) || body <= 0 || !Number.isFinite(health) || health <= 0) return null;
  if (hitPattern !== 'body' && (!Number.isFinite(weapon.hsMul) || weapon.hsMul <= 0)) return null;

  const firstHit = hitPattern === 'body' ? body : body * weapon.hsMul;
  const nextHit = hitPattern === 'head' ? firstHit : body;
  if (!Number.isFinite(firstHit) || firstHit <= 0 || !Number.isFinite(nextHit) || nextHit <= 0) return null;
  const shots = 1 + Math.max(0, Math.ceil((health - firstHit) / nextHit - 1e-9));
  const reloadNeeded = weapon.mag != null && weapon.mag > 0 && shots > weapon.mag;
  const rpm = rpmOf(weapon);
  const velocity = weapon.velocity;
  const flight = travel ? velocity && velocity > 0 && Number.isFinite(velocity) ? distance * 1000 / velocity : null : 0;
  const fire = shots === 1 ? 0 : Number.isFinite(rpm) && rpm > 0 ? (shots - 1) * 60_000 / rpm : null;
  return {
    firstHit, nextHit, shots, reloadNeeded,
    time: !reloadNeeded && flight != null && fire != null ? fire + flight : null,
  };
}

export function readScenario(params: URLSearchParams) {
  const bounded = (key: string, fallback: number, min: number, max: number) => {
    const value = params.get(key);
    if (value == null || !value.trim()) return fallback;
    const n = Number(value);
    return Number.isFinite(n) ? Math.max(min, Math.min(max, Math.round(n))) : fallback;
  };
  const mode = params.get('hits');
  return {
    health: bounded('health', 100, 1, 250),
    hitPattern: HIT_PATTERNS.includes(mode as HitPattern) ? mode as HitPattern : 'body' as const,
    distance: bounded('distance', 25, 0, 300),
    travel: params.get('travel') === '1',
  } satisfies LoadoutScenario;
}
