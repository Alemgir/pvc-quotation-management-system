// @ts-nocheck
import React, { useMemo } from "react";
import { Canvas } from "@react-three/fiber";
import { OrbitControls, Environment } from "@react-three/drei";
import * as THREE from "three";

interface Window3DProps {
  widthMm?: number;
  heightMm?: number;
  colorHex?: string;
  glassVisible?: boolean;
  glassTint?: string;
  acilimTipi?: string;
  openRatio?: number;
  showPervaz?: boolean;
  showDenizlik?: boolean;
}

function WindowModel({
  widthMm = 900,
  heightMm = 1200,
  colorHex = "#ffffff",
  glassVisible = true,
  glassTint = "#88ccff",
  acilimTipi = "Sol",
  openRatio = 0,
  showPervaz = false,
  showDenizlik = false,
}: Window3DProps) {
  const w = widthMm / 1000;
  const h = heightMm / 1000;
  const depth = 0.08;
  const frameThickness = 0.06;
  const sashWidth = 0.04;

  const pvcColor = useMemo(() => new THREE.Color(colorHex), [colorHex]);
  const glassColor = useMemo(() => new THREE.Color(glassTint), [glassTint]);
  const hingeSide = acilimTipi === "Sağ" ? "right" : "left";
  const openAngle = openRatio * Math.PI * 0.35;

  // Kasa geometrisi
  const frameGeo = useMemo(() => {
    const shape = new THREE.Shape();
    shape.moveTo(-w / 2 - frameThickness, -h / 2 - frameThickness);
    shape.lineTo(w / 2 + frameThickness, -h / 2 - frameThickness);
    shape.lineTo(w / 2 + frameThickness, h / 2 + frameThickness);
    shape.lineTo(-w / 2 - frameThickness, h / 2 + frameThickness);
    shape.lineTo(-w / 2 - frameThickness, -h / 2 - frameThickness);

    const hole = new THREE.Path();
    hole.moveTo(-w / 2, -h / 2);
    hole.lineTo(w / 2, -h / 2);
    hole.lineTo(w / 2, h / 2);
    hole.lineTo(-w / 2, h / 2);
    hole.lineTo(-w / 2, -h / 2);
    shape.holes.push(hole);

    return new THREE.ExtrudeGeometry(shape, { depth: depth * 0.8, bevelEnabled: false });
  }, [w, h, depth, frameThickness]);

  // Kanat kasa geometrisi
  const sashGeo = useMemo(() => {
    const sW = w * 0.48;
    const sH = h * 0.95;
    const shape = new THREE.Shape();
    shape.moveTo(-sW / 2, -sH / 2);
    shape.lineTo(sW / 2, -sH / 2);
    shape.lineTo(sW / 2, sH / 2);
    shape.lineTo(-sW / 2, sH / 2);
    shape.lineTo(-sW / 2, -sH / 2);

    const hole = new THREE.Path();
    const inW = sW - 2 * sashWidth;
    const inH = sH - 2 * sashWidth;
    hole.moveTo(-inW / 2, -inH / 2);
    hole.lineTo(inW / 2, -inH / 2);
    hole.lineTo(inW / 2, inH / 2);
    hole.lineTo(-inW / 2, inH / 2);
    hole.lineTo(-inW / 2, -inH / 2);
    shape.holes.push(hole);

    return new THREE.ExtrudeGeometry(shape, { depth: sashWidth, bevelEnabled: false });
  }, [w, h, sashWidth]);

  const pvcMat = useMemo(
    () => new THREE.MeshStandardMaterial({ color: pvcColor, roughness: 0.6, metalness: 0.05 }),
    [pvcColor]
  );

  const glassMat = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: glassColor,
        transparent: true,
        opacity: 0.4,
        roughness: 0.1,
        metalness: 0.1,
      }),
    [glassColor]
  );

  const handleMat = useMemo(
    () => new THREE.MeshStandardMaterial({ color: "#888888", roughness: 0.3, metalness: 0.7 }),
    []
  );

  const pivotX = hingeSide === "left" ? -w / 4 : w / 4;
  const sashOffsetX = hingeSide === "left" ? (w * 0.48) / 2 : -(w * 0.48) / 2;
  const handleX = hingeSide === "left" ? (w * 0.48) * 0.35 : -(w * 0.48) * 0.35;
  const handleY = 0;

  return (
    <group>
      <ambientLight intensity={0.5} />
      <directionalLight position={[3, 3, 5]} intensity={1} castShadow />

      {/* Ana kasa */}
      <mesh geometry={frameGeo} material={pvcMat} castShadow receiveShadow position={[0, 0, -depth * 0.4]} />

      {/* Açılabilir kanat */}
      <group position={[pivotX, 0, 0]} rotation={[0, openAngle * (hingeSide === "left" ? 1 : -1), 0]}>
        <group position={[sashOffsetX, 0, depth * 0.02]}>
          <mesh geometry={sashGeo} material={pvcMat} castShadow receiveShadow />

          {/* Cam */}
          {glassVisible && (
            <mesh material={glassMat}>
              <boxGeometry args={[w * 0.48 - 2 * sashWidth, h * 0.95 - 2 * sashWidth, 0.006]} />
            </mesh>
          )}

          {/* Kol */}
          <group position={[handleX, handleY, depth * 0.4 + 0.01]}>
            <mesh material={handleMat}>
              <boxGeometry args={[0.06, 0.01, 0.015]} />
            </mesh>
          </group>
        </group>
      </group>

      {/* Pervaz */}
      {showPervaz && (
        <mesh position={[0, h / 2 + frameThickness / 2, 0]}>
          <boxGeometry args={[w + 0.15, 0.025, 0.02]} />
          <meshStandardMaterial color={pvcColor} roughness={0.6} metalness={0.04} />
        </mesh>
      )}

      {/* Denizlik */}
      {showDenizlik && (
        <mesh position={[0, -h / 2 - frameThickness / 2 - 0.015, 0]}>
          <boxGeometry args={[w + 0.18, 0.03, 0.025]} />
          <meshStandardMaterial color={pvcColor} roughness={0.6} metalness={0.04} />
        </mesh>
      )}
    </group>
  );
}

export default function Window3D(props: Window3DProps) {
  return (
    <Canvas
      style={{ width: "100%", height: "400px", background: "#f5f5f5" }}
      camera={{ position: [0, 0, 2.5], fov: 50 }}
      shadows
    >
      <WindowModel {...props} />
      <OrbitControls enablePan={false} minDistance={2} maxDistance={5} />
      <Environment preset="apartment" />
    </Canvas>
  );
}
