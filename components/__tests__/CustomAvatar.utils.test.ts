import { getAvatarInitials, getColorFromName } from "../CustomAvatar";

describe("getColorFromName", () => {
  it("returns an object with bg, text, and border properties", () => {
    const result = getColorFromName("Alice");
    expect(result).toHaveProperty("bg");
    expect(result).toHaveProperty("text");
    expect(result).toHaveProperty("border");
  });

  it("returns valid hex color strings for all properties", () => {
    const hexPattern = /^#[0-9A-Fa-f]{6}$/;
    const result = getColorFromName("Bob");
    expect(result.bg).toMatch(hexPattern);
    expect(result.text).toMatch(hexPattern);
    expect(result.border).toMatch(hexPattern);
  });

  it("is deterministic — same name always returns same colors", () => {
    const first = getColorFromName("Charlie");
    const second = getColorFromName("Charlie");
    expect(first).toEqual(second);
  });

  it("uses charCode-based indexing so different first letters can yield different colors", () => {
    // 'A' and 'H' are 7 apart — at least one pair should differ across the 7-color palette
    const a = getColorFromName("A");
    const h = getColorFromName("H");
    // They map to index 65%7=2 and 72%7=2, so they WILL be equal here.
    // Use letters that map to different indices: 'A' (65%7=2) vs 'B' (66%7=3)
    const resultA = getColorFromName("A");
    const resultB = getColorFromName("B");
    expect(resultA).not.toEqual(resultB);
  });

  it("cycles through all 7 palette slots — every charCode mod 7 maps to a valid color", () => {
    for (let i = 0; i < 7; i++) {
      const char = String.fromCharCode(65 + i); // 'A'..'G'
      const result = getColorFromName(char);
      expect(result.bg).toBeTruthy();
      expect(result.text).toBeTruthy();
      expect(result.border).toBeTruthy();
    }
  });

  it("border color is distinct from bg color (not the same hex)", () => {
    // The palette is designed so border is a darker/lighter variant of bg
    const result = getColorFromName("Test");
    expect(result.border).not.toBe(result.bg);
  });
});

describe("getAvatarInitials", () => {
  describe("empty / whitespace inputs → 'U'", () => {
    it("returns 'U' for empty string", () => {
      expect(getAvatarInitials("")).toBe("U");
    });

    it("returns 'U' for whitespace-only string", () => {
      expect(getAvatarInitials("   ")).toBe("U");
    });
  });

  describe("single-word names → first 2 characters uppercased", () => {
    it("returns first 2 chars for a single word", () => {
      expect(getAvatarInitials("Alice")).toBe("AL");
    });

    it("uppercases the result", () => {
      expect(getAvatarInitials("alice")).toBe("AL");
    });

    it("handles a single character name", () => {
      expect(getAvatarInitials("A")).toBe("A");
    });

    it("handles a two-character name", () => {
      expect(getAvatarInitials("Al")).toBe("AL");
    });
  });

  describe("multi-word names → first letter of first 2 words", () => {
    it("returns initials for two-word name", () => {
      expect(getAvatarInitials("John Doe")).toBe("JD");
    });

    it("returns initials for three-word name (only first two words used)", () => {
      expect(getAvatarInitials("John Michael Doe")).toBe("JM");
    });

    it("uppercases multi-word initials", () => {
      expect(getAvatarInitials("john doe")).toBe("JD");
    });

    it("handles extra whitespace between words", () => {
      expect(getAvatarInitials("John  Doe")).toBe("JD");
    });

    it("handles leading/trailing whitespace", () => {
      expect(getAvatarInitials("  John Doe  ")).toBe("JD");
    });
  });

  describe("group chat fallback names", () => {
    it("handles 'Group' fallback", () => {
      expect(getAvatarInitials("Group")).toBe("GR");
    });

    it("handles two joined nicknames (e.g. 'Alice Bob')", () => {
      expect(getAvatarInitials("Alice Bob")).toBe("AB");
    });
  });
});
