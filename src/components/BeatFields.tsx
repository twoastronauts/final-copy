import { useEffect, useRef, useState } from "react";
import { Mic, Square, Trash2, Settings2, ImagePlus } from "lucide-react";
import type { Beat, ScreenplayDocument } from "../core/types";
import { goalLabel, laneNames } from "./beat-goals";

export function BeatFields({
  beat,
  doc,
  patch,
  fresh,
}: {
  beat: Beat;
  doc: ScreenplayDocument;
  patch: (changes: Partial<Beat>) => void;
  fresh: boolean;
}) {
  const [details, setDetails] = useState(fresh);
  const imageInput=useRef<HTMLInputElement>(null);
  useEffect(()=>{if(!fresh)return;setDetails(true);const timer=setTimeout(()=>setDetails(false),5000);return()=>clearTimeout(timer)},[fresh]);
  const [recording, setRecording] = useState(false);
  const [error, setError] = useState("");
  const [seconds, setSeconds] = useState(0);
  const recorder = useRef<MediaRecorder | null>(null);
  const alive = useRef(true);
  const busy = useRef(false);
  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
      const r = recorder.current;
      if (r?.state === "recording") r.stop();
      r?.stream.getTracks().forEach((t) => t.stop());
    };
  }, []);
  useEffect(() => {
    if (!recording) return;
    const timer = setInterval(() => setSeconds((n) => n + 1), 1000);
    return () => clearInterval(timer);
  }, [recording]);
  async function record() {
    if (busy.current) return;
    busy.current = true;
    setError("");
    let stream: MediaStream | undefined;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      if (!alive.current) {
        stream.getTracks().forEach((t) => t.stop());
        return;
      }
      const r = new MediaRecorder(stream, {
        mimeType: "audio/webm;codecs=opus",
        audioBitsPerSecond: 32000,
      });
      recorder.current = r;
      const parts: Blob[] = [];
      r.ondataavailable = (e) => {
        if (e.data.size) parts.push(e.data);
      };
      r.onstop = () => {
        r.stream.getTracks().forEach((t) => t.stop());
        setRecording(false);
        recorder.current = null;
        const data = new Blob(parts, { type: "audio/webm" });
        if (!data.size) {
          setError("No audio captured. Try again.");
          busy.current = false;
          return;
        }
        const reader = new FileReader();
        reader.onload = () => {
          patch({ memo: String(reader.result) });
          busy.current = false;
        };
        reader.onerror = () => {
          setError("Unable to store audio.");
          busy.current = false;
        };
        reader.readAsDataURL(data);
      };
      r.start();
      setSeconds(0);
      setRecording(true);
      setTimeout(() => {
        if (r.state === "recording") r.stop();
      }, 300000);
    } catch {
      stream?.getTracks().forEach((t) => t.stop());
      busy.current = false;
      setError("Microphone unavailable. Check Windows microphone access.");
    }
  }
  return (
    <div
      className="beat-fields"
      onClick={(e) => e.stopPropagation()}
      onDragStart={(e) => e.stopPropagation()}
    >
      <div className="beat-title">
        <input
          autoFocus={fresh}
          aria-label="Beat title"
          placeholder="Title"
          value={beat.title}
          onChange={(e) => patch({ title: e.target.value })}
        />
        {goalLabel(beat) && <em>Goal {goalLabel(beat)}</em>}
      </div>
      {beat.image && (
        <img draggable={false} src={beat.image} alt={beat.title} />
      )}
      <textarea
        aria-label="Story beat"
        placeholder="Write a beat…"
        value={beat.body}
        onChange={(e) => patch({ body: e.target.value })}
      />
      <input hidden ref={imageInput} type="file" accept="image/png,image/jpeg,image/webp,image/gif" onChange={e=>{const file=e.target.files?.[0];if(!file)return;if(file.size>5*1024*1024){setError('Choose an image smaller than 5 MB.');return;}const reader=new FileReader();reader.onload=()=>patch({image:String(reader.result)});reader.readAsDataURL(file);e.target.value='';}}/>
      <div className="memo-row">
        <button title="Add image" aria-label="Add image to beat" onClick={()=>imageInput.current?.click()}><ImagePlus size={15}/></button>
        {beat.memo ? (
          <>
            <audio controls preload="none" src={beat.memo} />
            <button
              aria-label="Delete voice memo"
              onClick={() => patch({ memo: undefined })}
            >
              <Trash2 size={14} />
            </button>
          </>
        ) : recording ? (
          <button
            className="recording"
            onClick={() => recorder.current?.stop()}
          >
            <Square size={12} /> Stop {Math.floor(seconds / 60)}:
            {String(seconds % 60).padStart(2, "0")}
          </button>
        ) : (
          <button
            title="Record voice memo (up to 5 minutes)"
            aria-label="Record voice memo"
            onClick={record}
          >
            <Mic size={15} />
          </button>
        )}
        <button
          title="Beat settings"
          aria-label="Beat settings"
          aria-expanded={details}
          onClick={() => setDetails(!details)}
        >
          <Settings2 size={15} />
        </button>
      </div>
      {error && <small role="alert">{error}</small>}
      {details && (
        <div className="beat-properties">
          <label>
            Start page
            <input
              type="number"
              min="1"
              step=".125"
              value={beat.pageStart ?? ""}
              onChange={(e) => {
                const n = Number(e.target.value) || undefined;
                patch({
                  pageStart: n,
                  pageGoal: n ? Math.max(n, beat.pageGoal || n) : undefined,
                });
              }}
            />
          </label>
          <label>
            End page
            <input
              type="number"
              min={beat.pageStart || 1}
              step=".125"
              value={beat.pageGoal ?? ""}
              onChange={(e) =>
                patch({ pageGoal: Number(e.target.value) || undefined })
              }
            />
          </label>
          <label>
            Lane
            <select
              value={beat.lane || 0}
              onChange={(e) => patch({ lane: Number(e.target.value) })}
            >
              {laneNames.map((n, i) => (
                <option key={n} value={i}>
                  {n}
                </option>
              ))}
            </select>
          </label>
          <label>
            Scene
            <select
              value={beat.sceneId || ""}
              onChange={(e) => patch({ sceneId: e.target.value || undefined })}
            >
              <option value="">None</option>
              {doc.paragraphs
                .filter((p) => p.kind === "Scene Heading")
                .map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.text}
                  </option>
                ))}
            </select>
          </label>
          <label>
            Color
            <input
              type="color"
              value={beat.color}
              onChange={(e) => patch({ color: e.target.value })}
            />
          </label>
          <label>Hue<input aria-label="Beat hue" type="range" min="0" max="359" defaultValue="0" onChange={e=>{const h=+e.target.value;const a=.42*Math.min(.72,1-.72);const f=(n:number)=>{const k=(n+h/30)%12;return Math.round(255*(.72-a*Math.max(-1,Math.min(k-3,9-k,1)))).toString(16).padStart(2,'0')};patch({color:'#'+f(0)+f(8)+f(4)})}}/></label>
        </div>
      )}
    </div>
  );
}
