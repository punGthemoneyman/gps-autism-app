"use client";
import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { useLocale } from "./locale-provider";
import { type AppLanguage } from "@/lib/app-languages";

type Profile = { name: string; connection: string; bio: string; avatarVersion: number; preferredLanguage: AppLanguage | null };
export function Avatar({ src, name, className = "" }: { src?: string; name: string; className?: string }) {
  const [brokenSource, setBrokenSource] = useState<string|undefined>(undefined);
  return <span className={`inline-flex shrink-0 items-center justify-center overflow-hidden rounded-2xl bg-[#dceaf9] font-bold text-[#17446b] ${className}`}>
    {src && brokenSource!==src ? <img src={src} alt={name} className="h-full w-full object-cover" onError={() => setBrokenSource(src)} /> : <span aria-label={name}>{name.trim().slice(0,1).toUpperCase() || "?"}</span>}
  </span>;
}

export function resizedPhoto(file: File): Promise<Blob> {
  return new Promise((resolve,reject) => {
    if (file.size > 30_000_000 || !(file.type.startsWith("image/") || /\.(heic|heif|jpe?g|png|webp|gif)$/i.test(file.name))) return reject(Error("Choose a photo under 30 MB."));
    const url=URL.createObjectURL(file), img=new Image();
    img.onload=()=>{
      URL.revokeObjectURL(url);
      const canvas=document.createElement("canvas");canvas.width=400;canvas.height=400;
      const context=canvas.getContext("2d");if(!context)return reject(Error("Photo editor is unavailable."));
      const side=Math.min(img.width,img.height);
      context.drawImage(img,(img.width-side)/2,(img.height-side)/2,side,side,0,0,400,400);
      canvas.toBlob(blob=>blob?resolve(blob):reject(Error("Photo could not be prepared.")),"image/jpeg",.84);
    };
    img.onerror=()=>{URL.revokeObjectURL(url);reject(Error("This phone could not open the photo. Try saving it as JPG or PNG in Photos or Files, then select it again."));};
    img.src=url;
  });
}

export function PhotoEditor({ space, profile, name, version, onChanged }: { space?: string; profile?:string; name: string; version: number; onChanged:(version:number)=>void }) {
  const fileInput=useRef<HTMLInputElement>(null),[busy,setBusy]=useState(false),[error,setError]=useState("");
  const endpoint="/api/photo"+(space?"?space="+encodeURIComponent(space)+(profile?"&profile="+encodeURIComponent(profile):""):"");
  // A personal photo uses the same route without a query string.
  const avatarSrc=version ? endpoint+(space?"&":"?")+"v="+version : undefined;
  async function change(file?:File,remove=false) {
    if(!remove&&!file)return;
    if(remove&&!window.confirm("Remove this photo? This cannot be undone."))return;
    setBusy(true);setError("");
    try {
      const body=remove?undefined:await resizedPhoto(file!);
      const response=await fetch(endpoint,{method:remove?"DELETE":"PUT",body,headers:remove?undefined:{"Content-Type":"image/jpeg"}});
      const data=await response.json() as {error?:string;avatarVersion:number};
      if(!response.ok)throw Error(data.error||"Photo could not be saved.");
      onChanged(data.avatarVersion);
    } catch(e) { setError(e instanceof Error?e.message:"Photo could not be saved."); }
    finally {setBusy(false);if(fileInput.current)fileInput.current.value="";}
  }
  return <div className="flex flex-wrap items-center gap-4">
    <Avatar name={name} src={avatarSrc} className="h-20 w-20 text-3xl" />
    <div><input ref={fileInput} type="file" accept="image/*,.heic,.heif" className="sr-only" aria-label={"Choose photo for "+name} onChange={e=>void change(e.target.files?.[0])} />
      <Button disabled={busy} type="button" variant="outline" onClick={()=>fileInput.current?.click()}>{busy?"Saving photo…":version?"Replace photo":"Add photo"}</Button>
      {!!version&&<Button disabled={busy} type="button" variant="ghost" onClick={()=>void change(undefined,true)}>Remove</Button>}
      <p className="mt-1 text-sm text-slate-600">Center cropped to a square. Avoid private child photos during beta.</p>
      {error&&<p role="alert" className="text-sm text-red-700">{error}</p>}
    </div>
  </div>;
}

export function ProfileEditor() {
  const {locale,setLocale}=useLocale();
  const [profile,setProfile]=useState<Profile>({name:"",connection:"",bio:"",avatarVersion:0,preferredLanguage:null});
  const [loading,setLoading]=useState(true),[saving,setSaving]=useState(false),[message,setMessage]=useState("");
  useEffect(()=>{let active=true;fetch("/api/profile").then(async r=>{const d=await r.json() as {error?:string;profile:Profile};if(!r.ok)throw Error(d.error);return d}).then(d=>{if(active){setProfile({...d.profile,preferredLanguage:d.profile.preferredLanguage||locale});if(d.profile.preferredLanguage)setLocale(d.profile.preferredLanguage);setLoading(false)}}).catch(e=>{if(active){setMessage(e.message);setLoading(false)}});return()=>{active=false}},[]);
  async function save(e:React.FormEvent) {e.preventDefault();setSaving(true);setMessage("");
    try {const response=await fetch("/api/profile",{method:"PUT",headers:{"content-type":"application/json"},body:JSON.stringify({name:profile.name,connection:profile.connection,bio:profile.bio,preferredLanguage:profile.preferredLanguage||locale})});const result=await response.json() as {error?:string};if(!response.ok)throw Error(result.error);setMessage("Profile and language preference saved.");}
    catch(e){setMessage(e instanceof Error?e.message:"Could not save profile.");}finally{setSaving(false)}
  }
  return <section className="space-y-4 border-t pt-4">
    <h3 className="text-lg font-bold">Your care team profile</h3>
    <p className="text-sm text-slate-600">Only you edit this. It appears to people sharing a workspace with you. All fields except your name are optional.</p>
    {loading?<p>Loading profile…</p>:<><PhotoEditor name={profile.name||"You"} version={profile.avatarVersion} onChanged={v=>setProfile(p=>({...p,avatarVersion:v}))} />
      <form className="space-y-3" onSubmit={save}>
        <label className="block text-sm font-bold">Name shown to your care team<input required maxLength={80} className="mt-1 w-full rounded-lg border p-3" value={profile.name} onChange={e=>setProfile(p=>({...p,name:e.target.value}))}/></label>
        <label className="block text-sm font-bold">How you’re connected<input maxLength={100} placeholder="Mom, grandma, caregiver, teacher…" className="mt-1 w-full rounded-lg border p-3" value={profile.connection} onChange={e=>setProfile(p=>({...p,connection:e.target.value}))}/></label>
        <label className="block text-sm font-bold">Short bio (optional)<textarea maxLength={500} rows={3} placeholder="A little about you and how you support this person" className="mt-1 w-full rounded-lg border p-3" value={profile.bio} onChange={e=>setProfile(p=>({...p,bio:e.target.value}))}/></label>
        <Button disabled={saving}>{saving?"Saving…":"Save care team profile"}</Button>
      </form></>}
    {message&&<p role="status" className="text-sm text-[#17446b]">{message}</p>}
  </section>;
}
