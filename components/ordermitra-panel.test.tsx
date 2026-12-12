import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { OrderMitraPanel } from "./ordermitra-panel";

// jest.mock is hoisted above the imports, so the factory can only reference
// variables whose names start with "mock".
const mockStop = jest.fn();
const mockReload = jest.fn();
const mockHandleSubmit = jest.fn((event?: { preventDefault?: () => void }) => {
  event?.preventDefault?.();
});
const mockHandleInputChange = jest.fn();
const mockUseChat = jest.fn();

let mockChatState: {
  messages: { id: string; role: string; content: string }[];
  input: string;
  handleInputChange: jest.Mock;
  handleSubmit: jest.Mock;
  status: string;
  stop: jest.Mock;
  reload: jest.Mock;
  error: Error | undefined;
};

jest.mock("ai/react", () => ({
  useChat: (options: unknown) => mockUseChat(options),
}));

beforeEach(() => {
  jest.clearAllMocks();
  mockChatState = {
    messages: [],
    input: "",
    handleInputChange: mockHandleInputChange,
    handleSubmit: mockHandleSubmit,
    status: "ready",
    stop: mockStop,
    reload: mockReload,
    error: undefined,
  };
  mockUseChat.mockImplementation(() => mockChatState);
});

test("asks useChat to talk to the chat route", () => {
  render(<OrderMitraPanel />);
  expect(mockUseChat).toHaveBeenCalledWith({ api: "/api/chat" });
});

test("shows an empty state before anything is asked", () => {
  render(<OrderMitraPanel />);
  expect(
    screen.getByText("Ask about an order to get started.")
  ).toBeInTheDocument();
  expect(screen.queryByText("Stop generating")).not.toBeInTheDocument();
  expect(screen.queryByRole("alert")).not.toBeInTheDocument();
});

test("keeps Send disabled until the question has text", () => {
  const { rerender } = render(<OrderMitraPanel />);
  expect(screen.getByRole("button", { name: "Send" })).toBeDisabled();

  mockChatState.input = "   ";
  rerender(<OrderMitraPanel />);
  expect(screen.getByRole("button", { name: "Send" })).toBeDisabled();

  mockChatState.input = "find Mr. Iyer's orders";
  rerender(<OrderMitraPanel />);
  expect(screen.getByLabelText("Ask a question")).toHaveValue(
    "find Mr. Iyer's orders"
  );
  expect(screen.getByRole("button", { name: "Send" })).toBeEnabled();
});

test("sends the question through the chat hook", async () => {
  mockChatState.input = "find Mr. Iyer's orders";
  render(<OrderMitraPanel />);

  await userEvent.type(screen.getByLabelText("Ask a question"), "!");
  expect(mockHandleInputChange).toHaveBeenCalled();

  await userEvent.click(screen.getByRole("button", { name: "Send" }));
  expect(mockHandleSubmit).toHaveBeenCalled();
});

test("labels a user message as You and does not score it", () => {
  mockChatState.messages = [
    { id: "1", role: "user", content: "find Mr. Iyer's orders" },
  ];

  render(<OrderMitraPanel />);

  expect(screen.getByText("You")).toBeInTheDocument();
  expect(screen.getByText("find Mr. Iyer's orders")).toBeInTheDocument();
  expect(screen.queryByText(/confidence/i)).not.toBeInTheDocument();
  expect(
    screen.queryByText("Ask about an order to get started.")
  ).not.toBeInTheDocument();
});

test("renders a definite assistant reply as high confidence", () => {
  mockChatState.messages = [
    { id: "1", role: "assistant", content: "Found 1 order." },
  ];

  render(<OrderMitraPanel />);

  const reply = screen.getByText("Found 1 order.");
  expect(reply.closest("li")).toHaveTextContent("OrderMitra");
  expect(screen.getByText("High confidence")).toBeInTheDocument();
});

test("flags a hedged reply as medium confidence", () => {
  mockChatState.messages = [
    { id: "1", role: "assistant", content: "This might be the packed order." },
  ];

  render(<OrderMitraPanel />);
  expect(screen.getByText("Medium confidence")).toBeInTheDocument();
});

