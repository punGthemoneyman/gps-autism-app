import { env } from "cloudflare:workers";
import { rawDb } from "@/lib/raw-db";
import { profileIdentity, profileJson } from "@/lib/profile-access";

const maxBytes = 25_000_000;
const allowed: Record<string, string> = {
  pdf: "application/pdf", jpg: "image/jpeg", jpeg: "image/jpeg", png: "image/png",
  webp: "image/webp", gif: "image/gif", heic: "image/heic", heif: "image/heif",
  mp4: "video/mp4", mov: "video/quicktime", webm: "video/webm",
  txt: "text/plain", docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  eml: "message/rfc822",
  csv: "text/csv", rtf: "application/rtf", json: "application/json", xml: "application/xml",
  bmp: "image/bmp", tif: "image/tiff", tiff: "image/tiff",
  xlsx: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  pptx: "application/vnd.openxmlformats-officedocument.presentationml.presentation",
};
const ascii = (b: Uint8Array, start: number, count: number) => String.fromCharCode(...b.slice(start,start+count));
function valid(b: Uint8Array, ext: string) {
  if (!b.length) return false;
  if (ext === "pdf") return ascii(b,0,5)==="%PDF-";
  if (ext === "jpg" || ext === "jpeg") return b[0]===255&&b[1]===216&&b[2]===255;
  if (ext === "png") return ascii(b,1,3)==="PNG"&&b[0]===137;
  if (ext === "bmp") return ascii(b,0,2)==="BM";
  if (ext === "tif" || ext === "tiff") return ascii(b,0,4)==="II*\0"||ascii(b,0,4)==="MM\0*";
  if (ext === "gif") return ["GIF87a","GIF89a"].includes(ascii(b,0,6));
  if (ext === "webp") return ascii(b,0,4)==="RIFF"&&ascii(b,8,4)==="WEBP";
  if (ext === "heic" || ext === "heif") return ascii(b,4,4)==="ftyp"&&/^(hei[cfmx]|mif1|msf1)/.test(ascii(b,8,4));
  if (ext === "mp4" || ext === "mov") return ascii(b,4,4)==="ftyp";
  if (ext === "webm") return b[0]===26&&b[1]===69&&b[2]===223&&b[3]===163;
  if (["docx","xlsx","pptx"].includes(ext)) return ascii(b,0,2)==="PK";
  if (["txt","eml","csv","rtf","json","xml"].includes(ext)) {
    try { return !b.includes(0)&&new TextDecoder("utf-8",{fatal:true}).decode(b).length>0; } catch { return false; }
  }
  return false;
}
function fileName(raw: string) { return raw.replace(/[\\/\x00-\x1f\x7f]/g,"_").trim().slice(0,180); }
function sameOrigin(req: Request) { return req.headers.get("origin") === new URL(req.url).origin; }
function bucket() { if (!env.BUCKET) throw Error("Storage unavailable"); return env.BUCKET; }

export async function GET() {
  const user = await profileIdentity();
  if (!user) return profileJson({error:"Sign in to view your sample files."},401);
  try {
    const rows=await rawDb().prepare("SELECT id,filename,mime,size,created_at FROM sample_uploads WHERE owner_id=? ORDER BY created_at DESC LIMIT 100").bind(user.id).all();
    return profileJson({files:rows.results});
  } catch { return profileJson({error:"Files could not be loaded."},503); }
}
export async function POST(req: Request) {
  const user=await profileIdentity();
  if (!user) return profileJson({error:"Sign in to upload a sample file."},401);
  if (!sameOrigin(req)) return profileJson({error:"Invalid origin."},403);
  if(req.headers.get("x-pilot-acknowledged")!=="true")return profileJson({error:"Confirm the fictional-information pilot notice before uploading."},400);
  if(req.headers.get("x-fictional-or-redacted")!=="true")return profileJson({error:"Confirm this file is fictional or fully redacted before uploading."},400);
  if (Number(req.headers.get("content-length"))>maxBytes+1000) return profileJson({error:"Choose a file under 25 MB."},413);
  let name="";
  try { name=fileName(decodeURIComponent(req.headers.get("x-file-name")||"")); } catch { return profileJson({error:"Invalid filename."},400); }
  const ext=name.split(".").pop()?.toLowerCase()||"";
  if (!allowed[ext]) return profileJson({error:"This file format is not readable in this beta. Save or export it as PDF, image, text, or a supported Office file and try again."},415);
  try {
    const data=new Uint8Array(await req.arrayBuffer());
    if (data.length>maxBytes) return profileJson({error:"Choose a file under 25 MB."},413);
    if (!valid(data,ext)) return profileJson({error:"This file does not match its extension or could not be read."},415);
    const count=await rawDb().prepare("SELECT count(*) AS n FROM sample_uploads WHERE owner_id=?").bind(user.id).first<{n:number}>();
    if ((count?.n||0)>=100) return profileJson({error:"The sample file limit is 100. Delete a file first."},409);
    const id=crypto.randomUUID(), key=`samples/${user.id}/${id}`;
    await bucket().put(key,data,{httpMetadata:{contentType:allowed[ext]}});
    try { const db=rawDb(); await db.batch([
      db.prepare("INSERT INTO sample_uploads(id,owner_id,filename,mime,size,created_at) VALUES(?,?,?,?,?,?)").bind(id,user.id,name,allowed[ext],data.length,Date.now()),
      db.prepare("INSERT INTO personal_audit(id,owner_id,actor_id,action,subject_id,created_at) VALUES(?,?,?,?,?,?)").bind(crypto.randomUUID(),user.id,user.id,"Uploaded sample file",id,Date.now()),
    ]); }
    catch(e){await bucket().delete(key);throw e;}
    return profileJson({file:{id,filename:name,mime:allowed[ext],size:data.length,created_at:Date.now()}},201);
  } catch { return profileJson({error:"Upload failed. Check your connection and try again."},503); }
}
