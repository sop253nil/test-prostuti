/** Applies the visitor's saved light/dark choice on pages outside the landing page. */
export function applyStoredTheme() {
  try {
    const stored = localStorage.getItem("prostuti-theme");
    if (stored === "dark" || stored === "light") document.documentElement.dataset["theme"] = stored;
  } catch {
    /* The system theme is used when storage is unavailable. */
  }
  syncFavicon();
}

/** Points the tab icon at the owner's light or dark icon, matching the page theme (not only the device). */
export function syncFavicon() {
  const href = isDarkTheme() ? "/brand/favicon-dark.png" : "/brand/favicon-light.png";
  let link = document.getElementById("theme-icon") as HTMLLinkElement | null;
  if (!link) {
    link = document.createElement("link");
    link.id = "theme-icon";
    link.rel = "icon";
    link.type = "image/png";
    document.head.appendChild(link);
  }
  if (link.getAttribute("href") !== href) link.setAttribute("href", href);
}

/**
 * Runs in <head> before the first paint: applies the saved theme so neither the page nor the
 * logo flashes the wrong colours, adds a favicon that matches it, and follows the device setting live.
 */
export const THEME_BOOT_SCRIPT = `(function(){try{var d=document.documentElement,t=null;try{t=localStorage.getItem("prostuti-theme")}catch(e){}if(t==="dark"||t==="light")d.dataset.theme=t;var m=matchMedia("(prefers-color-scheme: dark)");var f=function(){var k=d.dataset.theme,dark=k==="dark"||(!k&&m.matches),h=dark?"/brand/favicon-dark.png":"/brand/favicon-light.png",l=document.getElementById("theme-icon");if(!l){l=document.createElement("link");l.id="theme-icon";l.rel="icon";l.type="image/png";document.head.appendChild(l)}if(l.getAttribute("href")!==h)l.setAttribute("href",h)};f();window.addEventListener("load",f);m.addEventListener&&m.addEventListener("change",f)}catch(e){}})();`;

/** True when the page currently shows the dark theme, by saved choice or by the device setting. */
export function isDarkTheme() {
  const theme = document.documentElement.dataset["theme"];
  return theme === "dark" || (!theme && matchMedia("(prefers-color-scheme: dark)").matches);
}

/** Switches between light and dark and remembers the choice for every page. */
export function toggleTheme(): "dark" | "light" {
  const next = isDarkTheme() ? "light" : "dark";
  setTheme(next);
  return next;
}

export type ThemeChoice = "light" | "dark" | "auto";
export const THEME_EVENT = "prostuti:theme";

/** The saved choice; "auto" follows the device setting. */
export function themeChoice(): ThemeChoice {
  const theme = document.documentElement.dataset["theme"];
  return theme === "dark" || theme === "light" ? theme : "auto";
}

/** Sets light, dark or automatic for every page and tells open pages the theme changed. */
export function setTheme(choice: ThemeChoice) {
  const root = document.documentElement;
  // A short cross-fade makes the switch feel smooth instead of a hard flash.
  if (!matchMedia("(prefers-reduced-motion: reduce)").matches) {
    root.classList.add("theme-anim");
    window.setTimeout(() => root.classList.remove("theme-anim"), 750);
  }
  if (choice === "auto") delete document.documentElement.dataset["theme"];
  else document.documentElement.dataset["theme"] = choice;
  try {
    if (choice === "auto") localStorage.removeItem("prostuti-theme");
    else localStorage.setItem("prostuti-theme", choice);
  } catch {
    /* The choice still applies to this visit. */
  }
  syncFavicon();
  window.dispatchEvent(new Event(THEME_EVENT));
}
