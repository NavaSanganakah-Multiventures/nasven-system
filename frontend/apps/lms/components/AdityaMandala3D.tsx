'use client';

import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';

interface AdityaMandala3DProps {
  className?: string;
  size?: number;
}

export const AdityaMandala3D: React.FC<AdityaMandala3DProps> = ({
  className = '',
  size = 280,
}) => {
  const mountRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    // Clean any prior children
    while (container.firstChild) {
      container.removeChild(container.firstChild);
    }

    const width = size;
    const height = size;

    // Scene & Camera
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(45, width / height, 0.1, 1000);
    camera.position.z = 7;

    // Renderer with transparency
    const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true });
    renderer.setSize(width, height);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    container.appendChild(renderer.domElement);

    // Group for all celestial objects
    const mandalaGroup = new THREE.Group();
    scene.add(mandalaGroup);

    // 1. Central Core: Glowing Golden Sun (Aditya)
    const coreGeo = new THREE.SphereGeometry(1.0, 32, 32);
    const coreMat = new THREE.MeshBasicMaterial({
      color: 0xf59e0b,
      wireframe: true,
      transparent: true,
      opacity: 0.85,
    });
    const coreSphere = new THREE.Mesh(coreGeo, coreMat);
    mandalaGroup.add(coreSphere);

    // Inner Solid Core
    const innerGeo = new THREE.SphereGeometry(0.65, 24, 24);
    const innerMat = new THREE.MeshBasicMaterial({
      color: 0xfffbeb,
      transparent: true,
      opacity: 0.9,
    });
    const innerSphere = new THREE.Mesh(innerGeo, innerMat);
    mandalaGroup.add(innerSphere);

    // 2. Gyroscopic Orbital Rings
    const createRing = (radius: number, tube: number, colorHex: number, rotX: number, rotY: number) => {
      const ringGeo = new THREE.TorusGeometry(radius, tube, 16, 80);
      const ringMat = new THREE.MeshBasicMaterial({
        color: colorHex,
        wireframe: true,
        transparent: true,
        opacity: 0.65,
      });
      const ringMesh = new THREE.Mesh(ringGeo, ringMat);
      ringMesh.rotation.x = rotX;
      ringMesh.rotation.y = rotY;
      return ringMesh;
    };

    const ring1 = createRing(1.8, 0.02, 0x38bdf8, Math.PI / 4, 0); // Cyan Ring
    const ring2 = createRing(2.3, 0.025, 0xf59e0b, -Math.PI / 3, Math.PI / 6); // Golden Amber
    const ring3 = createRing(2.8, 0.02, 0xa855f7, Math.PI / 6, Math.PI / 3); // Purple/Violet Celestial Ring
    mandalaGroup.add(ring1);
    mandalaGroup.add(ring2);
    mandalaGroup.add(ring3);

    // 3. Orbiting Celestial Particles (Nakshatra nodes)
    const particleCount = 60;
    const particleGeo = new THREE.BufferGeometry();
    const positions = new Float32Array(particleCount * 3);

    for (let i = 0; i < particleCount; i++) {
      const angle = (i / particleCount) * Math.PI * 2;
      const r = 2.5 + (Math.random() - 0.5) * 1.2;
      positions[i * 3] = Math.cos(angle) * r;
      positions[i * 3 + 1] = (Math.random() - 0.5) * 1.5;
      positions[i * 3 + 2] = Math.sin(angle) * r;
    }

    particleGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    const particleMat = new THREE.PointsMaterial({
      color: 0xfef08a,
      size: 0.06,
      transparent: true,
      opacity: 0.8,
    });
    const particleSystem = new THREE.Points(particleGeo, particleMat);
    mandalaGroup.add(particleSystem);

    // Interactive pointer movement
    let mouseX = 0;
    let mouseY = 0;
    let targetX = 0;
    let targetY = 0;

    const handleMouseMove = (event: MouseEvent) => {
      const rect = container.getBoundingClientRect();
      const x = event.clientX - rect.left - rect.width / 2;
      const y = event.clientY - rect.top - rect.height / 2;
      targetX = (x / rect.width) * 0.8;
      targetY = (y / rect.height) * 0.8;
    };

    container.addEventListener('mousemove', handleMouseMove);

    // Animation Loop
    let animId: number;
    const animate = () => {
      animId = requestAnimationFrame(animate);

      // Smooth camera/mandala tracking
      mouseX += (targetX - mouseX) * 0.05;
      mouseY += (targetY - mouseY) * 0.05;

      mandalaGroup.rotation.y += 0.008;
      mandalaGroup.rotation.x = mouseY * 0.5;
      mandalaGroup.rotation.z = mouseX * 0.5;

      ring1.rotation.z += 0.012;
      ring2.rotation.x += 0.009;
      ring3.rotation.y += 0.015;

      coreSphere.rotation.y -= 0.005;
      particleSystem.rotation.y += 0.004;

      renderer.render(scene, camera);
    };

    animate();

    return () => {
      cancelAnimationFrame(animId);
      container.removeEventListener('mousemove', handleMouseMove);
      renderer.dispose();
      coreGeo.dispose();
      coreMat.dispose();
      innerGeo.dispose();
      innerMat.dispose();
      particleGeo.dispose();
      particleMat.dispose();
      if (container.contains(renderer.domElement)) {
        container.removeChild(renderer.domElement);
      }
    };
  }, [size]);

  return (
    <div
      ref={mountRef}
      className={`relative inline-flex items-center justify-center cursor-pointer select-none ${className}`}
      style={{ width: size, height: size }}
      title="आदित्य ज्ञान-मण्डल (Aditya Celestial Mandala)"
    />
  );
};
