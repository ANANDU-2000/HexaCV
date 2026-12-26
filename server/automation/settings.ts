import { DEFAULT_SETTINGS, type AutomationSettings } from "@shared/automation";
import { getStore } from "../store";

export async function getSettings(): Promise<AutomationSettings> {
  const saved = await getStore().get<Partial<AutomationSettings>>("config", "automation");
  return { ...DEFAULT_SETTINGS, ...saved };
}

export async function saveSettings(settings: AutomationSettings): Promise<void> {
  await getStore().set("config", "automation", settings);
}
