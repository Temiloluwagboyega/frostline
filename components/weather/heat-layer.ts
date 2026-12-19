import L from "leaflet";

export interface HeatPoint {
  lat: number;
  lng: number;
  /** 0–1 */
  weight: number;
}

/**
 * Small canvas heatmap: grey alpha blobs are drawn first, then each pixel's
 * alpha is mapped onto a colour ramp. No dependencies.
 */
export class HeatLayer extends L.Layer {
  private points: HeatPoint[] = [];
  private canvas?: HTMLCanvasElement;
  private ramp?: Uint8ClampedArray;
  private frame = 0;

  setPoints(points: HeatPoint[]) {
    this.points = points;
    this.redraw();
    return this;
  }

  onAdd(map: L.Map) {
    const c = L.DomUtil.create("canvas", "leaflet-zoom-hide");
    c.style.pointerEvents = "none";
    c.style.position = "absolute";
    this.canvas = c;
    map.getPanes().overlayPane.appendChild(c);
    map.on("moveend zoomend resize", this.redraw, this);
    this.redraw();
    return this;
  }

  onRemove(map: L.Map) {
    map.off("moveend zoomend resize", this.redraw, this);
    this.canvas?.remove();
    this.canvas = undefined;
    cancelAnimationFrame(this.frame);
    return this;
  }

  private getRamp() {
    if (this.ramp) return this.ramp;
    const c = document.createElement("canvas");
    c.width = 256;
    c.height = 1;
    const ctx = c.getContext("2d")!;
    const g = ctx.createLinearGradient(0, 0, 256, 0);
    g.addColorStop(0.0, "rgba(43,121,184,0)");
    g.addColorStop(0.25, "rgba(95,182,232,0.55)");
    g.addColorStop(0.5, "rgba(240,169,43,0.75)");
    g.addColorStop(0.8, "rgba(255,91,20,0.85)");
    g.addColorStop(1.0, "rgba(255,226,210,0.95)");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 256, 1);
    this.ramp = ctx.getImageData(0, 0, 256, 1).data;
    return this.ramp;
  }

  private redraw = () => {
    cancelAnimationFrame(this.frame);
    this.frame = requestAnimationFrame(() => this.draw());
  };

  private draw() {
    const map = this._map;
    const c = this.canvas;
    if (!map || !c) return;
    const size = map.getSize();
    c.width = size.x;
    c.height = size.y;
    L.DomUtil.setPosition(c, map.containerPointToLayerPoint([0, 0]));
    const ctx = c.getContext("2d", { willReadFrequently: true });
    if (!ctx || !this.points.length) return;
    // Radius grows with zoom so the heat reads as neighbourhoods, not dots.
    const r = Math.max(28, Math.min(110, 6 * Math.pow(1.35, map.getZoom() - 6)));
    for (const p of this.points) {
      const pt = map.latLngToContainerPoint([p.lat, p.lng]);
      if (pt.x < -r || pt.y < -r || pt.x > size.x + r || pt.y > size.y + r) continue;
      const g = ctx.createRadialGradient(pt.x, pt.y, 0, pt.x, pt.y, r);
      g.addColorStop(0, `rgba(0,0,0,${0.25 + 0.6 * p.weight})`);
      g.addColorStop(1, "rgba(0,0,0,0)");
      ctx.fillStyle = g;
      ctx.fillRect(pt.x - r, pt.y - r, r * 2, r * 2);
    }
    const img = ctx.getImageData(0, 0, size.x, size.y);
    const d = img.data;
    const ramp = this.getRamp();
    for (let i = 0; i < d.length; i += 4) {
      const a = d[i + 3];
      if (!a) continue;
      const j = Math.min(255, a) * 4;
      d[i] = ramp[j];
      d[i + 1] = ramp[j + 1];
      d[i + 2] = ramp[j + 2];
      d[i + 3] = ramp[j + 3];
    }
    ctx.putImageData(img, 0, 0);
  }
}
