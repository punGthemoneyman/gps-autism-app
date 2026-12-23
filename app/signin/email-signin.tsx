"use client";
import { useState } from "react";
import { useLocale } from "../locale-provider";
import { APP_LANGUAGES, type AppLanguage } from "@/lib/app-languages";

export function EmailSignIn({enabled,returnTo}:{enabled:boolean;returnTo:string}){
  const {locale,setLocale}=useLocale();
  const es=locale==="es";
  const [email,setEmail]=useState(""),[code,setCode]=useState(""),[sent,setSent]=useState(false),[busy,setBusy]=useState(false),[message,setMessage]=useState("");
  async function submit(path:string,body:object){
    setBusy(true);setMessage("");
    try{
      const response=await fetch(path,{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify(body)});
      const result=await response.json() as {error?:string;message?:string;path?:string};
      if(!response.ok)throw Error(result.error||(es?"Inténtalo de nuevo.":"Please try again."));
      if(result.path){window.location.assign(result.path);return;}
      setSent(true);setMessage(result.message||(es?"Revisa tu correo para encontrar el código.":"Check your email for the code."));
    }catch(error){setMessage(error instanceof Error?error.message:(es?"Inténtalo de nuevo.":"Please try again."));}
    finally{setBusy(false);}
  }
  return <section className="space-y-4 rounded-2xl border bg-white p-6">
    <label className="block text-sm font-bold">{es?"Elige el idioma de la aplicación":"Choose your app language"}<select className="mt-1 w-full rounded-lg border p-3" value={locale} onChange={event=>setLocale(event.target.value as AppLanguage)}>{APP_LANGUAGES.map(language=><option key={language.code} value={language.code}>{language.nativeName} · {language.label}</option>)}</select></label>
    <p className="text-sm text-slate-600">{es?"Esta elección se guarda cuando creas tu cuenta. Puedes cambiarla después en Cuenta → Configuración.":"This choice is saved when your account is created. You can change it later in Account → Settings."}</p>
    <h2 className="text-xl font-bold">{es?"Inicia sesión con un código por correo":"Sign in with an email code"}</h2>
    {!enabled?<p className="rounded-lg bg-amber-50 p-3 text-amber-900">{es?"El inicio de sesión por correo aún no está conectado. Se necesita un servicio de correo y un remitente verificado. Puedes iniciar sesión con ChatGPT para probar la versión beta.":"Email sign-in is not connected yet. It needs an email service and a verified sender. You can use ChatGPT sign-in to test the beta."}</p>:<>
      <form onSubmit={event=>{event.preventDefault();void submit("/api/auth/email/request",{email})}} className="space-y-3">
        <label className="block font-bold">{es?"Correo electrónico":"Your email address"}<input type="email" autoComplete="email" required maxLength={254} value={email} onChange={event=>{setEmail(event.target.value);setSent(false);setCode("")}} className="mt-2 w-full rounded-lg border p-3 font-normal"/></label>
        <button disabled={busy} className="rounded-xl bg-[#17446b] px-5 py-3 font-bold text-white disabled:opacity-50">{sent?(es?"Enviar otro código":"Send a new code"):(es?"Enviarme un código":"Email me a code")}</button>
      </form>
      {sent&&<form onSubmit={event=>{event.preventDefault();void submit("/api/auth/email/verify",{email,code,returnTo,preferredLanguage:locale})}} className="space-y-3 border-t pt-4">
        <label className="block font-bold">{es?"Código de seis dígitos":"Six-digit code"}<input type="text" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" maxLength={6} required value={code} onChange={event=>setCode(event.target.value.replace(/\D/g,"").slice(0,6))} className="mt-2 w-full rounded-lg border p-3 font-normal"/></label>
        <button disabled={busy||code.length!==6} className="rounded-xl bg-[#17446b] px-5 py-3 font-bold text-white disabled:opacity-50">{es?"Iniciar sesión":"Sign in"}</button>
      </form>}
      {message&&<p role="status" className="text-sm text-[#17446b]">{message}</p>}
      <p className="text-sm text-slate-600">{es?"El código vence en 10 minutos. Usa tu propio correo electrónico; la invitación se activa solo después de aceptarla.":"The code expires in 10 minutes. Use your own email address; an invitation only opens after you accept it."}</p>
    </>}
  </section>;
}

export function SignInOther({href}:{href:string}) {
  const {locale}=useLocale();
  return <div className="rounded-2xl border bg-white p-6"><p className="mb-4">{locale==="es"?"¿Ya usas ChatGPT? Puedes seguir iniciando sesión allí.":"Already use ChatGPT? Keep using that sign-in."}</p><a className="inline-block rounded-xl border border-[#17446b] px-5 py-3 font-bold text-[#17446b]" href={href} target="_top">{locale==="es"?"Iniciar sesión con ChatGPT":"Sign in with ChatGPT"}</a></div>;
}

export function SignInTitle() {
  const {locale}=useLocale();
  return <h1 className="text-3xl font-extrabold text-[#17446b]">{locale==="es"?"Inicia sesión en GPS Autism":"Sign in to GPS Autism"}</h1>;
}
