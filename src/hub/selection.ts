import { readFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import type { BalanceProviderOption } from "./types";

export function parseBalanceProviderOption(value: unknown): BalanceProviderOption {
  if (value === undefined || value === null || value === "used") return "used";
  if (value === "all") return "all";
  if (Array.isArray(value) && value.every((item) => typeof item === "string" && item.trim())) {
    return new Set(value.map((item) => item.trim()));
  }
  throw new Error('balanceProviders must be "used", "all", or a non-empty string array');
}

function readJson(path: string): any {
  return JSON.parse(readFileSync(path, "utf8"));
}

function providerOfModel(model: string): string | undefined {
  const separator = model.indexOf("/");
  return separator > 0 ? model.slice(0, separator) : undefined;
}

export function t3codeBalanceProviders(configDir = defaultMagpieConfigDir()): ReadonlySet<string> | undefined {
  try {
    const settings = readJson(join(configDir, "settings.json"));
    const configured = Object.hasOwn(settings.pickedModels ?? {}, "t3code") || Object.hasOwn(settings.visible ?? {}, "t3code");
    if (!configured) return undefined;
    const references = [
      ...(Array.isArray(settings.visible?.t3code) ? settings.visible.t3code : []),
      ...(Array.isArray(settings.pickedModels?.t3code) ? settings.pickedModels.t3code : []),
    ].filter((value): value is string => typeof value === "string" && value.length > 0);
    const groups = new Map<string, string[]>();
    for (const group of readJson(join(configDir, "providers.json")).groups ?? []) {
      if (typeof group?.id !== "string") continue;
      groups.set(group.id, Array.isArray(group.members) ? group.members.filter((member: unknown): member is string => typeof member === "string") : []);
    }
    const providers = new Set<string>();
    const visited = new Set<string>();
    const visit = (reference: string) => {
      const id = reference.replace(/^group\//, "");
      if (!groups.has(id)) {
        const provider = providerOfModel(reference);
        providers.add(provider ?? id);
        return;
      }
      if (visited.has(id)) return;
      visited.add(id);
      for (const member of groups.get(id) ?? []) visit(member);
    };
    for (const reference of references) visit(reference);
    return providers;
  } catch {
    return undefined;
  }
}

function defaultMagpieConfigDir(): string {
  if (process.env.MAGPIE_CONFIG_HOME) return process.env.MAGPIE_CONFIG_HOME;
  if (process.platform === "win32") return join(process.env.APPDATA ?? join(homedir(), "AppData", "Roaming"), "magpie");
  return join(process.env.XDG_CONFIG_HOME ?? join(homedir(), ".config"), "magpie");
}
