"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Activity, ArrowRight, BookOpen, Bot, Check, FileCheck2, FolderLock, Headphones, HeartHandshake, Home, LifeBuoy, ListChecks, Menu, MessageCircle, PencilLine, Plus, Settings2, ShieldCheck, Users, X, Globe2, Map } from "lucide-react";
import { calendarDate, calendarDaysFrom } from "@/lib/task-dates";
import { TeamHome } from "./team-home";
import { Professional } from "./professional";
import { SupportPanel } from "./support-panel";
import { ResetTestData } from "./reset-test-data";
import { OurStory } from "./our-story";
import { SampleVault } from "./sample-vault";
import { AskGPS } from "./ask-gps";
import { SafetyTools } from "./safety-tools";
import { UserGuide } from "./user-guide";
import { ResourceFinder } from "./resource-finder";
import { developmentalConditions, normalizeDiagnoses, type DevelopmentalConditionId } from "@/lib/developmental-conditions";
import { initialJourney, normalizeJourney, type JourneyAnswers } from "@/lib/guided-journey";
import { ApplicationReadiness, type Readiness } from "./application-readiness";
import { GuidedJourney } from "./guided-journey";
import { PersonalActivity } from "./personal-activity";
import { AccountDeletion } from "./account-deletion";
import { MessagesBoard } from "./messages";
import { SectionJumpNav } from "@/components/section-jump-nav";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Toaster } from "@/components/ui/sonner";
import { toast } from "sonner";
import { Community } from "./community";
import { AccountSettings } from "./account-settings";

type View = "team" | "professional" | "gps" | "ask" | "messages" | "community" | "vault" | "tasks" | "roadmap" | "resources" | "safety" | "guide" | "support" | "operations" | "story";
type Task = { id: number; title: string; due: string; category: string; done: boolean };
type Ticket = { id: number; subject: string; lane: "Technical" | "Family navigation"; status: string };
type Change = { id: number; field: string; before: string; after: string; date: string; status: string };
type AppState = { childName: string; monthlyIncome: string; address: string; pilotAcknowledged: boolean; diagnoses: DevelopmentalConditionId[]; exploringConditions: DevelopmentalConditionId[]; tasks: Task[]; tickets: Ticket[]; changes: Change[]; documents: { id: number; name: string; type: string; status: string }[]; readiness: Readiness; journey: JourneyAnswers };
type WebMCPContext = { registerTool: (tool: { name: string; title: string; description: string; inputSchema: object; annotations: { readOnlyHint: boolean; untrustedContentHint: boolean }; execute: (input: unknown) => unknown }, options: { signal: AbortSignal }) => void | Promise<void> };

const initialState: AppState = {
  childName: "", monthlyIncome: "", address: "", pilotAcknowledged: false, diagnoses: [], exploringConditions: [],
  tasks: [], tickets: [], changes: [], documents: [], readiness: {}, journey:initialJourney,
};

const navItems = [
  { id: "gps" as const, label: "My GPS", icon: Home },
  { id: "roadmap" as const, label: "My plan", icon: Map },
  { id: "tasks" as const, label: "Tasks & deadlines", icon: ListChecks },
  { id: "messages" as const, label: "Messages", icon: MessageCircle },
  { id: "resources" as const, label: "Resources", icon: BookOpen },
  { id: "vault" as const, label: "Vault", icon: FolderLock },
  { id: "safety" as const, label: "Safety plan", icon: ShieldCheck },
  { id: "ask" as const, label: "Ask GPS", icon: MessageCircle },
  { id: "community" as const, label: "Community", icon: Globe2 },
];
const moreItems = navItems.filter((item) => !["roadmap", "tasks"].includes(item.id));

const sectionSlug:Record<View,string>={team:"dashboard",professional:"care-team",gps:"my-gps",ask:"ask-gps",messages:"messages",community:"community",vault:"vault",tasks:"tasks",roadmap:"roadmap",resources:"resources",safety:"safety-plan",guide:"guide",story:"our-story",support:"support",operations:"operations"};

