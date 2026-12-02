'use client';

import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';

type OhaengKey = '목' | '화' | '토' | '금' | '수';

interface OhaengItem {
  key: OhaengKey;
  hanja: string;
  colorHex: number;
  cssColor: string;
  keyword: string;
  desc: string;
}

const OHAENG_ITEMS: readonly OhaengItem[] = [
  { key: '목', hanja: '木', colorHex: 0x5dce70, cssColor: '#5dce70', keyword: '성장 · 시작', desc: '새로운 기획과 확장의 기운을 엽니다.' },
  { key: '화', hanja: '火', colorHex: 0xff6f61, cssColor: '#ff6f61', keyword: '열정 · 표현', desc: '매력과 추진력이 외부로 드러납니다.' },
  { key: '토', hanja: '土', colorHex: 0xe8c97e, cssColor: '#e8c97e', keyword: '균형 · 중심', desc: '변화 속에서 흔들리지 않는 기반입니다.' },
  { key: '금', hanja: '金', colorHex: 0xdce7f7, cssColor: '#dce7f7', keyword: '결단 · 재물', desc: '성과를 수확하고 구조를 정리합니다.' },
  { key: '수', hanja: '水', colorHex: 0x6aa8ff, cssColor: '#6aa8ff', keyword: '지혜 · 통찰', desc: '깊은 사고와 유연한 대응을 이끕니다.' },
];

