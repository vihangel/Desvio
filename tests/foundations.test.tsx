import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import FoundationsPage from "../src/features/about/FoundationsPage";
import AboutPage from "../src/features/about/AboutPage";
import Header from "../src/shared/Header";
import { references } from "../src/shared/references";
const noop = () => {};
describe("foundations article", () => {
  const html = renderToStaticMarkup(<FoundationsPage go={noop} />);
  it("cites every listed source, and lists every cited one", () => {
    const cited = new Set(
      [...html.matchAll(/href="#ref-([^"]+)"/g)].map((match) => match[1]),
    );
    expect([...cited].sort()).toEqual(Object.keys(references).sort());
  });
  it("has a target for every link inside the page", () => {
    for (const [, id] of html.matchAll(/href="#([^"]+)"/g))
      expect(html).toContain(`id="${id}"`);
  });
  it("keeps references in alphabetical order with secure links", () => {
    const authors = Object.values(references).map((ref) => ref.authors);
    expect(authors).toEqual(
      [...authors].sort((a, b) => a.localeCompare(b, "pt-BR")),
    );
    for (const ref of Object.values(references))
      expect(ref.url).toMatch(/^https:\/\//);
  });
  it("is reached from Sobre, which stays marked in the menu", () => {
    expect(
      renderToStaticMarkup(
        <AboutPage onVisit={noop} onCollection={noop} go={noop} />,
      ),
    ).toContain('href="/sobre/embasamento"');
    expect(
      renderToStaticMarkup(<Header go={noop} current="foundations" />),
    ).toMatch(/href="\/sobre" aria-current="true"/);
  });
  it("shows the main ideas and their sources in Sobre itself", () => {
    const about = renderToStaticMarkup(
      <AboutPage onVisit={noop} onCollection={noop} go={noop} />,
    );
    for (const id of ["baptista", "henriques", "falk", "lbi"] as const)
      expect(about).toContain(references[id].short);
  });
});
