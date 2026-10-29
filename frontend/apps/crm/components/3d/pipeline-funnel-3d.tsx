'use client';

import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { LeadStatus } from '@/lib/types';

interface PipelineFunnel3DProps {
  stageCounts: Record<LeadStatus, number>;
  onSelectStage?: (stage: LeadStatus) => void;
  activeStage?: LeadStatus | 'ALL';
}

const STAGES: {
  status: LeadStatus;
  label: string;
  color: number;
  glowColor: number;
  yPos: number;
  radiusTop: number;
  radiusBottom: number;
}[] = [
  { status: 'NEW', label: 'New Inbound', color: 0x3b82f6, glowColor: 0x60a5fa, yPos: 2.5, radiusTop: 2.4, radiusBottom: 2.0 },
  { status: 'CONTACTED', label: 'Contacted', color: 0xf59e0b, glowColor: 0xfbbf24, yPos: 1.5, radiusTop: 2.0, radiusBottom: 1.6 },
  { status: 'QUALIFIED', label: 'Qualified (Hot)', color: 0x8b5cf6, glowColor: 0xa78bfa, yPos: 0.5, radiusTop: 1.6, radiusBottom: 1.25 },
  { status: 'PROPOSAL_SENT', label: 'Proposal Sent', color: 0x6366f1, glowColor: 0x818cf8, yPos: -0.5, radiusTop: 1.25, radiusBottom: 0.95 },
  { status: 'CONVERTED', label: 'Converted Won', color: 0x10b981, glowColor: 0x34d399, yPos: -1.5, radiusTop: 0.95, radiusBottom: 0.7 },
  { status: 'LOST', label: 'Closed Lost', color: 0x64748b, glowColor: 0x94a3b8, yPos: -2.35, radiusTop: 0.65, radiusBottom: 0.45 },
];

