import { chatGPTSignInPath } from "../chatgpt-auth";
import Link from "next/link";
import { emailConfigured, validReturnTo } from "@/lib/email-auth";
import { EmailSignIn, SignInOther, SignInTitle } from "./email-signin";
export const dynamic="force-dynamic";
export default async function SignIn({searchParams}:{searchParams:Promise<{returnTo?:string}>}){
  const {returnTo}=await searchParams,path=validReturnTo(returnTo);
  return <main className="min-h-screen bg-[#f4f8fb] px-4 py-10 text-[#172033]"><div className="mx-auto max-w-lg space-y-6"><Link prefetch={false} href="/" className="inline-flex items-center gap-3 font-bold text-[#17446b]"><img src="/gps-autism-logo.png" alt="" width={52} height={52}/>GPS Autism</Link><SignInTitle/><EmailSignIn enabled={emailConfigured()} returnTo={path}/><SignInOther href={chatGPTSignInPath(path)}/></div></main>;
}
