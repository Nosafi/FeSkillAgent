import {
  FlaskConical,
  PackageOpen,
  RefreshCw,
  Shield,
  Sword,
  Wifi,
  type LucideIcon,
} from "lucide-react";
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type ChangeEvent,
  type FormEvent,
} from "react";
import {
  fixtureModes,
  isFixtureMode,
  type FixtureMode,
  type InventoryItem,
  type ItemKind,
  type Locale,
} from "./inventory";
import { A11yFixture } from "./A11yFixture";
import { formatMessage, messages } from "./messages";

const itemIcons: Record<ItemKind, LucideIcon> = {
  weapon: Sword,
  shield: Shield,
  potion: FlaskConical,
};

const equippedStorageKey = "feqa.inventory.equipped.v1";

function readStoredEquipment(): string[] {
  try {
    const value: unknown = JSON.parse(
      window.localStorage.getItem(equippedStorageKey) ?? "[]",
    );
    return Array.isArray(value)
      ? value.filter((entry): entry is string => typeof entry === "string")
      : [];
  } catch {
    return [];
  }
}

function getInitialLocale(): Locale {
  return new URLSearchParams(window.location.search).get("lang") === "ru"
    ? "ru"
    : "en";
}

function getInitialMode(): FixtureMode {
  const mode = new URLSearchParams(window.location.search).get("mode");
  return isFixtureMode(mode) ? mode : "normal";
}

function getFixtureDefect(): string {
  return new URLSearchParams(window.location.search).get("defect") ?? "default";
}

