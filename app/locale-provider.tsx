"use client";
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { isApprovedTranslationText } from "@/lib/translation-catalog";
import { APP_LANGUAGES, isAppLanguage, type AppLanguage } from "@/lib/app-languages";

export type Locale = AppLanguage;
type LocaleContextValue = { locale: Locale; setLocale: (value: Locale) => void };
const LocaleContext = createContext<LocaleContextValue>({ locale: "en", setLocale: () => undefined });
const originalText = new WeakMap<Node, string>();
const translatedText = new WeakMap<Node, { locale: Locale; value: string }>();
const originalAttributes = new WeakMap<Element, Map<string, string>>();
const translatedAttributes = new WeakMap<Element, Map<string, { locale: Locale; value: string }>>();

function validLocale(value: unknown): Locale { return isAppLanguage(value) ? value : "en"; }
function skipTextNode(node: Node) {
  const parent = node.parentElement;
  if (!parent || !node.nodeValue?.trim()) return true;
  return !!parent.closest("script,style,noscript,textarea,[data-gps-no-translate],[data-gps-translation-status],.notranslate,[contenteditable=true]");
}

export function LocaleProvider({ children }: { children: React.ReactNode }) {
  const [locale, updateLocale] = useState<Locale>("en");
  const [ready, setReady] = useState(true);
  const [error, setError] = useState("");
  const [authenticated, setAuthenticated] = useState(false);
  const [needsLanguageSetup, setNeedsLanguageSetup] = useState(false);
  const [setupLanguage, setSetupLanguage] = useState<Locale>("en");
  const [setupSaving, setSetupSaving] = useState(false);
  const [setupError, setSetupError] = useState("");
  const [retry, setRetry] = useState(0);
  const setLocale = useCallback((value: Locale) => {
    const next = validLocale(value);
    try { localStorage.setItem("gps-ui-language", next); } catch { /* profile save remains the durable preference */ }
    setError("");
    updateLocale(next);
    window.dispatchEvent(new CustomEvent("gps-ui-language-change", { detail: next }));
  }, []);

  useEffect(() => {
    let cancelled = false;
    let startingLocale: Locale = "en";
    try { startingLocale = validLocale(localStorage.getItem("gps-ui-language")); } catch { /* use English */ }
    setSetupLanguage(startingLocale);
    // Synchronize once with browser storage after hydration; server rendering cannot read this preference.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    updateLocale(startingLocale);
    document.documentElement.lang = startingLocale;
    if (window.location.pathname !== "/signin") {
      fetch("/api/profile", { cache: "no-store" }).then(async response => {
        if (!response.ok) return null;
        const data = await response.json() as { profile?: { preferredLanguage?: unknown } };
        if (!cancelled) setAuthenticated(true);
        const saved = data.profile?.preferredLanguage ? validLocale(data.profile.preferredLanguage) : null;
        if (!saved && !cancelled) {
          setNeedsLanguageSetup(true);
          updateLocale("en");
        }
        return saved;
      }).then(saved => {
        if (saved && !cancelled) {
          try { localStorage.setItem("gps-ui-language", saved); } catch { /* ignore device storage errors */ }
          updateLocale(saved);
        }
      }).catch(() => undefined);
    }
    return () => { cancelled = true; };
  }, []);

  useEffect(() => {
    document.documentElement.lang = locale;
    if (locale === "en" || !authenticated || needsLanguageSetup || window.location.pathname === "/signin") {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setReady(true);
    } else {
      setReady(false);
    }
    let stopped = false;
    let observer: MutationObserver | undefined;
    let completedInitialScan = false;
    const queued = new Set<Node>();
    let scheduled = false;
    const stringCache = new Map<string, string>();

    async function translateStrings(texts: string[]): Promise<string[]> {
      if (texts.some(value => !isApprovedTranslationText(value))) throw Error("Only approved interface text can be translated.");
      const uncached = [...new Set(texts.filter(Boolean))].filter(value => !stringCache.has(value));
      const batches: string[][] = [];
      let batch: string[] = [], characters = 0;
      for (const value of uncached) {
        if (value.length > 8000) throw Error("A page contains a text section that is too large to translate safely.");
        if (batch.length >= 80 || characters + value.length > 12_000) { batches.push(batch); batch = []; characters = 0; }
        batch.push(value); characters += value.length;
      }
      if (batch.length) batches.push(batch);
      for (const group of batches) {
        const response = await fetch("/api/translate", {
          method: "POST", headers: { "content-type": "application/json" },
          body: JSON.stringify({ texts: group, target: locale }), cache: "no-store",
        });
        const result = await response.json() as { translations?: string[]; error?: string };
        if (!response.ok || !result.translations || result.translations.length !== group.length) throw Error(result.error || "Google Cloud Translation is unavailable.");
        group.forEach((original, index) => {
          const decoded = new DOMParser().parseFromString(result.translations![index], "text/html").documentElement.textContent;
          stringCache.set(original, decoded ?? result.translations![index]);
        });
      }
      return texts.map(value => stringCache.get(value) ?? value);
    }

    function collectInitialNodes() {
      const nodes: Node[] = [];
      const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
      while (walker.nextNode()) if (!skipTextNode(walker.currentNode)) nodes.push(walker.currentNode);
      document.body.querySelectorAll("input[placeholder],textarea[placeholder],select[aria-label],textarea[aria-label],input[aria-label],[title],[alt]").forEach(element => {
        if (element.closest("[data-gps-no-translate],[data-gps-translation-status],.notranslate")) return;
        nodes.push(element);
      });
      return nodes;
    }

    async function processNodes(nodes: Node[], initial = false) {
      if (stopped || locale === "en" || window.location.pathname === "/signin") return;
      const jobs: Array<{ node: Node; key?: string; original: string }> = [];
      for (const node of nodes) {
        if (node.nodeType === Node.TEXT_NODE) {
          if (skipTextNode(node)) continue;
          const current = node.nodeValue ?? "";
          const last = translatedText.get(node);
          if (last && current === last.value) {
            if (last.locale === locale) continue;
            const original = originalText.get(node) ?? current;
            jobs.push({ node, original });
            continue;
          }
          if (!originalText.has(node) || current !== originalText.get(node)) originalText.set(node, current);
          const original = originalText.get(node) ?? current;
          if (isApprovedTranslationText(original)) jobs.push({ node, original });
        } else if (node instanceof Element) {
          for (const key of ["placeholder", "aria-label", "title", "alt"]) {
            const current = node.getAttribute(key);
            if (!current?.trim()) continue;
            let originals = originalAttributes.get(node);
            if (!originals) { originals = new Map(); originalAttributes.set(node, originals); }
            let translations = translatedAttributes.get(node);
            if (!translations) { translations = new Map(); translatedAttributes.set(node, translations); }
            const last = translations.get(key);
            if (last && current === last.value && last.locale === locale) continue;
            if (!originals.has(key) || (last && current !== last.value)) originals.set(key, current);
            const original = originals.get(key) ?? current;
            if (isApprovedTranslationText(original)) jobs.push({ node, key, original });
          }
        }
      }
      if (!jobs.length) { if (initial) setReady(true); return; }
      try {
        const translated = await translateStrings(jobs.map(job => job.original));
        if (stopped) return;
        jobs.forEach((job, index) => {
          if (job.key) {
            const element = job.node as Element;
            const value = translated[index];
            element.setAttribute(job.key, value);
            const attrs = translatedAttributes.get(element) ?? new Map();
            attrs.set(job.key, { locale, value }); translatedAttributes.set(element, attrs);
          } else {
            const value = translated[index];
            job.node.nodeValue = value;
            translatedText.set(job.node, { locale, value });
          }
        });
        if (initial) setReady(true);
      } catch (cause) {
        if (!stopped) {
          setError(cause instanceof Error ? cause.message : "Translation is unavailable.");
          void fetch("/api/maintenance/events", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ code: "translation-unavailable" }) }).catch(() => undefined);
          if (initial) setReady(true);
        }
      }
    }

    function schedule() {
      if (scheduled || stopped) return;
      scheduled = true;
      queueMicrotask(() => {
        scheduled = false;
        const batch = [...queued]; queued.clear();
        void processNodes(batch);
      });
    }

    if (locale === "en") {
      const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
      while (walker.nextNode()) {
        const node = walker.currentNode, last = translatedText.get(node);
        if (last && node.nodeValue === last.value) node.nodeValue = originalText.get(node) ?? last.value;
      }
      document.body.querySelectorAll("[placeholder],[aria-label],[title],[alt]").forEach(element => {
        const originals = originalAttributes.get(element), translations = translatedAttributes.get(element);
        if (!originals || !translations) return;
        for (const [key, translation] of translations) if (element.getAttribute(key) === translation.value) element.setAttribute(key, originals.get(key) ?? translation.value);
      });
      setReady(true);
      return () => { stopped = true; };
    }

    if (authenticated && window.location.pathname !== "/signin") {
      const initialNodes = collectInitialNodes();
      void processNodes(initialNodes, true).finally(() => { completedInitialScan = true; });
      observer = new MutationObserver(records => {
        for (const record of records) {
          if (record.type === "characterData") queued.add(record.target);
          record.addedNodes.forEach(node => {
            queued.add(node);
            if (node.nodeType === Node.ELEMENT_NODE) {
              const walker = document.createTreeWalker(node, NodeFilter.SHOW_TEXT);
              while (walker.nextNode()) queued.add(walker.currentNode);
              (node as Element).querySelectorAll("input[placeholder],textarea[placeholder],select[aria-label],textarea[aria-label],input[aria-label],[title],[alt]").forEach(el => queued.add(el));
            }
            if (record.type === "attributes") queued.add(record.target);
          });
        }
        if (completedInitialScan) schedule();
      });
      observer.observe(document.body, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ["aria-label", "placeholder", "title", "alt"] });
    }
    return () => { stopped = true; observer?.disconnect(); };
  }, [locale, retry, authenticated, needsLanguageSetup]);

  const saveInitialLanguage = useCallback(async () => {
    setSetupSaving(true);
    setSetupError("");
    try {
      const response = await fetch("/api/profile/language", {
        method: "PATCH", headers: { "content-type": "application/json" },
        body: JSON.stringify({ preferredLanguage: setupLanguage }),
      });
      const result = await response.json() as { error?: string };
      if (!response.ok) throw Error(result.error || "Could not save the language preference.");
      setLocale(setupLanguage);
      setNeedsLanguageSetup(false);
    } catch (cause) {
      setSetupError(cause instanceof Error ? cause.message : "Could not save the language preference.");
    } finally { setSetupSaving(false); }
  }, [setLocale, setupLanguage]);

  const value = useMemo(() => ({ locale, setLocale }), [locale, setLocale]);
  return <LocaleContext.Provider value={value}>{children}
    {authenticated && needsLanguageSetup && <div data-gps-translation-status role="dialog" aria-modal="true" aria-labelledby="language-setup-title" className="fixed inset-0 z-[100] grid place-items-center bg-white/95 p-6 text-left text-[#17446b]">
      <div className="w-full max-w-lg rounded-2xl border bg-white p-6 shadow-xl"><p className="text-sm font-bold uppercase tracking-wide text-[#147d82]">First-time account setup</p><h2 id="language-setup-title" className="mt-2 text-2xl font-extrabold">Choose your app language</h2><p className="mt-3 text-slate-700">Choose the language GPS Autism should use for this account. We ask once during account setup. You can change it anytime from Account → Settings.</p><label className="mt-5 block text-sm font-bold">App language<select autoFocus className="mt-2 w-full rounded-lg border bg-white p-3" value={setupLanguage} onChange={event=>setSetupLanguage(validLocale(event.target.value))}>{APP_LANGUAGES.map(language=><option key={language.code} value={language.code}>{language.nativeName} · {language.label}</option>)}</select></label><p className="mt-3 text-sm text-slate-600">For languages other than English, GPS Autism sends only fixed, approved interface phrases to the configured translation service. Family records, notes, documents, and messages are not sent.</p>{setupError&&<p role="alert" className="mt-3 text-sm font-bold text-red-700">{setupError}</p>}<button disabled={setupSaving} className="mt-5 w-full rounded-lg bg-[#17446b] px-4 py-3 font-bold text-white disabled:opacity-50" onClick={()=>void saveInitialLanguage()}>{setupSaving?"Saving…":"Save language and continue"}</button></div>
    </div>}
    {locale !== "en" && authenticated && !needsLanguageSetup && !ready && <div data-gps-translation-status role="status" aria-live="polite" className="fixed inset-0 z-[100] grid place-items-center bg-white/95 p-6 text-center text-lg font-bold text-[#17446b]">
      <div className="max-w-md">{error ? <><p>No se pudo traducir toda la aplicación. Tu preferencia se guardó; elige inglés o vuelve a intentar cuando la traducción esté disponible.</p><p className="mt-3 text-sm font-normal">{error}</p><div className="mt-4 flex justify-center gap-3"><button className="rounded-lg border px-4 py-2" onClick={() => setLocale("en")}>English</button><button className="rounded-lg bg-[#17446b] px-4 py-2 text-white" onClick={() => { setError(""); setReady(false); setRetry(value => value + 1); }}>Reintentar</button></div></> : "Cargando la aplicación en español…"}</div>
    </div>}
    {locale !== "en" && authenticated && !needsLanguageSetup && error && <div data-gps-translation-status role="status" aria-live="polite" className="fixed bottom-4 right-4 z-[100] max-w-sm rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-950 shadow-lg"><p>Translation is unavailable right now. The app remains usable; some text may appear in English.</p><div className="mt-2 flex gap-3"><button className="font-bold underline" onClick={()=>setLocale("en")}>Use English</button><button className="font-bold underline" onClick={()=>{setError("");setReady(false);setRetry(value=>value+1)}}>Retry</button></div></div>}
  </LocaleContext.Provider>;
}

export function useLocale() { return useContext(LocaleContext); }
