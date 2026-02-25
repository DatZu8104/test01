import { act, render, userEvent } from "@testing-library/react-native";
import Tag from "../Tag";

describe("Tag", () => {
  it("should render", () => {
    const screen = render(<Tag>Test</Tag>);
    expect(screen.getByText("Test")).toBeTruthy();
  });

  it("should render with color", () => {
    const screen = render(<Tag color="red">Test</Tag>);
    expect(screen.getByText("Test")).toBeTruthy();
    expect(screen.getByText("Test")).toHaveStyle({ color: "red" });
  });

  it("should render with onRemove", async () => {
    const onRemove = jest.fn();
    const screen = render(<Tag onRemove={onRemove}>Test</Tag>);
    const button = screen.getByRole("button");
    expect(button).toBeVisible();
    await act(async () => {
      await userEvent.press(button);
    });
    expect(onRemove).toHaveBeenCalled();
  });
});
