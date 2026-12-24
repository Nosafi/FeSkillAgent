"use client";

import Link from "next/link";
import { copy, type Locale } from "../lib/copy";

export function AppHeader({
  locale,
  onLocaleChange,
}: {
  locale: Locale;
  onLocaleChange: (locale: Locale) => void;
}) {
  const t = copy[locale];
  return (
    <header className="app-header">
      <Link className="wordmark" href="/">
        <span className="mark" aria-hidden="true">
          F/
        </span>
        {t.product}
      </Link>
      <nav aria-label="Primary">
        <Link href="/">{t.runs}</Link>
        <Link href="/scenarios">{t.scenarioLibrary}</Link>
        <Link href="/settings">{t.settings}</Link>
        <Link href="/metrics">{t.metrics}</Link>
        <button
          type="button"
          data-testid="web-language"
          onClick={() => onLocaleChange(locale === "en" ? "ru" : "en")}
        >
          {t.language}
        </button>
      </nav>
    </header>
  );
}
