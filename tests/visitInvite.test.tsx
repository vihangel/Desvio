import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";
// Three minutes have gone by.
vi.mock("react", async (original) => {
  const react = await original<typeof import("react")>();
  return {
    ...react,
    useState: (first: unknown) => react.useState(first === 0 ? 180 : first),
  };
});
import VisitInvite from "../src/features/survey/VisitInvite";
const html = (props: Partial<Parameters<typeof VisitInvite>[0]>) =>
  renderToStaticMarkup(
    <VisitInvite
      busy={false}
      signedIn={false}
      onAccount={() => {}}
      onSurvey={() => {}}
      {...props}
    />,
  );
const keep = (kept: Record<string, string>) =>
  vi.stubGlobal("window", {
    localStorage: { getItem: (key: string) => kept[key] ?? null },
  });
afterEach(() => vi.unstubAllGlobals());
describe("the invitation during the visit", () => {
  it("asks everyone to the survey, signed in or not", () => {
    keep({});
    for (const signedIn of [true, false, undefined])
      expect(html({ signedIn })).toContain("Responder à pesquisa");
    expect(html({ signedIn: false })).toContain("Entrar ou criar conta");
    expect(html({ signedIn: true })).not.toContain("Entrar ou criar conta");
  });
  it("leaves alone who is busy, who put it off and who has answered", () => {
    keep({});
    expect(html({ busy: true })).toBe("");
    keep({ "desvio:invite:later": String(Date.now()) });
    expect(html({})).toBe("");
    keep({ "desvio:survey:answered": "1" });
    expect(html({ signedIn: true })).toBe("");
    expect(html({ signedIn: false })).not.toContain("Responder à pesquisa");
  });
});
