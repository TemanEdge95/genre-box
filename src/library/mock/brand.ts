import type { LibraryBrand } from "../types";
import { text } from "../../text";

const ICON_PATH = "M4 4h16v16H4zm3 3v10h10V7z";

export const mockBrand: LibraryBrand = {
  get name() {
    return text.mock.label;
  },
  iconPath: ICON_PATH,
  urlFor: (kind, id) => `https://mock.genre-box.test/${kind}/${encodeURIComponent(id)}`,
  linkFor: (kind, id) => ({
    href: `https://mock.genre-box.test/${kind}/${encodeURIComponent(id)}`,
    target: "_blank",
    rel: "noopener noreferrer",
  }),
};
