import * as Cesium from "cesium";
import "cesium/Build/Cesium/Widgets/widgets.css";

import { parseTle } from "./parseTle";
import { parseIsl } from "./parseIsl";
import { propagateAll } from "./orbit";
import { buildGraph, shortestPath } from "./graph";
import type { SatPosition } from "./types";

function toCartesian(position: SatPosition): Cesium.Cartesian3 {
  return Cesium.Cartesian3.fromDegrees(
    position.lon,
    position.lat,
    position.heightMeters
  );
}

function clamp01(value: number): number {
  return Math.min(Math.max(value, 0), 1);
}

function getRoutePoint(
  routePoints: Cesium.Cartesian3[],
  progress: number
): Cesium.Cartesian3 | undefined {
  if (routePoints.length === 0) return undefined;
  if (routePoints.length === 1) return routePoints[0];

  const clamped = clamp01(progress);
  if (clamped >= 1) return routePoints[routePoints.length - 1];

  const totalSegments = routePoints.length - 1;
  const scaled = clamped * totalSegments;
  const segmentIndex = Math.min(Math.floor(scaled), totalSegments - 1);
  const segmentT = scaled - segmentIndex;

  return Cesium.Cartesian3.lerp(
    routePoints[segmentIndex],
    routePoints[segmentIndex + 1],
    segmentT,
    new Cesium.Cartesian3()
  );
}

function getRouteTrail(
  routePoints: Cesium.Cartesian3[],
  progress: number
): Cesium.Cartesian3[] {
  if (routePoints.length === 0) return [];
  if (routePoints.length === 1) return [routePoints[0]];

  const clamped = clamp01(progress);
  const totalSegments = routePoints.length - 1;
  const scaled = clamped * totalSegments;
  const segmentIndex = Math.min(Math.floor(scaled), totalSegments - 1);
  const segmentT = scaled - segmentIndex;

  const trail = [routePoints[0]];

  for (let i = 1; i <= segmentIndex; i++) {
    trail.push(routePoints[i]);
  }

  if (clamped < 1) {
    trail.push(
      Cesium.Cartesian3.lerp(
        routePoints[segmentIndex],
        routePoints[segmentIndex + 1],
        segmentT,
        new Cesium.Cartesian3()
      )
    );
  }

  return trail;
}

function getRouteStatus(path: number[], progress: number): string {
  if (path.length < 2) return "No route";

  const hopCount = path.length - 1;
  const clamped = clamp01(progress);
  const completedHops = Math.min(Math.floor(clamped * hopCount), hopCount);

  if (clamped >= 1) {
    return `Route complete  ${path[0]} -> ${path[path.length - 1]}`;
  }

  return `Routing  ${path[0]} -> ${path[path.length - 1]}  hop ${
    completedHops + 1
  }/${hopCount}`;
}

function getLabelVisible(
  show: Cesium.Property | boolean | undefined,
  time: Cesium.JulianDate
): boolean {
  if (typeof show === "boolean") return show;
  return show?.getValue(time) ?? false;
}

export async function runApp() {
  const src = 0;
  const dst = 400;

  const viewer = new Cesium.Viewer("app", {
    baseLayer: Cesium.ImageryLayer.fromProviderAsync(
      Cesium.TileMapServiceImageryProvider.fromUrl(
        Cesium.buildModuleUrl("Assets/Textures/NaturalEarthII")
      )
    ),
    baseLayerPicker: false,
    animation: false,
    timeline: false,
    geocoder: false,
    homeButton: true,
    sceneModePicker: true,
    navigationHelpButton: false,
    shouldAnimate: false,
  });

  const [tleText, islText] = await Promise.all([
    fetch("/tles.txt").then((r) => r.text()),
    fetch("/isls.txt").then((r) => r.text()),
  ]);

  const sats = parseTle(tleText);
  const edges = parseIsl(islText);
  const positions = propagateAll(sats, new Date());
  const posMap = new Map(positions.map((p) => [p.id, p]));

  for (const p of positions) {
    const isSource = p.id === src;
    const isDestination = p.id === dst;

    viewer.entities.add({
      id: `sat-${p.id}`,
      position: toCartesian(p),
      point: {
        pixelSize: isSource || isDestination ? 10 : 6,
        color: isSource
          ? Cesium.Color.LIME
          : isDestination
            ? Cesium.Color.ORANGE
            : Cesium.Color.CYAN,
        outlineColor: Cesium.Color.BLACK,
        outlineWidth: 1,
      },
      label: {
        text: `${p.id}`,
        font: "12px sans-serif",
        show: false,
        pixelOffset: new Cesium.Cartesian2(0, -14),
      },
    });
  }

  for (const e of edges) {
    const a = posMap.get(e.a);
    const b = posMap.get(e.b);
    if (!a || !b) continue;

    viewer.entities.add({
      id: `isl-${e.a}-${e.b}`,
      polyline: {
        positions: [
          toCartesian(a),
          toCartesian(b),
        ],
        width: 1,
        material: Cesium.Color.CYAN.withAlpha(0.35),
      },
    });
  }

  const graph = buildGraph(edges);
  const path = shortestPath(graph, src, dst);
  const routePoints = path
    .map((id) => posMap.get(id))
    .filter((position): position is SatPosition => position !== undefined)
    .map(toCartesian);

  if (routePoints.length > 1) {
    const routeState = { progress: 0 };

    viewer.entities.add({
      id: "route-trail",
      polyline: {
        positions: new Cesium.CallbackProperty(
          () => getRouteTrail(routePoints, routeState.progress),
          false
        ),
        width: 5,
        material: new Cesium.PolylineGlowMaterialProperty({
          glowPower: 0.18,
          color: Cesium.Color.YELLOW.withAlpha(0.95),
        }),
      },
    });

    viewer.entities.add({
      id: "route-head",
      position: new Cesium.CallbackPositionProperty(
        () => getRoutePoint(routePoints, routeState.progress),
        false
      ),
      point: {
        pixelSize: 12,
        color: Cesium.Color.WHITE,
        outlineColor: Cesium.Color.YELLOW,
        outlineWidth: 3,
      },
      label: {
        text: new Cesium.CallbackProperty(
          () => getRouteStatus(path, routeState.progress),
          false
        ),
        font: "12px sans-serif",
        fillColor: Cesium.Color.WHITE,
        outlineColor: Cesium.Color.BLACK,
        outlineWidth: 3,
        showBackground: true,
        backgroundColor: Cesium.Color.BLACK.withAlpha(0.65),
        pixelOffset: new Cesium.Cartesian2(18, -20),
      },
    });

    const routeDurationMs = Math.max(7000, (routePoints.length - 1) * 280);
    const startTime = performance.now();

    const animateRoute = (now: number) => {
      const elapsed = Math.min(now - startTime, routeDurationMs);
      routeState.progress = elapsed / routeDurationMs;

      if (elapsed < routeDurationMs) {
        requestAnimationFrame(animateRoute);
      }
    };

    requestAnimationFrame(animateRoute);
  }

  viewer.zoomTo(viewer.entities);

  viewer.screenSpaceEventHandler.setInputAction((click: any) => {
    const picked = viewer.scene.pick(click.position);
    if (!picked || !picked.id) return;

    const entity = picked.id as Cesium.Entity;
    if (entity.label) {
      const currentShow = getLabelVisible(
        entity.label.show,
        viewer.clock.currentTime
      );
      entity.label.show = new Cesium.ConstantProperty(!currentShow);
    }
  }, Cesium.ScreenSpaceEventType.LEFT_CLICK);
}
