/// <reference types="vite/client" />
/// <reference types="@react-three/fiber" />

// Extend JSX with react-three-fiber elements
declare global {
  namespace JSX {
    interface IntrinsicElements {
      group: import('@react-three/fiber').Object3DNode<THREE.Group, typeof THREE.Group>
      mesh: import('@react-three/fiber').Object3DNode<THREE.Mesh, typeof THREE.Mesh>
      ambientLight: import('@react-three/fiber').Object3DNode<THREE.AmbientLight, typeof THREE.AmbientLight>
      directionalLight: import('@react-three/fiber').Object3DNode<THREE.DirectionalLight, typeof THREE.DirectionalLight>
      pointLight: import('@react-three/fiber').Object3DNode<THREE.PointLight, typeof THREE.PointLight>
      spotLight: import('@react-three/fiber').Object3DNode<THREE.SpotLight, typeof THREE.SpotLight>
      boxGeometry: import('@react-three/fiber').BufferGeometryNode<THREE.BoxGeometry, typeof THREE.BoxGeometry>
      sphereGeometry: import('@react-three/fiber').BufferGeometryNode<THREE.SphereGeometry, typeof THREE.SphereGeometry>
      planeGeometry: import('@react-three/fiber').BufferGeometryNode<THREE.PlaneGeometry, typeof THREE.PlaneGeometry>
      cylinderGeometry: import('@react-three/fiber').BufferGeometryNode<THREE.CylinderGeometry, typeof THREE.CylinderGeometry>
      meshStandardMaterial: import('@react-three/fiber').MaterialNode<THREE.MeshStandardMaterial, typeof THREE.MeshStandardMaterial>
      meshBasicMaterial: import('@react-three/fiber').MaterialNode<THREE.MeshBasicMaterial, typeof THREE.MeshBasicMaterial>
      meshPhongMaterial: import('@react-three/fiber').MaterialNode<THREE.MeshPhongMaterial, typeof THREE.MeshPhongMaterial>
      lineBasicMaterial: import('@react-three/fiber').MaterialNode<THREE.LineBasicMaterial, typeof THREE.LineBasicMaterial>
    }
  }
}
