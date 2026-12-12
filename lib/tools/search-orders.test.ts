import { ORDERS } from "../orders";
import { searchOrders } from "./search-orders";

test("returns every order when no filter is given", async () => {
  const results = await searchOrders.execute({});

  expect(results).toEqual(ORDERS);
  expect(results).toHaveLength(3);
});

test("matches a customer name regardless of case and surrounding spaces", async () => {
  const results = await searchOrders.execute({ customerName: "  mr. iyer  " });

  expect(results.map((order) => order.id)).toEqual(["OM-1041", "OM-1043"]);
});

test("matches a partial customer name", async () => {
  const results = await searchOrders.execute({ customerName: "nair" });

  expect(results).toHaveLength(1);
  expect(results[0].item).toBe("Cotton kurta");
});

test("filters by status alone", async () => {
  const results = await searchOrders.execute({ status: "shipped" });

  expect(results.map((order) => order.id)).toEqual(["OM-1042"]);
});

test("filters by name and status together", async () => {
  const results = await searchOrders.execute({
    customerName: "Mr. Iyer",
    status: "packed",
  });

  expect(results).toHaveLength(1);
  expect(results[0].id).toBe("OM-1041");
  expect(results[0].item).toBe("Brass diya");
});

test("returns an empty array when the name matches but the status does not", async () => {
  const results = await searchOrders.execute({
    customerName: "Priya Nair",
    status: "placed",
  });

  expect(results).toEqual([]);
});

test("returns an empty array when nothing matches", async () => {
  const results = await searchOrders.execute({
    customerName: "Nobody With This Name",
  });

  expect(results).toEqual([]);
});

test("treats a blank name as no name filter", async () => {
  const results = await searchOrders.execute({ customerName: "   " });

  expect(results).toEqual(ORDERS);
});
