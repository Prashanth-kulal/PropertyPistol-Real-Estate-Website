"use client";

import React, { useEffect, useRef } from "react";

export default function ProjectHeroBackground() {
  const containerRef = useRef(null);
  const canvasRef = useRef(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const container = containerRef.current;
    if (!canvas || !container) return;

    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    // Detect user accessibility preference for reduced motion
    const prefersReducedMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)"
    ).matches;

    let animationFrameId = null;
    let isVisible = true;
    let width = 0;
    let height = 0;
    let dpr = 1;

    // Node & Pulse state
    let nodes = [];
    let pulses = [];
    let lastPulseTime = 0;

    // Configuration based on viewport
    const getConfig = () => {
      const isMobile = window.innerWidth < 768;
      return {
        nodeCount: isMobile ? 14 : 28,
        maxConnectDist: isMobile ? 100 : 140,
        speedFactor: isMobile ? 0.22 : 0.28,
      };
    };

    // Initialize or resize nodes
    const initNodes = () => {
      const { nodeCount, speedFactor } = getConfig();
      nodes = [];
      pulses = [];

      for (let i = 0; i < nodeCount; i++) {
        const angle = Math.random() * Math.PI * 2;
        const speed = (0.3 + Math.random() * 0.7) * speedFactor;
        nodes.push({
          x: Math.random() * width,
          y: Math.random() * height,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed,
          baseRadius: 1.6 + Math.random() * 1.2,
          pulsePhase: Math.random() * Math.PI * 2,
          pulseSpeed: 0.015 + Math.random() * 0.02,
          maxAlpha: 0.45 + Math.random() * 0.35,
        });
      }
    };

    // Resize handler
    const handleResize = () => {
      const rect = container.getBoundingClientRect();
      width = rect.width;
      height = rect.height;
      dpr = Math.min(window.devicePixelRatio || 1, 2);

      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.scale(dpr, dpr);

      initNodes();
    };

    handleResize();

    // Render loop
    const render = (time) => {
      if (!isVisible) return;

      ctx.clearRect(0, 0, width, height);

      const { maxConnectDist } = getConfig();
      const connectedPairs = [];

      // 1. Update & draw nodes
      for (let i = 0; i < nodes.length; i++) {
        const n = nodes[i];

        if (!prefersReducedMotion) {
          n.x += n.vx;
          n.y += n.vy;

          // Gentle boundary bounce
          if (n.x < 10) {
            n.x = 10;
            n.vx *= -1;
          } else if (n.x > width - 10) {
            n.x = width - 10;
            n.vx *= -1;
          }
          if (n.y < 10) {
            n.y = 10;
            n.vy *= -1;
          } else if (n.y > height - 10) {
            n.y = height - 10;
            n.vy *= -1;
          }

          n.pulsePhase += n.pulseSpeed;
        }

        // Breathing alpha
        const breathingFactor = 0.7 + 0.3 * Math.sin(n.pulsePhase);
        let currentAlpha = n.maxAlpha * breathingFactor;

        // Text visibility protection: Reduce alpha on left side behind text
        if (n.x < width * 0.45) {
          currentAlpha *= 0.55;
        }

        // Outer soft glow halo
        const haloGrad = ctx.createRadialGradient(
          n.x,
          n.y,
          0,
          n.x,
          n.y,
          n.baseRadius * 4
        );
        haloGrad.addColorStop(0, `rgba(255, 226, 167, ${currentAlpha * 0.6})`);
        haloGrad.addColorStop(0.5, `rgba(210, 147, 36, ${currentAlpha * 0.25})`);
        haloGrad.addColorStop(1, "rgba(210, 147, 36, 0)");

        ctx.fillStyle = haloGrad;
        ctx.beginPath();
        ctx.arc(n.x, n.y, n.baseRadius * 4, 0, Math.PI * 2);
        ctx.fill();

        // Node sharp center core
        ctx.fillStyle = `rgba(255, 246, 222, ${currentAlpha * 0.95})`;
        ctx.beginPath();
        ctx.arc(n.x, n.y, n.baseRadius, 0, Math.PI * 2);
        ctx.fill();
      }

      // 2. Compute dynamic connections between nearby nodes
      for (let i = 0; i < nodes.length; i++) {
        for (let j = i + 1; j < nodes.length; j++) {
          const a = nodes[i];
          const b = nodes[j];
          const dx = b.x - a.x;
          const dy = b.y - a.y;
          const dist = Math.hypot(dx, dy);

          if (dist < maxConnectDist) {
            connectedPairs.push({ a, b, dist });

            const distFactor = 1 - dist / maxConnectDist;
            let lineAlpha = distFactor * 0.32;

            // Reduce connection visibility behind text
            const midX = (a.x + b.x) * 0.5;
            if (midX < width * 0.45) {
              lineAlpha *= 0.45;
            }

            ctx.strokeStyle = `rgba(210, 147, 36, ${lineAlpha})`;
            ctx.lineWidth = 0.85;
            ctx.beginPath();
            ctx.moveTo(a.x, a.y);
            ctx.lineTo(b.x, b.y);
            ctx.stroke();
          }
        }
      }

      // 3. Generate & animate traveling golden light pulses
      if (!prefersReducedMotion) {
        if (
          connectedPairs.length > 0 &&
          time - lastPulseTime > 1800 &&
          pulses.length < 4
        ) {
          const randomPair =
            connectedPairs[Math.floor(Math.random() * connectedPairs.length)];
          pulses.push({
            a: randomPair.a,
            b: randomPair.b,
            progress: 0,
            speed: 0.009 + Math.random() * 0.007,
          });
          lastPulseTime = time;
        }

        // Draw and update active pulses
        for (let pIdx = pulses.length - 1; pIdx >= 0; pIdx--) {
          const p = pulses[pIdx];
          p.progress += p.speed;

          if (p.progress >= 1) {
            pulses.splice(pIdx, 1);
            continue;
          }

          const curX = p.a.x + (p.b.x - p.a.x) * p.progress;
          const curY = p.a.y + (p.b.y - p.a.y) * p.progress;

          // Pulse envelope: fade in at start, fade out at target
          let pulseAlpha = Math.sin(p.progress * Math.PI) * 0.85;
          if (curX < width * 0.45) {
            pulseAlpha *= 0.5;
          }

          // Pulse glowing halo
          const pGrad = ctx.createRadialGradient(curX, curY, 0, curX, curY, 6);
          pGrad.addColorStop(0, `rgba(255, 245, 220, ${pulseAlpha})`);
          pGrad.addColorStop(0.4, `rgba(210, 147, 36, ${pulseAlpha * 0.6})`);
          pGrad.addColorStop(1, "rgba(210, 147, 36, 0)");

          ctx.fillStyle = pGrad;
          ctx.beginPath();
          ctx.arc(curX, curY, 6, 0, Math.PI * 2);
          ctx.fill();

          // Pulse core
          ctx.fillStyle = `rgba(255, 255, 255, ${pulseAlpha * 0.95})`;
          ctx.beginPath();
          ctx.arc(curX, curY, 1.4, 0, Math.PI * 2);
          ctx.fill();
        }

        animationFrameId = requestAnimationFrame(render);
      }
    };

    // Pause when hero is out of viewport
    const observer = new IntersectionObserver(
      ([entry]) => {
        isVisible = entry.isIntersecting;
        if (isVisible && !animationFrameId && !prefersReducedMotion) {
          animationFrameId = requestAnimationFrame(render);
        } else if (!isVisible && animationFrameId) {
          cancelAnimationFrame(animationFrameId);
          animationFrameId = null;
        }
      },
      { threshold: 0.05 }
    );

    observer.observe(container);

    // Pause when tab is inactive
    const handleVisibilityChange = () => {
      if (document.hidden) {
        isVisible = false;
        if (animationFrameId) {
          cancelAnimationFrame(animationFrameId);
          animationFrameId = null;
        }
      } else {
        isVisible = true;
        if (!animationFrameId && !prefersReducedMotion) {
          animationFrameId = requestAnimationFrame(render);
        }
      }
    };

    document.addEventListener("visibilitychange", handleVisibilityChange);
    window.addEventListener("resize", handleResize);

    // Start initial frame
    if (!prefersReducedMotion) {
      animationFrameId = requestAnimationFrame(render);
    } else {
      render(0);
    }

    return () => {
      observer.disconnect();
      document.removeEventListener("visibilitychange", handleVisibilityChange);
      window.removeEventListener("resize", handleResize);
      if (animationFrameId) {
        cancelAnimationFrame(animationFrameId);
      }
    };
  }, []);

  return (
    <div
      ref={containerRef}
      className="absolute inset-0 z-0 pointer-events-none select-none overflow-hidden"
      aria-hidden="true"
    >
      {/* 1. Deep Midnight Navy & Obsidian Gradient Foundation */}
      <div className="absolute inset-0 bg-gradient-to-br from-[#04070F] via-[#091120] to-[#050912]" />

      {/* 2. Ambient Golden Radial Lighting Layers */}
      {/* Primary Constellation Ambient Glow (softened behind text) */}
      <div
        className="absolute top-1/2 left-[18%] -translate-y-1/2 w-[620px] h-[460px] rounded-full blur-3xl opacity-16"
        style={{
          background:
            "radial-gradient(circle at 45% 45%, rgba(210, 147, 36, 0.32) 0%, rgba(197, 168, 128, 0.1) 40%, transparent 75%)",
        }}
      />

      {/* Flowing Wave Ambient Glow at Bottom Center */}
      <div
        className="absolute bottom-[-8%] left-[32%] w-[680px] h-[340px] rounded-full blur-3xl opacity-28"
        style={{
          background:
            "radial-gradient(circle, rgba(210, 147, 36, 0.5) 0%, rgba(210, 147, 36, 0.18) 45%, transparent 72%)",
        }}
      />

      {/* Ambient Golden Glow specifically behind and framing the Property Image */}
      <div
        className="absolute top-1/2 right-[10%] -translate-y-1/2 w-[660px] h-[460px] rounded-full blur-[100px] opacity-32"
        style={{
          background:
            "radial-gradient(circle at 50% 50%, rgba(210, 147, 36, 0.45) 0%, rgba(210, 147, 36, 0.16) 48%, transparent 72%)",
        }}
      />

      {/* Subtle Golden Ambient Edge Accents (Perimeter Lighting) */}
      <div className="absolute top-0 inset-x-0 h-[1.5px] bg-gradient-to-r from-transparent via-[#D29324]/50 to-transparent pointer-events-none" />
      <div className="absolute bottom-0 inset-x-0 h-[1.5px] bg-gradient-to-r from-transparent via-[#D29324]/50 to-transparent pointer-events-none" />
      <div className="absolute inset-y-0 left-0 w-[90px] bg-gradient-to-r from-[#D29324]/12 to-transparent pointer-events-none" />
      <div className="absolute inset-y-0 right-0 w-[140px] bg-gradient-to-l from-[#D29324]/18 to-transparent pointer-events-none" />
      <div className="absolute top-0 right-0 w-[320px] h-[220px] bg-gradient-to-b from-[#D29324]/14 to-transparent blur-3xl pointer-events-none" />
      <div className="absolute bottom-0 left-0 w-[320px] h-[220px] bg-gradient-to-t from-[#D29324]/14 to-transparent blur-3xl pointer-events-none" />

      {/* 3. High-Definition Vector SVG Canvas: Grid Matrix & Flowing Waves */}
      <svg
        className="absolute inset-0 w-full h-full"
        viewBox="0 0 1440 480"
        preserveAspectRatio="xMidYMid slice"
        xmlns="http://www.w3.org/2000/svg"
      >
        <defs>
          {/* Architectural Grid - Crisp & Subtle */}
          <pattern
            id="heroArchGrid"
            width="48"
            height="48"
            patternUnits="userSpaceOnUse"
          >
            <path
              d="M 48 0 L 0 0 0 48"
              fill="none"
              stroke="rgba(255, 255, 255, 0.065)"
              strokeWidth="0.85"
            />
            {/* Golden Grid Intersection Dots */}
            <circle cx="0" cy="0" r="1.3" fill="#D29324" fillOpacity="0.38" />
            <circle cx="48" cy="0" r="1.3" fill="#D29324" fillOpacity="0.38" />
            <circle cx="0" cy="48" r="1.3" fill="#D29324" fillOpacity="0.38" />
            <circle cx="48" cy="48" r="1.3" fill="#D29324" fillOpacity="0.38" />
          </pattern>

          {/* Sinuous Golden Wave Ribbon Gradient */}
          <linearGradient id="goldRibbonGrad" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#D29324" stopOpacity="0.08" />
            <stop offset="16%" stopColor="#D29324" stopOpacity="0.65" />
            <stop offset="42%" stopColor="#F5B842" stopOpacity="0.95" />
            <stop offset="60%" stopColor="#FFE5A3" stopOpacity="1" />
            <stop offset="82%" stopColor="#E5A638" stopOpacity="0.85" />
            <stop offset="100%" stopColor="#D29324" stopOpacity="0.25" />
          </linearGradient>

          {/* Secondary Soft Golden Ribbon Gradient */}
          <linearGradient id="goldRibbonGlow" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#D29324" stopOpacity="0" />
            <stop offset="25%" stopColor="#D29324" stopOpacity="0.45" />
            <stop offset="55%" stopColor="#FFE099" stopOpacity="0.8" />
            <stop offset="85%" stopColor="#D29324" stopOpacity="0.45" />
            <stop offset="100%" stopColor="#D29324" stopOpacity="0" />
          </linearGradient>
        </defs>

        {/* Precision Architectural Grid Layer */}
        <rect width="100%" height="100%" fill="url(#heroArchGrid)" />

        {/* Multi-Strand Sinuous Flowing Golden Wave Ribbons */}
        {/* Main Sweeping Wave (Bottom-Center across towards Left & Right) */}
        <g className="golden-wave-ribbon animate-golden-wave">
          {Array.from({ length: 22 }).map((_, i) => {
            const offset = (i - 11) * 3.8;
            const opacity =
              0.2 + (i % 5) * 0.08 + (i >= 6 && i <= 15 ? 0.38 : 0.08);
            return (
              <path
                key={`wave-strand-${i}`}
                d={`M -80 ${385 + offset * 1.3} C 240 ${
                  310 + offset * 0.85
                }, 520 ${435 + offset * 1.05}, 800 ${
                  330 + offset * 0.9
                } C 1040 ${245 + offset * 0.75}, 1280 ${
                  255 + offset * 0.8
                }, 1530 ${315 + offset * 1.0}`}
                fill="none"
                stroke="url(#goldRibbonGrad)"
                strokeWidth={0.85 + (i % 4) * 0.28}
                strokeOpacity={opacity}
              />
            );
          })}
        </g>

        {/* Secondary Delicate Wave Crest on Right Edge */}
        <g
          className="golden-right-crest animate-golden-wave"
          style={{ animationDelay: "-3.5s" }}
        >
          {Array.from({ length: 14 }).map((_, i) => {
            const offset = (i - 7) * 3.6;
            const opacity =
              0.16 + (i % 4) * 0.09 + (i >= 4 && i <= 9 ? 0.26 : 0.05);
            return (
              <path
                key={`right-crest-${i}`}
                d={`M 980 ${115 + offset * 0.85} C 1140 ${
                  160 + offset * 0.95
                }, 1320 ${270 + offset * 1.1}, 1520 ${310 + offset * 0.9}`}
                fill="none"
                stroke="url(#goldRibbonGlow)"
                strokeWidth={0.9}
                strokeOpacity={opacity}
              />
            );
          })}
        </g>
      </svg>

      {/* 4. Live Animated Golden Node Connectivity Canvas */}
      <canvas
        ref={canvasRef}
        className="absolute inset-0 w-full h-full pointer-events-none z-[1]"
      />

      {/* 5. Soft Vignette for Text Contrast Protection */}
      {/* Ensures complete readability behind project title, specs and action buttons */}
      <div className="absolute inset-0 bg-gradient-to-r from-[#04070F]/80 via-[#04070F]/30 to-transparent pointer-events-none z-[2]" />
    </div>
  );
}
