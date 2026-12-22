import "@fontsource/wdxl-lubrifont-sc";
import "@fontsource-variable/bricolage-grotesque";
import "./styles.css";
import { useEffect, useState } from "react";
import { flushSync } from "react-dom";
import { createRoot } from "react-dom/client";
import { DailyGate, RoomGate } from "./Game";
import { Home } from "./Home";
import { I18nProvider } from "./i18n";

// The next page opens like a flower from wherever you tapped.
let tap = { x: innerWidth / 2, y: innerHeight / 2 };
addEventListener("pointerdown", (e) => { tap = { x: e.clientX, y: e.clientY }; }, { passive: true });
export function go(path: string) {
  const move = () => { history.pushState(null, "", path); dispatchEvent(new PopStateEvent("popstate")); };
  if (!document.startViewTransition || matchMedia("(prefers-reduced-motion: reduce)").matches) return move();
  document.documentElement.style.setProperty("--tap", `${tap.x}px ${tap.y}px`);
  document.startViewTransition(() => flushSync(move));
}

function App() {
  const [path, setPath] = useState(location.pathname);
  useEffect(() => {
    const f = () => { setPath(location.pathname); scrollTo(0, 0); };
    addEventListener("popstate", f);
    return () => removeEventListener("popstate", f);
  }, []);
  const code = path.match(/^\/([a-z]{4})$/i)?.[1].toUpperCase();
  if (path === "/daily") return <DailyGate go={go} />;
  if (code) return <RoomGate key={code} code={code} go={go} />;
  return <Home go={go} />;
}

createRoot(document.getElementById("root")!).render(<I18nProvider><App /></I18nProvider>);
