import { describe, test } from "node:test";
import { strict as assert } from "node:assert";
import { isForaDaNeo, normalizeVinculo, getOfficerFilterValue, matchesOfficerVinculoFilter, normalizeEmptyPlaceholder, normalizeGraduacao, normalizeGraduacaoFields, canonicalizeSpecialty, uniqueFilterValues } from "./utils";

test("listas de filtro descartam marcadores X, vazios e traços", () => {
  assert.deepEqual(
    uniqueFilterValues(["3SG", "x x x", "XXXXX", "", "  ", "-", "MN", "MN", "2TEN"]),
    ["3SG", "MN", "2TEN"],
  );
});

test("xxxxx e X espaçados são campos vazios, sem apagar valores reais ou a fonte", () => {
  for (const value of ["xxxxxx", "xxxxx", "XXXXX", " x x x ", "X", "x\tX x"]) {
    assert.equal(normalizeEmptyPlaceholder(value), "");
  }
  assert.equal(normalizeEmptyPlaceholder("XAVIER"), "XAVIER");
  assert.equal(normalizeEmptyPlaceholder("CT"), "CT");
  const source = { postoEfe: "x x x", corpoTmft: "xxxxx", nome: "XXXXX", ocupado: true };
  const [normalized] = normalizeGraduacaoFields([source]);
  assert.deepEqual(normalized, { postoEfe: "", corpoTmft: "", nome: "", ocupado: false });
  assert.equal(source.postoEfe, "x x x");
  assert.equal(source.ocupado, true);
  assert.equal(normalizeVinculo("xxxxx"), normalizeVinculo(""));
  assert.equal(canonicalizeSpecialty("x x x"), canonicalizeSpecialty(""));
});

test("MN-E é somado em MN sem alterar o total de registros", () => {
  for (const value of ["MN-E", "mn-e", "MN E", "MNE", "MN–E", "MN - E"]) {
    assert.equal(normalizeGraduacao(value), "MN");
  }
  assert.equal(normalizeGraduacao("MN"), "MN");
  assert.equal(normalizeGraduacao("MN-EF"), "MN-EF");

  const source = [
    { postoTmft: "MN", postoEfe: "MN", nome: "MILITAR A" },
    { postoTmft: "MN-E", postoEfe: "mn-e", nome: "MILITAR B" },
  ];
  const normalized = normalizeGraduacaoFields(source);
  assert.deepEqual(normalized.map((item) => item.postoEfe), ["MN", "MN"]);
  assert.deepEqual(normalized.map((item) => item.postoTmft), ["MN", "MN"]);
  assert.equal(normalized.length, source.length);
  assert.equal(source[1].postoEfe, "mn-e");

  const totals = normalized.reduce<Record<string, number>>((acc, item) => {
    acc[item.postoEfe] = (acc[item.postoEfe] || 0) + 1;
    return acc;
  }, {});
  assert.deepEqual(totals, { MN: 2 });
});

describe("Conformidade de vínculos na NEO", () => {
  test("EN CARREIRA tem dois efetivos nas três vagas CARREIRA", () => {
    const records = [
      { tipoSetor: "DIVISÃO", opcaoTmft: "CARREIRA", opcaoEfe: "CARREIRA" },
      { tipoSetor: "DIVISÃO", opcaoTmft: "CARREIRA", opcaoEfe: "RM-2" },
      { tipoSetor: "DIVISÃO", opcaoTmft: "CARREIRA", opcaoEfe: "CARREIRA" },
      { tipoSetor: "DEPARTAMENTO", opcaoTmft: "TTC", opcaoEfe: "CARREIRA" },
    ];
    assert.equal(records.filter(r => normalizeVinculo(r.opcaoTmft) === "CARREIRA").length, 3);
    assert.equal(records.filter(r => matchesOfficerVinculoFilter(r, ["CARREIRA"])).length, 2);
    assert.equal(records.filter(r => matchesOfficerVinculoFilter(r, [])).length, 4);
  });
  test("SEM NEO RM2 não entra no filtro CARREIRA por ter TMFT vazia", () => {
    const record = { tipoSetor: "EXTRA LOTAÇÃO", opcaoTmft: "", opcaoEfe: "RM-2", postoTmft: "", postoEfe: "1T", corpoTmft: "", corpoEfe: "CORM" };
    assert.equal(normalizeVinculo(getOfficerFilterValue(record, "opcao")), "RM2");
    assert.notEqual(normalizeVinculo(getOfficerFilterValue(record, "opcao")), "CARREIRA");
    assert.equal(getOfficerFilterValue(record, "posto"), "1T");
    assert.equal(getOfficerFilterValue(record, "corpo"), "CORM");
  });
  test("vaga regular preserva vínculo previsto independentemente do ocupante", () => {
    assert.equal(getOfficerFilterValue({ tipoSetor: "DIVISÃO", opcaoTmft: "CARREIRA", opcaoEfe: "RM-2" }, "opcao"), "CARREIRA");
  });
  test("relatórios preservam RM2 como vínculo distinto de CARREIRA", () => {
    assert.equal(normalizeVinculo("RM2"), "RM2");
    assert.equal(normalizeVinculo("RM-2"), "RM2");
    assert.equal(normalizeVinculo("CARREIRA"), "CARREIRA");
  });
  test("CARREIRA não é igual a RM2, mesmo com especialidade EN igual", () => {
    assert.equal(isForaDaNeo("EN", "EN", "CARREIRA", "RM2"), true);
    assert.equal(isForaDaNeo("EN", "EN", "RM2", "CARREIRA"), true);
  });
  test("RM-2 equivale a RM2, mas não a CARREIRA", () => {
    assert.equal(isForaDaNeo("EN", "EN", "RM-2", "RM2"), false);
    assert.equal(isForaDaNeo("EN", "EN", "CARREIRA", "RM-2"), true);
  });
  test("opções vazias e traços são CARREIRA, não RM2", () => {
    assert.equal(isForaDaNeo("EN", "EN", "", "RM2"), true);
    assert.equal(isForaDaNeo("EN", "EN", "-", "CARREIRA"), false);
  });
  test("TTC correspondente preserva conformidade e aliases RM1", () => {
    assert.equal(isForaDaNeo("EN", "CN", "TTC", "RM-1"), false);
    assert.equal(isForaDaNeo("EN", "EN", "TTC", "CARREIRA"), true);
  });
});