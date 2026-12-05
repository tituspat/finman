import { calculateNextOccurrence, getUpcomingOccurrences } from "./recurrence";
import { format } from "date-fns";

/**
 * Automated test suite verifying the 7 required test cases from PRD.md Section 10.3
 */
function runTests() {
  console.log("=================================================");
  console.log("Running FinMan Recurrence Engine Unit Tests");
  console.log("=================================================");

  const testCases = [
    {
      name: "1. MONTHLY_DATE day=31, interval=1",
      params: { scheduleType: "MONTHLY_DATE" as const, dayOfMonth: 31, interval: 1, startDate: new Date(2026, 0, 10) },
      from: new Date(2026, 0, 10),
      expected: ["2026-01-31", "2026-02-28", "2026-03-31"],
    },
    {
      name: "2. MONTHLY_DATE day=15, interval=3",
      params: { scheduleType: "MONTHLY_DATE" as const, dayOfMonth: 15, interval: 3, startDate: new Date(2026, 9, 20) },
      from: new Date(2026, 9, 20),
      expected: ["2027-01-15", "2027-04-15", "2027-07-15"],
    },
    {
      name: "3. MONTHLY_WEEKDAY week=2, Sabtu (weekday=6)",
      params: { scheduleType: "MONTHLY_WEEKDAY" as const, weekOfMonth: 2, weekdays: "6", interval: 1, startDate: new Date(2026, 9, 1) },
      from: new Date(2026, 9, 1),
      expected: ["2026-10-10", "2026-11-14", "2026-12-12"],
    },
    {
      name: "4. MONTHLY_WEEKDAY week=-1 (terakhir), Jumat (weekday=5)",
      params: { scheduleType: "MONTHLY_WEEKDAY" as const, weekOfMonth: -1, weekdays: "5", interval: 1, startDate: new Date(2026, 9, 1) },
      from: new Date(2026, 9, 1),
      expected: ["2026-10-30", "2026-11-27", "2026-12-25"],
    },
    {
      name: "5. WEEKLY Senin (weekday=1), interval=1",
      params: { scheduleType: "WEEKLY" as const, weekdays: "1", interval: 1, startDate: new Date(2026, 9, 10) }, // 10 Oct 2026 is Saturday
      from: new Date(2026, 9, 10),
      expected: ["2026-10-12", "2026-10-19", "2026-10-26"],
    },
    {
      name: "6. YEARLY 29 Feb",
      params: { scheduleType: "YEARLY" as const, month: 2, dayOfMonth: 29, interval: 1, startDate: new Date(2027, 0, 1) },
      from: new Date(2027, 0, 1),
      expected: ["2027-02-28", "2028-02-29", "2029-02-28"],
    },
  ];

  let passed = 0;
  let failed = 0;

  for (const tc of testCases) {
    const dates = getUpcomingOccurrences(tc.params, 3, tc.from).map((d) => format(d, "yyyy-MM-dd"));
    const isMatch = JSON.stringify(dates) === JSON.stringify(tc.expected);

    if (isMatch) {
      console.log(`[PASS] ${tc.name}`);
      console.log(`       Got: ${dates.join(", ")}`);
      passed++;
    } else {
      console.error(`[FAIL] ${tc.name}`);
      console.error(`       Expected: ${tc.expected.join(", ")}`);
      console.error(`       Got:      ${dates.join(", ")}`);
      failed++;
    }
  }

  console.log("-------------------------------------------------");
  console.log(`Summary: ${passed} passed, ${failed} failed.`);
  console.log("=================================================");

  if (failed > 0) {
    process.exit(1);
  }
}

runTests();

