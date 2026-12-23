import { GPSApp } from "./gps-app";
import { getChatGPTUser } from "./chatgpt-auth";

export const dynamic = "force-dynamic";

export default async function Home({searchParams}:{searchParams:Promise<{workspace?:string}>}) {
  const params=await searchParams;
  const initialSpace=/^[0-9a-f-]{36}$/i.test(params.workspace||"")?params.workspace:"";
  const user = await getChatGPTUser();
  const signIn = <a className="inline-block rounded-xl bg-[#17446b] px-4 py-3 font-bold text-white" href="/signin" target="_top">Sign in to save & collaborate</a>;
  return <GPSApp initialSpace={initialSpace} signedIn={!!user} authProvider={user?.provider} founder={user?.email.toLowerCase() === "yougotthispun@gmail.com"} signIn={signIn} />;
}
