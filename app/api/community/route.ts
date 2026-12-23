import { env } from "cloudflare:workers";
import { z } from "zod";
import { profileIdentity, profileJson } from "@/lib/profile-access";
import { rawDb } from "@/lib/raw-db";
import { hasFamilyPlus } from "@/lib/family-plus";

const uuid = z.string().uuid();
const communityName = z.string().trim().min(1).max(80);
const region = z.string().trim().max(100);
const json = (body: unknown, status = 200) => profileJson(body, status);
const sameOrigin = (request: Request) => request.headers.get("origin") === new URL(request.url).origin;
const providerSpecialties = ["Developmental pediatrics", "Neurology", "Speech therapy", "Occupational therapy", "Physical therapy", "Behavioral support", "Mental health", "General support"] as const;

const schema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("profile"), displayName: communityName, bio: z.string().trim().max(300), region, discoverable: z.boolean(), acceptedGuidelines: z.literal(true) }).strict(),
  z.object({ action: z.literal("create-post"), content: z.string().trim().min(1).max(1500), groupId: uuid.optional(), kind: z.enum(["post", "event"]).default("post"), eventStartsAt: z.number().int().optional(), eventLocation: z.string().trim().max(160).optional() }).strict(),
  z.object({ action: z.literal("share-care-update"), space: uuid, entryId: uuid, content: z.string().trim().min(1).max(1000), groupId: uuid.optional(), includePhoto: z.boolean() }).strict(),
  z.object({ action: z.literal("create-group"), name: communityName, description: z.string().trim().max(500), region }).strict(),
  z.object({ action: z.literal("join-group"), groupId: uuid }).strict(),
  z.object({ action: z.literal("leave-group"), groupId: uuid }).strict(),
  z.object({ action: z.literal("connect"), recipientId: z.string().trim().min(1).max(200) }).strict(),
  z.object({ action: z.literal("connection"), id: uuid, decision: z.enum(["accept", "decline"]) }).strict(),
  z.object({ action: z.literal("block"), targetId: z.string().trim().min(1).max(200) }).strict(),
  z.object({ action: z.literal("unblock"), targetId: z.string().trim().min(1).max(200) }).strict(),
  z.object({ action: z.literal("react"), postId: uuid }).strict(),
  z.object({ action: z.literal("comment"), postId: uuid, content: z.string().trim().min(1).max(1000) }).strict(),
  z.object({ action: z.literal("rsvp"), postId: uuid, status: z.enum(["going", "not_going"]) }).strict(),
  z.object({ action: z.literal("recommend"), providerName: communityName, specialty: z.enum(providerSpecialties), region, note: z.string().trim().max(300) }).strict(),
  z.object({ action: z.literal("report"), postId: uuid, reason: z.enum(["Unkind or harassing", "Unsafe or identifying details", "Spam or misleading", "Other"]) }).strict(),
  z.object({ action: z.literal("message"), recipientId: z.string().trim().min(1).max(200), content: z.string().trim().min(1).max(1500) }).strict(),
  z.object({ action: z.literal("delete-post"), postId: uuid }).strict(),
  z.object({ action: z.literal("moderate-delete"), postId: uuid }).strict(),
]);

