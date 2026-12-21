import type { LibraryBrand } from "../../src/library/types";

/** A neutral stand-in for a library's credit, so generic code is tested without any real service. */
export const testBrand: LibraryBrand = {
  name: "Example Library",
  iconPath: "M0 0h24v24H0z",
  urlFor: (kind, id) => `https://library.example/${kind}/${id}`,
  linkFor: (kind, id) => ({
    href: `https://library.example/${kind}/${id}`,
    target: "_blank",
    rel: "noopener noreferrer",
  }),
};
