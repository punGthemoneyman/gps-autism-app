"use client";
import { useEffect, useRef, useState } from "react";
import { AlertTriangle, FileText, Upload } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { SectionJumpNav } from "@/components/section-jump-nav";

type Stored = {id:string;filename:string;mime:string;size:number;created_at:number};
type Preview = {file:Stored;url?:string;text?:string;kind:"image"|"pdf"|"video"|"text"|"unsupported"};
type Review={summary:string;amounts:string[];actions:{title:string;date:string;evidence:string}[]};
function previewKind(mime:string):Preview["kind"] {
  if (["image/jpeg","image/png","image/webp","image/gif","image/heic","image/heif","image/bmp","image/tiff"].includes(mime)) return "image";
  if (mime==="application/pdf") return "pdf";
  if (["video/mp4","video/quicktime","video/webm"].includes(mime)) return "video";
  if (["text/plain","message/rfc822","text/csv","application/rtf","application/json","application/xml"].includes(mime)) return "text";
  return "unsupported";
}
export function SampleVault({signedIn,pilotAcknowledged,onAddDeadline,onMatch}:{signedIn:boolean;pilotAcknowledged:boolean;onAddDeadline:(title:string,due:string)=>void;onMatch:()=>void}) {
  const picker=useRef<HTMLInputElement>(null);
  const camera=useRef<HTMLInputElement>(null);
  const [files,setFiles]=useState<Stored[]>([]),[busy,setBusy]=useState(false),[error,setError]=useState(""),[notice,setNotice]=useState("");
  const [preview,setPreview]=useState<Preview|null>(null),[opening,setOpening]=useState<string|null>(null),[previewError,setPreviewError]=useState("");
  const [deadlineFile,setDeadlineFile]=useState<Stored|null>(null),[deadlineTitle,setDeadlineTitle]=useState(""),[deadlineDate,setDeadlineDate]=useState("");
  const [aiReady,setAiReady]=useState(false),[reviewFile,setReviewFile]=useState<Stored|null>(null),[acknowledged,setAcknowledged]=useState(false),[review,setReview]=useState<Review|null>(null),[reviewBusy,setReviewBusy]=useState(false),[reviewError,setReviewError]=useState("");
  const [emailText,setEmailText]=useState("");
  const [sampleConfirmed,setSampleConfirmed]=useState(false);
  const [dragging,setDragging]=useState(false);
  useEffect(()=>{if(signedIn)fetch("/api/ask").then(r=>r.json() as Promise<{configured:boolean}>).then(d=>setAiReady(!!d.configured)).catch(()=>{})},[signedIn]);
  useEffect(()=>()=>{if(preview?.url)URL.revokeObjectURL(preview.url)},[preview]);
  useEffect(()=>{if(!signedIn)return;let active=true;fetch("/api/sample-uploads").then(async r=>{const d=await r.json() as {error?:string;files:Stored[]};if(!r.ok)throw Error(d.error);return d}).then(d=>{if(active)setFiles(d.files)}).catch(e=>{if(active)setError(e.message)});return()=>{active=false}},[signedIn]);
  async function upload(selected:FileList|null) {if(selected?.length)await uploadFiles(Array.from(selected))}
  async function uploadFiles(selected:File[]) {
    if(!selected.length)return false;
    if(!pilotAcknowledged){setError("Confirm the fictional-information pilot notice before uploading.");return false;}
    if(!sampleConfirmed){setError("Confirm the sample files are fictional or fully redacted before uploading.");return false;}
    setBusy(true);setError("");setNotice("");
    try {
      for(const file of selected) {
        if(file.size>25_000_000)throw Error(`${file.name} is over the 25 MB limit.`);
        const result=await fetch("/api/sample-uploads",{method:"POST",headers:{"content-type":"application/octet-stream","x-file-name":encodeURIComponent(file.name),"x-fictional-or-redacted":"true","x-pilot-acknowledged":"true"},body:file});
        const data=await result.json() as {file?:Stored;error?:string};
        if(!result.ok||!data.file)throw Error(data.error||"Upload failed.");
        setFiles(current=>[data.file!,...current]);
      }
      setNotice("Sample uploaded. Open it to check its contents, then link it to a checklist item in Tasks.");
      return true;
    } catch(e){setError(e instanceof Error?e.message:"Upload failed.");return false}
    finally{setBusy(false);if(picker.current)picker.current.value="";if(camera.current)camera.current.value=""}
  }
  async function pasteClipboard(){
    try {
      if(!navigator.clipboard?.read)throw Error("Use the paste area below or save the screenshot to Photos/Files.");
      const entries=await navigator.clipboard.read();const images:File[]=[];
      for(const entry of entries){const type=entry.types.find(t=>["image/png","image/jpeg","image/webp"].includes(t));if(type){const blob=await entry.getType(type);images.push(new File([blob],`pasted-screenshot-${Date.now()}.${type.split("/")[1]}`,{type}))}}
      if(!images.length)throw Error("No supported screenshot is on the clipboard. Save it to Photos or Files, then upload it.");
      await uploadFiles(images);
    }catch(e){setError(e instanceof Error?e.message:"Could not paste the screenshot.")}
  }
  async function remove(id:string) {
    const file=files.find(item=>item.id===id);if(!file||!window.confirm(`Permanently delete ${file.filename}? This cannot be undone.`))return;
    setBusy(true);setError("");
    try {const result=await fetch(`/api/sample-uploads/${encodeURIComponent(id)}`,{method:"DELETE"});
      if(!result.ok)throw Error((await result.json() as {error?:string}).error||"Could not delete file.");
      setFiles(items=>items.filter(item=>item.id!==id));if(preview?.file.id===id)setPreview(null);
      setNotice("Sample file deleted.");
    }catch(e){setError(e instanceof Error?e.message:"Could not delete file. Please retry.")}finally{setBusy(false)}
  }

  async function open(file:Stored) {
    setOpening(file.id);setPreviewError("");setPreview(null);
    try {
      const kind=previewKind(file.mime);
      if(kind==="unsupported"){setPreview({file,kind});return}
      const response=await fetch(`/api/sample-uploads/${encodeURIComponent(file.id)}`,{cache:"no-store"});
      if(!response.ok){const data=await response.json() as {error?:string};throw Error(data.error||"Could not open this file.")}
      const blob=await response.blob();
      if(kind==="text")setPreview({file,kind,text:await blob.text()});
      else setPreview({file,kind,url:URL.createObjectURL(new Blob([blob],{type:file.mime}))});
    }catch(e){setPreviewError(e instanceof Error?e.message:"Could not open this file.")}
    finally{setOpening(null)}
  }
  async function analyze(){if(!reviewFile||!acknowledged)return;setReviewBusy(true);setReviewError("");try{const r=await fetch(`/api/sample-uploads/${encodeURIComponent(reviewFile.id)}/analyze`,{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({acknowledged:true})});const d=await r.json() as {review?:Review;error?:string};if(!r.ok||!d.review)throw Error(d.error||"Review failed.");setReview(d.review)}catch(e){setReviewError(e instanceof Error?e.message:"Review failed.")}finally{setReviewBusy(false)}}
  return <><div className="flex flex-wrap items-center justify-between gap-4"><div><p className="eyebrow">Sample document center</p><h1 className="text-3xl font-extrabold text-[#233b5d]">Vault</h1><p className="mt-2 text-[#60728a]">Keep test photos, paperwork and short videos together.</p></div></div>
    <SectionJumpNav label="Vault sections" items={[{id:"vault-upload",label:"Upload samples"},{id:"vault-email",label:"Paste email text"},{id:"vault-files",label:"Uploaded files"}]} />
    <div id="vault-upload" className={`mt-5 scroll-mt-24 rounded-2xl border-2 border-dashed p-5 text-center ${dragging?"border-blue-600 bg-blue-50":"border-slate-300 bg-white"}`} tabIndex={0} onDragOver={e=>{e.preventDefault();setDragging(true)}} onDragLeave={()=>setDragging(false)} onDrop={e=>{e.preventDefault();setDragging(false);if(signedIn)void uploadFiles(Array.from(e.dataTransfer.files))}} onPaste={e=>{const images=Array.from(e.clipboardData.files).filter(f=>f.type.startsWith("image/"));if(images.length&&signedIn){e.preventDefault();void uploadFiles(images)}}} aria-label="Upload area; drag a file here or paste a screenshot">
      <Upload className="mx-auto h-7 w-7 text-[#17446b]"/><p className="mt-2 font-bold">Choose a file, take a photo, or paste a screenshot</p><p className="mt-1 text-sm text-slate-600">On a phone, save a screenshot from a message or email to Photos or Files first. On a computer, drag a file here or focus this box and paste an image.</p>
      <label className="mx-auto mt-4 flex max-w-xl items-start gap-3 text-left text-sm font-semibold"><input type="checkbox" checked={sampleConfirmed} onChange={e=>setSampleConfirmed(e.target.checked)}/>I confirm every file I upload here is fictional or fully redacted. I will not upload real school or medical records.</label>
      <div className="mt-4 flex flex-wrap justify-center gap-2"><Button disabled={!signedIn||busy||!sampleConfirmed||!pilotAcknowledged} onClick={()=>picker.current?.click()}>{busy?"Uploading…":"Choose Photos or Files"}</Button><Button variant="outline" disabled={!signedIn||busy||!sampleConfirmed||!pilotAcknowledged} onClick={()=>camera.current?.click()}>Take a photo</Button><Button variant="outline" disabled={!signedIn||busy||!sampleConfirmed||!pilotAcknowledged} onClick={()=>void pasteClipboard()}>Paste screenshot</Button></div>
    </div>
    <input ref={picker} type="file" multiple className="sr-only" aria-label="Choose sample files" onChange={e=>void upload(e.target.files)}/>
    <input ref={camera} type="file" accept="image/*" capture="environment" className="sr-only" aria-label="Take a photo of sample paperwork" onChange={e=>void upload(e.target.files)}/>
    <details id="vault-email" className="mt-4 scroll-mt-24 rounded-xl border bg-white p-4"><summary className="cursor-pointer font-bold text-[#17446b]">Paste text from a forwarded email</summary><p className="mt-2 text-sm text-slate-600">You can also save an email as .eml or PDF, or save a screenshot from Messages or email to Photos/Files and upload it above. Paste only fictional or redacted text during beta.</p><label className="mt-3 block font-bold">Email text<textarea value={emailText} onChange={e=>setEmailText(e.target.value)} maxLength={25000} className="mt-2 block min-h-28 w-full rounded-lg border p-3" placeholder="Paste the forwarded message here…"/></label><Button className="mt-3" disabled={!signedIn||busy||!emailText.trim()||!pilotAcknowledged} onClick={()=>{void uploadFiles([new File([emailText],`forwarded-email-${Date.now()}.txt`,{type:"text/plain"})]).then(saved=>{if(saved)setEmailText("")})}}>Save sample email text</Button></details>
    <div className="my-6 flex gap-3 rounded-2xl border border-[#ecd38f] bg-[#fff8e3] p-4 text-[#6c5315]"><AlertTriangle className="mt-0.5 h-5 w-5 shrink-0"/><p className="text-sm leading-6">Use fictional or fully redacted files only. Do not upload real school, therapy or medical records yet. Screenshots saved from messages or email can be selected from Photos or Files. PDF, Office files, text and .eml email files are accepted when readable; some formats need a compatible app to inspect after download. Limit 25 MB per file. AI review requires the API connection, and every match needs your confirmation.</p></div>
    {!signedIn&&<p className="mb-4 text-sm text-[#60728a]">Sign in to upload and reopen your sample files.</p>}
    {error&&<p role="alert" className="mb-4 text-sm text-red-700">{error}</p>}{previewError&&<p role="alert" className="mb-4 text-sm text-red-700">{previewError}</p>}{notice&&<p role="status" className="mb-4 text-sm text-[#176443]">{notice}</p>}
    <section id="vault-files" className="card scroll-mt-24"><div className="flex flex-wrap items-center justify-between gap-3"><h2 className="text-xl font-bold">{files.length} uploaded sample {files.length===1?"file":"files"}</h2><Button variant="outline" onClick={onMatch}>Match a file to an application</Button></div><p className="mt-2 text-sm text-slate-600">Open and check a document, then link it to a requirement in Tasks. {aiReady?"You can also request an AI draft for a redacted sample; verify every field.":"AI review awaits the API connection."}</p><div className="mt-4 divide-y divide-[#e7ecf2]">{files.map(file=><div key={file.id} className="flex flex-wrap items-center gap-3 py-4"><FileText className="text-[#17446b]"/><div className="min-w-0 flex-1"><p className="truncate font-bold">{file.filename}</p><p className="text-sm text-slate-600">{(file.size/1_000_000).toFixed(1)} MB · {file.mime}</p></div><Button variant="outline" disabled={opening!==null} onClick={()=>void open(file)}>{opening===file.id?"Opening…":"Open"}</Button><Button variant="outline" onClick={()=>{setDeadlineFile(file);setDeadlineTitle("");setDeadlineDate("")}}>Add deadline</Button>{aiReady&&<Button variant="outline" onClick={()=>{setReviewFile(file);setReview(null);setReviewError("");setAcknowledged(false)}}>Review sample with AI</Button>}<a className="rounded-lg border px-3 py-2 font-bold text-[#17446b]" href={`/api/sample-uploads/${encodeURIComponent(file.id)}`} download={file.filename}>Download</a><Button variant="outline" disabled={busy} onClick={()=>void remove(file.id)}>Delete</Button></div>)}{!files.length&&<p className="py-5 text-slate-600">No sample files uploaded yet.</p>}</div></section>
    <Dialog open={!!reviewFile} onOpenChange={v=>{if(!v)setReviewFile(null)}}><DialogContent className="max-h-[85vh] overflow-y-auto"><DialogHeader><DialogTitle>Review sample with AI</DialogTitle><DialogDescription>{reviewFile?.filename} · Only PDF, JPG, PNG, WebP, TXT and DOCX under 5 MB. The selected file is sent to the configured AI provider when you tap Review.</DialogDescription></DialogHeader><label className="flex gap-3 rounded-lg border border-amber-300 bg-amber-50 p-3"><input type="checkbox" checked={acknowledged} onChange={e=>setAcknowledged(e.target.checked)}/>I confirm this is fictional or fully redacted. I will verify every extracted date and amount.</label><Button disabled={!acknowledged||reviewBusy} onClick={()=>void analyze()}>{reviewBusy?"Reviewing…":"Review this sample"}</Button>{reviewError&&<p role="alert" className="text-red-700">{reviewError}</p>}{review&&<div className="space-y-3"><h3 className="font-bold">Draft summary</h3><p>{review.summary}</p><p><strong>Amounts found:</strong> {review.amounts.length?review.amounts.join(" · "):"None found"}</p><h3 className="font-bold">Possible actions · verify before adding</h3>{review.actions.map((a,i)=><div key={i} className="rounded-lg border p-3"><p className="font-bold">{a.title}</p><p className="text-sm">Date: {a.date||"Not stated"} · Evidence: {a.evidence||"No evidence returned"}</p>{/^\d{4}-\d{2}-\d{2}$/.test(a.date)&&<Button variant="outline" className="mt-2" onClick={()=>{onAddDeadline(`${a.title} (${reviewFile?.filename})`,a.date);setNotice("Draft task added. Save profile changes to keep it.")}}>Add verified date to Tasks</Button>}</div>)}</div>}</DialogContent></Dialog>
    <Dialog open={!!deadlineFile} onOpenChange={v=>{if(!v)setDeadlineFile(null)}}><DialogContent><DialogHeader><DialogTitle>Add a deadline</DialogTitle><DialogDescription>Read the sample file yourself and confirm the date. This creates a task; save your profile changes to keep it.</DialogDescription></DialogHeader><form className="space-y-4" onSubmit={e=>{e.preventDefault();if(deadlineTitle.trim()&&deadlineDate){onAddDeadline(`${deadlineTitle.trim()} (${deadlineFile?.filename})`,deadlineDate);setDeadlineFile(null);setNotice("Deadline added to Tasks. Tap Save changes to keep it.")}}}><label className="block font-bold">Action<input required maxLength={120} value={deadlineTitle} onChange={e=>setDeadlineTitle(e.target.value)} className="mt-2 w-full rounded-lg border p-3" placeholder="Submit form or schedule meeting"/></label><label className="block font-bold">Due date<input required type="date" value={deadlineDate} onChange={e=>setDeadlineDate(e.target.value)} className="mt-2 w-full rounded-lg border p-3"/></label><Button>Add to Tasks</Button></form></DialogContent></Dialog>
    <Dialog open={!!preview} onOpenChange={isOpen=>{if(!isOpen)setPreview(null)}}><DialogContent className="max-h-[90vh] max-w-4xl overflow-y-auto"><DialogHeader><DialogTitle className="break-all">{preview?.file.filename}</DialogTitle><DialogDescription>Private sample file preview. Use Download to save a copy to your device.</DialogDescription></DialogHeader>
      {preview?.kind==="image"&&<img className="mx-auto max-h-[65vh] max-w-full rounded-lg object-contain" src={preview.url} alt={`Preview of ${preview.file.filename}`} onError={()=>setPreviewError("This device cannot display this photo format. Download it and open it in Photos or Files.")}/>}
      {preview?.kind==="pdf"&&<><iframe title={`Preview of ${preview.file.filename}`} src={preview.url} className="h-[60vh] w-full rounded-lg border"/><p className="text-sm text-slate-600">If the PDF does not show on your phone, use Download to open it in Files.</p></>}
      {preview?.kind==="video"&&<><video controls playsInline src={preview.url} className="max-h-[60vh] w-full rounded-lg"/><p className="text-sm text-slate-600">Playback depends on your phone’s supported video format.</p></>}
      {preview?.kind==="text"&&<pre className="max-h-[60vh] overflow-auto whitespace-pre-wrap break-words rounded-lg bg-slate-50 p-4 text-sm">{preview.text}</pre>}
      {preview?.kind==="unsupported"&&<p className="rounded-lg bg-slate-50 p-4 text-slate-700">This Office file is stored in Vault, but your browser cannot preview it here. Tap Download and open it with a compatible app on your device.</p>}
      {previewError&&<p role="alert" className="text-sm text-red-700">{previewError}</p>}
      {preview&&<a href={`/api/sample-uploads/${encodeURIComponent(preview.file.id)}`} download={preview.file.filename} className="inline-flex w-fit rounded-lg border px-4 py-2 font-bold text-[#17446b]">Download file</a>}
    </DialogContent></Dialog></>;
}