function imageBucket() { if (!env.BUCKET) throw new Error("Community media storage unavailable"); return env.BUCKET; }
function mediaType(bytes: Uint8Array) {
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return "image/jpeg";
  if (bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47 && bytes[4] === 0x0d && bytes[5] === 0x0a) return "image/png";
  if (String.fromCharCode(...bytes.slice(0,4)) === "RIFF" && String.fromCharCode(...bytes.slice(8,12)) === "WEBP") return "image/webp";
  if (String.fromCharCode(...bytes.slice(4,8)) === "ftyp") return "video/mp4";
  if (bytes[0] === 0x1a && bytes[1] === 0x45 && bytes[2] === 0xdf && bytes[3] === 0xa3) return "video/webm";
  return null;
}
async function authorized(userId: string) {
  if (!await hasFamilyPlus(userId)) return { error: json({ error: "The Community is part of GPS Family Plus.", upgradeRequired: true }, 402) };
  const profile = await rawDb().prepare("SELECT user_id AS userId,display_name AS displayName,bio,region,joined,discoverable FROM community_profiles WHERE user_id=?").bind(userId).first<{ userId:string; displayName: string; bio: string; region: string; joined: number; discoverable: number }>();
  return { profile };
}
function blockedPredicate(userAlias: string, viewer = "?") {
  return `NOT EXISTS (SELECT 1 FROM community_blocks cb WHERE (cb.blocker_id=${viewer} AND cb.blocked_id=${userAlias}.user_id) OR (cb.blocker_id=${userAlias}.user_id AND cb.blocked_id=${viewer}))`;
}
async function visiblePost(postId: string, userId: string) {
  return rawDb().prepare(`SELECT p.id,p.author_id,p.group_id,p.media_key,p.media_mime,p.source_entry
    FROM community_posts p JOIN community_profiles author ON author.user_id=p.author_id AND author.joined=1
    WHERE p.id=? AND (p.group_id IS NULL OR EXISTS (SELECT 1 FROM community_group_members gm WHERE gm.group_id=p.group_id AND gm.user_id=?))
      AND ${blockedPredicate("author")} AND NOT EXISTS (SELECT 1 FROM community_reports cr WHERE cr.post_id=p.id AND cr.reporter_id=?)`)
    .bind(postId,userId,userId,userId,userId).first<{id:string;author_id:string;group_id:string|null;media_key:string|null;media_mime:string|null;source_entry:string|null}>();
}
async function groupMember(groupId: string, userId: string) {
  return !!(await rawDb().prepare("SELECT 1 FROM community_group_members WHERE group_id=? AND user_id=?").bind(groupId,userId).first());
}
function isFounder(email: string) { return email.toLowerCase() === "yougotthispun@gmail.com"; }

