import { notFound } from "next/navigation";
import { GPSApp } from "../../gps-app";
import { getChatGPTUser } from "../../chatgpt-auth";

export const dynamic = "force-dynamic";

const sections = {
  dashboard: "team",
  "care-team": "professional",
  "my-gps": "gps",
  "ask-gps": "ask",
  messages: "messages",
  community: "community",
  vault: "vault",
  tasks: "tasks",
  roadmap: "roadmap",
  resources: "resources",
  "safety-plan": "safety",
  guide: "guide",
  "our-story": "story",
  support: "support",
  operations: "operations",
} as const;

export default async function SectionPage({ params, searchParams }: {
  params: Promise<{ section: string }>;
  searchParams: Promise<{ workspace?: string }>;
}) {
  const [{ section }, query] = await Promise.all([params, searchParams]);
  const initialView = sections[section as keyof typeof sections];
  if (!initialView) notFound();
  const initialSpace = /^[0-9a-f-]{36}$/i.test(query.workspace || "") ? query.workspace! : "";
  const user = await getChatGPTUser();
  const signIn = <a className="inline-block rounded-xl bg-[#17446b] px-4 py-3 font-bold text-white" href="/signin" target="_top">Sign in to save & collaborate</a>;
  return <GPSApp key={`${section}:${initialSpace}`} initialView={initialView} initialSpace={initialSpace} signedIn={!!user} authProvider={user?.provider} founder={user?.email.toLowerCase() === "yougotthispun@gmail.com"} signIn={signIn} />;
}
