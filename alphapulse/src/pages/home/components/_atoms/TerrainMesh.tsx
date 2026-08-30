import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { Html, OrbitControls } from "@react-three/drei";
import * as THREE from "three";
import type { DailyBar, FeatureRow } from "@/types/api";

interface TerrainMeshProps {
  features: FeatureRow[];
  daily?: DailyBar[];
  predLabel?: number | null;
  autoRotate: boolean;
}

const FEATURE_KEYS: (keyof FeatureRow)[] = [
  "ma5", "ma10", "ma20", "ma60",
  "macd_dif", "macd_dea", "macd_bar", "rsi",
  "boll_upper", "boll_mid", "boll_lower", "boll_width",
  "atr",
  "volume_ma5", "volume_ratio",
  "ret_1d", "ret_5d", "ret_20d", "volatility",
  "kdj_k", "kdj_d", "kdj_j",
];

const PLANE_W = 14;
const PLANE_H = 6;
const HEIGHT_AMP = 1.2;

export default function TerrainMesh({
  features,
  daily,
  predLabel,
  autoRotate,
}: TerrainMeshProps) {
  const groupRef = useRef<THREE.Group | null>(null);

  const { heightGrid, days, feats } = useMemo(() => {
    const d = features.length;
    const f = FEATURE_KEYS.length;
    if (d === 0) {
      return { heightGrid: new Float32Array(0), days: 0, feats: 0 };
    }

    const mins = new Array(f).fill(Infinity);
    const maxs = new Array(f).fill(-Infinity);

    for (const row of features) {
      for (let j = 0; j < f; j++) {
        const v = Number(row[FEATURE_KEYS[j]] ?? 0);
        if (Number.isFinite(v)) {
          if (v < mins[j]) mins[j] = v;
          if (v > maxs[j]) maxs[j] = v;
        }
      }
    }

    const g = new Float32Array(d * f);
    for (let i = 0; i < d; i++) {
      for (let j = 0; j < f; j++) {
        const v = Number(features[i][FEATURE_KEYS[j]] ?? 0);
        const range = maxs[j] - mins[j] || 1;
        const norm = Number.isFinite(v) ? (v - mins[j]) / range : 0.5;
        g[i * f + j] = norm;
      }
    }

    return { heightGrid: g, days: d, feats: f };
  }, [features]);

  const geometry = useMemo(() => {
    if (days === 0 || feats === 0) return null;

    const geom = new THREE.PlaneGeometry(
      PLANE_W,
      PLANE_H,
      Math.max(1, days - 1),
      Math.max(1, feats - 1),
    );
    geom.rotateX(-Math.PI / 2);

    const pos = geom.attributes.position as THREE.BufferAttribute;
    for (let j = 0; j < feats; j++) {
      for (let i = 0; i < days; i++) {
        const idx = j * days + i;
        const norm = heightGrid[i * feats + j];
        pos.setY(idx, norm * HEIGHT_AMP);
      }
    }
    pos.needsUpdate = true;
    geom.computeVertexNormals();
    return geom;
  }, [days, feats, heightGrid]);

  const priceLine = useMemo(() => {
    if (!daily || daily.length < 2) return null;

    const closes = daily.map((b) => Number(b.close));
    const finite = closes.filter((v) => Number.isFinite(v));
    if (finite.length < 2) return null;

    const lo = Math.min(...finite);
    const hi = Math.max(...finite);
    const range = hi - lo || 1;
    const n = closes.length;
    const verts: number[] = [];

    for (let i = 0; i < n; i++) {
      const x = -PLANE_W / 2 + (i / (n - 1)) * PLANE_W;
      const y = HEIGHT_AMP + 0.3 + ((closes[i] - lo) / range) * 0.8;
      verts.push(x, y, 0);
    }

    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(verts, 3));
    return g;
  }, [daily]);

  const priceMarkers = useMemo(() => {
    if (!daily || daily.length < 2) return [] as Array<{ x: number; y: number; price: number }>;

    const closes = daily.map((b) => Number(b.close));
    const finite = closes.filter((v) => Number.isFinite(v));
    if (finite.length < 2) return [];

    const lo = Math.min(...finite);
    const hi = Math.max(...finite);
    const range = hi - lo || 1;
    const indices = Array.from(new Set([0, Math.floor(closes.length / 2), closes.length - 1]));

    return indices
      .map((i) => {
        const close = closes[i];
        if (!Number.isFinite(close)) return null;
        const x = -PLANE_W / 2 + (i / (closes.length - 1)) * PLANE_W;
        const y = HEIGHT_AMP + 0.48 + ((close - lo) / range) * 0.8;
        return { x, y, price: close };
      })
      .filter((v): v is { x: number; y: number; price: number } => v !== null);
  }, [daily]);

  const wireColor =
    predLabel === 2 || predLabel === 1
      ? "#9BD9A6"
      : predLabel === 0 || predLabel === -1
        ? "#E9A4A4"
        : "#E8E6E1";

  useFrame((_, delta) => {
    if (groupRef.current && autoRotate) {
      groupRef.current.rotation.y += delta * 0.05;
    }
  });

  if (!geometry || days === 0) return null;

  return (
    <>
      <ambientLight intensity={0.6} />

      <OrbitControls
        enablePan={false}
        enableZoom
        minDistance={7}
        maxDistance={18}
        minPolarAngle={Math.PI / 5}
        maxPolarAngle={Math.PI / 2.1}
        rotateSpeed={0.4}
        zoomSpeed={0.5}
      />

      <group ref={groupRef} rotation={[0.35, 0, 0]}>
        <mesh geometry={geometry}>
          <meshBasicMaterial
            color={wireColor}
            wireframe
            transparent
            opacity={0.45}
          />
        </mesh>

        <mesh position={[0, -0.05, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={[PLANE_W, PLANE_H, 20, 10]} />
          <meshBasicMaterial
            color="#4A4945"
            wireframe
            transparent
            opacity={0.2}
          />
        </mesh>

        {priceLine && (
          <line>
            <bufferGeometry attach="geometry" {...priceLine} />
            <lineBasicMaterial
              attach="material"
              color="#D9A86C"
              transparent
              opacity={1}
              linewidth={3}
            />
          </line>
        )}

        {priceMarkers.map((marker, index) => (
          <group key={index} position={[marker.x, marker.y, 0]}>
            <mesh position={[0, -0.18, 0]}>
              <sphereGeometry args={[0.05, 8, 8]} />
              <meshBasicMaterial color="#D9A86C" />
            </mesh>
            <Html
              transform
              sprite
              distanceFactor={10}
              position={[0, 0, 0]}
              occlude={false}
            >
              <div
                style={{
                  color: "#E8E6E1",
                  fontSize: "10px",
                  fontFamily: "JetBrains Mono, monospace",
                  whiteSpace: "nowrap",
                  letterSpacing: "0",
                  textShadow: "0 0 8px rgba(0,0,0,0.45)",
                }}
              >
                {marker.price.toFixed(2)}
              </div>
            </Html>
          </group>
        ))}

        <mesh position={[PLANE_W / 2 - 0.03, HEIGHT_AMP * 0.5, 0]}>
          <planeGeometry args={[0.03, HEIGHT_AMP * 1.2, 1, 4]} />
          <meshBasicMaterial
            color="#D9A86C"
            transparent
            opacity={0.6}
            side={THREE.DoubleSide}
          />
        </mesh>
      </group>
    </>
  );
}
