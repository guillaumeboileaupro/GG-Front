import { test, expect } from "@playwright/test";

test("login page renders", async ({ page }) => {
  await page.goto("/login");
  await expect(page.getByRole("heading", { name: /gg-project/i })).toBeVisible();
  await expect(page.locator('input[formcontrolname="email"]')).toBeVisible();
  await expect(page.locator('input[formcontrolname="password"]')).toBeVisible();
});

test("language toggle switches html lang", async ({ page }) => {
  await page.goto("/login");
  const html = page.locator("html");
  await expect(html).toHaveAttribute("lang", "fr");
  await page.getByRole("button", { name: /anglais|english/i }).click();
  await expect(html).toHaveAttribute("lang", "en");
});

test("empty login shows validation message", async ({ page }) => {
  await page.goto("/login");
  await page.getByRole("button", { name: /se connecter|connexion|login/i }).click();
  await expect(page.getByText(/Veuillez renseigner un email valide/i)).toBeVisible();
});
