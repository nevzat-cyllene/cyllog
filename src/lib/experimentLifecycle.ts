import type { JournalEntry, Settings } from "./types";
import { suggestExperiment } from "./ai";
import {
  createExperimentFromSuggestion,
  dropStaleSuggestions,
  finalizeDueExperiments,
  findTrigger,
  shouldAttemptSuggestion,
} from "./experiments";

export async function runExperimentLifecycle(
  settings: Settings,
  entries: JournalEntry[]
): Promise<Partial<Settings> | null> {
  const withoutStale = dropStaleSuggestions(settings);
  const staleDropped = withoutStale.length !== (settings.experiments ?? []).length;
  const current: Settings = staleDropped ? { ...settings, experiments: withoutStale } : settings;

  const finalizePatch = finalizeDueExperiments(current, entries);
  if (finalizePatch) {
    return finalizePatch;
  }

  if (!shouldAttemptSuggestion(current, entries)) {
    return staleDropped ? { experiments: withoutStale } : null;
  }

  const trigger = findTrigger(entries, current);
  if (!trigger) {
    return staleDropped ? { experiments: withoutStale } : null;
  }

  const suggestion = await suggestExperiment(current, entries, trigger);
  if (!suggestion) {
    return staleDropped ? { experiments: withoutStale } : null;
  }

  const experiment = createExperimentFromSuggestion(current, trigger, suggestion, suggestion.source);
  if (!experiment) {
    return staleDropped ? { experiments: withoutStale } : null;
  }

  return {
    experiments: [...(current.experiments ?? []), experiment],
  };
}
