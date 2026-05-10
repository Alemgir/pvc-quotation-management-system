// src/global.d.ts
import "@react-three/fiber";

export {};

declare global {
  namespace JSX {
    interface IntrinsicElements {
      "model-viewer": React.DetailedHTMLProps<
        React.HTMLAttributes<HTMLElement>,
        HTMLElement
      > & {
        src?: string;
        alt?: string;
        "camera-controls"?: boolean;
        "auto-rotate"?: boolean;
        ar?: boolean;
        "shadow-intensity"?: string | number;
      };
      // React Three Fiber elements
      group: any;
      mesh: any;
      ambientLight: any;
      directionalLight: any;
      boxGeometry: any;
      meshStandardMaterial: any;
      planeGeometry: any;
      sphereGeometry: any;
      cylinderGeometry: any;
    }
  }
}