export async function GET(request: Request) {
  const user = await profileIdentity(); if (!user) return json({ error: "Sign in to open the community." }, 401);
  try {
    const access = await authorized(user.id); if (access.error) return access.error;
    const profile = access.profile;
    if (!profile?.joined) return json({ paid: true, joined: false, profile: profile || null });
    const db = rawDb();
    const [posts, groups, people, connections, recommendations, shareable, conversations, reports] = await Promise.all([
      db.prepare(`SELECT p.id,p.author_id AS authorId,author.display_name AS authorName,p.kind,p.content,p.group_id AS groupId,g.name AS groupName,p.media_key AS mediaKey,p.media_mime AS mediaMime,p.event_starts_at AS eventStartsAt,p.event_location AS eventLocation,p.source_entry AS sourceEntry,p.created_at AS createdAt,
        (SELECT COUNT(*) FROM community_reactions r WHERE r.post_id=p.id) AS reactions,
        EXISTS(SELECT 1 FROM community_reactions r WHERE r.post_id=p.id AND r.user_id=?) AS reacted,
        (SELECT COUNT(*) FROM community_comments c WHERE c.post_id=p.id) AS comments,
        (SELECT COUNT(*) FROM community_event_rsvps er WHERE er.post_id=p.id AND er.status='going') AS going,
        (SELECT status FROM community_event_rsvps er WHERE er.post_id=p.id AND er.user_id=? LIMIT 1) AS myRsvp
        FROM community_posts p JOIN community_profiles author ON author.user_id=p.author_id AND author.joined=1
        LEFT JOIN community_groups g ON g.id=p.group_id
        WHERE (p.group_id IS NULL OR EXISTS(SELECT 1 FROM community_group_members gm WHERE gm.group_id=p.group_id AND gm.user_id=?))
          AND ${blockedPredicate("author")} AND NOT EXISTS(SELECT 1 FROM community_reports cr WHERE cr.post_id=p.id AND cr.reporter_id=?)
        ORDER BY p.created_at DESC LIMIT 60`).bind(user.id,user.id,user.id,user.id,user.id,user.id).all(),
      db.prepare(`SELECT g.id,g.name,g.description,g.region,g.creator_id AS creatorId,COALESCE(cp.display_name,'Community member') AS creatorName,g.created_at AS createdAt,
        (SELECT COUNT(*) FROM community_group_members gm WHERE gm.group_id=g.id) AS memberCount,
        EXISTS(SELECT 1 FROM community_group_members gm WHERE gm.group_id=g.id AND gm.user_id=?) AS isMember
        FROM community_groups g LEFT JOIN community_profiles cp ON cp.user_id=g.creator_id WHERE ${blockedPredicate("cp")} ORDER BY memberCount DESC,g.created_at DESC LIMIT 100`).bind(user.id,user.id,user.id).all(),
      db.prepare(`SELECT cp.user_id AS id,cp.display_name AS displayName,cp.bio,cp.region,
        CASE WHEN EXISTS(SELECT 1 FROM community_connections cc WHERE cc.status='accepted' AND ((cc.requester_id=? AND cc.recipient_id=cp.user_id) OR (cc.recipient_id=? AND cc.requester_id=cp.user_id))) THEN 'accepted'
             WHEN EXISTS(SELECT 1 FROM community_connections cc WHERE cc.status='pending' AND cc.requester_id=? AND cc.recipient_id=cp.user_id) THEN 'outgoing'
             WHEN EXISTS(SELECT 1 FROM community_connections cc WHERE cc.status='pending' AND cc.recipient_id=? AND cc.requester_id=cp.user_id) THEN 'incoming' ELSE 'none' END AS connectionStatus
        FROM community_profiles cp WHERE cp.user_id<>? AND cp.joined=1 AND cp.discoverable=1 AND ${blockedPredicate("cp")}
        ORDER BY CASE WHEN cp.region=? THEN 0 ELSE 1 END,cp.display_name COLLATE NOCASE LIMIT 100`).bind(user.id,user.id,user.id,user.id,user.id,user.id,user.id,profile.region).all(),
      db.prepare(`SELECT c.id,c.status,CASE WHEN c.requester_id=? THEN c.recipient_id ELSE c.requester_id END AS otherId,
        CASE WHEN c.requester_id=? THEN 'outgoing' ELSE 'incoming' END AS direction,COALESCE(cp.display_name,'Community member') AS displayName,COALESCE(cp.region,'') AS region,c.created_at AS createdAt
        FROM community_connections c LEFT JOIN community_profiles cp ON cp.user_id=CASE WHEN c.requester_id=? THEN c.recipient_id ELSE c.requester_id END
        WHERE (c.requester_id=? OR c.recipient_id=?) AND ${blockedPredicate("cp")} ORDER BY c.created_at DESC LIMIT 100`).bind(user.id,user.id,user.id,user.id,user.id,user.id,user.id).all(),
      db.prepare(`SELECT provider_key AS providerKey,provider_name AS providerName,specialty,region,COUNT(*) AS recommendations,MAX(created_at) AS latest
        FROM community_recommendations GROUP BY provider_key ORDER BY recommendations DESC,latest DESC LIMIT 50`).all(),
      db.prepare(`SELECT e.id AS entryId,e.space,s.name AS spaceName,e.title,e.body,e.kind,e.area,e.created AS createdAt,
        EXISTS(SELECT 1 FROM care_entry_media cem WHERE cem.entry_id=e.id) AS hasImage
        FROM care_entries e JOIN care_spaces s ON s.id=e.space LEFT JOIN care_members m ON m.space=e.space AND m.email=? AND m.active=1
        WHERE (s.owner=? OR (m.role='Parent / guardian' AND m.scope='All'))
        ORDER BY e.created DESC LIMIT 60`).bind(user.email,user.id).all(),
      db.prepare(`SELECT other.user_id AS otherId,other.display_name AS displayName,MAX(m.created_at) AS latest
        FROM community_messages m JOIN community_profiles other ON other.user_id=CASE WHEN m.sender_id=? THEN m.recipient_id ELSE m.sender_id END
        WHERE (m.sender_id=? OR m.recipient_id=?) AND other.joined=1 AND EXISTS(SELECT 1 FROM community_connections cc WHERE cc.status='accepted' AND ((cc.requester_id=? AND cc.recipient_id=other.user_id) OR (cc.recipient_id=? AND cc.requester_id=other.user_id))) AND ${blockedPredicate("other")}
        GROUP BY other.user_id,other.display_name ORDER BY latest DESC LIMIT 100`).bind(user.id,user.id,user.id,user.id,user.id,user.id,user.id).all(),
      isFounder(user.email) ? db.prepare(`SELECT r.id,r.post_id AS postId,r.reason,r.created_at AS createdAt,p.content,cp.display_name AS authorName
        FROM community_reports r JOIN community_posts p ON p.id=r.post_id JOIN community_profiles cp ON cp.user_id=p.author_id ORDER BY r.created_at DESC LIMIT 100`).all() : Promise.resolve({ results: [] as unknown[] }),
    ]);
    const url = new URL(request.url), withId = url.searchParams.get("with");
    let messages: unknown[] = [], comments: unknown[] = [];
    if (withId) {
      const connected = await db.prepare(`SELECT 1 FROM community_connections WHERE status='accepted' AND ((requester_id=? AND recipient_id=?) OR (recipient_id=? AND requester_id=?))`).bind(user.id,withId,user.id,withId).first();
      const isBlocked = await db.prepare("SELECT 1 FROM community_blocks WHERE (blocker_id=? AND blocked_id=?) OR (blocker_id=? AND blocked_id=?)").bind(user.id,withId,withId,user.id).first();
      if (!connected || isBlocked) return json({ error: "Connect with this member before messaging." }, 403);
      const rows = await db.prepare(`SELECT m.id,m.sender_id AS senderId,m.recipient_id AS recipientId,m.content,m.created_at AS createdAt,cp.display_name AS senderName
        FROM community_messages m JOIN community_profiles cp ON cp.user_id=m.sender_id WHERE (m.sender_id=? AND m.recipient_id=?) OR (m.sender_id=? AND m.recipient_id=?) ORDER BY m.created_at DESC LIMIT 100`).bind(user.id,withId,withId,user.id).all();
      messages = rows.results.reverse();
    }
    const postId = url.searchParams.get("comments");
    if (postId && uuid.safeParse(postId).success && await visiblePost(postId,user.id)) {
      const rows = await db.prepare(`SELECT c.id,c.author_id AS authorId,cp.display_name AS authorName,c.content,c.created_at AS createdAt
        FROM community_comments c JOIN community_profiles cp ON cp.user_id=c.author_id WHERE c.post_id=? ORDER BY c.created_at DESC LIMIT 20`).bind(postId).all();
      comments = rows.results.reverse();
    }
    return json({ paid:true, joined:true, profile, posts:posts.results, groups:groups.results, people:people.results, connections:connections.results, recommendations:recommendations.results, shareable:shareable.results, conversations:conversations.results, messages, comments, reports:reports.results });
  } catch { return json({ error: "The community could not be loaded. Please retry." }, 503); }
}

