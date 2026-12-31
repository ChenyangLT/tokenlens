import type {
  LoadedPlugin,
  PluginCardBackground,
  PluginManifest,
  PluginProviderContribution,
  PluginStatusSource,
  PluginSummary,
  StatusReport,
} from "./types";
import { getProvider } from "./providers/definitions";
import { pluginStatusToSources, refreshServiceStatuses, STATUS_SOURCES } from "./statuses";

export type PluginSource = "builtin" | "folder" | "imported";

/** v3: 插件 activate() 时拿到的注册上下文（文档见 docs/PLUGINS.md） */
export interface PluginContext {
  manifest: PluginManifest;
  pluginId: string;
  registerCardBackground(preset: PluginCardBackground): void;
  registerStatusSource(source: PluginStatusSource): void;
  registerProvider(contribution: PluginProviderContribution): void;
  log(...args: unknown[]): void;
}

/** 运行插件 activate() 时传入的上下文；宿主负责收集注册内容。 */
export interface PluginRegistrar {
  context: PluginContext;
  cardBackgrounds: PluginCardBackground[];
  statusSources: PluginStatusSource[];
  providers: PluginProviderContribution[];
}

export function createPluginRegistrar(manifest: PluginManifest): PluginRegistrar {
  const cardBackgrounds: PluginCardBackground[] = [...(manifest.cardBackgrounds ?? [])];
  const statusSources: PluginStatusSource[] = [...(manifest.statusSources ?? [])];
  const providers: PluginProviderContribution[] = [];
  const id = manifest.id;
  const prefix = (key: string) => (key.startsWith("plugin:") ? key : `plugin:${id}:${key}`);
  const context: PluginContext = {
    manifest,
    pluginId: id,
    registerCardBackground(preset: PluginCardBackground) {
      if (!preset || !preset.id || !preset.config) return;
      cardBackgrounds.push({ ...preset, id: prefix(preset.id) });
    },
    registerStatusSource(source: PluginStatusSource) {
      if (!source || !source.id || !source.url) return;
      statusSources.push({ ...source, id: source.id.startsWith("plugin:") ? source.id : `plugin:${id}:${source.id}` });
    },
    registerProvider(contribution: PluginProviderContribution) {
      if (!contribution?.definition?.id) return;
      providers.push(contribution);
    },
    log(...args: unknown[]) {
      try { console.log(`[plugin:${id}]`, ...args); } catch { /* ignore */ }
    },
  };
  return { context, cardBackgrounds, statusSources, providers };
}

export function loadedToSummary(plugin: LoadedPlugin): PluginSummary {
  return {
    id: plugin.manifest.id,
    name: plugin.manifest.name,
    version: plugin.manifest.version,
    description: plugin.manifest.description,
    author: plugin.manifest.author,
    homepage: plugin.manifest.homepage,
    source: plugin.source,
    enabled: plugin.enabled,
    cardBackgrounds: plugin.cardBackgrounds,
    statusSources: plugin.statusSources,
    providers: plugin.providers.map((p) => p.definition),
    error: plugin.error,
  };
}

export function activePlugins(plugins: LoadedPlugin[] | undefined): LoadedPlugin[] {
  return (plugins ?? []).filter((p) => p.enabled && !p.error);
}

export function pluginCardBackgrounds(plugins: LoadedPlugin[] | undefined): PluginCardBackground[] {
  return activePlugins(plugins).flatMap((p) => p.cardBackgrounds);
}

export function pluginStatusSources(plugins: LoadedPlugin[] | undefined): PluginStatusSource[] {
  return activePlugins(plugins).flatMap((p) => p.statusSources);
}

export async function refreshStatusesWithPlugins(opts: {
  plugins?: LoadedPlugin[];
  fetchImpl?: typeof fetch;
  now?: Date;
  enabled?: boolean;
  sourceIds?: string[];
}): Promise<StatusReport> {
  if (opts.enabled === false) {
    return { fetchedAt: (opts.now ?? new Date()).toISOString(), services: [] };
  }
  const all = [...STATUS_SOURCES, ...pluginStatusToSources(pluginStatusSources(opts.plugins))];
  const sources = opts.sourceIds ? all.filter((s) => opts.sourceIds!.includes(s.id)) : all;
  return refreshServiceStatuses({ fetchImpl: opts.fetchImpl, now: opts.now, sources });
}

export function findPluginProvider(plugins: LoadedPlugin[] | undefined, providerId: string): PluginProviderContribution | undefined {
  for (const p of activePlugins(plugins)) {
    const hit = p.providers.find((x) => x.definition.id === providerId);
    if (hit) return hit;
  }
  return undefined;
}

export function providerDisplayName(providerId: string): string {
  return getProvider(providerId).name;
}
