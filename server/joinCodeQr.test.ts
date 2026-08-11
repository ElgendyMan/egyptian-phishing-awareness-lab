import { describe, expect, it } from "vitest";
import { buildTeamJoinUrl, createTeamJoinQrDataUrl } from "../client/src/lib/joinCodeQr";

describe("team join QR helpers", () => {
  it("encodes the normalized invitation code in the internal join route", () => {
    expect(buildTeamJoinUrl("https://lab.example", " safejoin1234 ")).toBe("https://lab.example/join-team?code=SAFEJOIN1234");
  });

  it("generates a local PNG data URL suitable for displaying in a QR dialog", async () => {
    const dataUrl = await createTeamJoinQrDataUrl("https://lab.example/join-team?code=SAFEJOIN1234");
    expect(dataUrl).toMatch(/^data:image\/png;base64,/);
  });
});
