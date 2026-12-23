"use client";

import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";

const maxBytes = 20 * 1024 * 1024;
function mediaRecorderType() {
  if (typeof MediaRecorder === "undefined") return "";
  return ["video/mp4", "video/webm;codecs=vp9,opus", "video/webm;codecs=vp8,opus", "video/webm"]
    .find((type) => MediaRecorder.isTypeSupported(type)) || "";
}

export function MediaCapture({ value, onChange, label = "Photo or short video" }: { value: File | null; onChange: (file: File | null) => void; label?: string }) {
  const [captureOpen, setCaptureOpen] = useState(false), [mode, setMode] = useState<"photo" | "video">("photo"), [recording, setRecording] = useState(false), [cameraReady,setCameraReady]=useState(false), [error, setError] = useState("");
  const video = useRef<HTMLVideoElement>(null), streamRef = useRef<MediaStream | null>(null), recorderRef = useRef<MediaRecorder | null>(null), chunks = useRef<Blob[]>([]), timeout = useRef<number | null>(null);
  const discardRecording = useRef(false);
  function closeCamera() {
    if (timeout.current !== null) window.clearTimeout(timeout.current);
    timeout.current = null;
    discardRecording.current = true;
    if (recorderRef.current?.state === "recording") recorderRef.current.stop();
    recorderRef.current = null;
    streamRef.current?.getTracks().forEach((track) => track.stop()); streamRef.current = null;
    setCameraReady(false);
    if (video.current) video.current.srcObject = null;
    setRecording(false); setCaptureOpen(false);
  }
  useEffect(() => () => {
    discardRecording.current = true;
    if (timeout.current !== null) window.clearTimeout(timeout.current);
    if (recorderRef.current?.state === "recording") recorderRef.current.stop();
    streamRef.current?.getTracks().forEach((track) => track.stop());
  }, []);
  function chooseFile(file: File | undefined) {
    if (!file) return;
    if (file.size > maxBytes) { setError("Choose a photo or video under 20 MB."); return; }
    if (!file.type.startsWith("image/") && !file.type.startsWith("video/")) { setError("Choose a photo or video file."); return; }
    setError(""); onChange(file);
  }
  async function startCamera() {
    setError("");
    if (!navigator.mediaDevices?.getUserMedia) { setError("Live camera capture is not available in this browser. Choose a file from your phone instead."); return; }
    try {
      const media = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: "environment" }, width: { ideal: 1280 } }, audio: mode === "video" });
      streamRef.current = media;
      setCameraReady(true);
      if (video.current) { video.current.srcObject = media; await video.current.play(); }
    } catch { setError("Camera access was not granted. Allow camera access in your browser settings or choose a file from your phone."); }
  }
  async function takePhoto() {
    const current = video.current;
    if (!current?.videoWidth || !current.videoHeight) { setError("Wait for the camera picture to appear, then try again."); return; }
    const scale = Math.min(1, 1280 / current.videoWidth), canvas = document.createElement("canvas");
    canvas.width = Math.round(current.videoWidth * scale); canvas.height = Math.round(current.videoHeight * scale);
    canvas.getContext("2d")?.drawImage(current, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.82));
    if (!blob) { setError("The photo could not be captured. Please retry."); return; }
    onChange(new File([blob], `gps-photo-${Date.now()}.jpg`, { type: "image/jpeg" })); closeCamera();
  }
  function startRecording() {
    const media = streamRef.current;
    if (!media) { setError("Start the camera before recording."); return; }
    if (typeof MediaRecorder === "undefined") { setError("Video recording is not supported in this browser. Choose a video from your phone instead."); return; }
    try {
      const type = mediaRecorderType(), recorder = type ? new MediaRecorder(media, { mimeType: type }) : new MediaRecorder(media);
      chunks.current = []; recorderRef.current = recorder;
      recorder.ondataavailable = (event) => { if (event.data.size) chunks.current.push(event.data); };
      recorder.onerror = () => setError("The recording stopped unexpectedly. Please try again.");
      recorder.onstop = () => {
        if (discardRecording.current) { discardRecording.current = false; chunks.current = []; return; }
        const blob = new Blob(chunks.current, { type: recorder.mimeType || type || "video/webm" });
        if (blob.size > maxBytes) { setError("This clip is over 20 MB. Record a shorter clip or choose a compressed video."); return; }
        if (blob.size) onChange(new File([blob], `gps-video-${Date.now()}.${blob.type.includes("mp4") ? "mp4" : "webm"}`, { type: blob.type }));
        streamRef.current?.getTracks().forEach((track) => track.stop()); streamRef.current = null;
        setCameraReady(false);
        if (video.current) video.current.srcObject = null;
        setCaptureOpen(false);
      };
      recorder.start(500); setRecording(true); setError("");
      timeout.current = window.setTimeout(() => { if (recorder.state === "recording") recorder.stop(); setRecording(false); timeout.current = null; }, 30_000);
    } catch { setError("The camera could not start recording. Choose a video from your phone instead."); }
  }
  function stopRecording() {
    if (timeout.current !== null) window.clearTimeout(timeout.current);
    timeout.current = null;
    discardRecording.current = false;
    if (recorderRef.current?.state === "recording") recorderRef.current.stop();
    setRecording(false);
    streamRef.current?.getTracks().forEach((track) => track.stop()); streamRef.current = null;
    setCameraReady(false);
    if (video.current) video.current.srcObject = null;
    setCaptureOpen(false);
  }
  return <div className="space-y-2">
    <span className="block text-sm font-bold">{label}</span>
    <div className="flex flex-wrap gap-2"><label className="inline-flex cursor-pointer items-center rounded-xl border bg-white px-4 py-2.5 text-sm font-bold text-[#294b70] hover:bg-slate-50">Choose from phone<input className="sr-only" type="file" accept="image/*,video/*" onChange={(event) => { chooseFile(event.currentTarget.files?.[0]); event.currentTarget.value = ""; }}/></label><Button type="button" variant="outline" onClick={() => { setError(""); setCaptureOpen((open) => !open); }}>Use camera</Button>{value&&<Button type="button" variant="ghost" onClick={() => onChange(null)}>Remove {value.type.startsWith("video/") ? "video" : "photo"}</Button>}</div>
    {value&&<p className="break-all text-sm text-slate-600">Selected: {value.name} · {Math.max(1,Math.round(value.size/1024))} KB</p>}
    {captureOpen&&<div className="space-y-3 rounded-xl border bg-slate-50 p-3"><div className="flex flex-wrap items-center gap-2"><label className="text-sm font-bold">Capture<select className="ml-2 rounded-lg border bg-white p-2" value={mode} onChange={(event) => { closeCamera(); setMode(event.target.value as "photo"|"video"); }}><option value="photo">Photo</option><option value="video">Video · up to 30 seconds</option></select></label><Button type="button" variant="outline" onClick={() => void startCamera()}>{cameraReady ? "Restart camera" : "Start camera"}</Button><Button type="button" variant="ghost" onClick={closeCamera}>Close camera</Button></div><video ref={video} autoPlay muted playsInline className="max-h-72 w-full rounded-xl bg-black object-contain"/>{cameraReady&&mode==="photo"&&<Button type="button" onClick={() => void takePhoto()}>Take photo</Button>}{cameraReady&&mode==="video"&&(recording?<Button type="button" variant="destructive" onClick={stopRecording}>Stop and use video</Button>:<Button type="button" onClick={startRecording}>Start recording</Button>)}<p className="text-sm text-slate-600">The camera stays on this device until you choose the photo or video.</p></div>}
    {error&&<p role="alert" className="text-sm text-red-700">{error}</p>}
  </div>;
}
