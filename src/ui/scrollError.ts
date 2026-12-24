/** Bring an error alert into view, with room under the app bar. */
export function scrollErrorIntoView(node: HTMLElement | null) {
  if (node && typeof node.scrollIntoView === "function") {
    node.scrollIntoView({ block: "start", behavior: "smooth" });
  }
}