export function GPSApp({ signedIn, authProvider, founder, signIn, initialSpace="", initialView, initialTeamTab }: { initialView?:View; initialTeamTab?:"overview"|"patient-profile"|"people"|"records"|"access"|"my-profile"|"institution"|"video"; initialSpace?:string; signedIn: boolean; authProvider?:"chatgpt"|"email"; founder: boolean; signIn: React.ReactNode }) {
  const router=useRouter();
  const [view, setView] = useState<View>(initialView|| (signedIn?(initialSpace?"professional":"team"):"gps"));
  const [activeSpace,setActiveSpace]=useState(initialSpace);
  const [state, setState] = useState<AppState>(initialState);
  const [loaded, setLoaded] = useState(!signedIn);
  const [mobileMenu, setMobileMenu] = useState(false);
  const [fixOpen, setFixOpen] = useState(false);
  const [supportOpen, setSupportOpen] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);
  const [accountTab, setAccountTab] = useState<"profile"|"settings">("profile");
  const [email, setEmail] = useState("");
  const [version, setVersion] = useState(0);
  const [savedState, setSavedState] = useState(JSON.stringify(initialState));
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState("");
  const saveLock = useRef(false);
  const dirty = loaded && JSON.stringify(state) !== savedState;

  useEffect(() => {
    if (!signedIn) return;
    let active = true;
    fetch("/api/state").then(async res => { const data = await res.json() as {error?:string;state?:AppState;version:number;email:string}; if (!res.ok) throw Error(data.error); return data; })
      .then(payload => {
        if (!active) return;
        const next = payload.state ? { ...initialState, ...payload.state, diagnoses:normalizeDiagnoses(payload.state.diagnoses), exploringConditions:normalizeDiagnoses(payload.state.exploringConditions), readiness: payload.state.readiness || {}, journey:payload.state.journey ? normalizeJourney(payload.state.journey) : { ...initialJourney, areas:[...new Set([...normalizeDiagnoses(payload.state.diagnoses),...normalizeDiagnoses(payload.state.exploringConditions)])] } } : initialState;
        setState(next); setSavedState(JSON.stringify(next)); setVersion(payload.version);
        setEmail(payload.email); setLoaded(true);

      }).catch(error => { if (active) setSaveError(error.message || "Profile could not be loaded. Reload to try again."); });
    return () => { active = false; };
  }, [signedIn]);
  useEffect(() => {
    if (!dirty) return;
    const warn = (event: BeforeUnloadEvent) => { event.preventDefault(); event.returnValue = ""; };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);
  async function saveProfile() {
    if (!signedIn || !loaded || saveLock.current) return;
    if (!state.pilotAcknowledged) { setSaveError("Confirm the fictional-data pilot notice before saving."); return; }
    saveLock.current = true; setSaving(true); setSaveError("");
    const snapshot = JSON.stringify(state);
    try {
      const response = await fetch("/api/state", { method: "PUT", headers: { "content-type": "application/json" }, body: JSON.stringify({ state, version }) });
      const result = await response.json() as {error?:string;version:number};
      if (!response.ok) throw Error(result.error || "Save failed. Please try again.");
      setVersion(result.version); setSavedState(snapshot); toast.success("Family profile and tasks saved.");
    } catch (error) { setSaveError(error instanceof Error ? error.message : "Save failed."); }
    finally { saveLock.current = false; setSaving(false); }
  }
  useEffect(() => {
    const context = (document as Document & { modelContext?: WebMCPContext }).modelContext;
    if (!loaded || !context?.registerTool) return;
    const lifecycle = new AbortController();
    const registration = context.registerTool({
      name: "add_family_task",
      title: "Add family task",
      description: "Add one task to the family's visible GPS Autism task list.",
      inputSchema: { type: "object", properties: { title: { type: "string", minLength: 1 }, category: { type: "string" } }, required: ["title"], additionalProperties: false },
      annotations: { readOnlyHint: false, untrustedContentHint: false },
      execute(input) {
        const candidate = input as { title?: unknown; category?: unknown };
        if (typeof candidate.title !== "string" || !candidate.title.trim()) throw new Error("A non-empty task title is required.");
        const task = { id: Date.now(), title: candidate.title.trim(), due: "No date", category: typeof candidate.category === "string" && candidate.category.trim() ? candidate.category.trim() : "Personal", done: false };
        setState((current) => ({ ...current, tasks: [...current.tasks, task] }));
        setView("tasks");
        return { taskId: task.id, status: "added", title: task.title };
      },
    }, { signal: lifecycle.signal });
    Promise.resolve(registration).catch((error) => console.warn("WebMCP registration failed", error));
    return () => lifecycle.abort();
  }, [loaded]);

  const setPage = (next: View, workspaceOverride?:string) => {
    setView(next);setMobileMenu(false);
    const workspaceId=workspaceOverride??activeSpace;
    const workspace=next==="professional"&&workspaceId?`?workspace=${encodeURIComponent(workspaceId)}`:"";
    router.push(`/sections/${sectionSlug[next]}${workspace}`);
  };
  const openInstitutionSetup = () => {
    setView("professional");setMobileMenu(false);
    const workspace=activeSpace?`?workspace=${encodeURIComponent(activeSpace)}`:"";
    router.push(`/sections/care-team/institution${workspace}`,{scroll:false});
  };
  return <div className="min-h-screen bg-[#f4f8fb] text-[#172033]">
    <a href="#main-content" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[100] focus:rounded-lg focus:bg-white focus:px-4 focus:py-3 focus:font-bold focus:text-[#17446b] focus:shadow-lg">Skip to main content</a>
    <Toaster richColors position="top-center" />
    <header className="sticky top-0 z-40 border-b border-[#dfe6ef] bg-white/95 backdrop-blur"><div className="mx-auto flex h-[72px] max-w-[1500px] items-center gap-4 px-4 sm:px-6">
      <button className="rounded-xl p-2 text-[#536174] md:hidden" onClick={() => setMobileMenu(!mobileMenu)} aria-label={mobileMenu ? "Close More menu" : "Open More menu"} aria-expanded={mobileMenu} aria-controls="gps-navigation">{mobileMenu ? <X /> : <Menu />}</button>
      <button onClick={() => setPage(signedIn?"team":"gps")} className="flex items-center gap-3" aria-label="GPS Autism home"><Logo /><div className="text-left"><div className="text-[17px] font-extrabold leading-none tracking-[-.02em] text-[#162e55]">GPS Autism</div><div className="mt-1 text-[11px] font-bold tracking-[.04em] text-[#b94f17]">Ability for Disability</div><div className="text-[10px] font-semibold uppercase tracking-[.14em] text-[#57708f]">Multi-state beta</div></div></button>
      <div className="ml-auto flex items-center gap-2"><button disabled={!loaded} onClick={() => setFixOpen(true)} className="hidden items-center gap-2 rounded-xl border border-[#cfd9e7] bg-white px-3 py-2 text-sm font-bold text-[#294b70] shadow-sm hover:border-[#93a9c2] sm:flex"><PencilLine className="h-4 w-4" /> Fix something</button><button onClick={() => setPage("support")} className="rounded-xl border border-[#cfd9e7] p-2.5 text-[#294b70] hover:bg-[#f3f7fb]" aria-label="Get support"><Headphones className="h-5 w-5" /></button><button onClick={() => setAccountOpen(true)} className="flex h-10 w-10 items-center justify-center rounded-full bg-[#17446b] text-sm font-extrabold text-white" aria-label="Account and family profile"><Users className="h-5 w-5" /></button></div>
    </div></header>
    <div className="mx-auto grid max-w-[1500px] md:grid-cols-[76px_minmax(0,1fr)] lg:grid-cols-[248px_minmax(0,1fr)]">
      <aside id="gps-navigation" className={`${mobileMenu ? "block" : "hidden"} fixed inset-x-0 top-[72px] z-30 max-h-[calc(100dvh-9rem)] overflow-y-auto overscroll-contain border-b bg-white p-4 shadow-xl md:sticky md:inset-x-auto md:top-[72px] md:block md:h-[calc(100vh-72px)] md:max-h-none md:border-b-0 md:border-r md:border-[#dfe6ef] md:p-2 md:shadow-none lg:p-5`}>
        <div className="md:hidden"><p className="mb-3 px-3 text-xs font-extrabold uppercase tracking-[.13em] text-[#7a8899]">More in GPS Autism</p><nav className="space-y-1.5" aria-label="More sections">{moreItems.map((item) => <NavButton key={item.id} active={view === item.id} icon={item.icon} label={item.label} onClick={() => setPage(item.id)} />)}<NavButton active={view === "guide"} icon={BookOpen} label="How to use GPS" onClick={() => setPage("guide")} /><NavButton active={view === "story"} icon={HeartHandshake} label="Our story" onClick={() => setPage("story")} /><NavButton active={view === "support"} icon={LifeBuoy} label="Support center" onClick={() => setPage("support")} /><NavButton active={view === "operations"} icon={Activity} label="Operations" onClick={() => setPage("operations")} /></nav></div>
        <div className="hidden md:block lg:hidden">
          <nav className="space-y-1.5" aria-label="Tablet navigation"><NavButton active={view === "team"} icon={Home} label="Home" onClick={() => setPage("team")} /><NavButton active={view === "roadmap"} icon={Map} label="My plan" onClick={() => setPage("roadmap")} /><NavButton active={view === "tasks"} icon={ListChecks} label="Tasks" onClick={() => setPage("tasks")} /><NavButton active={view === "professional"} icon={Users} label="Care team" onClick={() => setPage("professional")} /><button type="button" aria-label="More sections" title="More sections" aria-expanded={mobileMenu} aria-controls="tablet-more-menu" onClick={() => setMobileMenu(value => !value)} className={`flex min-h-11 w-full items-center justify-center rounded-xl px-2 py-3 transition ${mobileMenu ? "bg-[#e7f3f4] text-[#17446b]" : "text-[#536174] hover:bg-[#f1f5f9]"}`}><Menu className="h-5 w-5" /></button></nav>
          <div id="tablet-more-menu" className={`${mobileMenu ? "block" : "hidden"} fixed left-[76px] top-[72px] z-30 h-[calc(100dvh-72px)] w-72 overflow-y-auto border-r border-[#dfe6ef] bg-white p-4 shadow-xl`}><p className="mb-3 px-3 text-xs font-extrabold uppercase tracking-[.13em] text-[#7a8899]">More in GPS Autism</p><nav className="space-y-1.5" aria-label="More sections">{moreItems.map((item) => <NavButton key={item.id} active={view === item.id} icon={item.icon} label={item.label} onClick={() => setPage(item.id)} />)}<NavButton active={view === "guide"} icon={BookOpen} label="How to use GPS" onClick={() => setPage("guide")} /><NavButton active={view === "story"} icon={HeartHandshake} label="Our story" onClick={() => setPage("story")} /><NavButton active={view === "support"} icon={LifeBuoy} label="Support center" onClick={() => setPage("support")} /><NavButton active={view === "operations"} icon={Activity} label="Operations" onClick={() => setPage("operations")} /></nav></div>
        </div>
        <div className="hidden lg:block"><nav className="space-y-1.5" aria-label="Main navigation"><NavButton active={view === "team"} icon={Home} label="Dashboard" onClick={() => setPage("team")} /><NavButton active={view === "professional"} icon={Users} label="Family & care team" onClick={() => setPage("professional")} /><div className="my-4 border-t border-[#e2e8f0]" />{navItems.map((item) => <NavButton key={item.id} active={view === item.id} icon={item.icon} label={item.label} onClick={() => setPage(item.id)} />)}</nav><div className="my-5 border-t border-[#e2e8f0]" /><p className="mb-2 px-3 text-xs font-extrabold uppercase tracking-[.13em] text-[#7a8899]">Help & management</p><nav className="space-y-1.5"><NavButton active={view === "guide"} icon={BookOpen} label="How to use GPS" onClick={() => setPage("guide")} /><NavButton active={view === "story"} icon={HeartHandshake} label="Our story" onClick={() => setPage("story")} /><NavButton active={view === "support"} icon={LifeBuoy} label="Support center" onClick={() => setPage("support")} /><NavButton active={view === "operations"} icon={Activity} label="Operations" onClick={() => setPage("operations")} /></nav><div className="mt-7 rounded-2xl bg-[#e9f6f1] p-4 text-[#184d40]"><div className="flex items-center gap-2 font-bold"><ShieldCheck className="h-5 w-5" /> Safe beta</div><p className="mt-2 text-sm leading-5">Use fictional documents only. Do not upload SSNs, medical records or real benefit files yet.</p></div></div>
      </aside>
      <main id="main-content" tabIndex={-1} className="gps-main-content min-w-0 px-4 py-6 pb-[calc(7rem+env(safe-area-inset-bottom,0px))] sm:px-6 sm:py-7 md:px-8 md:pb-12 lg:px-10 xl:px-14">
        {!signedIn && <section className="mb-5 rounded-xl border border-blue-200 bg-blue-50 p-4"><p className="font-bold">Try GPS Autism now</p><p className="my-3">No invitation needed. Try a fictional profile, tasks, resources and sample answers. Guest changes last only while this page stays open and are not transferred when you sign in.</p>{signIn}</section>}
        <section className="mb-5 rounded-xl border-2 border-amber-300 bg-amber-50 p-4 text-amber-950" aria-labelledby="pilot-data-notice">
          <h2 id="pilot-data-notice" className="font-extrabold">Pilot testing: use fictional information only</h2>
          <p className="mt-1 text-sm leading-6">Do not enter real names, diagnoses, exact addresses, account numbers, school or medical records, or personal messages. This beta is not ready for real personal or health information. Signed-in profile and task data is saved to the app account.</p>
          <label className="mt-3 flex min-h-11 items-start gap-3 text-sm font-semibold"><input type="checkbox" className="mt-1 h-5 w-5" checked={state.pilotAcknowledged} onChange={event=>setState(current=>({...current,pilotAcknowledged:event.target.checked}))}/><span>I understand and will use fictional test information.</span></label>
        </section>
        {(view==="gps"||view==="team")&&<section className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#b7d6d4] bg-[#edf8f6] p-4"><div><p className="font-bold text-[#17446b]">New: Organization setup and staff-to-person access</p><p className="mt-1 text-sm text-slate-700">Go straight to Institution setup, or open the full Family & care team workspace.</p></div><div className="flex flex-wrap gap-2"><Button variant="outline" onClick={openInstitutionSetup}>Institution setup</Button><Button variant="outline" onClick={()=>setPage("professional")}>Open Care team</Button></div></section>}
        {signedIn && !["team","professional","messages"].includes(view) && <section aria-label="Profile saving" className="mb-5 rounded-xl border bg-white p-4">
          <div className="flex flex-wrap items-center justify-between gap-3"><p role="status" className="text-sm">{!loaded ? (saveError ? "Profile unavailable" : "Loading your profile…") : saving ? "Saving…" : dirty ? "Unsaved profile or task changes" : "Profile and tasks are up to date"}</p><Button onClick={saveProfile} disabled={!loaded || !dirty || saving || !state.pilotAcknowledged}>Save changes</Button></div>
          {saveError && <p role="alert" className="mt-3 text-sm text-red-700">{saveError}</p>}
          {!loaded && saveError && <Button className="mt-3" onClick={() => window.location.reload()}>Retry loading</Button>}
        </section>}
        <fieldset disabled={!loaded && !["team","professional"].includes(view)} className="min-w-0">
        {view === "team" && (signedIn ? <TeamHome onOpen={id => { setActiveSpace(id); setPage("professional", id); }} /> : <GuestSignIn signIn={signIn} title="Your dashboard" />)}
        {view === "professional" && (signedIn ? <Professional key={activeSpace} initialSpace={activeSpace} initialTab={initialTeamTab} /> : <GuestSignIn signIn={signIn} title={initialTeamTab==="institution"?"Institution setup":"Family & care team"} />)}
        {view === "gps" && <Dashboard state={state} setState={setState} go={setPage} onFix={() => setFixOpen(true)} onInstitutionSetup={openInstitutionSetup} />}
        {view === "ask" && <AskGPS signedIn={signedIn} />}
        {view === "messages" && (signedIn ? <MessagesBoard /> : <GuestSignIn signIn={signIn} title="Messages" />)}
        {view === "community" && <Community signedIn={signedIn} signIn={signIn} />}
        {view === "vault" && <SampleVault signedIn={signedIn} pilotAcknowledged={state.pilotAcknowledged} onMatch={() => setPage("tasks")} onAddDeadline={(title, due) => setState(s => ({ ...s, tasks: [...s.tasks, { id: Date.now(), title, due, category: "Document", done: false }] }))} />}
        {view === "tasks" && <><Tasks state={state} setState={setState} /><div id="task-readiness" className="scroll-mt-24"><ApplicationReadiness signedIn={signedIn} progress={state.readiness} onChange={readiness => setState(s => ({ ...s, readiness }))} onVault={() => setPage("vault")} onAddTask={title => { setState(s => ({ ...s, tasks: [...s.tasks, { id: Date.now(), title, due: "No date", category: "Application", done: false }] })); toast.success("Follow-up added. Save changes to keep it."); }} /></div></>}
        {view === "roadmap" && <GuidedJourney answers={state.journey} onChange={journey => setState(s => ({ ...s, journey }))} onExploringChange={areas => setState(s => ({ ...s, journey:{...s.journey,areas}, exploringConditions:areas.filter(id => !s.diagnoses.includes(id)) }))} taskTitles={state.tasks.map(task => task.title)} onAddTask={title => { setState(s => s.tasks.some(t => t.title === title) ? s : { ...s, tasks: [...s.tasks, { id: Math.max(Date.now(), ...s.tasks.map(t => t.id + 1)), title, due: "No date", category: "Journey", done: false }] }); toast.success("Action added to Tasks. Save changes to keep it."); }} onOpenResources={(resourceState,zip) => { setState(s => ({ ...s, journey:{...s.journey,state:resourceState,zip} })); setPage("resources"); }} />}
        {view === "resources" && <ResourceFinder key={`${state.journey.state}-${state.journey.zip}-${state.journey.age}`} diagnoses={state.diagnoses} exploringConditions={state.exploringConditions} initialState={state.journey.state} initialZip={state.journey.zip} initialAge={state.journey.age === "under3" ? "under3" : ["3to5","6to17"].includes(state.journey.age) ? "3to21" : state.journey.age === "18plus" ? "adult" : "unsure"} onExploringChange={exploringConditions => setState(s => ({ ...s, exploringConditions, journey:{...s.journey,areas:[...new Set([...normalizeDiagnoses(s.diagnoses),...exploringConditions])]} }))} />}
        {view === "safety" && <SafetyTools signedIn={signedIn} />}
        {view === "guide" && <UserGuide />}
        {view === "story" && <OurStory founder={founder} />}
        {view === "support" && (signedIn ? <SupportPanel /> : <GuestSignIn signIn={signIn} title="Support center" />)}
        {view === "operations" && (signedIn ? <SupportPanel operations owner={founder} /> : <GuestSignIn signIn={signIn} title="Operations" />)}
        </fieldset>
        <footer className="mt-8 border-t border-slate-200 pt-4 text-sm text-slate-600"><nav aria-label="Pilot information" className="flex flex-wrap gap-x-5 gap-y-2"><Link prefetch={false} className="font-bold text-[#17446b] underline" href="/pilot">Pilot guide & feature status</Link><Link prefetch={false} className="font-bold text-[#17446b] underline" href="/accessibility">Accessibility information</Link><Link prefetch={false} className="font-bold text-[#17446b] underline" href="/sections/support">Support center</Link></nav><p className="mt-3">Pilot information is not a privacy policy, terms of service, or legal advice.</p></footer>
      </main>
    </div>
    <nav className="fixed inset-x-0 bottom-0 z-40 grid grid-cols-5 gap-1 border-t border-[#dfe6ef] bg-white px-2 pt-2 pb-[calc(.5rem+env(safe-area-inset-bottom,0px))] md:hidden" aria-label="Primary navigation">
      <MobileNavButton active={view===(signedIn?"team":"gps")} icon={Home} label={signedIn?"Home":"Start"} onClick={()=>setPage(signedIn?"team":"gps")}/>
      <MobileNavButton active={view==="roadmap"} icon={Map} label="My plan" onClick={()=>setPage("roadmap")}/>
      <MobileNavButton active={view==="tasks"} icon={ListChecks} label="Tasks" onClick={()=>setPage("tasks")}/>
      <MobileNavButton active={view==="professional"} icon={Users} label="Care team" onClick={()=>setPage("professional")}/>
      <MobileNavButton active={mobileMenu || (view !== "gps" && moreItems.some((item) => item.id === view)) || ["guide", "story", "support", "operations"].includes(view)} icon={Menu} label="More" onClick={()=>setMobileMenu(value=>!value)} aria-expanded={mobileMenu} aria-controls="gps-navigation"/>
    </nav>
    <Dialog open={accountOpen} onOpenChange={open=>{setAccountOpen(open);if(open)setAccountTab("profile")}}><DialogContent className="max-h-[85vh] overflow-y-auto"><DialogHeader><DialogTitle>Your account & profile</DialogTitle><DialogDescription>{signedIn ? (email || "Loading account…") : "Guest testing"} · Use fictional profile details while testing.</DialogDescription></DialogHeader>
      <div className="grid grid-cols-2 gap-2 rounded-xl bg-slate-100 p-1" role="tablist" aria-label="Account sections"><button role="tab" aria-selected={accountTab==="profile"} className={`rounded-lg px-3 py-2 text-sm font-bold ${accountTab==="profile"?"bg-white text-[#17446b] shadow":"text-slate-600"}`} onClick={()=>setAccountTab("profile")}>Profile</button><button role="tab" aria-selected={accountTab==="settings"} className={`inline-flex items-center justify-center gap-2 rounded-lg px-3 py-2 text-sm font-bold ${accountTab==="settings"?"bg-white text-[#17446b] shadow":"text-slate-600"}`} onClick={()=>setAccountTab("settings")}><Settings2 className="h-4 w-4"/>Settings</button></div>
      {accountTab==="profile"&&<>
      <label className="text-sm font-bold">Person’s name or nickname<input disabled={!loaded} maxLength={250} className="mt-2 w-full rounded-lg border p-3" value={state.childName} onChange={e => setState(s => ({...s, childName:e.target.value}))} /></label>
      <fieldset disabled={!loaded} className="mt-4 rounded-xl border p-4"><legend className="px-1 font-bold">Disability and developmental areas for this person</legend><p className="mb-3 text-sm text-slate-600">Choose any that apply, or leave them blank and use the evaluation guide if you are unsure. The five focus areas appear first; other supported areas follow.</p><div className="grid gap-2 sm:grid-cols-2">{developmentalConditions.map(({id,label})=><label key={id} className="flex min-h-11 items-center gap-3 rounded-lg border bg-white p-3 text-sm"><input type="checkbox" checked={state.diagnoses.includes(id)} onChange={e=>setState(s=>({...s,diagnoses:e.target.checked?[...new Set([...s.diagnoses,id])]:s.diagnoses.filter(d=>d!==id)}))}/>{label}</label>)}</div><p className="mt-3 text-xs text-slate-600">These selections tailor resource browsing only; they do not confirm a diagnosis or determine program eligibility. Use fictional details during this beta.</p></fieldset>
      <label className="text-sm font-bold">City or region<input disabled={!loaded} maxLength={250} className="mt-2 w-full rounded-lg border p-3" value={state.address} onChange={e => setState(s => ({...s, address:e.target.value}))} /></label>
      <p className="text-sm text-slate-600">Sign in to save personal tasks and create shared workspaces. In Family & care team, choose who can see workspace records by inviting their sign-in email.</p>
      {saveError && <p role="alert" className="text-sm text-red-700">{saveError}</p>}
      <DialogFooter><Button disabled={!signedIn || !loaded || !dirty || saving || !state.pilotAcknowledged} onClick={saveProfile}>{saving ? "Saving…" : "Save profile"}</Button><Button variant="outline" onClick={() => setAccountOpen(false)}>Close</Button></DialogFooter>
      {signedIn && <PersonalActivity />}
      {signedIn && <ResetTestData />}
      {signedIn && email && <AccountDeletion email={email} authProvider={authProvider||"chatgpt"} />}
      {signedIn ? authProvider==="email" ? <button className="text-left text-sm underline" onClick={()=>void fetch("/api/auth/email/signout",{method:"POST"}).then(()=>window.location.assign("/"))}>Sign out</button> : <a className="text-sm underline" target="_top" href="/signout-with-chatgpt?return_to=%2F">Sign out</a> : signIn}
      </>}
      {accountTab==="settings"&&<AccountSettings signedIn={signedIn}/>}
    </DialogContent></Dialog>
    {fixOpen&&<FixDialog open={fixOpen} onOpenChange={setFixOpen} state={state} setState={setState} />}<SupportDialog open={supportOpen} onOpenChange={setSupportOpen} state={state} setState={setState} />
  </div>;
}

function GuestSignIn({ signIn, title }: { signIn: React.ReactNode; title: string }) {
  return <section className="card"><h1 className="text-2xl font-bold">{title}</h1><p className="my-4">Sign in to use saved workspaces and support requests. Each person uses their own account; workspace owners choose who can see their records. No site invitation is needed.</p>{signIn}</section>;
}

function Logo() { return <img src="/gps-autism-logo.png" alt="" width={56} height={56} className="h-14 w-14 shrink-0 rounded-full object-contain"/>; }
function NavButton({ active, icon: Icon, label, onClick }: { active: boolean; icon: typeof Home; label: string; onClick: () => void }) { return <button type="button" aria-label={label} title={label} aria-current={active?"page":undefined} onClick={onClick} className={`flex w-full items-center gap-3 rounded-xl px-3 py-3 text-left text-[15px] font-bold transition md:justify-center md:px-2 lg:justify-start lg:px-3 ${active ? "bg-[#e7f3f4] text-[#17446b]" : "text-[#536174] hover:bg-[#f1f5f9]"}`}><Icon className="h-5 w-5 shrink-0" /><span className="md:sr-only lg:not-sr-only">{label}</span></button>; }
function PageHead({ eyebrow, title, text, action }: { eyebrow: string; title: string; text: string; action?: React.ReactNode }) { return <div className="mb-7 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between"><div><p className="text-xs font-extrabold uppercase tracking-[.14em] text-[#61758d]">{eyebrow}</p><h1 className="mt-2 text-3xl font-extrabold tracking-[-.035em] text-[#132d52] sm:text-4xl">{title}</h1><p className="mt-2 max-w-2xl text-base leading-7 text-[#5d6b7e]">{text}</p></div>{action}</div>; }

function deadlineStatus(due:string) {if(!/^\d{4}-\d{2}-\d{2}$/.test(due))return "No date";const today=calendarDate(new Date());return due<today?"Overdue":due===today?"Due today":"Upcoming";}
function compareTasks(a:Task,b:Task) {const order=(d:string)=>/^\d{4}-\d{2}-\d{2}$/.test(d)?d:"9999-12-31";return order(a.due).localeCompare(order(b.due));}

function Dashboard({ state, setState, go, onFix, onInstitutionSetup }: { state: AppState; setState: React.Dispatch<React.SetStateAction<AppState>>; go: (v: View) => void; onFix: () => void; onInstitutionSetup:()=>void }) {
  const openTasks = state.tasks.filter((t) => !t.done);
  const done = state.tasks.filter(t => t.done).length;
  const progress = state.tasks.length ? Math.round(done / state.tasks.length * 100) : 0;
  const next = [...openTasks].sort(compareTasks)[0];
  const urgent = openTasks.filter(t => deadlineStatus(t.due) === "Overdue" || deadlineStatus(t.due) === "Due today");
  const nextReason = next ? (/^\d{4}-\d{2}-\d{2}$/.test(next.due)
    ? `This is your earliest dated open task (${next.due}). Review the date and details in Tasks.`
    : "This is an open task in your plan. Review it in Tasks and decide when to do it.")
    : state.tasks.length ? "Your current task list is complete. Add a follow-up when you need one." : "A small first task makes your plan easier to revisit and share.";
  return <><PageHead eyebrow="My GPS" title={state.childName ? state.childName + "’s next moves" : "Your next moves"} text="Choose your next step, track it here, and save your changes." action={<Button onClick={onFix} variant="outline">Fix something</Button>} />
    <SectionJumpNav label="My GPS sections" items={[{id:"gps-next-step",label:"Next step"},{id:"gps-journey",label:"Your journey"},{id:"gps-start-plan",label:"Starting plan"},{id:"gps-quick-links",label:"Quick links"},{id:"gps-try-together",label:"Try this together"}]} />
    {urgent.length > 0 && <button onClick={() => go("tasks")} className="mb-5 w-full rounded-xl border border-amber-300 bg-amber-50 p-4 text-left font-bold text-amber-900">{urgent.length} {urgent.length === 1 ? "task needs" : "tasks need"} attention today. Open Tasks to review deadlines.</button>}
    <section id="gps-next-step" className="scroll-mt-24 rounded-[28px] bg-[#17446b] p-6 text-white sm:p-8">
      <p className="text-sm font-bold uppercase tracking-widest text-blue-100">Your next step</p><h2 className="mt-3 text-2xl font-extrabold">{next?.title || (state.tasks.length ? "All your tasks are complete" : "Start with one manageable step")}</h2>
      <p className="mt-3 max-w-2xl text-sm leading-6 text-blue-100"><strong className="text-white">Why this step:</strong> {nextReason}</p>
      {next && <p className="mt-2 text-xs text-blue-100">From your Tasks · {next.category} · {next.due}</p>}
      <div className="mt-6 flex flex-wrap gap-3"><Button className="bg-[#b94f17] text-white hover:bg-[#983f12]" onClick={() => go("tasks")}>{state.tasks.length ? "Review this step" : "Add your first task"}</Button>{next && <Button variant="outline" className="bg-white text-slate-900" onClick={() => setState(s => ({...s,tasks:s.tasks.map(t => t.id === next.id ? {...t,done:true} : t)}))}>Mark complete</Button>}</div>
      <div className="mt-7 flex justify-between text-sm"><span>{done} of {state.tasks.length} tasks complete</span><span>{progress}%</span></div>
      <div role="progressbar" aria-label="Task progress" aria-valuenow={progress} aria-valuemin={0} aria-valuemax={100} className="mt-3 h-2 overflow-hidden rounded-full bg-white/20"><div style={{width:progress+"%"}} className="h-full bg-[#e8ab78]" /></div>
    </section>
    <section id="gps-journey" className="card mt-6 scroll-mt-24" aria-labelledby="journey-heading"><div className="flex flex-wrap items-start justify-between gap-4"><div><p className="eyebrow">Your journey</p><h2 id="journey-heading" className="mt-2 text-xl font-extrabold text-[#17446b]">Explore, plan, and coordinate</h2><p className="mt-2 text-sm text-slate-600">Start with a personalized plan, add actions to Tasks, find location-based resources, and invite a care team when ready.</p></div><Button variant="outline" onClick={() => go("roadmap")}>Open my starting plan</Button></div><div className="mt-5 grid gap-3 sm:grid-cols-3">{[{number:"01",title:"Get a starting plan",detail:"Choose adult or family support, state, ZIP and priorities.",view:"roadmap" as const},{number:"02",title:"Find resources and funding",detail:"Use selected disability areas to organize support options.",view:"tasks" as const},{number:"03",title:"Coordinate support",detail:"Turn next steps into tasks and share a workspace when ready.",view:"professional" as const}].map(item=><button key={item.number} onClick={() => go(item.view)} className="rounded-2xl border border-[#dfe6ef] bg-[#f4f8fb] p-4 text-left transition hover:border-[#147d82] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#147d82]"><span className="text-sm font-extrabold text-[#147d82]">{item.number}</span><strong className="mt-2 block text-[#17446b]">{item.title}</strong><span className="mt-1 block text-sm leading-5 text-slate-600">{item.detail}</span></button>)}</div></section>
    <section id="gps-start-plan" className="mb-6 scroll-mt-24 rounded-2xl border-2 border-blue-200 bg-white p-5 sm:p-6"><p className="text-sm font-bold text-[#17446b]">Start here</p><h2 className="mt-2 text-2xl font-extrabold text-[#17446b]">Build your GPS Autism starting plan</h2><p className="mt-2 max-w-3xl leading-6 text-slate-600">For autistic adults, people exploring a diagnosis, and families supporting a child. Choose age, state, ZIP and your priorities to connect official resources with actions you can save to Tasks.</p><Button className="mt-4" onClick={()=>go("roadmap")}>Start my journey</Button><p className="mt-2 text-xs text-slate-600">Use fictional details during beta. The guide does not diagnose or determine eligibility.</p></section>
    <div id="gps-quick-links" className="mt-6 scroll-mt-24 grid gap-4 sm:grid-cols-2"><Quick icon={FileCheck2} title="Start your journey" text="Build a personalized starting plan for an adult or a family, in your state." onClick={() => go("roadmap")} /><Quick icon={Users} title="Family & care team" text="Create a workspace, add a goal, and share it with another tester." onClick={() => go("professional")} /><Quick icon={Settings2} title="Organization setup" text="Open Institution setup directly. Organization owners and delegated administrators can manage assignments and authorization records there." onClick={onInstitutionSetup} /><Quick icon={HeartHandshake} title="Our story" text="Meet the family behind GPS Autism." onClick={() => go("story")} /><Quick icon={LifeBuoy} title="Report a testing issue" text="Send a support request and follow its status." onClick={() => go("support")} /><Quick icon={BookOpen} title="Resources" text="Explore support organizations and official program information." onClick={() => go("resources")} /><Quick icon={Bot} title="Ask GPS demonstration" text="Try sample responses. Live AI is not connected." onClick={() => go("ask")} /></div>
    <section id="gps-try-together" className="card mt-6 scroll-mt-24"><h2>Try this together</h2><ol className="mt-4 list-decimal space-y-3 pl-5 text-base text-slate-600"><li>Add a fictional nickname using the account button.</li><li>After signing in, add a task, save changes, then reload to check it remains. Guest changes are temporary.</li><li>Create a Family workspace and add a fictional goal.</li><li>Create an invitation for your tester’s sign-in email, share the link, and have them accept it.</li><li>Ask them to update the goal. Check the shared timeline and report any issue in Support.</li></ol></section></>;
}

function Quick({ icon: Icon, title, text, onClick }: { icon: typeof Bot; title: string; text: string; onClick: () => void }) { return <button onClick={onClick} className="group rounded-2xl border border-[#dfe6ef] bg-white p-5 text-left shadow-sm transition hover:-translate-y-0.5 hover:border-[#a7bfd9] hover:shadow-md"><Icon className="h-6 w-6 text-[#147d82]" /><h3 className="mt-4 font-extrabold text-[#1d3658]">{title}</h3><p className="mt-1 text-sm leading-6 text-[#67768a]">{text}</p><ArrowRight className="mt-4 h-4 w-4 text-[#147d82] transition group-hover:translate-x-1" /></button>; }

function MobileNavButton({icon:Icon,label,onClick,active,...props}:{icon:typeof Home;label:string;onClick:()=>void;active:boolean;"aria-expanded"?:boolean;"aria-controls"?:string}){return <button type="button" onClick={onClick} aria-label={label} aria-current={active?"page":undefined} className={`flex min-w-0 min-h-11 flex-col items-center justify-center gap-1 rounded-lg px-1 py-1 text-[11px] font-bold ${active?"text-[#17446b]":"text-[#69778a]"}`} {...props}><Icon className="h-5 w-5"/><span className="truncate">{label}</span></button>}

function Tasks({ state, setState }: { state: AppState; setState: React.Dispatch<React.SetStateAction<AppState>> }) {
  const [title, setTitle] = useState(""), [date, setDate] = useState("");
  const [renderedAt] = useState(() => Date.now());
  const dateInput=useRef<HTMLInputElement>(null);
  const today = calendarDate(new Date());
  const add = () => { if (!title.trim()) return; const due=(dateInput.current?.value ?? date) || "No date"; setState(s => ({ ...s, tasks: [...s.tasks, { id: Date.now(), title: title.trim(), due, category: "Personal", done: false }] })); setTitle(""); setDate(""); toast.success("Task added. Save changes to keep it."); };
  const sorted=[...state.tasks].sort((a,b)=>(a.done?1:0)-(b.done?1:0)||(a.due.match(/^\d{4}-\d{2}-\d{2}$/)?a.due:"9999").localeCompare(b.due.match(/^\d{4}-\d{2}-\d{2}$/)?b.due:"9999"));
  const alerts=sorted.filter(t=>!t.done&&/^\d{4}-\d{2}-\d{2}$/.test(t.due)&&t.due <= calendarDaysFrom(new Date(renderedAt),7));
  return <><PageHead eyebrow="Action center" title="Tasks & deadlines" text="Add a date to see an alert here when it is due within seven days. These are in-app alerts; phone push and email are not connected." />
    <SectionJumpNav label="Task sections" items={[{id:"task-alerts",label:"Due soon"},{id:"task-add",label:"Add a task"},{id:"task-list",label:"Task list"},{id:"task-readiness",label:"Application readiness"}]} />
    <section id="task-alerts" className="scroll-mt-24">{alerts.length>0?<div className="mb-5 rounded-2xl border border-amber-300 bg-amber-50 p-4"><h2 className="font-bold">Due soon or overdue · {alerts.length}</h2><ul className="mt-2 list-disc pl-5">{alerts.map(t=><li key={t.id}>{t.title} · {t.due<today?"Overdue":t.due}</li>)}</ul></div>:<p className="mb-5 rounded-xl border bg-white p-4 text-sm text-slate-600">No tasks are due within seven days.</p>}</section>
    <div id="task-add" className="mb-6 grid scroll-mt-24 gap-3 rounded-2xl border bg-white p-4 shadow-sm sm:grid-cols-[1fr_170px_auto]"><input maxLength={500} value={title} onChange={e=>setTitle(e.target.value)} onKeyDown={e=>e.key==="Enter"&&add()} className="min-w-0 rounded-xl border px-3 text-base" placeholder="Add a task…" aria-label="Task title"/><input ref={dateInput} type="date" value={date} onChange={e=>setDate(e.target.value)} className="min-h-12 rounded-xl border px-3" aria-label="Due date"/><Button onClick={add} disabled={!title.trim()} className="rounded-xl"><Plus/> Add</Button></div>
    <section id="task-list" className="card scroll-mt-24 space-y-3">{sorted.length===0&&<p>No tasks yet.</p>}{sorted.map(t=><div key={t.id} className="flex items-start gap-3 rounded-xl border p-4"><button className={`grid h-7 w-7 shrink-0 place-items-center rounded-md border-2 ${t.done?"border-green-700 bg-green-700 text-white":"border-slate-400"}`} aria-pressed={t.done} aria-label={t.done?"Mark incomplete":"Mark complete"} onClick={()=>setState(s=>({...s,tasks:s.tasks.map(x=>x.id===t.id?{...x,done:!x.done}:x)}))}>{t.done&&<Check className="h-4 w-4"/>}</button><div className="flex-1"><p className={t.done?"line-through text-slate-500":"font-bold"}>{t.title}</p><p className="mt-1 text-sm text-slate-600">{t.category} · {t.due}</p></div></div>)}</section></>;
}
function FixDialog({ open, onOpenChange, state, setState }: { open: boolean; onOpenChange: (v: boolean) => void; state: AppState; setState: React.Dispatch<React.SetStateAction<AppState>> }) {
  const [field, setField] = useState<"income" | "address" | "submitted">("income"); const [value, setValue] = useState(state.monthlyIncome);
  const save = () => { if (field === "submitted") { setState((s) => ({ ...s, tasks: [{ id: Date.now(), title: "Contact the agency to correct the submitted application", due: calendarDate(new Date()), category: "Correction", done: false }, ...s.tasks], changes: [{ id: Date.now(), field: "Submitted application", before: "Information on agency copy", after: "Correction plan created", date: new Date().toLocaleDateString(), status: "Action required" }, ...s.changes] })); toast.success("Correction plan created and added to Tasks."); onOpenChange(false); return; } const key = field === "income" ? "monthlyIncome" : "address"; const before = state[key]; if (!value.trim() || value === before) { onOpenChange(false); return; } setState((s) => ({ ...s, [key]: value, changes: [{ id: Date.now(), field: field === "income" ? "Monthly income" : "Home address", before, after: value, date: new Date().toLocaleDateString(), status: "Profile updated" }, ...s.changes] })); toast.success("Profile corrected. Recommendation recalculation is not connected yet."); onOpenChange(false); };
  return <Dialog open={open} onOpenChange={onOpenChange}><DialogContent className="rounded-3xl sm:max-w-xl"><DialogHeader><DialogTitle className="text-2xl text-[#183657]">Fix something</DialogTitle><DialogDescription className="text-base leading-6">Choose what went wrong. GPS will show what the change affects and keep a simple history.</DialogDescription></DialogHeader><div className="grid gap-2 py-2">{[{ id: "income", label: "Income or household information", note: "Saved in your family profile" }, { id: "address", label: "Address or contact information", note: "Saved contact information" }, { id: "submitted", label: "An application already submitted", note: "Requires a correction plan" }].map((o) => <button key={o.id} onClick={() => { setField(o.id as typeof field); setValue(o.id === "address" ? state.address : state.monthlyIncome); }} className={`flex items-center gap-3 rounded-2xl border p-4 text-left ${field === o.id ? "border-[#147d82] bg-[#eff6fe] ring-2 ring-[#147d82]/10" : "border-[#dfe5ec]"}`}><span className={`grid h-6 w-6 place-items-center rounded-full border-2 ${field === o.id ? "border-[#2067b4] bg-[#2067b4] text-white" : "border-[#a7b4c4]"}`}>{field === o.id && <Check className="h-4 w-4" />}</span><span><span className="block font-extrabold text-[#29415f]">{o.label}</span><span className="mt-0.5 block text-sm text-[#718096]">{o.note}</span></span></button>)}</div>{field === "submitted" ? <div className="rounded-2xl border border-[#efd594] bg-[#fff8e4] p-4 text-sm leading-6 text-[#6b541b]"><strong className="block">GPS cannot change the agency’s copy.</strong> We’ll add a correction task, preserve what changed and guide you to the verified agency process.</div> : <div><label htmlFor="correct-information" className="text-sm font-extrabold text-[#435973]">Correct information</label><input id="correct-information" value={value} onChange={(e) => setValue(e.target.value)} className="mt-2 h-12 w-full rounded-xl border border-[#cbd7e4] px-4 text-base outline-none focus:border-[#147d82] focus:ring-4 focus:ring-[#147d82]/10" /><div className="mt-3 rounded-xl bg-[#f1f5f9] p-3 text-sm text-[#607086]"><strong className="text-[#3e5674]">This change affects:</strong> Your saved family profile. Eligibility screening and recommendation recalculation are not connected.</div></div>}<DialogFooter><Button variant="outline" onClick={() => onOpenChange(false)} className="rounded-xl">Cancel</Button><Button onClick={save} className="rounded-xl">{field === "submitted" ? "Create correction plan" : "Update profile"}</Button></DialogFooter></DialogContent></Dialog>;
}

function SupportDialog({ open, onOpenChange, state, setState }: { open: boolean; onOpenChange: (v: boolean) => void; state: AppState; setState: React.Dispatch<React.SetStateAction<AppState>> }) {
  const [lane, setLane] = useState<"Technical" | "Family navigation">("Family navigation"); const [subject, setSubject] = useState("");
  const submit = () => { if (!subject.trim()) { toast.error("Tell us briefly what you need help with."); return; } setState({ ...state, tickets: [{ id: Date.now(), subject, lane, status: "New" }, ...state.tickets] }); setSubject(""); onOpenChange(false); toast.success("Support request created."); };
  return <Dialog open={open} onOpenChange={onOpenChange}><DialogContent className="rounded-3xl sm:max-w-lg"><DialogHeader><DialogTitle className="text-2xl text-[#183657]">How can we help?</DialogTitle><DialogDescription className="text-base">Choose the right support lane so your request reaches the right person.</DialogDescription></DialogHeader><div className="grid grid-cols-2 gap-3 py-2">{(["Family navigation", "Technical"] as const).map((l) => <button key={l} onClick={() => setLane(l)} className={`rounded-2xl border p-4 text-left font-extrabold ${lane === l ? "border-[#147d82] bg-[#eff6fe] text-[#155ba8]" : "border-[#dce4ed] text-[#50647e]"}`}>{l === "Technical" ? <Settings2 className="mb-3 h-5 w-5" /> : <HeartHandshake className="mb-3 h-5 w-5" />}{l}</button>)}</div><label className="text-sm font-extrabold text-[#435973]">What happened?</label><textarea value={subject} onChange={(e) => setSubject(e.target.value)} placeholder="Describe what you need in a few sentences…" className="min-h-28 rounded-xl border border-[#cbd7e4] p-3 text-base outline-none focus:border-[#147d82] focus:ring-4 focus:ring-[#147d82]/10" /><DialogFooter><Button variant="outline" onClick={() => onOpenChange(false)} className="rounded-xl">Cancel</Button><Button onClick={submit} className="rounded-xl">Create request</Button></DialogFooter></DialogContent></Dialog>;
}
