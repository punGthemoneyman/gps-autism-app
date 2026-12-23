import { rawDb } from "@/lib/raw-db";
import { profileIdentity, profileJson } from "@/lib/profile-access";

export const starterStory = "GPS Autism began with a search for a better way. As we started our journey, we saw how much a family may have to figure out—evaluations, services, school, paperwork, deadlines, and the people who make up a care team. Finding the next step can feel overwhelming when help and information are scattered. Families need a clear place to begin, and a way to keep moving forward together.\n\nOur life has had difficult chapters. We know what it means to face setbacks, keep rebuilding, and hold on to a bigger goal. Denise and I want to build a future where our children can thrive—and where other families don’t have to feel alone while they’re searching for support.\n\nThat’s why we’re creating GPS Autism: to help families find relevant resources, organize what matters, and bring the people supporting a child into one connected journey. We want parents to be able to start with questions, learn about evaluations and services, and build a support team around the person they love.\n\nThis is personal work for us. It comes from our family’s hopes and the belief that every person deserves to be understood, supported, and given room to grow.\n\nGPS Autism: Ability for disability.";
export async function GET() {
  try {
    const row = await rawDb().prepare("SELECT text FROM site_story WHERE id='founder'").first<{text:string}>();
    return profileJson({ text: row?.text ?? starterStory });
  } catch { return profileJson({ text: starterStory }); }
}
export async function PUT(req:Request) {
  const u = await profileIdentity();
  if (u?.email !== "yougotthispun@gmail.com") return profileJson({ error: "Only the creator can edit our story." }, 403);
  if (req.headers.get("origin") !== new URL(req.url).origin) return profileJson({ error: "Invalid origin." }, 403);
  try {
    const text = (await req.text()).trim();
    if (text.length < 20 || text.length > 3000) return profileJson({ error: "Use 20 to 3,000 characters." }, 400);
    await rawDb().prepare("INSERT INTO site_story (id,text,updated_at) VALUES ('founder',?,?) ON CONFLICT(id) DO UPDATE SET text=excluded.text,updated_at=excluded.updated_at").bind(text,Date.now()).run();
    return profileJson({ saved:true });
  } catch { return profileJson({ error: "Story could not be saved. Retry." }, 503); }
}