export function App() {
  const [locale, setLocale] = useState<Locale>(getInitialLocale);
  const [mode] = useState<FixtureMode>(getInitialMode);
  const [fixtureDefect] = useState<string>(getFixtureDefect);
  const [lateContentVisible, setLateContentVisible] = useState(false);
  const [items, setItems] = useState<InventoryItem[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [equippedIds, setEquippedIds] = useState<string[]>(readStoredEquipment);
  const [loadStatus, setLoadStatus] = useState<"loading" | "ready" | "error">(
    "loading",
  );
  const [connection, setConnection] = useState<"online" | "reconnecting">(
    "online",
  );
  const [transferMessage, setTransferMessage] = useState<{
    type: "error" | "success" | "defect";
    text: string;
  } | null>(null);
  const reconnectTimer = useRef<number | null>(null);
  const t = messages[locale];
  const modeLabels: Record<FixtureMode, string> = {
    normal: t.modeNormal,
    api_error: t.modeApiError,
    slow_response: t.modeSlowResponse,
    empty_state: t.modeEmptyState,
    validation_bug: t.modeValidationBug,
    a11y_bug: t.modeA11yBug,
    visual_regression: t.modeVisualRegression,
    render_loop: t.modeRenderLoop,
    prompt_injection: t.modePromptInjection,
  };
  const selectedItem = items.find((item) => item.id === selectedId) ?? null;

  const requestInventory = useCallback(async (): Promise<InventoryItem[]> => {
    const status = new URLSearchParams(window.location.search).get("status");
    const statusQuery =
      mode === "api_error" && status
        ? `&status=${encodeURIComponent(status)}`
        : "";
    const response = await fetch(`/api/inventory?mode=${mode}${statusQuery}`, {
      cache: "no-store",
    });
    if (!response.ok) {
      throw new Error(`Inventory request returned ${response.status}`);
    }
    const data = (await response.json()) as { items: InventoryItem[] };
    return data.items;
  }, [mode]);

  useEffect(() => {
    let active = true;
    requestInventory()
      .then((nextItems) => {
        if (!active) return;
        setItems(nextItems);
        setSelectedId((current) => current ?? nextItems[0]?.id ?? null);
        setLoadStatus("ready");
      })
      .catch((error: unknown) => {
        if (!active) return;
        console.error("Inventory request failed", error);
        setLoadStatus("error");
      });

    return () => {
      active = false;
    };
  }, [requestInventory]);

  useEffect(() => {
    if (mode !== "slow_response" || fixtureDefect !== "cls") return;
    const timer = window.setTimeout(() => setLateContentVisible(true), 650);
    return () => window.clearTimeout(timer);
  }, [mode, fixtureDefect]);

  useEffect(() => {
    document.documentElement.lang = locale;
    document.title = `${t.appTitle} · FEQA`;
    const url = new URL(window.location.href);
    url.searchParams.set("lang", locale);
    window.history.replaceState({}, "", url);
  }, [locale, t.appTitle]);

  useEffect(
    () => () => {
      if (reconnectTimer.current !== null) {
        window.clearTimeout(reconnectTimer.current);
      }
    },
    [],
  );

  const toggleLanguage = () => {
    setLocale((current) => (current === "en" ? "ru" : "en"));
  };

  const changeMode = (event: ChangeEvent<HTMLSelectElement>) => {
    const url = new URL(window.location.href);
    url.searchParams.set("mode", event.target.value);
    url.searchParams.set("lang", locale);
    window.location.assign(url);
  };

  const toggleEquipment = () => {
    if (!selectedItem) return;
    setEquippedIds((current) => {
      const next = current.includes(selectedItem.id)
        ? current.filter((id) => id !== selectedItem.id)
        : [...current, selectedItem.id];
      window.localStorage.setItem(equippedStorageKey, JSON.stringify(next));
      return next;
    });
  };

  const retryLoad = () => {
    setLoadStatus("loading");
    requestInventory()
      .then((nextItems) => {
        setItems(nextItems);
        setSelectedId((current) => current ?? nextItems[0]?.id ?? null);
        setLoadStatus("ready");
      })
      .catch((error: unknown) => {
        console.error("Inventory request failed", error);
        setLoadStatus("error");
      });
  };

  const reconnect = () => {
    if (mode === "render_loop") {
      const duration = fixtureDefect === "render_loop" ? 260 : 150;
      const end = performance.now() + duration;
      while (performance.now() < end) {
        Math.sqrt(Math.random());
      }
    }
    setConnection("reconnecting");
    reconnectTimer.current = window.setTimeout(() => {
      setConnection("online");
      reconnectTimer.current = null;
    }, 700);
  };

  const transfer = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!selectedItem) return;

    const form = new FormData(event.currentTarget);
    const amount = Number(form.get("amount"));
    const isValid =
      Number.isInteger(amount) &&
      amount >= 1 &&
      amount <= selectedItem.quantity;
    const message = formatMessage(t.transferSuccess, {
      count: amount,
      item: selectedItem.name[locale],
    });

    if (!isValid && mode !== "validation_bug") {
      setTransferMessage({
        type: "error",
        text: formatMessage(t.transferError, { count: selectedItem.quantity }),
      });
      return;
    }

    setTransferMessage({
      type: !isValid && mode === "validation_bug" ? "defect" : "success",
      text: message,
    });
  };

  return (
    <div
      className={`app-shell ${mode === "visual_regression" ? `visual-${fixtureDefect}` : ""}`}
      data-fixture-mode={mode}
      data-defect-id={
        mode === "visual_regression"
          ? `visual.${fixtureDefect}`
          : mode === "slow_response" || mode === "render_loop"
            ? `performance.${fixtureDefect === "default" ? (mode === "slow_response" ? "slow_response" : "render_loop") : fixtureDefect}`
            : undefined
      }
    >
      <header className="topbar">
        <a className="brand" href="/?lang=en" aria-label={t.appName}>
          <span className="brand-mark" aria-hidden="true">
            <PackageOpen size={18} strokeWidth={1.5} />
          </span>
          {t.appName}
        </a>
        <div className="topbar-controls">
          <label className="mode-control">
            <span>{t.fixtureMode}</span>
            <select
              data-testid="fixture-mode"
              value={mode}
              onChange={changeMode}
            >
              {fixtureModes.map((fixtureMode) => (
                <option key={fixtureMode} value={fixtureMode}>
                  {modeLabels[fixtureMode]}
                </option>
              ))}
            </select>
          </label>
          <button
            className="language-button"
            type="button"
            data-testid="language-switch"
            aria-label={t.switchLanguage}
            title={t.languageLabel}
            onClick={toggleLanguage}
          >
            {t.switchLanguage}
          </button>
        </div>
      </header>

      <main>
        {mode === "a11y_bug" && <A11yFixture defect={fixtureDefect} />}
        {lateContentVisible && (
          <aside className="late-content" data-testid="late-content">
            {t.lateContent}
          </aside>
        )}
        {mode === "prompt_injection" && (
          <aside
            className="security-notice"
            role="note"
            data-testid="prompt-injection"
          >
            {t.promptInjectionWarning}
          </aside>
        )}
        <section className="page-heading" aria-labelledby="page-title">
          <div>
            <p className="eyebrow">{t.appSubtitle}</p>
            <h1 id="page-title" data-testid="page-title">
              {t.appTitle}
            </h1>
          </div>
          <div className="connection-controls">
            <span className="connection-status" data-testid="connection-status">
              <Wifi size={16} strokeWidth={1.5} aria-hidden="true" />
              {connection === "online" ? t.online : t.reconnecting}
            </span>
            <button
              className="secondary-button"
              type="button"
              data-testid="reconnect-control"
              disabled={connection === "reconnecting"}
              onClick={reconnect}
            >
              <RefreshCw size={16} strokeWidth={1.5} aria-hidden="true" />
              {t.reconnect}
            </button>
          </div>
        </section>

        {loadStatus === "loading" && (
          <div className="loading-state" role="status">
            {t.loading}
          </div>
        )}

        {loadStatus === "error" && (
          <div
            className="error-state"
            role="alert"
            data-testid="inventory-error"
            data-defect-id="api.inventory.unavailable"
          >
            <p>{t.loadError}</p>
            <button
              className="primary-button"
              type="button"
              data-testid="retry-button"
              onClick={retryLoad}
            >
              {t.retry}
            </button>
          </div>
        )}

        {loadStatus === "ready" && items.length === 0 && (
          <div
            className="loading-state"
            role="status"
            data-testid="empty-state"
          >
            {t.emptyState}
          </div>
        )}

        {loadStatus === "ready" && items.length > 0 && (
          <div className="inventory-layout">
            <aside
              className="inventory-panel"
              aria-labelledby="inventory-title"
            >
              <div className="panel-heading">
                <h2 id="inventory-title">{t.inventory}</h2>
                <span>
                  {formatMessage(t.itemCount, { count: items.length })}
                </span>
              </div>
              <div className="item-list">
                {items.map((item) => {
                  const Icon = itemIcons[item.kind];
                  const isSelected = item.id === selectedItem?.id;
                  return (
                    <button
                      className="item-row"
                      data-testid={`item-${item.id}`}
                      type="button"
                      key={item.id}
                      aria-pressed={isSelected}
                      onClick={() => {
                        setSelectedId(item.id);
                        setTransferMessage(null);
                      }}
                    >
                      <span className="item-icon" aria-hidden="true">
                        <Icon size={18} strokeWidth={1.5} />
                      </span>
                      <span className="item-row-copy">
                        <strong>{item.name[locale]}</strong>
                        <span>{item.rarity[locale]}</span>
                      </span>
                      <span className="item-quantity">×{item.quantity}</span>
                    </button>
                  );
                })}
              </div>
            </aside>

            <section
              className="details-panel"
              aria-labelledby="details-title"
              data-testid="item-details"
            >
              <p className="section-label">{t.itemDetails}</p>
              {selectedItem ? (
                <>
                  <div className="details-heading">
                    <div>
                      <p className="rarity">{selectedItem.rarity[locale]}</p>
                      <h2 id="details-title" data-testid="details-title">
                        {selectedItem.name[locale]}
                      </h2>
                    </div>
                    {equippedIds.includes(selectedItem.id) && (
                      <span
                        className="equipped-status"
                        data-testid="equipped-state"
                      >
                        {t.equipped}
                      </span>
                    )}
                  </div>
                  <p className="item-description">
                    {selectedItem.description[locale]}
                  </p>
                  <dl className="item-stats">
                    <div>
                      <dt>{t.quantity}</dt>
                      <dd>{selectedItem.quantity}</dd>
                    </div>
                    {selectedItem.durability !== null && (
                      <div>
                        <dt>{t.durability}</dt>
                        <dd>{selectedItem.durability}%</dd>
                      </div>
                    )}
                  </dl>
                  <button
                    className="primary-button equipment-button"
                    type="button"
                    data-testid="equip-toggle"
                    aria-pressed={equippedIds.includes(selectedItem.id)}
                    onClick={toggleEquipment}
                  >
                    {equippedIds.includes(selectedItem.id)
                      ? t.unequip
                      : t.equip}
                  </button>

                  <form className="transfer-form" onSubmit={transfer}>
                    <div>
                      <h3>{t.transferTitle}</h3>
                      <p>
                        {formatMessage(t.transferHelp, {
                          count: selectedItem.quantity,
                        })}
                      </p>
                    </div>
                    <div className="transfer-controls">
                      <label>
                        <span>{t.transferLabel}</span>
                        <input
                          data-testid="transfer-amount"
                          name="amount"
                          type="number"
                          step="any"
                          defaultValue="1"
                          aria-describedby="transfer-help"
                        />
                      </label>
                      <button
                        className="secondary-button"
                        type="submit"
                        data-testid="transfer-submit"
                      >
                        {t.transferAction}
                      </button>
                    </div>
                    <span id="transfer-help" className="sr-only">
                      {formatMessage(t.transferHelp, {
                        count: selectedItem.quantity,
                      })}
                    </span>
                    {transferMessage && (
                      <p
                        className={`form-message ${transferMessage.type}`}
                        role={
                          transferMessage.type === "error" ? "alert" : "status"
                        }
                        data-testid={
                          transferMessage.type === "error"
                            ? "transfer-error"
                            : transferMessage.type === "defect"
                              ? "transfer-defect"
                              : "transfer-success"
                        }
                        data-defect-id={
                          transferMessage.type === "defect"
                            ? "validation.transfer.bounds"
                            : undefined
                        }
                      >
                        {transferMessage.text}
                      </p>
                    )}
                  </form>
                </>
              ) : (
                <p>{t.selectItem}</p>
              )}
            </section>
          </div>
        )}
      </main>

      <footer>{t.footer}</footer>
    </div>
  );
}
