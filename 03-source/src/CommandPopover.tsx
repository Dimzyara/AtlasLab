import {useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode, type RefObject} from 'react';
import {createPortal} from 'react-dom';

type Props = {
 id: string;
 label: string;
 anchor: RefObject<HTMLButtonElement | null>;
 width: number;
 open: boolean;
 animateExit: boolean;
 onClose: () => void;
 children: ReactNode;
};

export function CommandPopover({id, label, anchor, width, open, animateExit, onClose, children}: Props) {
 const box = useRef<HTMLElement>(null);
 const [position, setPosition] = useState<CSSProperties>({visibility: 'hidden'});

 useLayoutEffect(() => {
  if (!open) return;
  const button = anchor.current;
  const panel = box.current;
  if (!button || !panel) return;
  const place = () => {
   const rect = button.getBoundingClientRect();
   const availableWidth = Math.min(width, innerWidth - 24);
   const below = innerHeight - rect.bottom - 20;
   const above = rect.top - 20;
   const openBelow = below >= 340 || below >= above;
   const left = Math.max(12, Math.min(rect.left, innerWidth - availableWidth - 12));
   const originX = Math.max(0, Math.min(availableWidth, rect.left + rect.width / 2 - left));
   setPosition({
    left,
    top: openBelow ? rect.bottom + 8 : undefined,
    bottom: openBelow ? undefined : innerHeight - rect.top + 8,
    width: availableWidth,
    maxHeight: Math.max(0, openBelow ? below : above),
    transformOrigin: `${originX}px ${openBelow ? 'top' : 'bottom'}`,
   });
  };
  place();
  const focusFrame = requestAnimationFrame(() => (panel.querySelector<HTMLElement>('[data-command-focus]') ?? panel).focus({preventScroll: true}));
  let frame = 0;
  const resize = () => {cancelAnimationFrame(frame);frame = requestAnimationFrame(place);};
  window.addEventListener('resize', resize);
  return () => {cancelAnimationFrame(focusFrame);cancelAnimationFrame(frame);window.removeEventListener('resize', resize);};
 }, [anchor, width, open]);

 useEffect(() => {
  if (!open) return;
  function dismiss(event: PointerEvent) {
   const target = event.target as Node;
   if (!anchor.current?.contains(target) && !box.current?.contains(target)) onClose();
  }
  document.addEventListener('pointerdown', dismiss, true);
  return () => document.removeEventListener('pointerdown', dismiss, true);
 }, [anchor, open, onClose]);

 const host = anchor.current?.closest('.app');
 if (!host) return null;
 return createPortal(<section ref={box} id={id} className="command-popover" role="dialog" aria-label={label}
  data-open={open} data-animate-exit={animateExit} inert={!open} tabIndex={-1} style={position} onKeyDown={event => {
   if (event.key !== 'Escape' || event.defaultPrevented) return;
   event.stopPropagation();
   anchor.current?.focus({preventScroll: true});
   onClose();
  }}>{children}</section>, host);
}
