import { t } from './lib/i18n';
import { lazy, Suspense } from "react";
import { Loader } from "./components/bits";
import { Redirect, Route, Switch, useParams, useLocation } from "wouter";
import { Provider, storedGame } from "./components/provider";
import { Layout } from "./components/layout";
import { PageBoundary } from "./components/page-boundary";
import { isGame } from "./lib/games";
const Home = lazy(() => import("./pages/home"));
const Servers = lazy(() => import("./pages/servers"));
const ServerPage = lazy(() => import("./pages/server"));
const Soldier = lazy(() => import("./pages/soldier"));
const SoldierCompare = lazy(() => import("./pages/soldier-compare"));
const CommunityHub = lazy(() => import("./pages/community-hub"));
const CombatAnalyst = lazy(() => import("./pages/combat-analyst"));
const Weapons = lazy(() => import("./pages/weapons"));
const WeaponPage = lazy(() => import("./pages/weapon"));
const Compare = lazy(() => import("./pages/compare"));
const Loadouts = lazy(() => import("./pages/loadouts"));
const LoadoutLabPage = lazy(() => import("./pages/compare").then(module => ({ default: module.LoadoutLabPage })));
const LaunchDoctor = lazy(() => import("./pages/launch-doctor"));
const Mechanics = lazy(() => import("./pages/mechanics"));
const Leaderboards = lazy(() => import("./pages/leaderboards"));
const DataBrowser = lazy(() => import("./pages/databrowser"));
const Ranks = lazy(() => import("./pages/ranks"));
const Themes = lazy(() => import("./pages/themes"));
const LauncherPage = lazy(() => import("./pages/launcher"));
const Battlescreen = lazy(() => import("./pages/battlescreen"));
const SettingsPage = lazy(() => import("./pages/settings"));
const SecondScreen = lazy(() => import("./pages/second-screen"));
const Connections = lazy(() => import("./pages/connections"));
const NotFound = lazy(() => import("./pages/not-found"));

function GameRoutes() {
  const { game } = useParams<{ game: string }>();
  if (!isGame(game)) return <NotFound />;
  return (
    <Switch>
      <Route path="/:game" component={Home} />
      <Route path="/:game/battlescreen" component={Battlescreen} />
      <Route path="/:game/second-screen" component={SecondScreen} />
      <Route path="/:game/settings" component={SettingsPage} />
      <Route path="/:game/connections" component={Connections} />
      <Route path="/:game/community" component={CommunityHub} />
      <Route path="/:game/community/event/:eventId" component={CommunityHub} />
      <Route path="/:game/community/:id" component={CommunityHub} />
      <Route path="/:game/analyst" component={CombatAnalyst} />
      <Route path="/:game/launcher" component={LauncherPage} />
      <Route path="/:game/servers">{() => <Servers key={game} />}</Route>
      <Route path="/:game/servers/:id" component={ServerPage} />
      <Route path="/:game/soldier" component={Soldier} />
      <Route path="/:game/soldier/:name" component={Soldier} />
      <Route path="/:game/soldier-compare" component={SoldierCompare} />
      <Route path="/:game/weapons" component={Weapons} />
      <Route path="/:game/weapons/:id" component={WeaponPage} />
      <Route path="/:game/compare" component={Compare} />
      <Route path="/:game/loadouts" component={Loadouts} />
      <Route path="/:game/loadout-lab" component={LoadoutLabPage} />
      <Route path="/bf4/launch-doctor" component={LaunchDoctor} />
      <Route path="/:game/mechanics" component={Mechanics} />
      <Route path="/:game/leaderboards" component={Leaderboards} />
      <Route path="/:game/databrowser" component={DataBrowser} />
      <Route path="/:game/ranks" component={Ranks} />
      <Route path="/:game/themes" component={Themes} />
      <Route component={NotFound} />
    </Switch>
  );
}

function App() {
  const [location] = useLocation();
  const game = location.split("/")[1];
  return (
    <Provider>
      <Layout>
        <PageBoundary key={location} game={isGame(game) ? game : storedGame()}>
        <Suspense fallback={<Loader label={t("Loading page")} />}>
        <Switch>
          <Route path="/">{() => <Redirect to={`/${storedGame()}`} replace />}</Route>
          <Route path="/:game" component={GameRoutes} />
          <Route path="/:game/*" component={GameRoutes} />
        </Switch>
        </Suspense>
        </PageBoundary>
      </Layout>
    </Provider>
  );
}

export default App;
