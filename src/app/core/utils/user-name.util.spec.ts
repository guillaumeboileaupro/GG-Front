/// <reference types="jasmine" />
import { buildUserFullName, buildUserInitial } from "./user-name.util";

describe("user-name.util", () => {
  describe("buildUserFullName", () => {
    it("returns the missing label for absent users", () => {
      expect(buildUserFullName(null, "Utilisateur inconnu")).toBe("Utilisateur inconnu");
      expect(buildUserFullName(undefined)).toBe("");
    });

    it("builds and trims a first-name last-name label", () => {
      expect(buildUserFullName({ firstName: "  Ada ", lastName: " Lovelace " })).toBe("Ada Lovelace");
      expect(buildUserFullName({ firstName: " Ada ", lastName: "   " })).toBe("Ada");
    });

    it("falls back to display name, username, email or missing label", () => {
      expect(buildUserFullName({ displayName: "  Grace Hopper  ", username: "ghopper" })).toBe("Grace Hopper");
      expect(buildUserFullName({ username: "  ghopper  ", email: "grace@example.com" })).toBe("ghopper");
      expect(buildUserFullName({ email: "  grace@example.com  " })).toBe("grace@example.com");
      expect(buildUserFullName({}, "Utilisateur inconnu")).toBe("Utilisateur inconnu");
    });
  });

  describe("buildUserInitial", () => {
    it("returns the uppercase first letter of the resolved label", () => {
      expect(buildUserInitial({ firstName: "ada" })).toBe("A");
      expect(buildUserInitial({ username: "ghopper" })).toBe("G");
    });

    it("returns a question mark when no label can be resolved", () => {
      expect(buildUserInitial({})).toBe("?");
    });
  });
});
