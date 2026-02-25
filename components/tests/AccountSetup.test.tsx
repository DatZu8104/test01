describe("AccountSetup Component", () => {
  it("should export AccountSetup component", () => {
    const AccountSetup = require("../AccountSetup").default;
    expect(AccountSetup).toBeDefined();
    expect(typeof AccountSetup).toBe("function");
  });

  it("should be a valid React component", () => {
    const React = require("react");
    const AccountSetup = require("../AccountSetup").default;
    const component = React.createElement(AccountSetup);
    expect(React.isValidElement(component)).toBe(true);
  });
});
