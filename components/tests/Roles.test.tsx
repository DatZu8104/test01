import { isSuperAdmin } from "../../utils/roles";

describe("isSuperAdmin", () => {
  it("returns true if roles includes super-admin", () => {
    expect(isSuperAdmin(["super-admin", "admin"])).toBe(true);
    expect(isSuperAdmin(["super-admin"])).toBe(true);
  });

  it("returns false if roles does not include super-admin", () => {
    expect(isSuperAdmin(["admin", "observer"])).toBe(false);
  });
});
