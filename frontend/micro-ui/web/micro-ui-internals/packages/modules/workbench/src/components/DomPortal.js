import { useEffect, useState } from "react";
import ReactDOM from "react-dom";

/**
 * Selco: renders children inside an element that a library component draws and offers no prop for (for example the
 * label of a search field, or the search page's filter box). find(root) returns that element or null; it is looked
 * up again whenever the page under root changes, so the children follow the element when the library redraws it.
 */
const DomPortal = ({ root, find, children }) => {
  const [target, setTarget] = useState(null);
  useEffect(() => {
    const container = root?.current;
    if (!container) return undefined;
    const look = () => setTarget((current) => {
      const found = find(container) || null;
      return found === current ? current : found;
    });
    look();
    const observer = new MutationObserver(look);
    observer.observe(container, { childList: true, subtree: true });
    return () => observer.disconnect();
  }, [root, find]);
  return target ? ReactDOM.createPortal(children, target) : null;
};

export default DomPortal;
