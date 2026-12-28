import test from "node:test";
import assert from "node:assert/strict";
import { defaultComboPhoto, defaultDishPhoto, defaultKitchenPhoto, isDefaultPhoto, withDefaultPhotos } from "../lib/default-photos";

const photo = (name: string, isVeg: boolean | null, section = "") => defaultDishPhoto({ name, section, isVeg });

test("veg and non-veg versions of a dish never share a meat photo", () => {
  for (const [veg, non] of [["Paneer Biryani", "Chicken Biryani"], ["Veg Fried Rice", "Chicken Fried Rice"]]) {
    assert.ok(photo(veg, true));
    assert.notEqual(photo(veg, true), photo(non, false));
  }
  assert.notEqual(photo("Paneer Tikka", true, "Pizzas"), photo("Chicken Tikka", false, "Pizzas"));
});

test("a dish with no veg label never gets a photo that implies one", () => {
  for (const name of ["Dum Biryani", "Malai Tikka", "Thali", "Chicken Curry"]) assert.equal(photo(name, null), null);
});

test("an egg dish is not shown as chicken", () => {
  assert.notEqual(photo("Egg Biryani", false), photo("Chicken Dum Biryani", false));
  assert.notEqual(photo("Egg Fried Rice", false), photo("Chicken Fried Rice", false));
  assert.equal(photo("Egg Curry", false), null);
});

test("the section decides what an ambiguous name is", () => {
  assert.notEqual(photo("Chicken Tikka", false, "Pizzas"), photo("Chicken Tikka", false, "Tandoori"));
  assert.ok(photo("Mango", true, "Fruits"));
  assert.equal(photo("Mango", true, "Mojitos"), null);
  assert.equal(photo("Custard Apple", true, "Fruits"), null);
  assert.equal(photo("Litchie", true, "Momos"), null);
});

test("uploaded photos always win", () => {
  const shop = withDefaultPhotos({
    courses: [{ id: "c", name: "Mains" }],
    menuItems: [
      { name: "Veg Noodles", imageUrl: "/uploads/a.webp", isVeg: true, courseId: "c" },
      { name: "Veg Noodles", imageUrl: null, isVeg: true, courseId: "c" }
    ],
    combos: []
  });
  assert.equal(shop.menuItems[0].imageUrl, "/uploads/a.webp");
  assert.ok(isDefaultPhoto(shop.menuItems[1].imageUrl));
  assert.equal(isDefaultPhoto("/uploads/a.webp"), false);
  assert.equal(defaultComboPhoto([{ name: "Veg Noodles", imageUrl: null, isVeg: true }, { name: "X", imageUrl: "/uploads/b.webp", isVeg: null }]), "/uploads/b.webp");
  assert.equal(defaultKitchenPhoto([{ name: "Dum Biryani", imageUrl: "/uploads/c.webp", section: "" }]), "/uploads/c.webp");
});
