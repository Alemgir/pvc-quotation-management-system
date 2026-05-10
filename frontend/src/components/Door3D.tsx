// @ts-nocheck
import React, { useMemo } from "react";
import { Canvas } from "@react-three/fiber";
import { OrbitControls, Environment } from "@react-three/drei";
import * as THREE from "three";

interface Door3DProps {
  widthMm?: number;
  heightMm?: number;
  colorHex?: string;
  openRatio?: number;
  hinge?: string;
  handleHeightRatio?: number;
  showPervaz?: boolean;
}

function DoorModel({
  widthMm = 900,
  heightMm = 2100,
  colorHex = "#ffffff",
  openRatio = 0,
  hinge = "left",
  handleHeightRatio = 0.5,
  showPervaz = false,
}: Door3DProps) {
  const w = widthMm / 1000;
  const h = heightMm / 1000;
  const depth = 0.04;
  const frameThickness = 0.06;

  const pvcColor = useMemo(() => new THREE.Color(colorHex), [colorHex]);
  const hingeSide = hinge === "right" ? "right" : "left";
  const openAngle = openRatio * Math.PI * 0.4;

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

    return new THREE.ExtrudeGeometry(shape, { depth: depth, bevelEnabled: false });
  }, [w, h, depth, frameThickness]);

  const leafMat = useMemo(
    () => new THREE.MeshStandardMaterial({ color: pvcColor, roughness: 0.6, metalness: 0.05 }),
    [pvcColor]
  );

  const handleMat = useMemo(
    () => new THREE.MeshStandardMaterial({ color: "#888888", roughness: 0.3, metalness: 0.7 }),
    []
  );

  const pivotX = hingeSide === "left" ? -w / 2 : w / 2;
  const handleX = hingeSide === "left" ? w * 0.4 : -w * 0.4;
  const handleY = (h * handleHeightRatio - h / 2) * 0.9;

  return (
    <group>
      <ambientLight intensity={0.5} />
      <directionalLight position={[3, 3, 5]} intensity={1} castShadow />

      {/* Kasa */}
      <mesh geometry={frameGeo} position={[0, 0, -depth / 2]} castShadow receiveShadow>
        <meshStandardMaterial color={pvcColor} roughness={0.58} metalness={0.05} />
      </mesh>

      {/* Kanat */}
      <group position={[pivotX, 0, 0]} rotation={[0, openAngle * (hingeSide === "left" ? 1 : -1), 0]}>
        <group position={[hingeSide === "left" ? w / 2 : -w / 2, 0, 0]}>
          <mesh castShadow receiveShadow material={leafMat}>
            <boxGeometry args={[w, h, depth]} />
          </mesh>

          {/* Kol */}
          <group position={[handleX, handleY, depth / 2 + 0.015]}>
            <mesh material={handleMat} castShadow receiveShadow>
              <boxGeometry args={[0.08, 0.015, 0.025]} />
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
    </group>
  );
}

export default function Door3D(props: Door3DProps) {
  return (
    <Canvas
      style={{ width: "100%", height: "400px", background: "#f5f5f5" }}
      camera={{ position: [0, 0, 3], fov: 50 }}
      shadows
    >
      <DoorModel {...props} />
      <OrbitControls enablePan={false} minDistance={2} maxDistance={5} />
      <Environment preset="apartment" />
    </Canvas>
  );
}