test("flags an unsure reply as low confidence", () => {
  mockChatState.messages = [
    { id: "1", role: "assistant", content: "I am not sure which order you mean." },
  ];

  render(<OrderMitraPanel />);
  expect(screen.getByText("Low confidence")).toBeInTheDocument();
});

test("flags a failed lookup as low confidence", () => {
  mockChatState.messages = [
    {
      id: "1",
      role: "assistant",
      content: "I could not find any order by that name.",
    },
  ];

  render(<OrderMitraPanel />);
  expect(screen.getByText("Low confidence")).toBeInTheDocument();
});

test("shows the typing indicator and locks the form while a reply is submitted", () => {
  mockChatState.status = "submitted";
  mockChatState.input = "find Mr. Iyer's orders";

  render(<OrderMitraPanel />);

  expect(screen.getByRole("status")).toHaveTextContent("OrderMitra is typing");
  expect(screen.getByLabelText("Ask a question")).toBeDisabled();
  expect(screen.getByRole("button", { name: "Send" })).toBeDisabled();
  expect(screen.getByRole("button", { name: "Stop generating" })).toBeEnabled();
});

test("shows the typing indicator while tokens are streaming", () => {
  mockChatState.status = "streaming";
  mockChatState.messages = [
    { id: "1", role: "assistant", content: "Found" },
  ];

  render(<OrderMitraPanel />);

  expect(screen.getByRole("status")).toHaveTextContent("OrderMitra is typing");
  expect(screen.getByText("Found")).toBeInTheDocument();
  expect(screen.getByText("High confidence")).toBeInTheDocument();
});

test("stop halts a reply that is still being generated", async () => {
  mockChatState.status = "streaming";
  mockChatState.messages = [
    { id: "1", role: "user", content: "find Mr. Iyer's orders" },
    { id: "2", role: "assistant", content: "Found 1 order so far" },
  ];

  const { rerender } = render(<OrderMitraPanel />);

  expect(screen.getByRole("status")).toHaveTextContent("OrderMitra is typing");
  await userEvent.click(screen.getByRole("button", { name: "Stop generating" }));
  expect(mockStop).toHaveBeenCalledTimes(1);

  // The hook reports that generation has stopped. The partial reply stays.
  mockChatState.status = "ready";
  rerender(<OrderMitraPanel />);

  expect(screen.queryByRole("button", { name: "Stop generating" })).not.toBeInTheDocument();
  expect(screen.queryByRole("status")).not.toBeInTheDocument();
  expect(screen.getByText("Found 1 order so far")).toBeInTheDocument();
  expect(screen.getByLabelText("Ask a question")).toBeEnabled();
});

test("stop is also available after submit, before the first token", async () => {
  mockChatState.status = "submitted";

  render(<OrderMitraPanel />);
  await userEvent.click(screen.getByRole("button", { name: "Stop generating" }));

  expect(mockStop).toHaveBeenCalledTimes(1);
});

test("retry appears after an error and calls reload", async () => {
  mockChatState.error = new Error("model unavailable");
  mockChatState.messages = [
    { id: "1", role: "user", content: "find Mr. Iyer's orders" },
  ];

  render(<OrderMitraPanel />);

  expect(screen.getByRole("alert")).toHaveTextContent(
    "Something went wrong: model unavailable"
  );
  expect(screen.queryByRole("button", { name: "Stop generating" })).not.toBeInTheDocument();

  await userEvent.click(screen.getByRole("button", { name: "Retry" }));
  expect(mockReload).toHaveBeenCalledTimes(1);
});

test("an error during streaming offers both stop and retry", async () => {
  mockChatState.status = "streaming";
  mockChatState.error = new Error("connection dropped");

  render(<OrderMitraPanel />);

  await userEvent.click(screen.getByRole("button", { name: "Stop generating" }));
  await userEvent.click(screen.getByRole("button", { name: "Retry" }));

  expect(mockStop).toHaveBeenCalledTimes(1);
  expect(mockReload).toHaveBeenCalledTimes(1);
});