export async function POST(request: Request) {
  const user=await profileIdentity(); if(!user)return json({error:"Sign in to use the community."},401);
  if(!sameOrigin(request))return json({error:"Invalid origin."},403);
  let raw: unknown, upload: File | null=null;
  if(request.headers.get("content-type")?.includes("multipart/form-data")){
    const form=await request.formData().catch(()=>null); if(!form)return json({error:"Invalid post."},400);
    raw={ action:form.get("action"),content:form.get("content"),kind:form.get("kind")||"post",groupId:form.get("groupId")||undefined,eventStartsAt:form.get("eventStartsAt")?Number(form.get("eventStartsAt")):undefined,eventLocation:form.get("eventLocation")||undefined };
    const file=form.get("media"); if(file instanceof File&&file.size)upload=file;
  }else raw=await request.json().catch(()=>null);
  const parsed=schema.safeParse(raw); if(!parsed.success)return json({error:"Check the details and try again."},400);
  const access=await authorized(user.id); if(access.error)return access.error;
  const data=parsed.data, db=rawDb(), now=Date.now();
  if(data.action==="profile"){
    try{
      await db.prepare(`INSERT INTO community_profiles(user_id,display_name,bio,region,joined,discoverable,created_at,updated_at) VALUES(?,?,?,?,1,?,?,?)
        ON CONFLICT(user_id) DO UPDATE SET display_name=excluded.display_name,bio=excluded.bio,region=excluded.region,joined=1,discoverable=excluded.discoverable,updated_at=excluded.updated_at`)
        .bind(user.id,data.displayName,data.bio,data.region,data.discoverable?1:0,now,now).run();
      return json({saved:true,joined:true});
    }catch{return json({error:"Your community profile could not be saved."},503)}
  }
  if(!access.profile?.joined)return json({error:"Join the community first.",joinRequired:true},403);
  try{
    if(data.action==="create-post"){
      if(data.kind==="event"&&(!data.eventStartsAt||data.eventStartsAt<now+5*60_000||data.eventStartsAt>now+365*24*60*60_000))return json({error:"Choose an event time in the next year."},400);
      if(data.groupId&&!await groupMember(data.groupId,user.id))return json({error:"Join this group before posting there."},403);
      let key:string|null=null,mime:string|null=null;
      if(upload){
        if(upload.size>20*1024*1024)return json({error:"Choose a photo or video under 20 MB."},413);
        const bytes=new Uint8Array(await upload.arrayBuffer()); mime=mediaType(bytes);
        if(!mime)return json({error:"Choose a JPG, PNG, WebP, MP4 or WebM photo or video."},415);
        key=`community/${user.id}/${crypto.randomUUID()}`; await imageBucket().put(key,bytes,{httpMetadata:{contentType:mime}});
      }
      const id=crypto.randomUUID();
      try{
        await db.prepare("INSERT INTO community_posts(id,author_id,kind,content,group_id,media_key,media_mime,event_starts_at,event_location,created_at) VALUES(?,?,?,?,?,?,?,?,?,?)")
          .bind(id,user.id,data.kind,data.content,data.groupId||null,key,mime,data.kind==="event"?data.eventStartsAt:null,data.kind==="event"?(data.eventLocation||access.profile.region):null,now).run();
      }catch(error){if(key)await imageBucket().delete(key);throw error;}
      return json({saved:true,id},201);
    }
    if(data.action==="share-care-update"){
      const source=await db.prepare(`SELECT e.id,e.space,e.area,s.owner FROM care_entries e JOIN care_spaces s ON s.id=e.space LEFT JOIN care_members m ON m.space=e.space AND m.email=? AND m.active=1 WHERE e.id=? AND e.space=? AND (s.owner=? OR (m.role='Parent / guardian' AND m.scope='All'))`)
        .bind(user.email,data.entryId,data.space,user.id).first<{id:string;space:string;area:string;owner:string}>();
      if(!source)return json({error:"Only a parent or guardian with full workspace access can share a care-team update."},403);
      if(data.groupId&&!await groupMember(data.groupId,user.id))return json({error:"Join this group before posting there."},403);
      const media=data.includePhoto?await db.prepare("SELECT object_key,mime FROM care_entry_media WHERE entry_id=? AND space=?").bind(data.entryId,data.space).first<{object_key:string;mime:string}>():null;
      const id=crypto.randomUUID();
      await db.prepare("INSERT INTO community_posts(id,author_id,kind,content,group_id,media_key,media_mime,source_space,source_entry,created_at) VALUES(?,?,'care_share',?,?,?,?,?,?,?)")
        .bind(id,user.id,data.content,data.groupId||null,media?.object_key||null,media?.mime||null,data.space,data.entryId,now).run();
      return json({saved:true,id},201);
    }
    if(data.action==="create-group"){
      const id=crypto.randomUUID();
      await db.batch([
        db.prepare("INSERT INTO community_groups(id,creator_id,name,description,region,created_at) VALUES(?,?,?,?,?,?)").bind(id,user.id,data.name,data.description,data.region||access.profile.region,now),
        db.prepare("INSERT INTO community_group_members(id,group_id,user_id,role,joined_at) VALUES(?,?,?,'owner',?)").bind(crypto.randomUUID(),id,user.id,now),
      ]);
      return json({saved:true,id},201);
    }
    if(data.action==="join-group"){
      if(!await db.prepare("SELECT 1 FROM community_groups WHERE id=?").bind(data.groupId).first())return json({error:"Group not found."},404);
      await db.prepare("INSERT OR IGNORE INTO community_group_members(id,group_id,user_id,role,joined_at) VALUES(?,?,?,'member',?)").bind(crypto.randomUUID(),data.groupId,user.id,now).run(); return json({saved:true});
    }
    if(data.action==="leave-group"){
      const group=await db.prepare("SELECT creator_id FROM community_groups WHERE id=?").bind(data.groupId).first<{creator_id:string}>();
      if(!group)return json({error:"Group not found."},404);
      if(group.creator_id===user.id)return json({error:"The group creator cannot leave yet."},409);
      await db.prepare("DELETE FROM community_group_members WHERE group_id=? AND user_id=?").bind(data.groupId,user.id).run(); return json({saved:true});
    }
    if(data.action==="connect"){
      if(data.recipientId===user.id)return json({error:"Choose another member."},400);
      const [target,blocked,old,reverse]=await Promise.all([
        db.prepare("SELECT 1 FROM community_profiles WHERE user_id=? AND joined=1 AND discoverable=1").bind(data.recipientId).first(),
        db.prepare("SELECT 1 FROM community_blocks WHERE (blocker_id=? AND blocked_id=?) OR (blocker_id=? AND blocked_id=?)").bind(user.id,data.recipientId,data.recipientId,user.id).first(),
        db.prepare("SELECT status FROM community_connections WHERE requester_id=? AND recipient_id=?").bind(user.id,data.recipientId).first<{status:string}>(),
        db.prepare("SELECT status FROM community_connections WHERE requester_id=? AND recipient_id=?").bind(data.recipientId,user.id).first<{status:string}>(),
      ]);
      if(!target||blocked)return json({error:"This member is not available to connect."},404);
      if(old?.status==="accepted"||reverse?.status==="accepted")return json({error:"You are already connected."},409);
      if(reverse?.status==="pending")return json({error:"This person has already sent you a request. Accept it in Connections."},409);
      if(old?.status==="pending")return json({error:"Your request is already waiting."},409);
      await db.prepare(`INSERT INTO community_connections(id,requester_id,recipient_id,status,created_at,updated_at) VALUES(?,?,?,'pending',?,?)
        ON CONFLICT(requester_id,recipient_id) DO UPDATE SET status='pending',created_at=excluded.created_at,updated_at=excluded.updated_at`)
        .bind(crypto.randomUUID(),user.id,data.recipientId,now,now).run(); return json({saved:true});
    }
    if(data.action==="connection"){
      const connection=await db.prepare("SELECT requester_id,recipient_id,status FROM community_connections WHERE id=?").bind(data.id).first<{requester_id:string;recipient_id:string;status:string}>();
      if(!connection||connection.recipient_id!==user.id||connection.status!=="pending")return json({error:"Connection request is unavailable."},404);
      await db.prepare("UPDATE community_connections SET status=?,updated_at=? WHERE id=? AND recipient_id=? AND status='pending'").bind(data.decision==="accept"?"accepted":"declined",now,data.id,user.id).run(); return json({saved:true});
    }
    if(data.action==="block"){
      if(data.targetId===user.id)return json({error:"You cannot block your own account."},400);
      await db.batch([
        db.prepare("INSERT OR IGNORE INTO community_blocks(id,blocker_id,blocked_id,created_at) VALUES(?,?,?,?)").bind(crypto.randomUUID(),user.id,data.targetId,now),
        db.prepare("DELETE FROM community_connections WHERE (requester_id=? AND recipient_id=?) OR (requester_id=? AND recipient_id=?)").bind(user.id,data.targetId,data.targetId,user.id),
      ]); return json({saved:true});
    }
    if(data.action==="unblock"){
      await db.prepare("DELETE FROM community_blocks WHERE blocker_id=? AND blocked_id=?").bind(user.id,data.targetId).run(); return json({saved:true});
    }
    if(data.action==="react"){
      if(!await visiblePost(data.postId,user.id))return json({error:"Post is not available."},404);
      const existing=await db.prepare("SELECT id FROM community_reactions WHERE post_id=? AND user_id=?").bind(data.postId,user.id).first<{id:string}>();
      if(existing)await db.prepare("DELETE FROM community_reactions WHERE id=? AND user_id=?").bind(existing.id,user.id).run();
      else await db.prepare("INSERT OR IGNORE INTO community_reactions(id,post_id,user_id,created_at) VALUES(?,?,?,?)").bind(crypto.randomUUID(),data.postId,user.id,now).run();
      return json({saved:true,reacted:!existing});
    }
    if(data.action==="comment"){
      if(!await visiblePost(data.postId,user.id))return json({error:"Post is not available."},404);
      const count=await db.prepare("SELECT COUNT(*) AS total FROM community_comments WHERE post_id=? AND author_id=?").bind(data.postId,user.id).first<{total:number}>();
      if((count?.total||0)>=100)return json({error:"You have reached the comment limit on this post."},429);
      await db.prepare("INSERT INTO community_comments(id,post_id,author_id,content,created_at) VALUES(?,?,?,?,?)").bind(crypto.randomUUID(),data.postId,user.id,data.content,now).run(); return json({saved:true});
    }
    if(data.action==="rsvp"){
      const post=await visiblePost(data.postId,user.id); if(!post)return json({error:"Event is not available."},404);
      const event=await db.prepare("SELECT 1 FROM community_posts WHERE id=? AND kind='event'").bind(data.postId).first(); if(!event)return json({error:"Choose a community event."},400);
      await db.prepare(`INSERT INTO community_event_rsvps(id,post_id,user_id,status,updated_at) VALUES(?,?,?,?,?) ON CONFLICT(post_id,user_id) DO UPDATE SET status=excluded.status,updated_at=excluded.updated_at`)
        .bind(crypto.randomUUID(),data.postId,user.id,data.status,now).run(); return json({saved:true});
    }
    if(data.action==="recommend"){
      const providerKey=[data.providerName,data.specialty,data.region].map(value=>value.trim().toLocaleLowerCase().replace(/\s+/g," ")).join("|");
      await db.prepare("INSERT OR IGNORE INTO community_recommendations(id,provider_key,provider_name,specialty,region,note,author_id,created_at) VALUES(?,?,?,?,?,?,?,?)")
        .bind(crypto.randomUUID(),providerKey,data.providerName,data.specialty,data.region,data.note,user.id,now).run(); return json({saved:true});
    }
    if(data.action==="report"){
      if(!await visiblePost(data.postId,user.id))return json({error:"Post is not available."},404);
      await db.prepare("INSERT OR IGNORE INTO community_reports(id,post_id,reporter_id,reason,created_at) VALUES(?,?,?,?,?)").bind(crypto.randomUUID(),data.postId,user.id,data.reason,now).run(); return json({saved:true});
    }
    if(data.action==="message"){
      if(data.recipientId===user.id)return json({error:"Choose another member."},400);
      const [connected,blocked,target]=await Promise.all([
        db.prepare("SELECT 1 FROM community_connections WHERE status='accepted' AND ((requester_id=? AND recipient_id=?) OR (recipient_id=? AND requester_id=?))").bind(user.id,data.recipientId,data.recipientId,user.id).first(),
        db.prepare("SELECT 1 FROM community_blocks WHERE (blocker_id=? AND blocked_id=?) OR (blocker_id=? AND blocked_id=?)").bind(user.id,data.recipientId,data.recipientId,user.id).first(),
        db.prepare("SELECT 1 FROM community_profiles WHERE user_id=? AND joined=1").bind(data.recipientId).first(),
      ]);
      if(!connected||blocked||!target)return json({error:"Connect with this community member before messaging."},403);
      const count=await db.prepare("SELECT COUNT(*) AS total FROM community_messages WHERE sender_id=? AND created_at>?").bind(user.id,now-60*60_000).first<{total:number}>();
      if((count?.total||0)>=60)return json({error:"Please wait before sending more messages."},429);
      await db.prepare("INSERT INTO community_messages(id,sender_id,recipient_id,content,created_at) VALUES(?,?,?,?,?)").bind(crypto.randomUUID(),user.id,data.recipientId,data.content,now).run(); return json({saved:true});
    }
    if(data.action==="delete-post"||data.action==="moderate-delete"){
      if(data.action==="moderate-delete"&&!isFounder(user.email))return json({error:"Moderation access denied."},403);
      const post=await db.prepare("SELECT author_id,media_key,source_entry FROM community_posts WHERE id=?").bind(data.postId).first<{author_id:string;media_key:string|null;source_entry:string|null}>();
      if(!post)return json({error:"Post not found."},404);
      if(data.action==="delete-post"&&post.author_id!==user.id)return json({error:"You can remove only your own post."},403);
      await db.batch([
        db.prepare("DELETE FROM community_reactions WHERE post_id=?").bind(data.postId),
        db.prepare("DELETE FROM community_comments WHERE post_id=?").bind(data.postId),
        db.prepare("DELETE FROM community_event_rsvps WHERE post_id=?").bind(data.postId),
        db.prepare("DELETE FROM community_reports WHERE post_id=?").bind(data.postId),
        db.prepare("DELETE FROM community_posts WHERE id=?").bind(data.postId),
      ]);
      if(post.media_key&&!post.source_entry)await imageBucket().delete(post.media_key);
      return json({saved:true});
    }
    return json({error:"Unsupported action."},400);
  }catch{return json({error:"That change was not saved. Please retry."},503)}
}
