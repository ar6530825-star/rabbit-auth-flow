import { readFileSync } from "node:fs";
import { expect, it } from "vitest";

it("keeps the public page's social preview tags for shared links", () => {
  const html = readFileSync("index.html", "utf8");
  const document = new DOMParser().parseFromString(html, "text/html");
  expect(
    document
      .querySelector('meta[property="og:title"]')
      ?.getAttribute("content"),
  ).toBe("Hopp — Find your way, gently");
  expect(
    document
      .querySelector('meta[property="og:description"]')
      ?.getAttribute("content"),
  ).toBeTruthy();
  expect(
    document
      .querySelector('meta[property="og:image"]')
      ?.getAttribute("content"),
  ).toMatch(/^https:\/\//);
  expect(
    document
      .querySelector('meta[name="twitter:card"]')
      ?.getAttribute("content"),
  ).toBe("summary_large_image");
  expect(
    document
      .querySelector('meta[name="twitter:image"]')
      ?.getAttribute("content"),
  ).toMatch(/^https:\/\//);
});
