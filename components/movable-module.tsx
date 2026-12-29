import { createContext, useContext, useLayoutEffect, useRef, useState, type HTMLAttributes } from 'react';
import { Rnd } from 'react-rnd';
import { Grip, Minus, Plus, RotateCcw } from 'lucide-react';

type Layout = { x: number; y: number; width?: number; zoom: number };
type Layouts = Record<string, Layout>;
const initial: Layout = { x: 0, y: 0, zoom: 1 };
type LayoutContext = { layouts: Layouts; save: (id: string, layout: Layout) => void; reset: () => void; enabled: boolean; active: string; activate: (id: string) => void };
export const ModuleLayouts = createContext<LayoutContext | null>(null);
export const ModuleScale = createContext(1);

export function useModuleLayouts(scope: string, enabled: boolean) {
  const key = `gsai-module-layout-v1:${scope}`;
  const [layouts, setLayouts] = useState<Layouts>(() => {
    try {
      const parsed: unknown = JSON.parse(localStorage.getItem(key) ?? '{}');
      if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return {};
      return Object.fromEntries(Object.entries(parsed).filter(([, v]) => v &&
        Number.isFinite(v.x) && Math.abs(v.x) <= 20000 && Number.isFinite(v.y) && Math.abs(v.y) <= 20000 &&
        Number.isFinite(v.zoom) && v.zoom >= .5 && v.zoom <= 2 &&
        (v.width === undefined || (Number.isFinite(v.width) && v.width >= 220 && v.width <= 3000))));
    } catch { return {}; }
  });
  const [storageError, setStorageError] = useState(false);
  const [active, activate] = useState('');
  const persist = (value: Layouts) => {
    try { localStorage.setItem(key, JSON.stringify(value)); setStorageError(false); }
    catch { setStorageError(true); }
  };
  return { layouts, enabled, storageError, active, activate,
    save: (id: string, layout: Layout) => {
      const next = { ...layouts, [id]: layout };
      setLayouts(next); persist(next);
    },
    reset: () => { setLayouts({}); activate(''); persist({}); },
  };
}

type Props = HTMLAttributes<HTMLElement> & { layoutId: string; moduleTitle: string; as?: 'section' | 'article' };
export function MovableModule({ layoutId, moduleTitle, as: Tag = 'section', children, ...props }: Props) {
  const context = useContext(ModuleLayouts);
  const scale = useContext(ModuleScale);
  const element = useRef<HTMLDivElement>(null);
  const content = useRef<HTMLDivElement>(null);
  const [height, setHeight] = useState<number>();
  const [frameHeight, setFrameHeight] = useState(100);
  const [raised, setRaised] = useState(false);
  const layout = context?.layouts[layoutId] ?? initial;
  useLayoutEffect(() => {
    if (!content.current) return;
    const update = () => setHeight(content.current!.offsetHeight * layout.zoom);
    update();
    const observer = new ResizeObserver(update);
    observer.observe(content.current);
    const frameObserver = new ResizeObserver(() => setFrameHeight(element.current?.offsetHeight ?? 100));
    if (element.current) frameObserver.observe(element.current);
    return () => { observer.disconnect(); frameObserver.disconnect(); };
  }, [layout.zoom]);
  if (!context) return <Tag {...props}>{children}</Tag>;
  const save = (change: Partial<Layout>) => context.save(layoutId, { ...layout, ...change });
  return (
    <div className="module-slot" style={{ position: 'relative', height: frameHeight, width: '100%' }}>
    <Rnd size={{ width: layout.width ?? '100%', height: 'auto' }} position={{ x: layout.x, y: layout.y }}
      scale={scale} minWidth={220} maxWidth={3000}
      disableDragging={!context.enabled}
      enableResizing={context.enabled ? { right: true, bottomRight: false } : false}
      resizeHandleClasses={{ right: 'module-resize-right' }}
      cancel="input,textarea,select,[contenteditable=true],[role=slider],[role=combobox],.module-controls,.gantt-explorer,[data-canvas-ignore]"
      style={{ position: 'absolute', zIndex: raised || context.active === layoutId ? 3 : 1 }}
      className="movable-module" data-module-id={layoutId}
      onDragStart={(event) => {
        const node = event.target;
        if (!(node instanceof Element) || node.closest('.movable-module') !== element.current?.parentElement) return false;
        setRaised(true);
      }}
      onDragStop={(_, data) => { setRaised(false); save({ x: Math.max(-20000, Math.min(20000, data.x)), y: Math.max(-20000, Math.min(20000, data.y)) }); }}
      onResizeStart={() => setRaised(true)}
      onResizeStop={(_, __, node, ___, position) => { setRaised(false); save({ width: node.offsetWidth, ...position }); }}>
      <div ref={element} className="module-frame" onPointerDownCapture={(event) => {
        if (event.target instanceof Element && event.target.closest('.movable-module') === element.current?.parentElement) context.activate(layoutId);
      }}>
        <div className="module-handle">
          <button type="button" className="module-grip" aria-label={`移动${moduleTitle}`} title="拖动模块；聚焦后按方向键移动"
            onKeyDown={(event) => {
              if (!context.enabled || !['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(event.key)) return;
              event.preventDefault(); event.stopPropagation();
              const step = event.shiftKey ? 50 : 10;
              save({ x: layout.x + (event.key === 'ArrowRight' ? step : event.key === 'ArrowLeft' ? -step : 0), y: layout.y + (event.key === 'ArrowDown' ? step : event.key === 'ArrowUp' ? -step : 0) });
            }}><Grip size={15} aria-hidden="true" /><span>{moduleTitle}</span></button>
          <div className="module-controls">
            <button type="button" aria-label={`缩小${moduleTitle}`} disabled={layout.zoom <= .5} onClick={() => save({ zoom: Math.max(.5, +(layout.zoom - .1).toFixed(1)) })}><Minus size={14} /></button>
            <output aria-label={`${moduleTitle}独立缩放比例`}>{Math.round(layout.zoom * 100)}%</output>
            <button type="button" aria-label={`放大${moduleTitle}`} disabled={layout.zoom >= 2} onClick={() => save({ zoom: Math.min(2, +(layout.zoom + .1).toFixed(1)) })}><Plus size={14} /></button>
            <button type="button" aria-label={`还原${moduleTitle}`} onClick={() => context.save(layoutId, initial)}><RotateCcw size={14} /></button>
          </div>
        </div>
        <div style={{ height, position: 'relative' }}>
          <div ref={content} style={{ width: `${100 / layout.zoom}%`, transform: `scale(${layout.zoom})`, transformOrigin: 'top left' }}>
            <ModuleScale.Provider value={scale * layout.zoom}><Tag {...props}>{children}</Tag></ModuleScale.Provider>
          </div>
        </div>
      </div>
    </Rnd>
    </div>
  );
}
