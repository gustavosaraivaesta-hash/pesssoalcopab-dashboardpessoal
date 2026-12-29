import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { MilitaryData } from "@/types/military";
import { uniqueFilterValues } from "@/lib/utils";

interface PersonnelTableProps {
  data: MilitaryData[];
  categoria: "TODOS" | "PRAÇAS" | "OFICIAIS";
}

export const PersonnelTable = ({ data, categoria }: PersonnelTableProps) => {
  // Get unique OMs
  const allOMs = Array.from(new Set(data.map((item) => item.om))).sort();

  // Define graduation order based on categoria
  const graduationOrderPracas = ["SO", "1SG", "2SG", "3SG", "CB", "MN", "PRAÇAS TTC", "SERVIDORES CIVIS (NA + NI)"];

  // Importante: no dashboard de OFICIAIS os postos são normalizados (ex.: 1TEN -> 1T)
  const graduationOrderOficiais = [
    "C ALTE",
    "CMG",
    "CF",
    "CC",
    "CT",
    "1T",
    "2T",
    "GM",
    "OFICIAIS TTC",
    "SERVIDORES CIVIS (NA + NI)",
  ];

  // Quando "TODOS", combina ambas as ordens
  const graduationOrderTodos = [
    ...graduationOrderOficiais.filter((g) => g !== "SERVIDORES CIVIS (NA + NI)"),
    ...graduationOrderPracas,
  ];

  const graduationOrder =
    categoria === "TODOS" ? graduationOrderTodos : categoria === "PRAÇAS" ? graduationOrderPracas : graduationOrderOficiais;

  // Get unique graduations in specified order
  const dataGraduations = uniqueFilterValues(data.map((item) => item.graduacao));

  const orderedGraduations = graduationOrder.filter((grad) => data.some((item) => item.graduacao === grad));
  const extraGraduations = dataGraduations.filter((g) => !graduationOrder.includes(g)).sort();
  const allGraduations = [...orderedGraduations, ...extraGraduations];

  // Build table data structure
  const tableData = allGraduations.map((graduacao) => {
    const row: any = { categoria: graduacao };

    allOMs.forEach((om) => {
      const items = data.filter((item) => item.om === om && item.graduacao === graduacao);
      const tmft = items.reduce((sum, item) => sum + item.tmft, 0);
      const exi = items.reduce((sum, item) => sum + item.exi, 0);
      const dif = exi - tmft; // DIF = EXI - TMFT

      row[`${om}_tmft`] = tmft;
      row[`${om}_exi`] = exi;
      row[`${om}_dif`] = dif;
    });

    return row;
  });

  // Calculate totals
  const totals: any = { categoria: "TOTAL" };
  allOMs.forEach((om) => {
    const items = data.filter((item) => item.om === om);
    const tmft = items.reduce((sum, item) => sum + item.tmft, 0);
    const exi = items.reduce((sum, item) => sum + item.exi, 0);
    const dif = exi - tmft;

    totals[`${om}_tmft`] = tmft;
    totals[`${om}_exi`] = exi;
    totals[`${om}_dif`] = dif;
  });

  return (
    <div className="bg-card rounded-lg border border-border shadow-sm overflow-hidden">
      <div className="p-6 border-b border-border">
        <h3 className="text-lg font-semibold text-foreground">Quadro de Pessoal - Organização Militar</h3>
      </div>
      <div className="overflow-x-auto">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="font-bold sticky left-0 bg-card z-20 min-w-[140px]">Categoria</TableHead>
              {allOMs.map((om) => (
                <TableHead key={om} colSpan={3} className="text-center font-bold border-l border-border">
                  {om}
                </TableHead>
              ))}
            </TableRow>
            <TableRow>
              <TableHead className="sticky left-0 bg-card z-20 min-w-[140px]"></TableHead>
              {allOMs.map((om) => (
                <>
                  <TableHead key={`${om}-tmft`} className="text-center border-l border-border">
                    TMFT
                  </TableHead>
                  <TableHead key={`${om}-exi`} className="text-center">
                    EXI
                  </TableHead>
                  <TableHead key={`${om}-dif`} className="text-center">
                    DIF
                  </TableHead>
                </>
              ))}
            </TableRow>
          </TableHeader>
          <TableBody>
            {tableData.map((row) => (
              <TableRow key={row.categoria}>
                <TableCell className="font-semibold sticky left-0 bg-card z-10 min-w-[140px]">{row.categoria}</TableCell>
                {allOMs.map((om) => (
                  <>
                    <TableCell key={`${om}-tmft`} className="text-center border-l border-border">
                      {row[`${om}_tmft`]}
                    </TableCell>
                    <TableCell key={`${om}-exi`} className="text-center">
                      {row[`${om}_exi`]}
                    </TableCell>
                    <TableCell
                      key={`${om}-dif`}
                      className={`text-center font-semibold ${
                        row[`${om}_dif`] > 0
                          ? "text-green-600 bg-green-50"
                          : row[`${om}_dif`] < 0
                            ? "text-red-600 bg-red-50"
                            : ""
                      }`}
                    >
                      {row[`${om}_dif`] > 0 ? "+" : ""}
                      {row[`${om}_dif`]}
                    </TableCell>
                  </>
                ))}
              </TableRow>
            ))}
            {/* Total Row */}
            <TableRow className="bg-blue-600 text-white font-bold">
              <TableCell className="font-bold sticky left-0 bg-blue-600 z-10 min-w-[140px]">{totals.categoria}</TableCell>
              {allOMs.map((om) => (
                <>
                  <TableCell key={`${om}-tmft`} className="text-center border-l border-white/20">
                    {totals[`${om}_tmft`]}
                  </TableCell>
                  <TableCell key={`${om}-exi`} className="text-center">
                    {totals[`${om}_exi`]}
                  </TableCell>
                  <TableCell
                    key={`${om}-dif`}
                    className={`text-center font-bold ${
                      totals[`${om}_dif`] > 0 ? "bg-green-600" : totals[`${om}_dif`] < 0 ? "bg-red-600" : ""
                    }`}
                  >
                    {totals[`${om}_dif`] > 0 ? "+" : ""}
                    {totals[`${om}_dif`]}
                  </TableCell>
                </>
              ))}
            </TableRow>
          </TableBody>
        </Table>
      </div>
    </div>
  );
};
