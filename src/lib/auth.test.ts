import { test, beforeEach } from "node:test";
import assert from "node:assert/strict";

const store = new Map<string, string>();
(globalThis as any).localStorage = {
  getItem: (key: string) => (store.has(key) ? store.get(key)! : null),
  setItem: (key: string, value: string) => void store.set(key, value),
  removeItem: (key: string) => void store.delete(key),
  clear: () => store.clear(),
};

const { getAvailableOMsForUser, filterDataForCurrentUser, setCachedUserRole } = await import("./auth");

beforeEach(() => {
  store.clear();
});

test("COPAB não vê COMRJ nem DAbM na lista de OMs", () => {
  setCachedUserRole("COPAB");
  assert.deepEqual(getAvailableOMsForUser(["BAMRJ", "COMRJ", "DAbM", "COpAb"]), ["BAMRJ", "COpAb"]);
});

test("DAbM continua vendo todas as OMs", () => {
  setCachedUserRole("DABM");
  assert.deepEqual(getAvailableOMsForUser(["BAMRJ", "COMRJ", "DAbM"]), ["BAMRJ", "COMRJ", "DAbM"]);
});

test("COPAB não recebe registros de COMRJ nem DAbM", () => {
  setCachedUserRole("COPAB");
  const data = [
    { om: "BAMRJ", nome: "A" },
    { om: "COMRJ", nome: "B" },
    { om: "DAbM", nome: "C" },
  ];
  assert.deepEqual(
    filterDataForCurrentUser(data).map((item) => item.om),
    ["BAMRJ"],
  );
});
