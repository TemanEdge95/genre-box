import { describe, expect, it } from "vitest";
import { createChallenge, createVerifier } from "../../../src/library/spotify/pkce";

describe("pkce", () => {
  it("builds an S256 challenge without padding", async () => {
    const verifier = createVerifier(new Uint8Array(64).fill(10));
    expect(verifier).toMatch(/^[A-Za-z0-9\-._~]{43,128}$/);
    expect(await createChallenge("a".repeat(43))).toBe("ZtNPunH49FD35FWYhT5Tv8I7vRKQJ8uxMaL0_9eHjNA");
  });
});
