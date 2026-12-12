import { cancelOrder } from "./cancel-order";

test("cancels an order that is still packed", async () => {
  const result = await cancelOrder.execute({ orderId: "OM-1041" });

  expect(result.ok).toBe(true);
  if (result.ok) {
    expect(result.order.customerName).toBe("Mr. Iyer");
    expect(result.order.status).toBe("packed");
  }
});

test("refuses to cancel an order that has already shipped", async () => {
  const result = await cancelOrder.execute({ orderId: "OM-1042" });

  expect(result).toEqual({
    ok: false,
    reason: "Order OM-1042 has already shipped and cannot be cancelled.",
  });
});

test("refuses to cancel an order that was already delivered", async () => {
  const result = await cancelOrder.execute({ orderId: "OM-1043" });

  expect(result.ok).toBe(false);
  if (!result.ok) {
    expect(result.reason).toBe(
      "Order OM-1043 has already delivered and cannot be cancelled."
    );
  }
});

test("reports a clear reason for an unknown order id", async () => {
  const result = await cancelOrder.execute({ orderId: "OM-9999" });

  expect(result).toEqual({
    ok: false,
    reason: "No order found with id OM-9999.",
  });
});

test("does not treat a near-miss id as a match", async () => {
  const result = await cancelOrder.execute({ orderId: "om-1041" });

  expect(result.ok).toBe(false);
  if (!result.ok) {
    expect(result.reason).toMatch(/No order found/);
  }
});
