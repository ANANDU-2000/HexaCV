import { createElement, lazy, useState, type ComponentType } from "react";

/**
 * A page whose code is fetched only when it is needed. After preload() it renders
 * at once, so a prebuilt page is never swapped for a loading mark.
 */
export function lazyPage<P extends object>(load: () => Promise<{ default: ComponentType<P> }>) {
  let loaded: ComponentType<P> | undefined;
  const preload = () =>
    load().then(module => {
      loaded = module.default;
      return module;
    });
  const Lazy = lazy(preload);

  function Page(props: P) {
    // Chosen once per visit: switching later would remount the page and lose what was typed.
    const [Component] = useState(() => (loaded ?? Lazy) as ComponentType<P>);
    return createElement(Component, props);
  }
  return Object.assign(Page, { preload });
}
