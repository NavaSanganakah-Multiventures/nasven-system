'use client';

import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';

interface AiCognitiveCore3DProps {
  score?: number;
  qualityTier?: 'HOT' | 'WARM' | 'COLD';
  isAnalyzing?: boolean;
}

export function AiCognitiveCore3D({
  score = 75,
  qualityTier = 'WARM',
  isAnalyzing = false,
}: AiCognitiveCore3DProps) {
  const mountRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const width = container.clientWidth || 180;
    const height = container.clientHeight || 140;

    const scene = new THREE.Scene();
    scene.background = null;

    const camera = new THREE.PerspectiveCamera(45, width / height, 0.1, 50);
    camera.position.set(0, 0, 3.8);

    const renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: true,
      powerPreference: 'high-performance',
    });
    renderer.setSize(width, height);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    // Studio lights
    const ambient = new THREE.AmbientLight(0xffffff, 0.6);
    scene.add(ambient);

    const dirLight = new THREE.DirectionalLight(0xffffff, 1.2);
    dirLight.position.set(3, 4, 3);
    scene.add(dirLight);

    const coreGroup = new THREE.Group();
    scene.add(coreGroup);

    // Pick color according to tier / score
    let primaryColor = 0x3b82f6; // WARM default
    let wireColor = 0x60a5fa;

    if (qualityTier === 'HOT' || score >= 80) {
      primaryColor = 0x10b981; // Emerald
      wireColor = 0xf59e0b; // Gold
    } else if (qualityTier === 'COLD' || score < 50) {
      primaryColor = 0x64748b; // Slate
      wireColor = 0x94a3b8;
    }

    // Outer wireframe cage
    const outerGeo = new THREE.IcosahedronGeometry(1.2, 1);
    const outerMat = new THREE.MeshBasicMaterial({
      color: wireColor,
      wireframe: true,
      transparent: true,
      opacity: 0.5,
    });
    const outerCage = new THREE.Mesh(outerGeo, outerMat);
    coreGroup.add(outerCage);

    // Inner glowing crystal
    const innerGeo = new THREE.OctahedronGeometry(0.75, 0);
    const innerMat = new THREE.MeshStandardMaterial({
      color: primaryColor,
      roughness: 0.1,
      metalness: 0.85,
      emissive: primaryColor,
      emissiveIntensity: isAnalyzing ? 0.9 : 0.45,
    });
    const innerCrystal = new THREE.Mesh(innerGeo, innerMat);
    coreGroup.add(innerCrystal);

    // Rotating orbit rings
    const ringGeo = new THREE.TorusGeometry(1.4, 0.015, 8, 36);
    const ringMat = new THREE.MeshBasicMaterial({
      color: wireColor,
      transparent: true,
      opacity: 0.6,
    });
    const ring = new THREE.Mesh(ringGeo, ringMat);
    ring.rotation.x = Math.PI / 3;
    coreGroup.add(ring);

    let animId = 0;
    const speed = isAnalyzing ? 0.05 : 0.015;

    const animate = () => {
      animId = requestAnimationFrame(animate);
      coreGroup.rotation.y += speed;
      coreGroup.rotation.x += speed * 0.6;
      innerCrystal.rotation.z -= speed * 1.2;

      if (isAnalyzing) {
        const pulse = 1 + Math.sin(Date.now() * 0.01) * 0.15;
        innerCrystal.scale.set(pulse, pulse, pulse);
      } else {
        innerCrystal.scale.set(1, 1, 1);
      }

      renderer.render(scene, camera);
    };

    animate();

    return () => {
      cancelAnimationFrame(animId);
      renderer.dispose();
      outerGeo.dispose();
      innerGeo.dispose();
      ringGeo.dispose();
    };
  }, [score, qualityTier, isAnalyzing]);

  return (
    <div className="flex flex-col items-center justify-center p-2 rounded-lg bg-neutral-900/80 border border-neutral-800">
      <div ref={mountRef} className="w-[180px] h-[130px]" />
      <div className="text-[11px] font-mono text-center text-neutral-300 mt-1">
        {isAnalyzing ? (
          <span className="text-amber-400 font-semibold animate-pulse">Computing AI Vectors...</span>
        ) : (
          <span>
            Cognitive Core · <strong className={qualityTier === 'HOT' ? 'text-emerald-400' : 'text-sky-400'}>{qualityTier}</strong> ({score}/100)
          </span>
        )}
      </div>
    </div>
  );
}
