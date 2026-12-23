"use client";
import { useEffect, useState } from "react";
import { APP_LANGUAGES, type AppLanguage } from "@/lib/app-languages";
import { useLocale } from "./locale-provider";
import { PhotoEditor } from "./profile-editor";

export function AccountSettings({ signedIn }: { signedIn: boolean }) {
  const { locale, setLocale } = useLocale();
  const [name, setName] = useState("You");
  const [avatarVersion, setAvatarVersion] = useState(0);
  const [message, setMessage] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!signedIn) return;
    let active = true;
    fetch("/api/profile", { cache: "no-store" }).then(async response => {
      const data = await response.json() as { profile?: { name?: string; avatarVersion?: number } };
      if (response.ok && active) {
        setName(data.profile?.name || "You");
        setAvatarVersion(data.profile?.avatarVersion || 0);
      }
    }).catch(() => undefined);
    return () => { active = false; };
  }, [signedIn]);

  async function changeLanguage(next: AppLanguage) {
    setLocale(next);
    setMessage("");
    if (!signedIn) {
      setMessage("Language saved on this device. Sign in to save it to your account.");
      return;
    }
    setSaving(true);
    try {
      const response = await fetch("/api/profile/language", {
        method: "PATCH", headers: { "content-type": "application/json" },
        body: JSON.stringify({ preferredLanguage: next }),
      });
      const result = await response.json() as { error?: string };
      if (!response.ok) throw Error(result.error || "Could not save the language preference.");
      setMessage("Language preference saved.");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Could not save the language preference.");
    } finally { setSaving(false); }
  }

  return <section className="space-y-5 rounded-xl border bg-slate-50 p-4">
    <div><h3 className="text-lg font-bold">Settings</h3><p className="mt-1 text-sm text-slate-600">Choose how GPS Autism appears for your account and update your account photo.</p></div>
    <label className="block text-sm font-bold">App language<select disabled={saving} className="mt-1 w-full rounded-lg border bg-white p-3" value={locale} onChange={event => void changeLanguage(event.target.value as AppLanguage)}>{APP_LANGUAGES.map(language => <option key={language.code} value={language.code}>{language.nativeName} · {language.label}</option>)}</select></label>
    <p className="rounded-xl border border-amber-300 bg-amber-50 p-3 text-sm text-amber-950">Your choice is saved to your account, so GPS Autism will not ask again on every feature. Change it here at any time. Languages other than English require the translation service to be configured; some personalized or unapproved text may remain in English. Family records, notes, documents, and messages are not sent to the translation service.</p>
    {signedIn ? <div className="border-t pt-4"><h4 className="mb-3 font-bold">Profile picture</h4><PhotoEditor name={name} version={avatarVersion} onChanged={setAvatarVersion} /></div> : <p className="border-t pt-4 text-sm text-slate-600">Sign in to add or change the account profile picture.</p>}
    {message && <p role="status" className="text-sm text-[#17446b]">{message}</p>}
  </section>;
}
