"use client";

import { useEffect, useRef } from "react";

// A mesma tábua giratória da página inicial (public/landing/apresentacao.js), só com o giro automático.
const LOJAS: [string, string][] = [
  ["burger", "Lanchonete"], ["pizza", "Pizzaria"], ["churrasco", "Churrascaria"], ["sushi", "Restaurante japonês"],
  ["marmita", "Comida caseira"], ["prato", "Restaurante"], ["acai", "Açaiteria"], ["coffee", "Cafeteria"],
  ["truck", "Food truck"], ["bar", "Bar, pub"], ["bebidas", "Distribuidora de bebidas"],
];
const N = LOJAS.length, STEP = 360 / N;

export function AuthBoard() {
  const stageRef = useRef<HTMLDivElement>(null);
  const boardRef = useRef<HTMLDivElement>(null);
  const itemsRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const stage = stageRef.current, board = boardRef.current, itemsEl = itemsRef.current;
    if (!stage || !board || !itemsEl) return;
    const items = [...itemsEl.children] as HTMLElement[];
    let phase = 0;

    const layout = () => {
      const W = stage.clientWidth, H = stage.clientHeight, narrow = W < 560;
      const BR = Math.min(W, H) / 2 - (narrow ? 18 : 12), cx = W / 2, cy = H / 2;
      const big = BR * (narrow ? 1.05 : 1.0), small = BR * .42, RR = BR * .9;
      board.style.cssText = `width:${BR * 2}px;height:${BR * 2}px;left:${cx - BR}px;top:${cy - BR}px;transform:rotate(${-phase * STEP}deg)`;
      items.forEach((el, i) => {
        let d = ((i - phase) % N + N) % N; if (d > N / 2) d -= N;
        const ad = Math.abs(d), t = Math.max(0, 1 - ad), e = t * t * (3 - 2 * t);
        const ang = (-90 + Math.max(-2, Math.min(2, d)) * 90) * Math.PI / 180;
        const rx = cx + RR * Math.cos(ang), ry = cy + RR * Math.sin(ang) * .92;
        const x = rx + (cx - rx) * e, y = ry + (cy - ry) * e, sz = small + (big - small) * e;
        el.style.width = el.style.height = sz + "px";
        el.style.transform = `translate(${x - sz / 2}px,${y - sz / 2}px) rotate(${-2.5 + (1 - e) * d * -16}deg)`;
        el.style.opacity = String(ad <= 1 ? 1 : Math.max(0, 1 - (ad - 1) * 2.5));
        el.style.zIndex = e > .5 ? "20" : "10";
        el.classList.toggle("on", e > .5);
        const k = Math.max(-1, Math.min(1, d)), pic = el.firstElementChild as HTMLElement;
        pic.style.setProperty("--ry", (k * -34).toFixed(2) + "deg");
        pic.style.setProperty("--rx", (Math.abs(k) * 10).toFixed(2) + "deg");
      });
    };

    layout();
    const ro = new ResizeObserver(layout);
    ro.observe(stage);
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return () => ro.disconnect();

    const DWELL = 2600, MOVE = 1700, ease = (t: number) => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
    let last = performance.now(), waitT = 0, spinT = -1, spinFrom = 0, raf = 0;
    const tick = (now: number) => {
      const dt = Math.min(64, now - last); last = now;
      if (!document.hidden) {
        if (spinT < 0) { waitT += dt; if (waitT > DWELL) { spinT = 0; spinFrom = Math.round(phase); } }
        else {
          spinT = Math.min(1, spinT + dt / MOVE); phase = spinFrom + ease(spinT); layout();
          if (spinT >= 1) { phase = spinFrom + 1; spinT = -1; waitT = 0; }
        }
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => { cancelAnimationFrame(raf); ro.disconnect(); };
  }, []);

  return <div className="auth-stage" ref={stageRef} aria-hidden="true">
    <div className="auth-spot" />
    <div className="auth-tabua" ref={boardRef}><img src="/images/landing-nova/tabua.webp" alt="" /><svg viewBox="0 0 1000 1000"><defs><path id="auth-rim" d="M500,500 m-438,0 a438,438 0 1,1 876,0 a438,438 0 1,1 -876,0" /></defs><text><textPath href="#auth-rim">MASTERAPP · LANCHONETE · PIZZARIA · CHURRASCO · JAPONÊS · MARMITA · RESTAURANTE · AÇAÍ · CAFÉ · FOOD TRUCK · BAR · BEBIDAS ·</textPath></text></svg></div>
    <div ref={itemsRef}>
      {LOJAS.map(([pic, nome], i) => <div className="auth-item" key={pic}><div className="pic"><img src={`/images/landing-nova/lojas/${pic}.jpg`} alt="" loading={i < 3 ? "eager" : "lazy"} decoding="async" /><span className="cap">{nome}<i> · com MasterApp</i></span></div></div>)}
    </div>
  </div>;
}
