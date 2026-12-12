import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { CancelOrderDialog } from "./cancel-order-dialog";

function renderDialog(
  overrides: Partial<Parameters<typeof CancelOrderDialog>[0]> = {}
) {
  const props = {
    orderId: "OM-1041",
    customerName: "Mr. Iyer",
    onConfirm: jest.fn(),
    onDismiss: jest.fn(),
    ...overrides,
  };
  render(<CancelOrderDialog {...props} />);
  return props;
}

test("shows the order id and customer name", () => {
  renderDialog();
  expect(
    screen.getByRole("dialog", { name: "Confirm cancellation" })
  ).toBeInTheDocument();
  expect(screen.getByText("Cancel order OM-1041?")).toBeInTheDocument();
  expect(screen.getByText(/Mr\. Iyer's order/)).toBeInTheDocument();
});

test("confirm stays disabled until the risk is acknowledged", () => {
  renderDialog();
  expect(screen.getByRole("button", { name: "Cancel the order" })).toBeDisabled();
});

test("does not cancel when confirm is clicked without acknowledgement", async () => {
  const { onConfirm } = renderDialog();

  await userEvent.click(screen.getByRole("button", { name: "Cancel the order" }));

  expect(onConfirm).not.toHaveBeenCalled();
});

test("calls onConfirm with the order id only after the box is ticked", async () => {
  const { onConfirm } = renderDialog();

  await userEvent.click(
    screen.getByRole("checkbox", { name: "I understand this cannot be undone" })
  );
  expect(screen.getByRole("button", { name: "Cancel the order" })).toBeEnabled();

  await userEvent.click(screen.getByRole("button", { name: "Cancel the order" }));

  expect(onConfirm).toHaveBeenCalledTimes(1);
  expect(onConfirm).toHaveBeenCalledWith("OM-1041");
});

test("unticking the box disables confirm again", async () => {
  renderDialog();
  const checkbox = screen.getByRole("checkbox", {
    name: "I understand this cannot be undone",
  });

  await userEvent.click(checkbox);
  expect(screen.getByRole("button", { name: "Cancel the order" })).toBeEnabled();

  await userEvent.click(checkbox);
  expect(screen.getByRole("button", { name: "Cancel the order" })).toBeDisabled();
});

test("keeping the order dismisses the dialog and does not cancel", async () => {
  const { onConfirm, onDismiss } = renderDialog();

  await userEvent.click(
    screen.getByRole("checkbox", { name: "I understand this cannot be undone" })
  );
  await userEvent.click(screen.getByRole("button", { name: "Keep the order" }));

  expect(onDismiss).toHaveBeenCalledTimes(1);
  expect(onConfirm).not.toHaveBeenCalled();
});
