import { getChatGPTUser } from "../chatgpt-auth";
import { JoinHandoff,JoinTeam } from "../team-home";
import Image from "next/image";
export const dynamic="force-dynamic";
export default async function Join({searchParams}:{searchParams:Promise<{invite?:string;handoff?:string}>}){
 const p=await searchParams;
 return <JoinContent invite={p.invite||""} handoff={p.handoff||""}/>;
}
async function JoinContent({invite,handoff}:{invite:string;handoff:string}){
 const user=await getChatGPTUser(),validInvite=/^[0-9a-f-]{36}$/i.test(invite),validHandoff=/^[0-9a-f-]{36}$/i.test(handoff),token=validHandoff?handoff:invite,path=validHandoff?"/join?handoff="+encodeURIComponent(token):"/join?invite="+encodeURIComponent(token);
 return <main className="min-h-screen bg-[#f4f8fb] px-4 py-12 text-[#17446b]"><div className="mx-auto max-w-xl space-y-6 rounded-2xl border bg-white p-6 sm:p-8"><Image src="/gps-autism-logo.png" alt="GPS Autism" width={100} height={100} className="h-24 w-24 rounded-full"/><h1 className="text-3xl font-extrabold">{validHandoff?"Review a care-team connection":"Join a support team"}</h1>{validHandoff?(user?<JoinHandoff handoffId={handoff}/>:<><p>Sign in as the parent or adult patient who manages this account to review the request. The professional gets no access unless you approve.</p><a href={"/signin?returnTo="+encodeURIComponent(path)} target="_top" className="inline-block rounded-xl bg-[#17446b] px-5 py-3 font-bold text-white">Sign in to review</a></>):!validInvite?<p>This invitation link is incomplete. Ask the owner to copy a new link.</p>:user?<JoinTeam inviteId={invite}/>:<><p>Sign in with the email the workspace owner invited. You can review the role and person before accepting.</p><a href={"/signin?returnTo="+encodeURIComponent(path)} target="_top" className="inline-block rounded-xl bg-[#17446b] px-5 py-3 font-bold text-white">Sign in</a><p className="text-sm text-slate-600">No shared password is needed. Opening this link alone does not grant access.</p></>}</div></main>
}
