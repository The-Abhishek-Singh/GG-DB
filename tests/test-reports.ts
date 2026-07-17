import dotenv from "dotenv";
dotenv.config();
import { connectToDatabase } from "../src/db/connection.ts";
import { FinancialReportService } from "../src/services/reports/financialReports.ts";

async function run() {
  await connectToDatabase();
  console.log("Connected to database...");
  
  const startDate = "2026-05-11";
  const endDate = "2026-07-01";
  const costingMethod = "ALLOCATION_BASED";

  console.log(`Running reports for ${startDate} to ${endDate} (${costingMethod})`);
  
  const comp = await FinancialReportService.getCompanyReport(startDate, endDate, costingMethod);
  const prjs = await FinancialReportService.getProjectReports(startDate, endDate, costingMethod);
  const depts = await FinancialReportService.getDepartmentReports(startDate, endDate, costingMethod);

  console.log("\n--- Company Report ---");
  console.log(JSON.stringify(comp, null, 2));

  console.log("\n--- Project Reports ---");
  console.log(JSON.stringify(prjs, null, 2));

  console.log("\n--- Department Reports ---");
  console.log(JSON.stringify(depts, null, 2));
}

run().catch(console.error);
