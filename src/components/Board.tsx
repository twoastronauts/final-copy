import React, { useRef, useState } from "react";
import { Plus, Image, Link2, Trash2, Unlink } from "lucide-react";
import type { Beat, ScreenplayDocument } from "../core/types";
import { uid } from "../core/model";
import { BeatFields } from "./BeatFields";
import { beatType, beginDrag, dragItem, allowBeatDrop } from "./beat-goals";
const colors = [
  "#e8d49a",
  "#b8d4d0",
  "#c8bce0",
  "#e5b5b0",
  "#b9c9e2",
  "#d0d6bc",
];
export function Board({
  fitWidth,
  document: source,
  onChange,
}: {
  fitWidth?:number;
  document: ScreenplayDocument;
  onChange: (recipe: (d: ScreenplayDocument) => void) => void;
}) {
  const doc={...source,beats:source.beats.filter(b=>!b.indexCard)};
  const [selected, setSelected] = useState(""),
    [fresh, setFresh] = useState(""),
    [linking, setLinking] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const [zoom, setZoom] = useState(100),
    [snap, setSnap] = useState(true);
  const scale = zoom / 100 * (fitWidth ? Math.min(1,Math.max(.12,(fitWidth-22)/800)):1);
  const grid = (x: number) =>
    Math.max(0, Math.round(x / (snap ? 20 : 1)) * (snap ? 20 : 1));
  const scroll = useRef<HTMLDivElement>(null);
  const [extent,setExtent]=useState({width:2400,height:1800});
  function extend(){const el=scroll.current;if(!el)return;setExtent(old=>({width:Math.max(old.width,(el.scrollLeft+el.clientWidth)/scale+600),height:Math.max(old.height,(el.scrollTop+el.clientHeight)/scale+600)}));}
  function dragOver(e:React.DragEvent){allowBeatDrop(e);const el=scroll.current;if(!el)return;const r=el.getBoundingClientRect();el.scrollLeft+=e.clientX>r.right-60?35:e.clientX<r.left+60?-35:0;el.scrollTop+=e.clientY>r.bottom-60?35:e.clientY<r.top+60?-35:0;extend();}

  function add(
    x = (scroll.current?.scrollLeft || 0) / scale + 40,
    y = (scroll.current?.scrollTop || 0) / scale + 40,
  ) {
    const beat: Beat = {
      id: uid(),
      title: "",
      body: "",
      x: grid(x),
      y: grid(y),
      width: 240,
      color: ["#d6a1a1","#c9bc91","#a0c19d","#98bbc8","#b2a0cb"][doc.beats.length%5],
    };
    while (doc.beats.some((b) => b.x === beat.x && b.y === beat.y)) {
      beat.x += 20;
      beat.y += 20;
    }
    onChange((d) => d.beats.push(beat));
    setSelected(beat.id);
    setFresh(beat.id);
  }
  function remove() {
    if (!selected) return;
    onChange((d) => {
      d.beats = d.beats.filter((b) => b.id !== selected);
      d.edges = d.edges.filter((e) => e.from !== selected && e.to !== selected);
    });
    setSelected("");
    setLinking(false);
  }
  const select = (id: string) => {
    if (linking && selected && selected !== id) {
      onChange((d) => d.edges.push({ id: uid(), from: selected, to: id }));
      setLinking(false);
    }
    setSelected(id);
  };
  return (
    <div
      className="board-view"
      tabIndex={0}
      onKeyDown={(e) => {
        if (
          (e.target as HTMLElement).closest(
            "textarea,input,select,audio,button",
          )
        )
          return;
        if (e.ctrlKey && e.key === "Enter") {
          e.preventDefault();
          add();
        }
        if (e.key === "Delete") remove();
        if (e.key === "Escape") {
          setSelected("");
          setLinking(false);
        }
        if (selected && e.key.startsWith("Arrow")) {
          e.preventDefault();
          const step = e.shiftKey ? 1 : 20;
          onChange((d) => {
            const b = d.beats.find((b) => b.id === selected);
            if (b) {
              b.x = Math.max(
                0,
                b.x +
                  step * Number(e.key === "ArrowRight") -
                  step * Number(e.key === "ArrowLeft"),
              );
              b.y = Math.max(
                0,
                b.y +
                  step * Number(e.key === "ArrowDown") -
                  step * Number(e.key === "ArrowUp"),
              );
            }
          });
        }
      }}
    >
      <div className="board-toolbar">
        <span>
          <strong>Beat Board</strong>
          <small>
            {doc.beats.length} beats · Double-click the grid to add a beat
          </small>
        </span>
        <button onClick={() => add()}>
          <Plus size={16} />
          New beat
        </button>
        <button onClick={() => input.current?.click()}>
          <Image size={16} />
          Image
        </button>
        <button
          className={linking ? "active" : ""}
          disabled={!selected}
          onClick={() => setLinking(!linking)}
        >
          <Link2 size={16} />
          {linking ? "Choose destination" : "Connect"}
        </button>
        <button
          disabled={!selected}
          onClick={() =>
            onChange((d) => {
              d.edges = d.edges.filter(
                (e) => e.from !== selected && e.to !== selected,
              );
            })
          }
        >
          <Unlink size={16} />
          Unlink
        </button>
        <button disabled={!selected} aria-label="Delete beat" onClick={remove}>
          <Trash2 size={16} />
        </button>
        <button
          aria-pressed={snap}
          className={snap ? "active" : ""}
          onClick={() => setSnap(!snap)}
        >
          Snap to grid
        </button>
        <input
          type="color"
          title="Selected beat color"
          aria-label="Selected beat color"
          disabled={!selected}
          value={doc.beats.find((b) => b.id === selected)?.color || "#ffffff"}
          onChange={(e) => {
            const color = e.target.value;
            onChange((d) => {
              const beat = d.beats.find((b) => b.id === selected);
              if (beat) beat.color = color;
            });
          }}
        />
        <input
          aria-label="Board zoom"
          type="range"
          min="35"
          max="175"
          step="5"
          value={zoom}
          onChange={(e) => setZoom(Number(e.target.value))}
        />
        <output>{Math.round(scale*100)}%</output>
      </div>
      <div className="board-scroll" ref={scroll} onScroll={extend} onDragOver={dragOver}>
        <div
          className="beat-canvas"
          tabIndex={-1}
          onClick={(e) => {
            if (e.target === e.currentTarget) {
              setSelected("");
              setLinking(false);
            }
          }}
          onDoubleClick={(e) => {
            if (e.target !== e.currentTarget) return;
            const rect = e.currentTarget.getBoundingClientRect();
            add(
              (e.clientX - rect.left) / scale,
              (e.clientY - rect.top) / scale,
            );
          }}
          style={{
            zoom: scale,
            minWidth: Math.max(
              extent.width,
              ...doc.beats.map((b) => b.x + b.width + 500),
            ),
            minHeight: Math.max(extent.height, ...doc.beats.map((b) => b.y + (b.height||160) + 600)),
          }}
          onDragOver={(e) => allowBeatDrop(e)}
          onDrop={(e) => {
            const item = dragItem(e.dataTransfer, beatType, doc.id);
            if (!item) return;
            e.preventDefault();
            const box = e.currentTarget.getBoundingClientRect();
            onChange((d) => {
              const beat = d.beats.find((b) => b.id === item.id);
              if (beat) {
                beat.x = grid((e.clientX - box.left) / scale - (item.x || 0));
                beat.y = grid((e.clientY - box.top) / scale - (item.y || 0));
              }
            });
          }}
        >
          <svg className="flow-lines">
            <defs>
              <marker
                id="arrow"
                markerWidth="10"
                markerHeight="10"
                refX="9"
                refY="3"
                orient="auto"
              >
                <path d="M0,0 L0,6 L9,3 z" fill="#657879" />
              </marker>
            </defs>
            {doc.edges.map((edge) => {
              const a = doc.beats.find((b) => b.id === edge.from),
                b = doc.beats.find((b) => b.id === edge.to);
              return a && b ? (
                <path
                  key={edge.id}
                  d={`M ${a.x + a.width} ${a.y + 80} C ${a.x + a.width + 70} ${a.y + 80},${b.x - 70} ${b.y + 80},${b.x} ${b.y + 80}`}
                  markerEnd="url(#arrow)"
                />
              ) : null;
            })}
          </svg>
          {doc.beats.map((b) => (
            <article
              key={b.id}
              className={"beat " + (b.height?"sized ":"") + (selected === b.id ? "selected" : "")}
              style={{
                left: b.x,
                top: b.y,
                width: b.width,
                height:b.height,
                background: b.color,
              }}
              tabIndex={0}
              draggable
              onDragStart={(e) => {
                const box = e.currentTarget.getBoundingClientRect();
                beginDrag(e.dataTransfer, beatType, {
                  doc: doc.id,
                  id: b.id,
                  x: (e.clientX - box.left) / scale,
                  y: (e.clientY - box.top) / scale,
                });
                setSelected(b.id);
              }}
              onClick={(e) => {
                e.currentTarget.focus({ preventScroll: true });
                select(b.id);
              }}
              onPointerDownCapture={() => {
                if (!linking) setSelected(b.id);
              }}
              onClickCapture={(e) => {
                if (linking) {
                  e.stopPropagation();
                  select(b.id);
                }
              }}
            >
              <div
                className="beat-grip"
                title="Drag beat to move or place on the outline"
              >
                •••
              </div>
              <BeatFields
                beat={b}
                doc={doc}
                fresh={fresh === b.id}
                patch={(changes) =>
                  onChange((d) => {
                    const target = d.beats.find((item) => item.id === b.id);
                    if (target) Object.assign(target, changes);
                  })
                }
              />
              <div
                className="beat-resize"
                title="Drag to resize"
                onPointerDown={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  const card=e.currentTarget.parentElement!,startX=e.clientX,startY=e.clientY,startHeight=card.offsetHeight;
                  const move=(ev:PointerEvent)=>{
                    const width=Math.max(100,b.width+(ev.clientX-startX)/scale),height=Math.max(100,startHeight+(ev.clientY-startY)/scale);
                    card.style.width=width+'px';card.style.height=height+'px';card.classList.add('sized');
                    setExtent(old=>({width:Math.max(old.width,b.x+width+600),height:Math.max(old.height,b.y+height+600)}));
                  };
                  const finish=()=>{
                    window.removeEventListener('pointermove',move);window.removeEventListener('pointerup',finish);window.removeEventListener('pointercancel',finish);
                    onChange(d=>{const beat=d.beats.find(v=>v.id===b.id);if(beat){beat.width=card.offsetWidth;beat.height=card.offsetHeight;}});
                  };
                  window.addEventListener("pointermove", move);
                  window.addEventListener("pointerup", finish);
                  window.addEventListener("pointercancel", finish);
                }}
              />
            </article>
          ))}
          {!doc.beats.length && (
            <div className="board-empty">
              <h2>Make room for an idea.</h2>
              <p>
                Arrange beats, connect moments, and find the shape of your
                story.
              </p>
              <button className="primary" onClick={() => add()}>
                <Plus size={16} />
                Create your first beat
              </button>
            </div>
          )}
        </div>
      </div>
      <input
        ref={input}
        type="file"
        hidden
        accept="image/png,image/jpeg,image/gif,image/webp"
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (!file) return;
          if (file.size > 5 * 1024 * 1024) {
            alert("Choose an image smaller than 5 MB.");
            return;
          }
          const reader = new FileReader();
          reader.onload = () =>
            onChange((d) =>
              d.beats.push({
                id: uid(),
                title: file.name,
                body: "",
                image: String(reader.result),
                x: 60,
                y: 60,
                width: 260,
                color: colors[1],
              }),
            );
          reader.readAsDataURL(file);
          e.target.value = "";
        }}
      />
    </div>
  );
}
