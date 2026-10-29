'use client';

import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';

interface TerritoryGlobe3DProps {
  onSelectCity?: (city: string) => void;
  activeCity?: string;
}

const CITIES = [
  { name: 'Biaora', lat: 23.91, lon: 76.91, leads: 12, label: 'Biaora (Vedanta Gurukul)' },
  { name: 'Rajgarh', lat: 24.01, lon: 76.72, leads: 18, label: 'Rajgarh (SSM & Corporate)' },
  { name: 'Bhopal', lat: 23.25, lon: 77.41, leads: 9, label: 'Bhopal (Tech Academy)' },
  { name: 'Indore', lat: 22.71, lon: 75.85, leads: 14, label: 'Indore (Dayanand Vidya)' },
  { name: 'Ujjain', lat: 23.17, lon: 75.78, leads: 6, label: 'Ujjain (Girls Gurukulam)' },
  { name: 'Guna', lat: 24.64, lon: 77.31, leads: 7, label: 'Guna (Vedic Sciences)' },
];

export function TerritoryGlobe3D({ onSelectCity, activeCity = 'ALL' }: TerritoryGlobe3DProps) {
  const mountRef = useRef<HTMLDivElement>(null);
  const [selectedCityInfo, setSelectedCityInfo] = useState<string | null>(null);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const width = container.clientWidth || 500;
    const height = container.clientHeight || 340;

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

    const camera = new THREE.PerspectiveCamera(40, width / height, 0.1, 100);
    camera.position.set(0, 0, 5.2);

    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      alpha: true,
      powerPreference: 'high-performance',
    });
    renderer.setSize(width, height);
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const globeGroup = new THREE.Group();
    scene.add(globeGroup);

    // Wireframe Globe Sphere
    const sphereGeo = new THREE.SphereGeometry(1.8, 24, 16);
    const sphereMat = new THREE.MeshBasicMaterial({
      color: 0x1e293b,
      wireframe: true,
      transparent: true,
      opacity: 0.35,
    });
    const sphere = new THREE.Mesh(sphereGeo, sphereMat);
    globeGroup.add(sphere);

    // Inner Glowing Core
    const innerGeo = new THREE.SphereGeometry(1.72, 16, 12);
    const innerMat = new THREE.MeshBasicMaterial({
      color: 0x0f172a,
      transparent: true,
      opacity: 0.8,
    });
    globeGroup.add(new THREE.Mesh(innerGeo, innerMat));

    // Lat/Lon to 3D Cartesian
    const latLonToVector3 = (lat: number, lon: number, radius: number) => {
      const phi = (90 - lat) * (Math.PI / 180);
      const theta = (lon + 180) * (Math.PI / 180);
      const x = -(radius * Math.sin(phi) * Math.cos(theta));
      const z = radius * Math.sin(phi) * Math.sin(theta);
      const y = radius * Math.cos(phi);
      return new THREE.Vector3(x, y, z);
    };

    const beaconMeshes: { mesh: THREE.Mesh; name: string; label: string; leads: number }[] = [];

    // Place City Beacons
    CITIES.forEach((city) => {
      const pos = latLonToVector3(city.lat, city.lon, 1.82);
      const beaconGeo = new THREE.CylinderGeometry(0.02, 0.04, 0.25, 8);
      const isCurrent = activeCity === city.name;
      const beaconMat = new THREE.MeshBasicMaterial({
        color: isCurrent ? 0x38bdf8 : 0xf59e0b,
      });

      const beacon = new THREE.Mesh(beaconGeo, beaconMat);
      beacon.position.copy(pos);
      beacon.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), pos.clone().normalize());
      globeGroup.add(beacon);

      // Glowing head
      const headGeo = new THREE.SphereGeometry(0.06, 8, 8);
      const headMat = new THREE.MeshBasicMaterial({
        color: isCurrent ? 0x60a5fa : 0xfbbf24,
      });
      const head = new THREE.Mesh(headGeo, headMat);
      head.position.copy(pos.clone().multiplyScalar(1.05));
      globeGroup.add(head);

      beaconMeshes.push({
        mesh: head,
        name: city.name,
        label: city.label,
        leads: city.leads,
      });
    });

    // Orbit Drag Interaction
    let isDragging = false;
    let prevX = 0;
    let prevY = 0;
    let rotY = 0.8;
    let rotX = 0.2;

    const onPointerMove = (e: MouseEvent) => {
      if (isDragging) {
        const dx = e.clientX - prevX;
        const dy = e.clientY - prevY;
        rotY += dx * 0.008;
        rotX += dy * 0.005;
        prevX = e.clientX;
        prevY = e.clientY;
      }
    };

    const onPointerDown = (e: MouseEvent) => {
      isDragging = true;
      prevX = e.clientX;
      prevY = e.clientY;
    };

    const onPointerUp = () => {
      isDragging = false;
    };

    const dom = renderer.domElement;
    dom.addEventListener('mousemove', onPointerMove);
    dom.addEventListener('mousedown', onPointerDown);
    window.addEventListener('mouseup', onPointerUp);

    let animId = 0;
    const animate = () => {
      animId = requestAnimationFrame(animate);
      if (!isDragging) {
        rotY += 0.003;
      }
      globeGroup.rotation.y = rotY;
      globeGroup.rotation.x = rotX;
      renderer.render(scene, camera);
    };

    animate();

    return () => {
      cancelAnimationFrame(animId);
      dom.removeEventListener('mousemove', onPointerMove);
      dom.removeEventListener('mousedown', onPointerDown);
      window.removeEventListener('mouseup', onPointerUp);
      renderer.dispose();
      sphereGeo.dispose();
      sphereMat.dispose();
    };
  }, [activeCity]);

  return (
    <div className="relative w-full h-[320px] rounded-xl border border-neutral-200 dark:border-neutral-800 bg-neutral-900/95 overflow-hidden flex flex-col justify-between p-3">
      <div className="flex items-center justify-between text-xs text-neutral-300">
        <span className="font-semibold text-white tracking-wide">3D Institutional Territory Network</span>
        <span className="text-amber-400 font-mono">Madhya Pradesh Hubs</span>
      </div>

      <div ref={mountRef} className="w-full h-full cursor-grab active:cursor-grabbing" />

      {/* City quick filter pills */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-1 pt-1 border-t border-neutral-800">
        {CITIES.map((c) => (
          <button
            key={c.name}
            onClick={() => {
              setSelectedCityInfo(`${c.label} · ${c.leads} active institutional leads`);
              if (onSelectCity) onSelectCity(c.name);
            }}
            className={`px-2 py-0.5 rounded text-[11px] font-mono whitespace-nowrap transition-colors ${
              activeCity === c.name
                ? 'bg-amber-500/20 text-amber-300 border border-amber-500/40'
                : 'text-neutral-400 hover:text-white bg-neutral-800/60'
            }`}
          >
            {c.name} ({c.leads})
          </button>
        ))}
      </div>
      {selectedCityInfo && (
        <div className="text-[11px] text-neutral-400 text-center font-mono mt-0.5">
          {selectedCityInfo}
        </div>
      )}
    </div>
  );
}
