import { redirectSystemPath } from "../+native-intent";

describe("redirectSystemPath", () => {
  it("redirects share intent dataUrl paths to /share-intake", () => {
    const redirected = redirectSystemPath({
      path: "myapp://dataUrl=abc123#fragment",
      initial: true,
    });

    expect(redirected).toBe("/share-intake");
  });

  it("keeps non-share paths unchanged", () => {
    const redirected = redirectSystemPath({
      path: "/project/123",
      initial: false,
    });

    expect(redirected).toBe("/project/123");
  });

  it("returns empty path unchanged", () => {
    const redirected = redirectSystemPath({
      path: "",
      initial: true,
    });

    expect(redirected).toBe("");
  });
});
