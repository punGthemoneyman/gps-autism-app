import { notFound } from "next/navigation";
import { GPSApp } from "../../../gps-app";
import { getChatGPTUser } from "../../../chatgpt-auth";

export const dynamic = "force-dynamic";
const tabs=["overview","patient-profile","people","records","access","my-profile","institution","video"] as const;

export default async function CareTeamTabPage({params,searchParams}:{params:Promise<{tab:string}>;searchParams:Promise<{workspace?:string}>}){
 const [{tab},query]=await Promise.all([params,searchParams]);if(!tabs.includes(tab as typeof tabs[number]))notFound();
 const user=await getChatGPTUser(),initialSpace=/^[0-9a-f-]{36}$/i.test(query.workspace||"")?query.workspace!:"";
 const signIn=<a className="inline-block rounded-xl bg-[#17446b] px-4 py-3 font-bold text-white" href="/signin" target="_top">Sign in to save & collaborate</a>;
 return <GPSApp key={`care-team:${tab}:${initialSpace}`} initialView="professional" initialTeamTab={tab as typeof tabs[number]} initialSpace={initialSpace} signedIn={!!user} authProvider={user?.provider} founder={user?.email.toLowerCase()==="yougotthispun@gmail.com"} signIn={signIn}/>;
}
