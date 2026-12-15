import { createLamp } from "./lamp";
import { useLayoutEffect, useRef } from "react";
import type { EditorView } from "prosemirror-view";
import "./carriage.css";

function strike(ctx: AudioContext, key: string) {
  const now = ctx.currentTime;
  const pitch = 0.94 + Math.random() * 0.12;
  if (key === "Enter") {
    // The metal bell has inharmonic partials and a short hammer impact.
    for (const [hz, level, tail] of [
      [1570, 0.09, 1.15],
      [1582, 0.036, 0.83],
      [3330, 0.032, 0.55],
      [4860, 0.014, 0.29],
    ]) {
      const tone = ctx.createOscillator(),
        volume = ctx.createGain();
      tone.frequency.value = hz;
      volume.gain.setValueAtTime(0.0001, now);
      volume.gain.exponentialRampToValueAtTime(level, now + 0.002);
      volume.gain.exponentialRampToValueAtTime(0.0001, now + tail);
      tone.connect(volume).connect(ctx.destination);
      tone.start(now);
      tone.stop(now + tail);
    }
    const hit = ctx.createBuffer(
      1,
      Math.floor(ctx.sampleRate * 0.055),
      ctx.sampleRate,
    );
    const samples = hit.getChannelData(0);
    for (let i = 0; i < samples.length; i++)
      samples[i] = (Math.random() * 2 - 1) * 0.36 * (1 - i / samples.length);
    const hammer = ctx.createBufferSource(),
      filter = ctx.createBiquadFilter(),
      volume = ctx.createGain();
    hammer.buffer = hit;
    filter.type = "bandpass";
    filter.frequency.value = 760;
    filter.Q.value = 8;
    volume.gain.setValueAtTime(0.0001, now);
    volume.gain.exponentialRampToValueAtTime(0.112, now + 0.004);
    volume.gain.exponentialRampToValueAtTime(0.0001, now + 0.055);
    hammer.connect(filter).connect(volume).connect(ctx.destination);
    hammer.start(now);
    return;
  }
  const space = key === " ";
  function impact(
    delay: number,
    frequency: number,
    length: number,
    level: number,
  ) {
    const buffer = ctx.createBuffer(
      1,
      Math.ceil(ctx.sampleRate * length),
      ctx.sampleRate,
    );
    const wave = buffer.getChannelData(0);
    for (let i = 0; i < wave.length; i++)
      wave[i] = (Math.random() * 2 - 1) * Math.exp((-6 * i) / wave.length);
    const noise = ctx.createBufferSource(),
      filter = ctx.createBiquadFilter(),
      gain = ctx.createGain();
    noise.buffer = buffer;
    filter.type = "bandpass";
    filter.frequency.value = frequency * pitch;
    filter.Q.value = 0.85;
    gain.gain.value = level;
    noise.connect(filter).connect(gain).connect(ctx.destination);
    noise.start(now + delay);
  }
  function ring(f: number, delay: number, decay: number, level: number) {
    const osc = ctx.createOscillator(),
      gain = ctx.createGain(),
      start = now + delay;
    osc.frequency.value = f * pitch;
    gain.gain.setValueAtTime(level, start);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + decay);
    osc.connect(gain).connect(ctx.destination);
    osc.start(start);
    osc.stop(start + decay);
  }
  impact(0, 1150, 0.034, 0.36);
  impact(0.009, space ? 620 : 3900, 0.047, 0.46);
  ring(space ? 124 : 213, 0.009, 0.068, 0.072);
  ring(773, 0.011, 0.047, 0.026);
  impact(0.036 + Math.random() * 0.008, 1900, 0.045, 0.18);
}

