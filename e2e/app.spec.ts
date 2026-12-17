import { expect, test } from "@playwright/test";
import {
  createTestPrismaClient,
  resetTestDatabase,
  seedTestUsers,
} from "../backend/tests/helpers/test-db";

const prisma = createTestPrismaClient();

test.describe("Driver Hisob E2E Flows", () => {
  test.beforeEach(async () => {
    await resetTestDatabase(prisma);
    await seedTestUsers(prisma);
  });

  test.afterAll(async () => {
    await prisma.$disconnect();
  });

  test("shouldLoginAsAdminAndViewAdminDashboard", async ({ page }) => {
    await page.goto("/login");
    await page.getByPlaceholder("Enter username").fill("admin");
    await page.getByPlaceholder("Enter password").fill("Admin@12345");
    await page.getByRole("button", { name: "Sign In" }).click();

    await expect(page).toHaveURL(/\/dashboard/);
    await expect(page.getByRole("heading", { name: "Admin Dashboard" })).toBeVisible();
    await expect(page.getByText("Overall Net Balance")).toBeVisible();
  });

  test("shouldToggleShowPasswordOnLoginAndUseForgotPasswordFlow", async ({ page }) => {
    await page.goto("/login");
    const pwInput = page.getByPlaceholder("Enter password");
    await expect(pwInput).toHaveAttribute("type", "password");

    await page.getByRole("button", { name: "Show password" }).click();
    await expect(pwInput).toHaveAttribute("type", "text");

    await page.getByRole("link", { name: "Forgot password?" }).click();
    await expect(page).toHaveURL(/\/forgot-password/);
    await page.getByPlaceholder("Enter your username or email").fill("bpo1");
    await page.getByRole("button", { name: "Request Password Reset" }).click();
    await expect(page.getByText(/Development Reset Token/i)).toBeVisible();
  });

  test("shouldAllowAdminToCreateDriverVehicleAndBpoDeleteUnused", async ({ page }) => {
    await page.goto("/login");
    await page.getByPlaceholder("Enter username").fill("admin");
    await page.getByPlaceholder("Enter password").fill("Admin@12345");
    await page.getByRole("button", { name: "Sign In" }).click();
    await expect(page).toHaveURL(/\/dashboard/);

    // Create Driver
    await page.getByRole("link", { name: "Drivers & Ledgers" }).click();
    await page.getByRole("button", { name: "Add Driver" }).click();
    await page.locator("form input").nth(0).fill("E2E DRIVER");
    await page.locator("form input").nth(1).fill("9822009999");
    await page.getByRole("button", { name: "Save Driver" }).click();
    await expect(page.getByText("E2E DRIVER")).toBeVisible();

    // Delete unused Driver
    page.once("dialog", (dialog) => dialog.accept());
    await page.getByRole("button", { name: "Delete" }).first().click();
    await expect(page.getByText("E2E DRIVER")).not.toBeVisible();

    // Create Vehicle
    await page.getByRole("link", { name: "Vehicles" }).click();
    await page.getByRole("button", { name: "Add Vehicle" }).click();
    await page.getByPlaceholder("e.g. MH12AB9197 or 9197").fill("MH12E2E99");
    await page.getByRole("button", { name: "Save Vehicle" }).click();
    await expect(page.getByText("MH12E2E99")).toBeVisible();
  });

  test("shouldSubmitQuickEntryAsBpoAndUpdateDriverLedgerAndSummary", async ({ page }) => {
    // Seed a driver and vehicle in DB
    await prisma.driver.create({
      data: {
        driverCode: "DRV-001",
        name: "BHARAT MAHAJAN",
        contactNumber: "9822001001",
        joiningDate: new Date("2026-01-01T00:00:00.000Z"),
        openingBalance: "1355.00",
        status: "ACTIVE",
      },
    });
    await prisma.vehicle.create({
      data: {
        vehicleCode: "VEH-001",
        registrationNumber: "4685",
        vehicleType: "SUV",
        status: "ACTIVE",
      },
    });

    await page.goto("/login");
    await page.getByPlaceholder("Enter username").fill("bpo1");
    await page.getByPlaceholder("Enter password").fill("Bpo@12345");
    await page.getByRole("button", { name: "Sign In" }).click();
    await expect(page).toHaveURL(/\/dashboard/);

    await page.getByRole("link", { name: "Quick Entry" }).first().click();
    await page.locator("select").nth(0).selectOption({ label: "BHARAT MAHAJAN (DRV-001)" });
    await page.locator("select").nth(1).selectOption({ label: "4685 — SUV" });
    await page.getByPlaceholder(/O\/T 3 DAYS/i).fill("PUNE TO MUMBAI E2E");

    const numInputs = page.locator('input[type="number"]');
    await numInputs.nth(0).fill("1000"); // OFF ADV
    await numInputs.nth(3).fill("400");  // FUEL
    await expect(page.getByText("₹ 600")).toBeVisible();

    await page.getByRole("button", { name: "Submit Entry" }).click();
    await expect(page.getByText(/Entry ENT-00001 saved!/i)).toBeVisible();

    await page.getByRole("link", { name: "Driver Summary" }).click();
    await expect(page.locator("tbody").getByText("BHARAT MAHAJAN")).toBeVisible();
    await expect(page.locator("tbody").getByText(/1,955/)).toBeVisible();
    await expect(page.locator("tbody").getByText(/Driver owes us/)).toBeVisible();
  });

  test("shouldAutoLogoutExistingDeviceWhenLoggingInFromNewContext", async ({ browser }) => {
    const ctx1 = await browser.newContext();
    const ctx2 = await browser.newContext();
    const page1 = await ctx1.newPage();
    const page2 = await ctx2.newPage();

    await page1.goto("/login");
    await page1.getByPlaceholder("Enter username").fill("bpo1");
    await page1.getByPlaceholder("Enter password").fill("Bpo@12345");
    await page1.getByRole("button", { name: "Sign In" }).click();
    await expect(page1).toHaveURL(/\/dashboard/);

    await page2.goto("/login");
    await page2.getByPlaceholder("Enter username").fill("bpo1");
    await page2.getByPlaceholder("Enter password").fill("Bpo@12345");
    await page2.getByRole("button", { name: "Sign In" }).click();
    await expect(page2).toHaveURL(/\/dashboard/);

    // Device 1 is automatically logged out when navigating/reloading
    await page1.reload();
    await expect(page1).toHaveURL(/\/login/);

    await ctx1.close();
    await ctx2.close();
  });
});