export function PipelineFunnel3D({
  stageCounts,
  onSelectStage,
  activeStage = 'ALL',
}: PipelineFunnel3DProps) {
  const mountRef = useRef<HTMLDivElement>(null);
  const [hoveredStage, setHoveredStage] = useState<LeadStatus | null>(null);
  const [isRotating, setIsRotating] = useState(true);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const width = container.clientWidth || 600;
    const height = container.clientHeight || 420;

    // Probe software GL
    const isSoftwareGl = (() => {
      try {
        const gl = document.createElement('canvas').getContext('webgl2');
        if (!gl) return true;
        const ext = gl.getExtension('WEBGL_debug_renderer_info');
        const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
        const gpu = String(gl.getParameter(param));
        gl.getExtension('WEBGL_lose_context')?.loseContext();
        return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
      } catch {
        return true;
      }
    })();

    const scene = new THREE.Scene();
    scene.background = null;

    const camera = new THREE.PerspectiveCamera(42, width / height, 0.1, 100);
    camera.position.set(0, 0.5, 7.5);

    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      alpha: true,
      powerPreference: 'high-performance',
    });
    renderer.setSize(width, height);
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.1;
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    // Studio Lighting
    const ambientLight = new THREE.AmbientLight(0xffffff, 0.7);
    scene.add(ambientLight);

    const keyLight = new THREE.DirectionalLight(0xffffff, 1.4);
    keyLight.position.set(5, 8, 5);
    scene.add(keyLight);

    const fillLight = new THREE.DirectionalLight(0x93c5fd, 0.8);
    fillLight.position.set(-5, -2, -3);
    scene.add(fillLight);

    // Group for entire funnel
    const funnelGroup = new THREE.Group();
    scene.add(funnelGroup);

    const stageMeshes: { mesh: THREE.Mesh; status: LeadStatus; originalColor: number; glowColor: number }[] = [];

    // Create 3D Funnel Stage Rings
    STAGES.forEach((stage) => {
      const geometry = new THREE.CylinderGeometry(
        stage.radiusTop,
        stage.radiusBottom,
        0.8,
        36,
        1,
        true
      );

      const isActive = activeStage === stage.status || activeStage === 'ALL';
      const material = new THREE.MeshStandardMaterial({
        color: stage.color,
        roughness: 0.25,
        metalness: 0.65,
        transparent: true,
        opacity: isActive ? 0.88 : 0.35,
        side: THREE.DoubleSide,
      });

      const mesh = new THREE.Mesh(geometry, material);
      mesh.position.y = stage.yPos;
      mesh.userData = { status: stage.status, label: stage.label };
      funnelGroup.add(mesh);

      // Add accent border rings
      const edgeGeo = new THREE.TorusGeometry(stage.radiusTop, 0.025, 8, 36);
      const edgeMat = new THREE.MeshBasicMaterial({ color: stage.glowColor });
      const edgeMesh = new THREE.Mesh(edgeGeo, edgeMat);
      edgeMesh.rotation.x = Math.PI / 2;
      edgeMesh.position.y = stage.yPos + 0.4;
      funnelGroup.add(edgeMesh);

      stageMeshes.push({
        mesh,
        status: stage.status,
        originalColor: stage.color,
        glowColor: stage.glowColor,
      });
    });

    // Lead Flow Particle Simulation
    const particleCount = isSoftwareGl ? 30 : 70;
    const particleGeo = new THREE.BufferGeometry();
    const positions = new Float32Array(particleCount * 3);
    const speeds = new Float32Array(particleCount);

    for (let i = 0; i < particleCount; i++) {
      const pY = (Math.random() - 0.5) * 5;
      const progress = (2.5 - pY) / 5;
      const currentRadius = 2.4 - progress * 1.8;
      const angle = Math.random() * Math.PI * 2;
      const r = Math.random() * Math.max(0.2, currentRadius * 0.85);

      positions[i * 3] = Math.cos(angle) * r;
      positions[i * 3 + 1] = pY;
      positions[i * 3 + 2] = Math.sin(angle) * r;
      speeds[i] = 0.015 + Math.random() * 0.02;
    }

    particleGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    const particleMat = new THREE.PointsMaterial({
      color: 0x38bdf8,
      size: isSoftwareGl ? 0.08 : 0.05,
      transparent: true,
      opacity: 0.85,
    });
    const particles = new THREE.Points(particleGeo, particleMat);
    funnelGroup.add(particles);

    // Raycasting & Interaction
    const raycaster = new THREE.Raycaster();
    const mouse = new THREE.Vector2(-999, -999);
    let targetRotationY = 0;
    let targetRotationX = 0;
    let isDragging = false;
    let previousPointerX = 0;
    let previousPointerY = 0;

    const onPointerMove = (e: MouseEvent) => {
      const rect = renderer.domElement.getBoundingClientRect();
      mouse.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      mouse.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;

      if (isDragging) {
        const deltaX = e.clientX - previousPointerX;
        const deltaY = e.clientY - previousPointerY;
        targetRotationY += deltaX * 0.008;
        targetRotationX = Math.max(-0.4, Math.min(0.4, targetRotationX + deltaY * 0.005));
        previousPointerX = e.clientX;
        previousPointerY = e.clientY;
      }
    };

    const onPointerDown = (e: MouseEvent) => {
      isDragging = true;
      previousPointerX = e.clientX;
      previousPointerY = e.clientY;
    };

    const onPointerUp = () => {
      isDragging = false;
    };

    const onClick = () => {
      raycaster.setFromCamera(mouse, camera);
      const intersects = raycaster.intersectObjects(stageMeshes.map((s) => s.mesh));
      if (intersects.length > 0) {
        const hit = intersects[0].object;
        const status = hit.userData.status as LeadStatus;
        if (onSelectStage) {
          onSelectStage(status);
        }
      }
    };

    const dom = renderer.domElement;
    dom.addEventListener('mousemove', onPointerMove);
    dom.addEventListener('mousedown', onPointerDown);
    window.addEventListener('mouseup', onPointerUp);
    dom.addEventListener('click', onClick);

    // Render Loop
    let animId = 0;
    const clock = new THREE.Clock();

    const animate = () => {
      animId = requestAnimationFrame(animate);
      const delta = clock.getDelta();

      if (isRotating && !isDragging) {
        targetRotationY += 0.3 * delta;
      }

      funnelGroup.rotation.y += (targetRotationY - funnelGroup.rotation.y) * 0.1;
      funnelGroup.rotation.x += (targetRotationX - funnelGroup.rotation.x) * 0.1;

      // Update particles
      const posAttr = particleGeo.attributes.position as THREE.BufferAttribute;
      const posArray = posAttr.array as Float32Array;
      for (let i = 0; i < particleCount; i++) {
        posArray[i * 3 + 1] -= speeds[i];
        if (posArray[i * 3 + 1] < -2.6) {
          posArray[i * 3 + 1] = 2.6;
        }
      }
      posAttr.needsUpdate = true;

      // Raycast highlight
      raycaster.setFromCamera(mouse, camera);
      const intersects = raycaster.intersectObjects(stageMeshes.map((s) => s.mesh));

      if (intersects.length > 0) {
        const topHit = intersects[0].object as THREE.Mesh;
        const hitStatus = topHit.userData.status as LeadStatus;
        setHoveredStage(hitStatus);
        dom.style.cursor = 'pointer';

        stageMeshes.forEach((s) => {
          const mat = s.mesh.material as THREE.MeshStandardMaterial;
          if (s.mesh === topHit) {
            mat.emissive.setHex(s.glowColor);
            mat.emissiveIntensity = 0.55;
          } else {
            mat.emissive.setHex(0x000000);
          }
        });
      } else {
        setHoveredStage(null);
        dom.style.cursor = isDragging ? 'grabbing' : 'grab';
        stageMeshes.forEach((s) => {
          const mat = s.mesh.material as THREE.MeshStandardMaterial;
          mat.emissive.setHex(0x000000);
        });
      }

      renderer.render(scene, camera);
    };

    animate();

    const handleResize = () => {
      if (!container) return;
      const newW = container.clientWidth || 600;
      const newH = container.clientHeight || 420;
      camera.aspect = newW / newH;
      camera.updateProjectionMatrix();
      renderer.setSize(newW, newH);
    };

    window.addEventListener('resize', handleResize);

    return () => {
      cancelAnimationFrame(animId);
      dom.removeEventListener('mousemove', onPointerMove);
      dom.removeEventListener('mousedown', onPointerDown);
      window.removeEventListener('mouseup', onPointerUp);
      dom.removeEventListener('click', onClick);
      window.removeEventListener('resize', handleResize);
      renderer.dispose();
      particleGeo.dispose();
      particleMat.dispose();
    };
  }, [activeStage, isRotating, onSelectStage]);

  return (
    <div className="relative w-full h-[400px] rounded-xl border border-neutral-200 dark:border-neutral-800 bg-neutral-900/90 overflow-hidden flex flex-col items-center justify-center">
      {/* 3D Canvas Mount */}
      <div ref={mountRef} className="w-full h-full" />

      {/* Interactive HUD Overlay */}
      <div className="absolute top-3 left-4 flex items-center gap-2 text-xs text-neutral-300">
        <span className="font-semibold text-white tracking-wide">3D Pipeline Volumetric Flow</span>
        <span>·</span>
        <span className="font-mono tabular-nums text-sky-400">
          {hoveredStage
            ? `${hoveredStage}: ${stageCounts[hoveredStage] || 0} Leads (Click to filter)`
            : 'Interactive Raycast · Drag to orbit'}
        </span>
      </div>

      {/* Sleek Bottom Control Dock */}
      <div className="absolute bottom-3 flex items-center gap-2 px-3 py-1.5 rounded-lg bg-neutral-950/80 border border-neutral-800 text-xs text-neutral-300 backdrop-blur-md">
        <button
          onClick={() => setIsRotating(!isRotating)}
          className="px-2 py-1 rounded bg-neutral-800 hover:bg-neutral-700 text-white transition-colors"
        >
          {isRotating ? 'Pause Auto-Spin' : 'Resume Auto-Spin'}
        </button>
        <span className="text-neutral-500">|</span>
        {STAGES.map((s) => (
          <button
            key={s.status}
            onClick={() => onSelectStage && onSelectStage(s.status)}
            className={`px-2 py-0.5 rounded transition-colors font-mono tabular-nums ${
              activeStage === s.status
                ? 'bg-sky-500/20 text-sky-300 border border-sky-500/40'
                : 'text-neutral-400 hover:text-white'
            }`}
          >
            {s.label.split(' ')[0]} ({stageCounts[s.status] || 0})
          </button>
        ))}
      </div>
    </div>
  );
}
