"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import type { TeamPerson } from "./professional";

type Meeting = { id: string; host_email: string; guest_email: string; title: string; starts_at: number; duration_minutes: number; status: string };
const clinicalRoles = ["Therapist", "ABA provider", "Speech therapist", "Occupational therapist", "Physical therapist", "Doctor / healthcare provider", "Nurse", "Counselor"];
const familyRole = (person: TeamPerson) => person.role === "Owner" || (person.role === "Parent / guardian" && person.scope === "All");
const localDateTime = (date: Date) => { const offset = date.getTimezoneOffset() * 60_000; return new Date(date.getTime() - offset).toISOString().slice(0, 16); };

export function VideoMeetings({ space, selfEmail, selfRole, selfScope, people }: { space: string; selfEmail: string; selfRole: string; selfScope: string; people: TeamPerson[] }) {
  const allowed = selfRole === "Owner" || (selfRole === "Parent / guardian" && selfScope === "All") || clinicalRoles.includes(selfRole);
  const contacts = people.filter((person) => person.email !== selfEmail && ((familyRole({ ...person, role: selfRole, scope: selfScope } as TeamPerson) && clinicalRoles.includes(person.role)) || (clinicalRoles.includes(selfRole) && familyRole(person))));
  const [meetings, setMeetings] = useState<Meeting[]>([]), [configured, setConfigured] = useState(false), [guestEmail, setGuestEmail] = useState("");
  const [title, setTitle] = useState("Care team video meeting"), [startsAt, setStartsAt] = useState(() => localDateTime(new Date(Date.now() + 60 * 60_000))), [duration, setDuration] = useState(30);
  const [busy, setBusy] = useState(false), [error, setError] = useState(""), [notice, setNotice] = useState(""), [active, setActive] = useState<Meeting | null>(null);
  const [now, setNow] = useState(() => Date.now());
  const [micEnabled, setMicEnabled] = useState(true), [cameraEnabled, setCameraEnabled] = useState(true);
  const [room, setRoom] = useState<import("livekit-client").Room | null>(null), [joining, setJoining] = useState(false);
  const localVideo = useRef<HTMLVideoElement>(null), remoteMedia = useRef<HTMLDivElement>(null), joinedRoom = useRef<import("livekit-client").Room | null>(null);
  const refresh = useCallback(async () => {
    const response = await fetch(`/api/meetings?space=${encodeURIComponent(space)}`), data = await response.json() as { error?: string; meetings: Meeting[]; videoConfigured: boolean };
    if (!response.ok) throw new Error(data.error || "Unable to load meetings.");
    setMeetings(data.meetings); setConfigured(data.videoConfigured);
  }, [space]);
  useEffect(() => { void Promise.resolve().then(refresh).catch((cause) => setError(cause instanceof Error ? cause.message : "Unable to load meetings.")); }, [refresh]);
  useEffect(() => { const timer = window.setInterval(() => setNow(Date.now()), 30_000); return () => window.clearInterval(timer); }, []);
  const selectedGuest = guestEmail || contacts[0]?.email || "";

  const detach = useCallback(() => {
    if (localVideo.current) { localVideo.current.srcObject = null; }
    remoteMedia.current?.replaceChildren();
  }, []);
  const leave = useCallback(async () => {
    const current = joinedRoom.current;
    joinedRoom.current = null;
    if (current) await current.disconnect();
    setRoom(null); setActive(null); detach();
  }, [detach]);
  useEffect(() => () => { void joinedRoom.current?.disconnect(); }, []);
  useEffect(() => {
    if (!room || !active) return;
    void import("livekit-client").then(({ Track }) => {
      const local = room.localParticipant.videoTrackPublications.values().next().value;
      if (local?.track && localVideo.current) { local.track.attach(localVideo.current); localVideo.current.muted = true; }
      for (const participant of room.remoteParticipants.values()) for (const publication of participant.trackPublications.values()) {
        if (publication.track && (publication.kind === Track.Kind.Video || publication.kind === Track.Kind.Audio)) {
          const element = publication.track.attach(); element.className = "max-h-[60vh] w-full rounded-xl bg-black object-contain"; element.setAttribute("playsinline", "true"); remoteMedia.current?.appendChild(element as unknown as Node);
        }
      }
    });
  }, [room, active]);

  async function schedule(event: React.FormEvent) {
    event.preventDefault(); setBusy(true); setError(""); setNotice("");
    try {
      const response = await fetch("/api/meetings", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ space, guestEmail: selectedGuest, title, startsAt: new Date(startsAt).getTime(), durationMinutes: duration }) });
      const data = await response.json() as { error?: string };
      if (!response.ok) throw new Error(data.error || "Unable to schedule meeting.");
      setNotice("Meeting scheduled. Both participants can join from this page during the meeting window."); await refresh();
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Unable to schedule meeting."); }
    finally { setBusy(false); }
  }
  async function cancel(id: string) {
    setError("");
    try { const response = await fetch("/api/meetings", { method: "PATCH", headers: { "content-type": "application/json" }, body: JSON.stringify({ id, action: "cancel" }) }); const data = await response.json() as { error?: string }; if (!response.ok) throw new Error(data.error); await refresh(); }
    catch (cause) { setError(cause instanceof Error ? cause.message : "Unable to cancel meeting."); }
  }
  async function join(meeting: Meeting) {
    setJoining(true); setError("");
    try {
      const response = await fetch("/api/meetings/token", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ meetingId: meeting.id }) });
      const data = await response.json() as { error?: string; token?: string; serverUrl?: string };
      if (!response.ok || !data.token || !data.serverUrl) throw new Error(data.error || "Unable to join meeting.");
      const { Room, RoomEvent } = await import("livekit-client");
      const nextRoom = new Room({ adaptiveStream: true, dynacast: true });
      nextRoom.on(RoomEvent.TrackSubscribed, (track) => { const element = track.attach(); element.className = "max-h-[60vh] w-full rounded-xl bg-black object-contain"; element.setAttribute("playsinline", "true"); remoteMedia.current?.appendChild(element as unknown as Node); });
      nextRoom.on(RoomEvent.TrackUnsubscribed, (track) => track.detach().forEach((element) => element.remove()));
      await nextRoom.connect(data.serverUrl, data.token);
      await nextRoom.localParticipant.enableCameraAndMicrophone();
      joinedRoom.current = nextRoom; setRoom(nextRoom); setActive(meeting); setMicEnabled(true); setCameraEnabled(true);
    } catch (cause) { await leave(); setError(cause instanceof Error ? cause.message : "Unable to join the video room."); }
    finally { setJoining(false); }
  }

  if (!allowed) return <section className="card"><h2 className="text-xl font-bold">Video meetings</h2><p className="mt-2">Meeting scheduling is available to a parent or guardian and healthcare providers.</p></section>;
  if (active && room) return <section className="card space-y-4"><div className="flex flex-wrap items-center justify-between gap-3"><div><p className="eyebrow">Video meeting</p><h2 className="text-xl font-bold">{active.title}</h2></div><div className="flex flex-wrap gap-2"><Button variant="outline" onClick={() => void room.localParticipant.setMicrophoneEnabled(!micEnabled).then(() => setMicEnabled(!micEnabled))}>{micEnabled ? "Mute microphone" : "Unmute microphone"}</Button><Button variant="outline" onClick={() => void room.localParticipant.setCameraEnabled(!cameraEnabled).then(() => setCameraEnabled(!cameraEnabled))}>{cameraEnabled ? "Turn camera off" : "Turn camera on"}</Button><Button variant="outline" onClick={() => void leave()}>Leave meeting</Button></div></div><p className="text-sm text-slate-600">Live video is not recorded by GPS Autism.</p><div className="grid gap-3 md:grid-cols-2"><div><h3 className="mb-2 text-sm font-bold">You</h3><video ref={localVideo} autoPlay playsInline className="max-h-[60vh] w-full rounded-xl bg-black object-contain" /></div><div><h3 className="mb-2 text-sm font-bold">Other participant</h3><div ref={remoteMedia} className="grid gap-2" /></div></div></section>;
  return <div className="space-y-5">
    <section className="card"><h2 className="text-xl font-bold">Schedule a video meeting</h2><p className="mt-2 text-sm text-slate-600">Choose a parent or healthcare provider in this workspace. Use a general title and do not put health details in the meeting title. Meetings are not recorded.</p>
      {contacts.length ? <form className="mt-4 grid gap-4 sm:grid-cols-2" onSubmit={schedule}><label className="block font-bold">Meet with<select required className="mt-2 block w-full rounded-xl border border-slate-300 p-3" value={selectedGuest} onChange={(event) => setGuestEmail(event.target.value)}>{contacts.map((person) => <option key={person.email} value={person.email}>{person.name || person.email} · {person.role}</option>)}</select></label>
        <label className="block font-bold">Meeting title<input required maxLength={100} className="mt-2 block w-full rounded-xl border border-slate-300 p-3" value={title} onChange={(event) => setTitle(event.target.value)} /></label>
        <label className="block font-bold">Date and time<input required type="datetime-local" className="mt-2 block w-full rounded-xl border border-slate-300 p-3" value={startsAt} onChange={(event) => setStartsAt(event.target.value)} /></label>
        <label className="block font-bold">Duration<select className="mt-2 block w-full rounded-xl border border-slate-300 p-3" value={duration} onChange={(event) => setDuration(Number(event.target.value))}>{[15, 30, 45, 60].map((value) => <option key={value} value={value}>{value} minutes</option>)}</select></label>
        <div className="sm:col-span-2"><Button disabled={busy || !selectedGuest}>{busy ? "Scheduling…" : "Schedule meeting"}</Button></div></form> : <p className="mt-3 rounded-xl bg-slate-50 p-4 text-sm">An active parent and healthcare provider need access to this workspace before a meeting can be scheduled.</p>}
      {notice && <p role="status" className="mt-3 text-sm text-green-800">{notice}</p>}{error && <p role="alert" className="mt-3 text-sm text-red-700">{error}</p>}
      {!configured && <p className="mt-4 rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm">Video calls are not connected yet. Meetings can be scheduled now; joining will become available after the app administrator connects the video service.</p>}
    </section>
    <section className="card"><div className="flex flex-wrap items-center justify-between gap-3"><div><h2 className="text-xl font-bold">Your meetings</h2><p className="mt-1 text-sm text-slate-600">The room opens 15 minutes before the scheduled start and closes after the meeting ends.</p></div><Button variant="outline" onClick={() => void refresh().catch((cause) => setError(cause.message))}>Refresh</Button></div>
      {!meetings.length ? <p className="mt-4 text-sm">No meetings scheduled yet.</p> : <div className="mt-4 space-y-3">{meetings.map((meeting) => { const other = meeting.host_email === selfEmail ? meeting.guest_email : meeting.host_email; const activeWindow = now >= meeting.starts_at - 15 * 60_000 && now <= meeting.starts_at + meeting.duration_minutes * 60_000 + 15 * 60_000; return <article key={meeting.id} className="rounded-xl border p-4"><div className="flex flex-wrap items-start justify-between gap-3"><div><h3 className="font-bold">{meeting.title}</h3><p className="mt-1 text-sm text-slate-600">With {people.find((person) => person.email === other)?.name || other} · {new Date(meeting.starts_at).toLocaleString()} · {meeting.duration_minutes} minutes</p><p className="mt-1 text-xs font-bold uppercase tracking-wide text-slate-500">{meeting.status}</p></div>{meeting.status === "scheduled" && <div className="flex gap-2"><Button disabled={!configured || !activeWindow || joining} onClick={() => void join(meeting)}>{joining ? "Joining…" : "Join video"}</Button><Button variant="outline" onClick={() => void cancel(meeting.id)}>Cancel</Button></div>}</div></article>; })}</div>}
    </section>
  </div>;
}
