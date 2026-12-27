import { safeGetItem, safeSetItem } from "./safeStorage";

export interface OsonModel {
  id: "oson-fast" | "oson-pro" | "oson-deep";
  name: string;
  shortName: string;
  description: string;
  hint: string;
  accent: "sky" | "blue" | "indigo";
}

export const OSON_MODEL_STORAGE_KEY = "osonai_selected_model";

export const OSON_MODELS: OsonModel[] = [
  {
    id: "oson-fast",
    name: "Oson Fast",
    shortName: "Fast",
    description: "Tezkor va yengil — kundalik savollar va qisqa javoblar uchun.",
    hint: "Eng tez",
    accent: "sky",
  },
  {
    id: "oson-pro",
    name: "Oson v2.55",
    shortName: "v2.55",
    description: "Universal va muvozanatli — matn, tahlil va kod uchun ideal.",
    hint: "Tavsiya",
    accent: "blue",
  },
  {
    id: "oson-deep",
    name: "Oson Deep",
    shortName: "Deep",
    description: "Chuqur fikrlash — murakkab dasturlash, matematika va loyihalar.",
    hint: "Chuqur tahlil",
    accent: "indigo",
  },
];

export function getSavedModelId(): OsonModel["id"] {
  const saved = safeGetItem(OSON_MODEL_STORAGE_KEY);
  const match = OSON_MODELS.find((m) => m.id === saved);
  return match ? match.id : "oson-pro";
}

export function saveModelId(id: OsonModel["id"]): void {
  if (OSON_MODELS.some((m) => m.id === id)) {
    safeSetItem(OSON_MODEL_STORAGE_KEY, id);
  }
}

export function getModelById(id: string): OsonModel {
  return OSON_MODELS.find((m) => m.id === id) || OSON_MODELS[1];
}
