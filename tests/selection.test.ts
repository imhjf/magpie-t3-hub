import { describe, expect, test } from "bun:test";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { parseBalanceProviderOption, t3codeBalanceProviders } from "../src/hub/selection";

function config(settings: any, groups: any[]): string {
  const dir = mkdtempSync(join(tmpdir(), "t3-hub-selection-"));
  writeFileSync(join(dir, "settings.json"), JSON.stringify(settings));
  writeFileSync(join(dir, "providers.json"), JSON.stringify({ groups }));
  return dir;
}

describe("T3 Code balance provider selection", () => {
  test("expands picked groups, nested groups and direct models", () => {
    const dir = config(
      {
        visible: { t3code: ["deepseek"] },
        pickedModels: { t3code: ["group/deepseek", "group/kimi", "ddl/model"] },
      },
      [
        { id: "deepseek", members: ["minimax/flash", "modelscope/flash", "group/neko"] },
        { id: "neko", members: ["neko-api/flash"] },
        { id: "kimi", members: ["kimi-cn/k3", "raccoon/k3"] },
      ],
    );
    expect([...t3codeBalanceProviders(dir)!].sort()).toEqual([
      "ddl",
      "kimi-cn",
      "minimax",
      "modelscope",
      "neko-api",
      "raccoon",
    ]);
    rmSync(dir, { recursive: true, force: true });
  });

  test("returns an empty set when T3 Code has no picks", () => {
    const dir = config({ pickedModels: { t3code: [] } }, []);
    expect(t3codeBalanceProviders(dir)!.size).toBe(0);
    rmSync(dir, { recursive: true, force: true });
  });

  test("keeps the unfiltered behavior when configuration is unavailable", () => {
    expect(t3codeBalanceProviders("/path/that/does/not/exist")).toBeUndefined();
  });

  test("parses plugin options and rejects invalid values", () => {
    expect(parseBalanceProviderOption(undefined)).toBe("used");
    expect(parseBalanceProviderOption("all")).toBe("all");
    expect([...parseBalanceProviderOption(["neko-api", "ddl"]) as Set<string>]).toEqual(["neko-api", "ddl"]);
    expect(() => parseBalanceProviderOption("everything")).toThrow(/balanceProviders/);
    expect(() => parseBalanceProviderOption(["neko-api", 1])).toThrow(/balanceProviders/);
  });
});
