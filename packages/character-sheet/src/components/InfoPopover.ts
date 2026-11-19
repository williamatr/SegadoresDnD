import React, { useState, useEffect, useLayoutEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { X, Zap, Sun, Moon } from 'lucide-react';

export interface InfoPopoverProps {
  title: string;
  description?: string | null;
  actionType?: string | null;
  cost?: string | null;
  recharge?: string | null;
  badge?: string | null;
  triggerLabel?: string;
  className?: string;
  triggerClassName?: string;
  initialOpen?: boolean;
  isOpen?: boolean;
  onOpenChange?: (open: boolean) => void;
}

export function InfoPopover({
  title,
  description,
  actionType,
  cost,
  recharge,
  badge,
  triggerLabel,
  className = '',
  triggerClassName = '',
  initialOpen = false,
  isOpen: controlledOpen,
  onOpenChange
}: InfoPopoverProps) {
  // Requisito: Si no hay descripción, NO renderizar el ⓘ
  if (!description || description.trim() === '') {
    return null;
  }

  const [uncontrolledOpen, setUncontrolledOpen] = useState(initialOpen);
  const isControlled = controlledOpen !== undefined;
  const isOpen = isControlled ? controlledOpen : uncontrolledOpen;

  const triggerRef = useRef<HTMLButtonElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const closeBtnRef = useRef<HTMLButtonElement>(null);
  const layerRef = useRef<HTMLDivElement>(null);
  const desktopRef = useRef<HTMLDivElement>(null);
  const [sheetBox, setSheetBox] = useState<{ left: number; width: number; bottom: number; maxHeight: number } | null>(null);
  const [desktopPos, setDesktopPos] = useState<{ top: number; left: number; width: number; maxHeight: number } | null>(null);

  const changeOpen = (nextOpen: boolean) => {
    if (!isControlled) {
      setUncontrolledOpen(nextOpen);
    }
    onOpenChange?.(nextOpen);
    if (!nextOpen) {
      triggerRef.current?.focus();
    }
  };

  useEffect(() => {
    if (!isOpen) return;

    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        e.stopPropagation();
        changeOpen(false);
      }
    }

    function handlePointerDown(e: MouseEvent | TouchEvent) {
      const target = e.target as Node | null;
      const insideTrigger = containerRef.current?.contains(target);
      const insideLayer = layerRef.current?.contains(target);
      if (!insideTrigger && !insideLayer) {
        changeOpen(false);
      }
    }

    if (typeof document !== 'undefined') {
      document.addEventListener('keydown', handleKeyDown);
      document.addEventListener('mousedown', handlePointerDown);
      document.addEventListener('touchstart', handlePointerDown);
    }

    // Foco gestionado: al abrir, mover el foco al botón de cerrar
    const timer = setTimeout(() => {
      closeBtnRef.current?.focus();
    }, 10);

    return () => {
      clearTimeout(timer);
      if (typeof document !== 'undefined') {
        document.removeEventListener('keydown', handleKeyDown);
        document.removeEventListener('mousedown', handlePointerDown);
        document.removeEventListener('touchstart', handlePointerDown);
      }
    };
  }, [isOpen]);

  // Posicionamiento del popover de escritorio: coordenadas de viewport (position: fixed)
  // renderizado en un portal en document.body, de modo que ningún contenedor con
  // overflow/transform lo recorte. Se ajusta al viewport y se invierte hacia arriba
  // si no hay espacio debajo.
  useLayoutEffect(() => {
    if (!isOpen || typeof window === 'undefined') return;

    function reposition() {
      // Bottom-sheet móvil: se ajusta al viewport VISUAL real (ancho/alto visibles),
      // no al viewport de layout, que puede ser más ancho si la página desborda.
      const vv = window.visualViewport;
      const vpW = vv ? vv.width : window.innerWidth;
      const vpH = vv ? vv.height : window.innerHeight;
      const vpLeft = vv ? vv.offsetLeft : 0;
      const vpTop = vv ? vv.offsetTop : 0;
      setSheetBox({
        left: vpLeft,
        width: vpW,
        bottom: Math.max(0, window.innerHeight - (vpTop + vpH)),
        maxHeight: Math.floor(vpH * 0.6)
      });

      const trigger = triggerRef.current;
      if (!trigger) return;
      const MARGIN = 8;
      const GAP = 8;
      const rect = trigger.getBoundingClientRect();
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      const width = Math.min(320, vw - MARGIN * 2);
      let left = rect.right - width;
      left = Math.max(MARGIN, Math.min(left, vw - width - MARGIN));

      const popHeight = desktopRef.current?.offsetHeight ?? 240;
      const spaceBelow = vh - rect.bottom - GAP - MARGIN;
      const spaceAbove = rect.top - GAP - MARGIN;
      const placeAbove = popHeight > spaceBelow && spaceAbove > spaceBelow;
      const available = Math.max(120, placeAbove ? spaceAbove : spaceBelow);
      const height = Math.min(popHeight, available);
      const top = placeAbove ? rect.top - GAP - height : rect.bottom + GAP;
      setDesktopPos({ top, left, width, maxHeight: available });
    }

    reposition();
    window.addEventListener('resize', reposition);
    window.addEventListener('scroll', reposition, true);
    window.visualViewport?.addEventListener('resize', reposition);
    window.visualViewport?.addEventListener('scroll', reposition);
    return () => {
      window.removeEventListener('resize', reposition);
      window.removeEventListener('scroll', reposition, true);
      window.visualViewport?.removeEventListener('resize', reposition);
      window.visualViewport?.removeEventListener('scroll', reposition);
    };
  }, [isOpen]);

  const handleClose = () => {
    changeOpen(false);
  };

  const handleToggle = () => {
    changeOpen(!isOpen);
  };

  const isShortRest = recharge?.toLowerCase().includes('corto');
  const isLongRest = recharge?.toLowerCase().includes('largo');

  // Trigger button
  const triggerBtn = React.createElement(
    'button',
    {
      ref: triggerRef,
      type: 'button',
      onClick: handleToggle,
      'aria-label': triggerLabel || `Ver descripción de ${title}`,
      'aria-expanded': isOpen,
      'aria-haspopup': 'dialog',
      title: triggerLabel || `Ver descripción de ${title}`,
      className: `inline-flex items-center justify-center w-5 h-5 rounded-full text-xs font-serif font-bold transition cursor-pointer select-none border ${
        isOpen
          ? 'bg-dnd-gold text-white border-dnd-gold shadow-xs'
          : 'text-dnd-ink-muted hover:text-dnd-crimson hover:bg-dnd-gold/20 border-transparent hover:border-dnd-gold/40'
      } focus:outline-none focus:ring-2 focus:ring-dnd-gold ${triggerClassName}`
    },
    React.createElement('span', { 'aria-hidden': 'true' }, 'ⓘ')
  );

  if (!isOpen) {
    return React.createElement(
      'div',
      {
        ref: containerRef,
        className: `relative inline-flex items-center ${className}`
      },
      triggerBtn
    );
  }

  // --- Subcomponentes compartidos de contenido ---
  const renderBadges = (isDesktop: boolean) => {
    if (!actionType && !cost && !recharge) return null;

    const badgeElements = [];

    if (actionType) {
      badgeElements.push(
        React.createElement(
          'span',
          {
            key: 'actionType',
            className: isDesktop
              ? 'inline-flex items-center gap-1 px-1.5 py-0.5 rounded-xs bg-dnd-crimson/10 border border-dnd-crimson/30 text-dnd-crimson'
              : 'inline-flex items-center gap-1 px-2 py-0.5 rounded-xs bg-dnd-crimson/10 border border-dnd-crimson/30 text-dnd-crimson'
          },
          React.createElement(Zap, { className: isDesktop ? 'w-2.5 h-2.5 text-dnd-gold' : 'w-3 h-3 text-dnd-gold' }),
          actionType
        )
      );
    }

    if (cost) {
      badgeElements.push(
        React.createElement(
          'span',
          {
            key: 'cost',
            className: isDesktop
              ? 'inline-flex items-center gap-1 px-1.5 py-0.5 rounded-xs bg-dnd-gold/15 border border-dnd-gold/50 text-dnd-gold'
              : 'inline-flex items-center gap-1 px-2 py-0.5 rounded-xs bg-dnd-gold/15 border border-dnd-gold/50 text-dnd-gold'
          },
          `Coste: ${cost}`
        )
      );
    }

    if (recharge) {
      badgeElements.push(
        React.createElement(
          'span',
          {
            key: 'recharge',
            className: isDesktop
              ? 'inline-flex items-center gap-1 px-1.5 py-0.5 rounded-xs bg-dnd-parchment-contrast border border-dnd-border-antique text-dnd-ink'
              : 'inline-flex items-center gap-1 px-2 py-0.5 rounded-xs bg-dnd-parchment-contrast border border-dnd-border-antique text-dnd-ink'
          },
          isShortRest
            ? React.createElement(Sun, { className: isDesktop ? 'w-2.5 h-2.5 text-dnd-gold' : 'w-3 h-3 text-dnd-gold' })
            : isLongRest
              ? React.createElement(Moon, { className: isDesktop ? 'w-2.5 h-2.5 text-dnd-crimson' : 'w-3 h-3 text-dnd-crimson' })
              : '⏳ ',
          recharge
        )
      );
    }

    return React.createElement(
      'div',
      {
        className: isDesktop
          ? 'flex flex-wrap items-center gap-1.5 text-[9px] font-dnd-title font-bold uppercase'
          : 'flex flex-wrap items-center gap-1.5 text-[10px] font-dnd-title font-bold uppercase'
      },
      badgeElements
    );
  };

  // Mobile Backdrop
  const mobileBackdrop = React.createElement('div', {
    key: 'mobile-backdrop',
    className: 'fixed inset-0 z-40 bg-black/60 backdrop-blur-2xs sm:hidden animate-in fade-in',
    'aria-hidden': 'true',
    onClick: handleClose
  });

  // Mobile Bottom Sheet
  const mobileSheet = React.createElement(
    'div',
    {
      key: 'mobile-sheet',
      role: 'dialog',
      'aria-modal': 'true',
      'aria-label': `Detalle de ${title}`,
      style: sheetBox
        ? { left: sheetBox.left, width: sheetBox.width, bottom: sheetBox.bottom, maxHeight: sheetBox.maxHeight }
        : { left: 0, right: 0, bottom: 0, maxHeight: '60vh' },
      className:
        'fixed z-50 sm:hidden box-border max-w-full bg-dnd-parchment border-t-2 border-dnd-gold rounded-t-lg px-4 pt-3 pb-4 shadow-2xl space-y-2 font-dnd-body text-dnd-ink overflow-x-hidden overflow-y-auto overscroll-contain break-words resize-none animate-in slide-in-from-bottom'
    },
    // Header
    React.createElement(
      'div',
      { className: 'flex items-start justify-between gap-2 border-b border-dnd-border-antique pb-2' },
      React.createElement(
        'div',
        { className: 'min-w-0 pr-2' },
        React.createElement(
          'h4',
          { className: 'font-dnd-title font-bold text-sm text-dnd-crimson uppercase tracking-wide leading-tight break-words' },
          title
        ),
        badge
          ? React.createElement(
              'span',
              { className: 'inline-block mt-1 px-1.5 py-0.5 rounded-xs bg-dnd-parchment-contrast border border-dnd-border-antique text-[9px] font-dnd-title font-bold text-dnd-ink-muted uppercase' },
              badge
            )
          : null
      ),
      React.createElement(
        'button',
        {
          ref: closeBtnRef,
          type: 'button',
          onClick: handleClose,
          'aria-label': 'Cerrar descripción',
          className: 'p-1 rounded text-dnd-ink-muted hover:text-dnd-crimson hover:bg-dnd-parchment-dark transition cursor-pointer shrink-0'
        },
        React.createElement(X, { className: 'w-4 h-4' })
      )
    ),
    // Badges
    renderBadges(false),
    // Body
    React.createElement(
      'div',
      { className: 'text-xs text-dnd-ink font-dnd-body leading-relaxed whitespace-pre-line pt-1' },
      description
    )
  );

  // Desktop Floating Popover
  const desktopPopover = React.createElement(
    'div',
    {
      key: 'desktop-popover',
      ref: desktopRef,
      role: 'dialog',
      'aria-label': `Detalle de ${title}`,
      style: desktopPos
        ? { top: desktopPos.top, left: desktopPos.left, width: desktopPos.width, maxHeight: desktopPos.maxHeight, overflowY: 'auto' }
        : { top: 0, left: 0, visibility: 'hidden' },
      className:
        'hidden sm:block fixed z-50 p-3.5 bg-dnd-parchment border-2 border-dnd-gold rounded-sm shadow-xl space-y-2.5 font-dnd-body text-dnd-ink animate-in fade-in zoom-in-95'
    },
    // Header
    React.createElement(
      'div',
      { className: 'flex items-start justify-between gap-2 border-b border-dnd-border-antique pb-1.5' },
      React.createElement(
        'div',
        { className: 'min-w-0 pr-2' },
        React.createElement(
          'h4',
          { className: 'font-dnd-title font-bold text-xs text-dnd-crimson uppercase tracking-wide leading-tight break-words' },
          title
        ),
        badge
          ? React.createElement(
              'span',
              { className: 'inline-block mt-0.5 px-1.5 py-0.5 rounded-xs bg-dnd-parchment-contrast border border-dnd-border-antique text-[9px] font-dnd-title font-bold text-dnd-ink-muted uppercase' },
              badge
            )
          : null
      ),
      React.createElement(
        'button',
        {
          type: 'button',
          onClick: handleClose,
          'aria-label': 'Cerrar descripción',
          className: 'p-1 rounded text-dnd-ink-muted hover:text-dnd-crimson hover:bg-dnd-parchment-dark transition cursor-pointer shrink-0'
        },
        React.createElement(X, { className: 'w-3.5 h-3.5' })
      )
    ),
    // Badges
    renderBadges(true),
    // Body
    React.createElement(
      'div',
      { className: 'text-[11px] text-dnd-ink font-dnd-body leading-relaxed max-h-56 overflow-y-auto whitespace-pre-line pr-1' },
      description
    )
  );

  // Capa flotante: se monta en document.body (portal) para escapar de cualquier
  // contenedor con overflow oculto o transform. En SSR (sin document) se renderiza en línea.
  const layer = React.createElement(
    'div',
    { ref: layerRef, className: 'contents' },
    mobileBackdrop,
    mobileSheet,
    desktopPopover
  );

  return React.createElement(
    'div',
    {
      ref: containerRef,
      className: `relative inline-flex items-center ${className}`
    },
    triggerBtn,
    typeof document !== 'undefined' ? createPortal(layer, document.body) : layer
  );
}
