import type { JournalEntry, Settings } from "./types";
import { suggestExperiment } from "./ai";
import {
  createExperimentFromSuggestion,
  finalizeDueExperiments,
  findTrigger,
  shouldAttemptSuggestion,
} from "./experiments";

export async function runExperimentLifecycle(
  settings: Settings,
  entries: JournalEntry[]
): Promise<Partial<Settings> | null> {
  const finalizePatch = finalizeDueExperiments(settings, entries);
  if (finalizePatch) {
    return finalizePatch;
  }

  if (!shouldAttemptSuggestion(settings, entries)) return null;

  const trigger = findTrigger(entries, settings);
  if (!trigger) return null;

  const suggestion = await suggestExperiment(settings, entries, trigger);
  if (!suggestion) return null;

  const experiment = createExperimentFromSuggestion(settings, trigger, suggestion, suggestion.source);
  if (!experiment) return null;

  return {
    experiments: [...(settings.experiments ?? []), experiment],
  };
}
