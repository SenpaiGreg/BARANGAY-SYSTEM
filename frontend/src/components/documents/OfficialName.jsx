import React, { useLayoutEffect, useRef, useState } from 'react';
import { Typography } from '@mui/material';

export default function OfficialName({ name, fontSize = '0.85rem' }) {
  const elementRef = useRef(null);
  const [fittedSize, setFittedSize] = useState(null);
  const display = name || '____________________';

  useLayoutEffect(() => {
    const element = elementRef.current;
    if (!element) return undefined;

    let active = true;
    const fit = () => {
      if (!active) return;
      const available = element.clientWidth - 2;
      if (available <= 0) return;
      const style = window.getComputedStyle(element);
      const rootSize = Number.parseFloat(window.getComputedStyle(document.documentElement).fontSize) || 16;
      const baseSize = fontSize.endsWith('rem') ? Number.parseFloat(fontSize) * rootSize : Number.parseFloat(fontSize);
      const context = document.createElement('canvas').getContext('2d');
      if (!context || !Number.isFinite(baseSize)) return;
      context.font = `bold ${baseSize}px ${style.fontFamily}`;
      const textWidth = context.measureText(display).width;
      setFittedSize(textWidth > available ? (baseSize * available) / textWidth : null);
    };

    fit();
    const observer = new ResizeObserver(fit);
    observer.observe(element);
    document.fonts?.ready.then(fit);
    return () => { active = false; observer.disconnect(); };
  }, [display, fontSize]);

  return (
    <Typography ref={elementRef} sx={{ fontFamily: 'inherit', fontWeight: 'bold', color: '#0000FF',
      fontSize: fittedSize ? `${fittedSize}px` : fontSize, lineHeight: 1.2, whiteSpace: 'nowrap' }}>
      {display}
    </Typography>
  );
}
