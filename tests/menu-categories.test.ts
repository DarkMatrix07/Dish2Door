import test from "node:test";
import assert from "node:assert/strict";
import { categoryOf, summariseCategories } from "../lib/menu-categories";

test("the dish name decides its category before the course name does", () => {
  assert.equal(categoryOf("Campus Biryani Bowl", "Mains")?.key, "biryani");
  assert.equal(categoryOf("Double Egg Roll", "Rice Bowls")?.key, "rolls");
  assert.equal(categoryOf("Chicken Fried Rice", "Mains")?.key, "rice");
  assert.equal(categoryOf("Cheese Garlic Bread", "Sides")?.key, "snacks");
});

test("the course name is used when the dish name says nothing", () => {
  assert.equal(categoryOf("Midnight Special", "Desserts")?.key, "desserts");
});

test("whole words only, so steak is not tea and priced is not rice", () => {
  assert.equal(categoryOf("Steak Platter"), null);
  assert.equal(categoryOf("Priced Right Platter"), null);
});

test("an unknown dish has no category instead of a wrong one", () => {
  assert.equal(categoryOf("Chef's Surprise", "Mains"), null);
});

test("summaries skip sold-out food, use a real photo and put the biggest first", () => {
  const summary = summariseCategories([
    { category: "pizza", available: true, imageUrl: null },
    { category: "pizza", available: true, imageUrl: "/p.webp" },
    { category: "drinks", available: true, imageUrl: null },
    { category: "desserts", available: false, imageUrl: "/d.webp" },
    { category: null, available: true, imageUrl: "/x.webp" }
  ]);
  assert.deepEqual(summary.map(({ key, count, imageUrl }) => [key, count, imageUrl]), [["pizza", 2, "/p.webp"], ["drinks", 1, null]]);
});
