import { useEffect, useLayoutEffect, useMemo, useRef, useState, type KeyboardEvent, type PointerEvent, type ReactNode } from 'react';
import { backgroundUrl } from '../blocks/backgrounds';
import { BlockRender } from '../blocks/BlockView';
import { GRID, SIZE_LABEL, canvasExtent } from '../blocks/layout';
import { footprintOf, getBlockDef } from '../blocks/registry';
import type { BlockHost } from '../blocks/types';
import { blocksInRect, groupMoves, normalizeRect, type Move, type Rect } from '../lib/arrange';
import type { BlockSize, PageBackground, PageBlock } from '../types';
import { CloseIcon, CopyIcon, EditIcon, TrashIcon } from './Icons';
import { SizeSwitch } from './SizeSwitch';

interface FrameProps {
  block: PageBlock;
  host: BlockHost;
  edit: boolean;
  selected: boolean;
  /** 只選了這一個：顯示它自己的工具列（多選時改用上方的選取列） */
  single: boolean;
  /** 拖曳中的預覽位置 */
  pos?: { x: number; y: number };
  dragging: boolean;
  onPress: (e: PointerEvent<HTMLDivElement>) => void;
  onFocusSelect: () => void;
  onOpen: () => void;
  onResize: (size: BlockSize) => void;
  onDuplicate: () => void;
  onDelete: () => void;
  /** 地圖模式的縮放倍率（拖曳距離要換回畫布座標） */
  scale: number;
  /** 可改寬高的積木（區域框）拖曳右下角後 */
  onReshape: (w: number, h: number) => void;
}

/**
 * 畫布上的積木外框：負責位置、選取外觀與單選時的工具列；
 * 內容一律交給積木自己的 Render，所以任何積木種類都能放上畫布。
 * 選取與拖曳（含多選、整組移動）由 Canvas 統一處理。
 */