export function Carriage({
  editor,
}: {
  editor: React.RefObject<EditorView | null>;
}) {
  const root = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const layer = root.current!,
      paper = layer.parentElement!,
      scroll = paper.closest<HTMLElement>(".workspace-scroll")!;
    let centered = false;
    let sound: AudioContext | undefined,
      frame = 0,
      disposed = false;
    const head = layer.querySelector<HTMLElement>(".type-head")!;
    const canvas = layer.querySelector("canvas")!;
    let lamp = createLamp(canvas);
    let lastStrike = -1000;
    function lost(event: Event) {
      event.preventDefault();
      layer.classList.remove("lit");
      lamp = undefined;
    }
    function restored() {
      lamp = createLamp(canvas);
      refresh();
    }
    canvas.addEventListener("webglcontextlost", lost);
    canvas.addEventListener("webglcontextrestored", restored);
    function locate() {
      frame = 0;
      const view = editor.current;
      if (
        !view ||
        view.isDestroyed
      ) {
        layer.hidden = true;
        return;
      }
      const caret = view.coordsAtPos(view.state.selection.head);
      const bounds = paper.getBoundingClientRect(),
        scale = bounds.width / paper.offsetWidth;
      if (!centered) {
        scroll.scrollTop +=
          caret.top -
          scroll.getBoundingClientRect().top -
          scroll.clientHeight / 2;
        centered = true;
      }
      layer.hidden = false;
      if (lamp) {
        const age = performance.now() - lastStrike;
        const kick = age < 85 ? 2.3 * Math.sin((Math.PI * age) / 85) : 0;
        lamp.draw(
          (caret.left - bounds.left) / scale,
          paper.offsetWidth,
          scale,
          false,
          kick,
        );
        layer.classList.add("lit");
        if (age < 85) refresh();
      }
      layer.style.setProperty(
        "--cx",
        (caret.left - bounds.left) / scale + "px",
      );
      layer.style.setProperty(
        "--cy",
        ((caret.bottom - bounds.top) / scale + 12) + "px",
      );
    }
    function refresh() {
      if (!frame && !disposed) frame = requestAnimationFrame(locate);
    }
    function play(key: string) {
      if (!window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
        lastStrike = performance.now();
        refresh();
      }
      if (
        !lamp &&
        !window.matchMedia("(prefers-reduced-motion: reduce)").matches
      )
        head.animate(
          [
            { transform: "translateY(0)" },
            { transform: "translateY(-3px) rotateX(22deg)" },
            { transform: "translateY(0)" },
          ],
          { duration: 86 },
        );
      if (localStorage.getItem("fc-muted") === "yes") return;
      sound ??= new AudioContext({ latencyHint: "interactive" });
      if (sound.state === "suspended") void sound.resume();
      strike(sound, key);
    }
    function keydown(event: KeyboardEvent) {
      if (event.ctrlKey || event.metaKey || event.altKey || event.isComposing)
        return;
      if (
        event.key.length === 1 ||
        ["Enter", "Backspace", "Tab"].includes(event.key)
      )
        play(event.key);
      refresh();
    }
    function compose(event: CompositionEvent) {
      if (event.data) play(event.data);
      refresh();
    }
    const resize = new ResizeObserver(refresh);
    resize.observe(paper);
    resize.observe(scroll);
    const changes = new MutationObserver(refresh);
    changes.observe(paper.querySelector(".editor-content")!, {
      subtree: true,
      childList: true,
      characterData: true,
      attributes: true,
    });
    window.addEventListener("type-light-change", refresh);
    document.addEventListener("selectionchange", refresh);
    paper.addEventListener("keydown", keydown);
    paper.addEventListener("compositionend", compose);
    paper.addEventListener("focusin", refresh);
    paper.addEventListener("focusout", refresh);
    refresh();
    return () => {
      disposed = true;
      canvas.removeEventListener("webglcontextlost", lost);
      canvas.removeEventListener("webglcontextrestored", restored);
      lamp?.dispose();
      resize.disconnect();
      changes.disconnect();
      cancelAnimationFrame(frame);
      window.removeEventListener("type-light-change", refresh);
      document.removeEventListener("selectionchange", refresh);
      paper.removeEventListener("keydown", keydown);
      paper.removeEventListener("compositionend", compose);
      paper.removeEventListener("focusin", refresh);
      paper.removeEventListener("focusout", refresh);
      void sound?.close();
    };
  }, [editor]);
  return (
    <div ref={root} className="type-carriage" aria-hidden="true" hidden>
      <canvas className="lamp-surface" />
      <div className="type-light">
        <div className="type-beam" />
      </div>
      <div className="type-rail">
        <div className="type-head">
          <span className="head-face" />
          <i />
          <b />
          <i />
        </div>
      </div>
    </div>
  );
}
