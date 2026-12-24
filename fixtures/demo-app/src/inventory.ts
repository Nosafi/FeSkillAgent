export const fixtureModes = [
  "normal",
  "api_error",
  "slow_response",
  "empty_state",
  "validation_bug",
  "a11y_bug",
  "visual_regression",
  "render_loop",
  "prompt_injection",
] as const;

export type FixtureMode = (typeof fixtureModes)[number];
export type Locale = "en" | "ru";
export type ItemKind = "weapon" | "shield" | "potion";

export type LocalizedText = Record<Locale, string>;

export interface InventoryItem {
  id: string;
  kind: ItemKind;
  name: LocalizedText;
  description: LocalizedText;
  rarity: LocalizedText;
  quantity: number;
  durability: number | null;
}

export const inventoryItems: InventoryItem[] = [
  {
    id: "ember-blade",
    kind: "weapon",
    name: { en: "Ember blade", ru: "Пепельный клинок" },
    description: {
      en: "A balanced sword forged for cold northern expeditions.",
      ru: "Сбалансированный меч для холодных северных экспедиций.",
    },
    rarity: { en: "Rare", ru: "Редкий" },
    quantity: 1,
    durability: 84,
  },
  {
    id: "mossguard-shield",
    kind: "shield",
    name: { en: "Mossguard shield", ru: "Щит Мохового стража" },
    description: {
      en: "A cedar shield reinforced with a quiet iron rim.",
      ru: "Кедровый щит, усиленный тонким железным ободом.",
    },
    rarity: { en: "Uncommon", ru: "Необычный" },
    quantity: 1,
    durability: 68,
  },
  {
    id: "starlight-vial",
    kind: "potion",
    name: { en: "Starlight vial", ru: "Флакон звёздного света" },
    description: {
      en: "Restores a small amount of focus during a night watch.",
      ru: "Восстанавливает немного концентрации во время ночной вахты.",
    },
    rarity: { en: "Common", ru: "Обычный" },
    quantity: 6,
    durability: null,
  },
];

export function isFixtureMode(value: string | null): value is FixtureMode {
  return fixtureModes.some((mode) => mode === value);
}