function BlockFrame({ block: saved, host, edit, selected, single, pos, dragging, onPress, onFocusSelect, onOpen, onResize, onDuplicate, onDelete, scale, onReshape }: FrameProps) {
  const def = getBlockDef(saved.type);
  // 拖曳右下角改大小時先用預覽的寬高，放開才存
  const [shape, setShape] = useState<{ w: number; h: number } | null>(null);
  const block = shape ? { ...saved, props: { ...(saved.props as object), ...shape } } : saved;
  const fp = footprintOf(block);
  const [confirm, setConfirm] = useState(false);

  const startReshape = (e: PointerEvent<HTMLSpanElement>) => {
    const lim = def?.reshape;
    if (!lim || e.button !== 0) return;
    e.preventDefault();
    e.stopPropagation();
    const x0 = e.clientX, y0 = e.clientY, w0 = fp.w, h0 = fp.h;
    const size = (ev: { clientX: number; clientY: number }) => ({
      w: Math.min(lim.max.w, Math.max(lim.min.w, Math.round((w0 + (ev.clientX - x0) / scale) / GRID) * GRID)),
      h: Math.min(lim.max.h, Math.max(lim.min.h, Math.round((h0 + (ev.clientY - y0) / scale) / GRID) * GRID)),
    });
    let last = { w: w0, h: h0 };
    const onMove = (ev: globalThis.PointerEvent) => setShape((last = size(ev)));
    const onUp = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
      setShape(null);
      if (last.w !== w0 || last.h !== h0) onReshape(last.w, last.h);
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);
  };

  useEffect(() => { if (!selected) setConfirm(false); }, [selected]);

  const x = pos?.x ?? block.x;
  const y = pos?.y ?? block.y;
  // 檢視頁：只有有「判斷過程」的積木（燈號）點了會開啟說明；其他積木自己處理點擊
  const explainable = !!def?.Explain && (def.explainable?.(block) ?? true);
  const clickable = edit || explainable;
  const name = `${block.title || def?.label || '積木'}（${def?.label ?? '未知'}・${SIZE_LABEL[block.size]}）`;

  const key = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.target !== e.currentTarget || !clickable) return;
    if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onOpen(); }
  };

  return (
    <div
      className={`cb ${edit ? 'cb--edit' : ''} ${def?.backdrop ? 'cb--back' : ''} ${selected ? 'is-selected' : ''} ${dragging || shape ? 'is-dragging' : ''}`}
      style={{ left: x, top: y, width: fp.w, height: def?.fixedHeight ? fp.h : undefined }}
      data-id={block.id}
      data-type={block.type}
      data-size={block.size}
      tabIndex={clickable ? 0 : undefined}
      role={clickable ? 'button' : undefined}
      aria-label={clickable ? `${name}。${edit ? '按 Enter 編輯，方向鍵移動；Shift 加點可多選' : '按 Enter 查看判斷過程'}` : undefined}
      aria-pressed={edit ? selected : undefined}
      onPointerDown={edit ? onPress : undefined}
      onFocus={edit ? onFocusSelect : undefined}
      onDoubleClick={edit ? onOpen : undefined}
      onClick={edit || !explainable ? undefined : onOpen}
      onKeyDown={key}
    >
      <div className="cb__body"><BlockRender block={block} mode="canvas" host={host} /></div>

      {edit && (
        <>
          <span className="cb__size" aria-hidden="true">{SIZE_LABEL[block.size]}</span>
          {single && def?.reshape && (
            <span className="cb__grip" data-no-drag aria-hidden="true" title={`拖曳改變大小（目前 ${fp.w} × ${fp.h}）`} onPointerDown={startReshape} />
          )}
          {shape && <span className="cb__dim" aria-hidden="true">{fp.w} × {fp.h}</span>}
          {single && (
            /* 工具列和積木之間有一條透明的「橋」(::before)，滑鼠從積木移到工具列不會因為經過空隙而中斷 */
            <div className="cb__tools" data-no-drag role="toolbar" aria-label={`${name}的工具列`} onBlur={(e) => !e.currentTarget.contains(e.relatedTarget) && setConfirm(false)}>
              <span className="cb__tools-label">尺寸</span>
              <SizeSwitch compact value={block.size} onChange={onResize} />
              <span className="cb__tools-sep" aria-hidden="true" />
              <button className="btn btn--xs" onClick={onOpen} aria-label={`編輯${name}`}><EditIcon size={13} /> 編輯</button>
              <button className="icon-btn icon-btn--xs" onClick={onDuplicate} aria-label={`複製${name}`} title="複製"><CopyIcon size={14} /></button>
              <button
                className={`icon-btn icon-btn--xs ${confirm ? 'is-danger' : ''}`}
                onClick={() => (confirm ? onDelete() : setConfirm(true))}
                aria-label={confirm ? `確定刪除${name}` : `刪除${name}`}
                title={confirm ? '再按一次確定刪除' : '刪除'}
              >
                {confirm ? <span className="cb__sure">確定?</span> : <TrashIcon size={14} />}
              </button>
            </div>
          )}
        </>
      )}
    </div>
  );
}

/** 選了兩個以上積木時，畫布上方的選取列：一次改尺寸、複製、刪除 */
function SelectionBar({ blocks, onResize, onDuplicate, onDelete, onClear }: {
  blocks: PageBlock[];
  onResize: (size: BlockSize) => void;
  onDuplicate: () => void;
  onDelete: () => void;
  onClear: () => void;
}) {
  const [confirm, setConfirm] = useState(false);
  const size = blocks.every((b) => b.size === blocks[0].size) ? blocks[0].size : undefined;
  return (
    <div className="sel-bar" role="toolbar" aria-label={`已選取 ${blocks.length} 個積木`} onBlur={(e) => !e.currentTarget.contains(e.relatedTarget) && setConfirm(false)}>
        <b className="sel-bar__count">已選取 {blocks.length} 個</b>
        <span className="cb__tools-sep" aria-hidden="true" />
        <span className="cb__tools-label">尺寸</span>
        <SizeSwitch compact value={size} onChange={onResize} />
        <span className="cb__tools-sep" aria-hidden="true" />
        <button className="btn btn--xs" onClick={onDuplicate}><CopyIcon size={13} /> 複製</button>
        <button className={`btn btn--xs ${confirm ? 'btn--danger' : ''}`} onClick={() => (confirm ? onDelete() : setConfirm(true))}>
          <TrashIcon size={13} /> {confirm ? `確定刪除 ${blocks.length} 個？` : '刪除'}
        </button>
        <button className="icon-btn icon-btn--xs" onClick={onClear} aria-label="取消選取" title="取消選取（Esc）"><CloseIcon size={14} /></button>
      <span className="sel-bar__hint">拖曳任一個整組移動 · 方向鍵微調 · Ctrl／⌘+Z 復原</span>
    </div>
  );
}