export default function OhaengMandala3D() {
  const mountRef = useRef<HTMLDivElement>(null);
  const selectedRef = useRef<number>(2); // 기본: 토(土) 중심
  const [selectedIdx, setSelectedIdx] = useState<number>(2);
  const [webglFailed, setWebglFailed] = useState(false);

  useEffect(() => {
    selectedRef.current = selectedIdx;
  }, [selectedIdx]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    let renderer: THREE.WebGLRenderer | null = null;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'low-power' });
    } catch {
      setWebglFailed(true);
      return;
    }

    const width = container.clientWidth || 340;
    const height = container.clientHeight || 230;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(width, height);
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(42, width / height, 0.1, 100);
    camera.position.set(0, 0.7, 6.2);
    camera.lookAt(0, 0, 0);

    const ambient = new THREE.AmbientLight(0xffffff, 0.75);
    const point = new THREE.PointLight(0xf5d78a, 2.2, 20);
    point.position.set(3, 4, 4);
    const rim = new THREE.PointLight(0x8b6fc6, 1.5, 20);
    rim.position.set(-4, -2, -2);
    scene.add(ambient, point, rim);

    const root = new THREE.Group();
    scene.add(root);

    // 중심 금색 만다라 코어 + 외곽 궤도 링
    const coreGeo = new THREE.IcosahedronGeometry(0.78, 1);
    const coreMat = new THREE.MeshStandardMaterial({
      color: 0xe8c97e,
      metalness: 0.55,
      roughness: 0.25,
      wireframe: true,
    });
    const coreMesh = new THREE.Mesh(coreGeo, coreMat);
    root.add(coreMesh);

    const ringGeo = new THREE.TorusGeometry(2.05, 0.025, 12, 72);
    const ringMat = new THREE.MeshStandardMaterial({
      color: 0xe8c97e,
      transparent: true,
      opacity: 0.45,
      metalness: 0.4,
      roughness: 0.3,
    });
    const ring1 = new THREE.Mesh(ringGeo, ringMat);
    ring1.rotation.x = Math.PI / 2.4;
    root.add(ring1);

    const ring2 = new THREE.Mesh(new THREE.TorusGeometry(1.45, 0.018, 10, 60), ringMat.clone());
    ring2.rotation.x = -Math.PI / 3.2;
    ring2.rotation.y = Math.PI / 5;
    root.add(ring2);

    // 5행 구체 배치
    const orbitMeshes: THREE.Mesh[] = [];
    const sphereGeo = new THREE.SphereGeometry(0.28, 24, 24);
    OHAENG_ITEMS.forEach((item, idx) => {
      const mat = new THREE.MeshStandardMaterial({
        color: item.colorHex,
        emissive: item.colorHex,
        emissiveIntensity: 0.22,
        roughness: 0.28,
        metalness: 0.25,
      });
      const mesh = new THREE.Mesh(sphereGeo, mat);
      const angle = (idx / OHAENG_ITEMS.length) * Math.PI * 2;
      mesh.position.set(Math.cos(angle) * 2.05, Math.sin(angle) * 0.42, Math.sin(angle) * 2.05);
      root.add(mesh);
      orbitMeshes.push(mesh);
    });

    // 드래그 회전 인터랙션
    let dragging = false;
    let lastX = 0;
    let lastY = 0;
    let targetRotY = 0;
    let targetRotX = 0.15;

    const onPointerDown = (e: PointerEvent) => {
      dragging = true;
      lastX = e.clientX;
      lastY = e.clientY;
    };
    const onPointerMove = (e: PointerEvent) => {
      if (!dragging) return;
      const dx = e.clientX - lastX;
      const dy = e.clientY - lastY;
      lastX = e.clientX;
      lastY = e.clientY;
      targetRotY += dx * 0.01;
      targetRotX = Math.max(-0.7, Math.min(0.85, targetRotX + dy * 0.008));
    };
    const onPointerUp = () => {
      dragging = false;
    };

    const dom = renderer.domElement;
    dom.style.touchAction = 'none';
    dom.style.cursor = 'grab';
    dom.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);

    const onResize = () => {
      if (!container || !renderer) return;
      const w = container.clientWidth || 340;
      const h = container.clientHeight || 230;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener('resize', onResize);

    const reducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
    let rafId = 0;
    let t = 0;

    const animate = () => {
      rafId = requestAnimationFrame(animate);
      if (!reducedMotion) {
        t += 0.009;
        if (!dragging) targetRotY += 0.004;
      }
      root.rotation.y += (targetRotY - root.rotation.y) * 0.1;
      root.rotation.x += (targetRotX - root.rotation.x) * 0.1;
      coreMesh.rotation.y -= reducedMotion ? 0 : 0.006;
      ring2.rotation.z += reducedMotion ? 0 : 0.003;

      const active = selectedRef.current;
      orbitMeshes.forEach((m, i) => {
        const angle = (i / orbitMeshes.length) * Math.PI * 2 + (reducedMotion ? 0 : t * 0.65);
        m.position.set(Math.cos(angle) * 2.05, Math.sin(angle * 2) * 0.25, Math.sin(angle) * 2.05);
        const s = i === active ? 1.38 : 0.92;
        m.scale.lerp(new THREE.Vector3(s, s, s), 0.12);
        const mat = m.material as THREE.MeshStandardMaterial;
        mat.emissiveIntensity = i === active ? 0.65 : 0.18;
      });

      renderer?.render(scene, camera);
    };
    animate();

    return () => {
      cancelAnimationFrame(rafId);
      dom.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('resize', onResize);
      coreGeo.dispose();
      coreMat.dispose();
      ringGeo.dispose();
      ringMat.dispose();
      sphereGeo.dispose();
      orbitMeshes.forEach((m) => (m.material as THREE.Material).dispose());
      renderer?.dispose();
    };
  }, []);

  const current = OHAENG_ITEMS[selectedIdx];

  return (
    <div
      style={{
        marginTop: 28,
        width: '100%',
        maxWidth: 440,
        borderRadius: 18,
        padding: '16px 16px 14px',
        background: 'linear-gradient(155deg, rgba(32, 26, 62, 0.85), rgba(14, 11, 28, 0.92))',
        border: '1px solid rgba(232, 201, 126, 0.32)',
        boxShadow: '0 12px 32px rgba(0, 0, 0, 0.35)',
        textAlign: 'center',
      }}
    >
      <div style={{ fontSize: '.76rem', fontWeight: 700, color: '#e8c97e', letterSpacing: '.04em', marginBottom: 4 }}>
        ✦ 3D 인터랙티브 오행 만다라 (드래그해서 돌려보세요)
      </div>

      {webglFailed ? (
        <div style={{ padding: '28px 12px', fontSize: '.82rem', color: 'rgba(255,255,255,0.72)' }}>
          현재 브라우저에서 WebGL 3D 렌더링을 지원하지 않습니다.
        </div>
      ) : (
        <div ref={mountRef} style={{ width: '100%', height: 220 }} aria-label="인터랙티브 3D 오행 만다라" />
      )}

      <div style={{ display: 'flex', justifyContent: 'center', gap: 6, flexWrap: 'wrap', marginTop: 6 }}>
        {OHAENG_ITEMS.map((item, idx) => {
          const active = idx === selectedIdx;
          return (
            <button
              key={item.key}
              type="button"
              onClick={() => setSelectedIdx(idx)}
              style={{
                padding: '6px 11px',
                borderRadius: 999,
                fontSize: '.76rem',
                fontWeight: 700,
                cursor: 'pointer',
                border: active ? `1px solid ${item.cssColor}` : '1px solid rgba(255,255,255,0.16)',
                background: active ? 'rgba(255,255,255,0.12)' : 'rgba(255,255,255,0.04)',
                color: active ? item.cssColor : 'rgba(255,255,255,0.75)',
                transition: 'all 0.2s',
              }}
            >
              {item.key}({item.hanja})
            </button>
          );
        })}
      </div>

      <div style={{ marginTop: 10, fontSize: '.8rem', color: 'rgba(255,248,236,0.9)', lineHeight: 1.45 }}>
        <strong style={{ color: current.cssColor }}>{current.key}({current.hanja}) · {current.keyword}</strong>
        {' — '}
        {current.desc}
      </div>
    </div>
  );
}
