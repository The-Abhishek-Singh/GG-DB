/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { test, expect } from "@playwright/test";

test.describe("Gomu Gomu Profitability OS E2E Flows", () => {

  test("signs in and runs through key views", async ({ page }) => {
    // 1. Visit Login screen
    await page.goto("http://localhost:3000");
    await expect(page).toHaveTitle(/Gomu Gomu Profitability OS/);

    // 2. Perform bypass login (Super Admin)
    await page.click("text=Super Admin");
    await page.click("text=Secure Access Authorization");

    // 3. Verify landing on Dashboard Analytics page
    await expect(page.locator("text=Recognized Revenue")).toBeVisible();
    await expect(page.locator("text=Net Operating Profit")).toBeVisible();

    // 4. Navigate to Employees Directory
    await page.click("text=Employees Directory");
    await expect(page.locator("text=Employee Directory")).toBeVisible();
    await expect(page.locator("text=Mihir")).toBeVisible();

    // 5. Navigate to Projects Portfolio
    await page.click("text=Projects Portfolio");
    await expect(page.locator("text=Project Master")).toBeVisible();
    await expect(page.locator("text=Chrome AI Videos")).toBeVisible();

    // 6. Navigate to Expense Register
    await page.click("text=Expense Register");
    await expect(page.locator("text=Expense Register")).toBeVisible();

    // 7. Navigate to Billing & Revenue
    await page.click("text=Billing & Revenue");
    await expect(page.locator("text=Raised Invoices")).toBeVisible();

    // 8. Navigate to Intelligence & Audits
    await page.click("text=Intelligence & Audits");
    await expect(page.locator("text=Operational Intelligence")).toBeVisible();

    // 9. Navigate to Double-Entry Reconciliation
    await page.click("text=Double-Entry Reconciliation");
    await expect(page.locator("text=Double-Entry Reconciliation Ledger")).toBeVisible();
    await expect(page.locator("text=RECONCILED")).toBeVisible();
  });

});