interface CanvasProps {
  blocks: PageBlock[];
  /** 可改寬高的積木（區域框）拖曳右下角後 */
  onReshape?: (id: string, w: number, h: number) => void;
  edit: boolean;
  host: BlockHost;
  empty: ReactNode;
  onOpen: (id: string) => void;
  onResize: (id: string, size: BlockSize) => void;
  onDuplicate: (id: string) => void;
  onDelete: (id: string) => void;
  /** 一次移動多個積木（單一積木拖曳也走這裡） */
  onMoveMany: (moves: Move[]) => void;
  onResizeMany: (ids: string[], size: BlockSize) => void;
  /** 回傳複本的 id，複製後改選複本 */
  onDuplicateMany: (ids: string[]) => string[];
  onDeleteMany: (ids: string[]) => void;
  /** 有底圖時是地圖模式：畫布大小等於底圖，圖和積木一起縮放到畫面寬度 */
  background?: PageBackground;
}

/** 地圖模式的縮放範圍：太小看不清、太大浪費畫面 */
const MIN_SCALE = 0.3;
const MAX_SCALE = 1.6;
/** 按下後移動超過這個距離（螢幕像素）才算拖曳 */
const DRAG_THRESHOLD = 5;

const typing = (t: EventTarget | null) => {
  const el = t as HTMLElement | null;
  return !!el && (el.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(el.tagName));
};

