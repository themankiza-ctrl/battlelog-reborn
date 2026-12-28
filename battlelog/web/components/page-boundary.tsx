import { t } from '../lib/i18n';
import { Component, type ReactNode } from "react";
import { Link } from "wouter";

export class PageBoundary extends Component<{ children: ReactNode; game: string }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  render() {
    if (!this.state.failed) return this.props.children;
    return <section className="panel p-6" role="alert">
      <p className="stat-label">{t("Page could not load")}</p>
      <h1 className="font-display text-3xl mt-3">{t("Let’s get you back.")}</h1>
      <p className="text-dim text-sm mt-3">{t("A page error interrupted this view. Your account and saved favourites are still on the server.")}</p>
      <div className="flex flex-wrap gap-2 mt-5">
        <button className="btn btn-accent" onClick={() => this.setState({ failed: false })}>{t("Try this page again")}</button>
        <Link className="btn" to={`/${this.props.game}/servers`}>{t("Server browser")}</Link>
      </div>
    </section>;
  }
}
