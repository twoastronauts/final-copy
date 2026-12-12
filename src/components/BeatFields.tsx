import { useEffect, useRef, useState } from "react";
import { Mic, Square, Trash2, Settings2 } from "lucide-react";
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
  const [details, setDetails] = useState(false);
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
      <div className="memo-row">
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
            Width
            <input
              type="number"
              min="100"
              max="2400"
              defaultValue={beat.width}
              onBlur={(e) =>
                patch({
                  width: Math.max(
                    100,
                    Math.min(2400, Number(e.target.value) || 240),
                  ),
                })
              }
            />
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
        </div>
      )}
    </div>
  );
}