export function Canvas({ blocks, edit, host, empty, onOpen, onResize, onDuplicate, onDelete, onMoveMany, onResizeMany, onDuplicateMany, onDeleteMany, onReshape, background }: CanvasProps) {
  const ext = canvasExtent(blocks, footprintOf);
  const [picked, setPicked] = useState<string[]>([]);
  // 已不存在的積木（刪除、復原）自動排除
  const selected = useMemo(() => picked.filter((id) => blocks.some((b) => b.id === id)), [picked, blocks]);
  const box = useRef<HTMLDivElement>(null);
  const inner = useRef<HTMLDivElement>(null);
  const [avail, setAvail] = useState(0);
  const [delta, setDelta] = useState<{ ids: string[]; dx: number; dy: number } | null>(null);
  const [marquee, setMarquee] = useState<Rect | null>(null);
  /** 這次 focus 是滑鼠按下造成的（選取已在 pointerdown 處理，focus 不要再改） */
  const fromPointer = useRef(false);

  // 地圖模式：量畫布可用寬度，算出縮放倍率（視窗、側欄、全螢幕改變時重算）
  useLayoutEffect(() => {
    const el = box.current;
    if (!background || !el) return;
    const measure = () => setAvail(el.clientWidth);
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, [background]);
  const stage = background && { w: Math.max(background.width, ext.w), h: Math.max(background.height, ext.h) };
  const scale = stage && avail ? Math.min(MAX_SCALE, Math.max(MIN_SCALE, (avail - 2) / stage.w)) : 1;

  // 視窗事件處理器要讀到最新的積木、選取與倍率
  const live = useRef({ blocks, selected, scale, onMoveMany });
  live.current = { blocks, selected, scale, onMoveMany };

  // 離開編輯模式時清掉選取
  useEffect(() => { if (!edit) setPicked([]); }, [edit]);

  // 鍵盤：Esc 取消選取、Ctrl／⌘+A 全選、方向鍵整組移動（輸入框與對話框裡不攔截）
  useEffect(() => {
    if (!edit) return;
    const onKey = (e: globalThis.KeyboardEvent) => {
      if (typing(e.target) || document.querySelector('[role="dialog"]')) return;
      const { blocks: bs, selected: sel, onMoveMany: move } = live.current;
      if (e.key === 'Escape' && sel.length) { setPicked([]); return; }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'a') {
        e.preventDefault();
        setPicked(bs.map((b) => b.id));
        return;
      }
      const step = e.shiftKey ? GRID * 5 : GRID;
      const d = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] }[e.key];
      if (d && sel.length) {
        e.preventDefault();
        move(groupMoves(bs, sel, d[0], d[1]));
      }
    };
    // 點到畫布、選取列、對話框以外的地方：取消選取
    const away = (e: globalThis.PointerEvent) => {
      if (!(e.target as HTMLElement).closest('.canvas, .canvas-toolbar, .modal-back')) setPicked([]);
    };
    document.addEventListener('keydown', onKey);
    document.addEventListener('pointerdown', away);
    return () => {
      document.removeEventListener('keydown', onKey);
      document.removeEventListener('pointerdown', away);
    };
  }, [edit]);

  /** 按下積木：決定選取（Shift／Ctrl／⌘ 加減選），再開始拖曳整組 */
  const press = (e: PointerEvent<HTMLDivElement>, id: string) => {
    if (e.button !== 0 || (e.target as HTMLElement).closest('[data-no-drag]')) return;
    fromPointer.current = true;
    window.setTimeout(() => { fromPointer.current = false; }, 0);
    const additive = e.shiftKey || e.ctrlKey || e.metaKey;
    let ids = selected;
    if (additive) {
      if (selected.includes(id)) { setPicked(selected.filter((x) => x !== id)); return; }
      ids = [...selected, id];
    } else if (!selected.includes(id)) {
      ids = [id];
    }
    setPicked(ids);

    const x0 = e.clientX, y0 = e.clientY;
    let moved = false, dx = 0, dy = 0;
    const onMove = (ev: globalThis.PointerEvent) => {
      const s = live.current.scale;
      if (!moved && Math.abs(ev.clientX - x0) + Math.abs(ev.clientY - y0) < DRAG_THRESHOLD) return;
      moved = true;
      dx = (ev.clientX - x0) / s;
      dy = (ev.clientY - y0) / s;
      setDelta({ ids, dx, dy });
    };
    const onUp = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
      setDelta(null);
      if (moved) live.current.onMoveMany(groupMoves(live.current.blocks, ids, dx, dy));
      // 沒拖曳、點的是多選中的一個：只留下這一個（和常見繪圖軟體一樣）
      else if (!additive && ids.length > 1) setPicked([id]);
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);
  };

  /** 在畫布空白處拖出方框：框到（碰到）的積木都選取；Shift／Ctrl／⌘ 則加進目前的選取 */
  const startMarquee = (e: PointerEvent<HTMLDivElement>) => {
    if (!edit || e.button !== 0 || (e.target as HTMLElement).closest('.cb, button, a, input, textarea, select') || !inner.current) return;
    e.preventDefault();
    const base = e.shiftKey || e.ctrlKey || e.metaKey ? selected : [];
    const r0 = inner.current.getBoundingClientRect();
    const s = live.current.scale;
    const at = (ev: { clientX: number; clientY: number }) => ({ x: (ev.clientX - r0.left) / s, y: (ev.clientY - r0.top) / s });
    const p0 = at(e);
    const x0 = e.clientX, y0 = e.clientY;
    let moved = false;
    const onMove = (ev: globalThis.PointerEvent) => {
      if (!moved && Math.abs(ev.clientX - x0) + Math.abs(ev.clientY - y0) < DRAG_THRESHOLD) return;
      moved = true;
      const p = at(ev);
      const rect = normalizeRect({ x: p0.x, y: p0.y, w: p.x - p0.x, h: p.y - p0.y });
      setMarquee(rect);
      const hit = blocksInRect(live.current.blocks, rect, footprintOf, (b) => !!getBlockDef(b.type)?.backdrop);
      setPicked([...base, ...hit.filter((id) => !base.includes(id))]);
    };
    const onUp = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
      setMarquee(null);
      if (!moved && !base.length) setPicked([]);
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);
  };

  const preview = useMemo(() => (delta ? new Map(groupMoves(blocks, delta.ids, delta.dx, delta.dy).map((m) => [m.id, m])) : null), [delta, blocks]);
  const multi = edit && selected.length > 1;

  // 背景積木（區域框）先畫，其他積木疊在上面
  const ordered = useMemo(() => [...blocks.filter((b) => getBlockDef(b.type)?.backdrop), ...blocks.filter((b) => !getBlockDef(b.type)?.backdrop)], [blocks]);
  const frames = ordered.map((b) => (
    <BlockFrame
      key={b.id}
      block={b}
      host={host}
      edit={edit}
      selected={edit && selected.includes(b.id)}
      single={edit && selected.length === 1 && selected[0] === b.id}
      pos={preview?.get(b.id)}
      dragging={!!preview?.has(b.id)}
      onPress={(e) => press(e, b.id)}
      onFocusSelect={() => !fromPointer.current && !selected.includes(b.id) && setPicked([b.id])}
      onOpen={() => onOpen(b.id)}
      onResize={(s) => onResize(b.id, s)}
      onDuplicate={() => onDuplicate(b.id)}
      onDelete={() => { setPicked([]); onDelete(b.id); }}
      scale={scale}
      onReshape={(w, h) => onReshape?.(b.id, w, h)}
    />
  ));
  const overlay = marquee && <div className="marquee" style={{ left: marquee.x, top: marquee.y, width: marquee.w, height: marquee.h }} aria-hidden="true" />;
  // 編輯模式在畫布上方固定一列：沒多選時顯示操作提示，多選時換成選取列（高度不變，畫布不會跳動）
  const toolbar = edit && (
    <div className="canvas-toolbar">
      {multi ? (
        <SelectionBar
          blocks={blocks.filter((b) => selected.includes(b.id))}
          onResize={(s) => onResizeMany(selected, s)}
          onDuplicate={() => setPicked(onDuplicateMany(selected))}
          onDelete={() => { onDeleteMany(selected); setPicked([]); }}
          onClear={() => setPicked([])}
        />
      ) : (
        <span className="canvas-toolbar__hint">
          點一下選取 · <b>Shift</b> 加點或在空白處<b>框選</b>可多選，拖曳任一個整組移動 · 方向鍵微調 · <b>Ctrl／⌘+A</b> 全選 · <b>Ctrl／⌘+Z</b> 復原
        </span>
      )}
    </div>
  );
  const cls = `${edit ? 'canvas--edit' : ''} ${multi ? 'has-multi' : ''} ${delta || marquee ? 'is-busy' : ''}`;

  if (stage && background) {
    return (
      <>
        {toolbar}
        <div ref={box} className={`canvas canvas--map ${cls}`} aria-label={edit ? '地圖畫布（編輯中）' : '地圖畫布'} onPointerDown={startMarquee}>
          <div className="canvas__fit" style={{ width: stage.w * scale, height: stage.h * scale }}>
            <div ref={inner} className="canvas__inner canvas__inner--map" style={{ width: stage.w, height: stage.h, transform: `scale(${scale})` }}>
              <img
                className="canvas__bg" src={backgroundUrl(background.src)} alt={background.name ?? '底圖'}
                width={background.width} height={background.height} draggable={false}
                style={{ opacity: background.opacity ?? 1 }}
              />
              {frames}
              {overlay}
            </div>
          </div>
        </div>
      </>
    );
  }

  return (
    <>
      {toolbar}
      <div className={`canvas ${cls}`} aria-label={edit ? '畫布（編輯中）' : '畫布'} onPointerDown={startMarquee}>
        <div
          ref={inner}
          className="canvas__inner"
          style={edit || blocks.length === 0
            ? { minWidth: ext.w + 120, minHeight: Math.max(ext.h + 160, 440) }
            : { minWidth: ext.w + 24, minHeight: ext.h + 24 }}
        >
          {frames}
          {overlay}
          {blocks.length === 0 && <div className="canvas__empty">{empty}</div>}
        </div>
      </div>
    </>
  );
}
