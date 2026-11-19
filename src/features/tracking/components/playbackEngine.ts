import L from "leaflet";

/**
 * Engine phát lại hành trình chạy bằng requestAnimationFrame, tách khỏi React:
 * marker/polyline/camera cập nhật trực tiếp qua Leaflet mỗi frame, còn React chỉ
 * nhận tiến trình đã throttle (~5Hz) để vẽ slider/history — không lag, không chớp.
 *
 * - Lộ trình được tách theo TỪNG ĐOẠN LIÊN TIẾP (khe hở của map matching > GAP_BREAK_M
 *   không được nối bằng đường thẳng giả); quãng đường nối gap không cộng vào tổng,
 *   marker nhảy qua khe thay vì chạy chậm dọc một đoạn đường không có thật.
 * - Camera "theo xe" pan từng frame bằng setView(animate:false) thay vì flyTo liên tục;
 *   kéo/zoom bản đồ sẽ tự tắt theo dõi.
 */

export type PlaybackProgress = {
  /** Vị trí cursor trên tuyến, 0..1 theo chiều dài đường. */
  p: number;
  /** Index điểm GPS tương ứng (để highlight lịch sử). */
  gpsIndex: number;
  speedKmh: number;
  distanceKm: number;
  /** Thời gian nội suy theo GPS (epoch ms) — null khi thiếu dữ liệu giờ. */
  clockMs: number | null;
};

export type PlaybackGpsPoint = {
  /** Epoch ms của điểm GPS. */
  t: number;
  /** Tốc độ thực (km/h). */
  s: number;
  /** Tỉ lệ dọc tuyến (0..1) — tính bằng cách chiếu điểm GPS lên path. */
  f: number;
};

export type PlaybackTrip = {
  coords: [number, number][];
  /** Các đoạn liên tiếp [startIdx, endIdx] — không nối giả qua khe hở. */
  segments: Array<[number, number]>;
  gps: PlaybackGpsPoint[];
};

export type PlaybackEngineHooks = {
  onProgress(progress: PlaybackProgress): void;
  onFollowChange(follow: boolean): void;
  onPlayingChange(playing: boolean): void;
};

/** Nén thời gian: ×1 phát trọn chuyến ~2 giờ trong ~2 phút. */
const TIME_SCALE = 60;
/** Tốc độ dự phòng khi chưa có điểm GPS. */
const FALLBACK_SPEED_KMH = 30;
/** Hệ số làm mượt góc quay (EMA) chống giật marker. */
const HEADING_EMA = 0.12;
/** Nhìn trước chừng này mét dọc tuyến khi tính góc quay (đủ êm, không vượt khúc quẹo). */
const BEARING_LOOKAHEAD_M = 8;
/** Cửa sổ (giờ chuyến) để coi là "đang chạy thật" khi cập nhật hướng mũi tên. */
const HEADING_STILL_WINDOW_MS = 1500;
/** Nhích chưa tới ngưỡng này trong cửa sổ trên = đang đỗ → giữ nguyên hướng. */
const HEADING_STILL_MIN_M = 1.5;
/** Chu kỳ đẩy tiến trình sang React. */
const PUBLISH_MS = 200;
/** Vượt ngưỡng này giữa 2 đỉnh kề nhau → tách polyline (khe hở map matching). */
export const GAP_BREAK_M = 250;

const BRAND_DONE = "#6d28d9";
const BRAND_TODO = "#c4b5fd";

export function haversineMeters(a: [number, number], b: [number, number]) {
  const R = 6371000;
  const dLat = ((b[0] - a[0]) * Math.PI) / 180;
  const dLng = ((b[1] - a[1]) * Math.PI) / 180;
  const la = (a[0] * Math.PI) / 180;
  const lb = (b[0] * Math.PI) / 180;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(la) * Math.cos(lb) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

/** Nội suy góc theo cung ngắn nhất (tránh quay vòng 350°→10°). */
function lerpAngle(from: number, to: number, t: number) {
  return from + ((((to - from + 540) % 360) - 180) * t);
}

/**
 * Đạo hàm cho nội suy Hermite đơn điệu (Fritsch–Carlson).
 * Nhờ vậy vận tốc của marker LIÊN TỤC giữa các mốc GPS (30 giây/mốc) thay vì
 * đổi tốc độ đột ngột ở từng mốc — hết cảm giác "khựng rồi đi".
 */
function monotoneTangents(times: number[], dists: number[]): number[] {
  const n = times.length;
  const tangents = new Array<number>(n).fill(0);
  if (n < 2) return tangents;
  const h = new Array<number>(n - 1);
  const delta = new Array<number>(n - 1);
  for (let k = 0; k < n - 1; k++) {
    h[k] = Math.max(1, times[k + 1] - times[k]);
    delta[k] = (dists[k + 1] - dists[k]) / h[k];
  }
  tangents[0] = delta[0];
  tangents[n - 1] = delta[n - 2];
  for (let k = 1; k < n - 1; k++) {
    if (delta[k - 1] * delta[k] <= 0) {
      tangents[k] = 0; // đổi chiều/đứng yên → không vượt qua giá trị mốc
      continue;
    }
    const w1 = 2 * h[k] + h[k - 1];
    const w2 = h[k] + 2 * h[k - 1];
    tangents[k] = (w1 + w2) / (w1 / delta[k - 1] + w2 / delta[k]);
  }
  return tangents;
}

function clamp01(v: number) {
  return Math.max(0, Math.min(1, v));
}

const ARROW_SVG =
  '<svg width="34" height="34" viewBox="0 0 24 24"><path d="M12 2.2 19.6 20.4 12 16.6 4.4 20.4Z" fill="#7c3aed" stroke="#fff" stroke-width="1.7" stroke-linejoin="round"/></svg>';

function vehicleIcon() {
  return L.divIcon({
    className: "",
    html: `<div class="playback-veh"><div class="playback-veh-speed"><i>⚡</i><span class="playback-chip-speed">0</span> km/h</div><div class="playback-veh-arrow">${ARROW_SVG}</div></div>`,
    iconSize: [40, 62],
    iconAnchor: [20, 41],
  });
}

function pinIcon(kind: "start" | "end") {
  return L.divIcon({
    className: "",
    html: `<div class="playback-pin ${kind}"><span>${kind === "start" ? "▶" : "✓"}</span></div>`,
    iconSize: [26, 26],
    iconAnchor: [13, 22],
  });
}

export class PlaybackEngine {
  private map: L.Map;
  private hooks: PlaybackEngineHooks;

  private coords: [number, number][] = [];
  private cum: number[] = [];
  private totalM = 0;
  private segments: Array<[number, number]> = [];
  private gps: PlaybackGpsPoint[] = [];
  /** Tốc độ hiển thị: dùng số đo GPS, nếu thiếu/0 thì ước lượng theo quỹ đạo + thời gian. */
  private effSpeeds: number[] = [];
  /** Quãng đường (m) tại từng mốc GPS — dùng nội suy Hermite đơn điệu. */
  private dists: number[] = [];
  /** Đạo hàm quãng đường theo thời gian (m/ms) tại từng mốc. */
  private tangents: number[] = [];
  /** Cursor thời gian phát (epoch ms) — tiến theo thời gian thật × TIME_SCALE. */
  private timeMs = 0;
  private timeStart = 0;
  private timeEnd = 0;

  private layers: L.Layer[] = [];
  private lineDone: L.Polyline | null = null;
  private lineTodo: L.Polyline | null = null;
  private marker: L.Marker | null = null;

  private rafId = 0;
  private timerId = 0;
  private lastFrame: number | null = null;
  private lastPublish = 0;
  private dirty = false;
  private loaded = false;

  /** Anchor đồng hồ thật: tránh trôi/khựng khi rAF bị throttle (tab nền, cửa sổ che). */
  private anchorAt: number | null = null;
  private anchorTimeMs = 0;

  private playing = false;
  private mult = 1;
  private follow = true;
  private routeVisible = true;
  private p = 0;
  private heading: number | null = null;
  /** Hướng đích gần nhất — giữ lại để mũi tên quay nốt khi xe đứng yên. */
  private headingTarget: number | null = null;

  constructor(map: L.Map, hooks: PlaybackEngineHooks) {
    this.map = map;
    this.hooks = hooks;
    map.on("dragstart", this.disableFollow);
    map.on("zoomstart", this.disableFollow);
    document.addEventListener("visibilitychange", this.onVisibilityChange);
    this.rafId = requestAnimationFrame(this.tick);
    // Dự phòng khi rAF bị trình duyệt throttle: vẫn tiến theo đồng hồ thật.
    this.timerId = window.setInterval(this.fallbackTick, 250);
  }

  destroy() {
    cancelAnimationFrame(this.rafId);
    window.clearInterval(this.timerId);
    document.removeEventListener("visibilitychange", this.onVisibilityChange);
    this.clearLayers();
    this.map.off("dragstart", this.disableFollow);
    this.map.off("zoomstart", this.disableFollow);
  }

  /** Tab bị ẩn → tạm dừng để không nhảy vọt khi quay lại. */
  private onVisibilityChange = () => {
    if (document.visibilityState === "hidden" && this.playing) this.setPlaying(false);
  };

  private fallbackTick = () => {
    if (!this.playing || !this.loaded) return;
    this.advance(performance.now());
    this.render();
    this.publish();
  };

  private resetAnchor() {
    this.anchorAt = null;
  }

  /** Nạp dữ liệu chuyến (null = xóa sạch). An toàn để gọi lại khi dữ liệu đổi. */
  load(trip: PlaybackTrip | null) {
    this.clearLayers();
    this.p = 0;
    this.heading = null;
    this.headingTarget = null;
    if (this.playing) {
      this.playing = false;
      this.hooks.onPlayingChange(false);
    }
    this.loaded = !!trip && trip.coords.length >= 2;
    if (!this.loaded) {
      this.coords = [];
      this.cum = [];
      this.segments = [];
      this.gps = [];
      this.totalM = 0;
      this.publish(true);
      return;
    }
    this.coords = trip.coords;
    this.segments = trip.segments.length ? trip.segments : [[0, trip.coords.length - 1]];
    this.gps = trip.gps;
    // Quãng đường chỉ cộng trong từng đoạn; bước nối hai đoạn (gap) dài 0 m nên
    // không làm tổng km ảo và marker không bò dọc khoảng không có GPS.
    const segmentStarts = new Set(this.segments.map(([start]) => start));
    this.cum = [0];
    for (let i = 1; i < this.coords.length; i++) {
      const step = segmentStarts.has(i) ? 0 : haversineMeters(this.coords[i - 1], this.coords[i]);
      this.cum.push(this.cum[i - 1] + step);
    }
    this.totalM = this.cum[this.cum.length - 1] || 0;

    // Tốc độ hiển thị: GPS có số đo thì dùng; thiếu/0 thì ước lượng từ quỹ đạo/thời gian
    // (dữ liệu test có chuyến toàn SpeedKmh = 0 — vẫn phải phát bình thường).
    this.effSpeeds = this.gps.map((point, k) => {
      if (point.s > 0.5) return point.s;
      const j = k + 1 < this.gps.length ? k + 1 : k - 1;
      if (j < 0) return FALLBACK_SPEED_KMH;
      const a = this.gps[Math.min(k, j)];
      const b = this.gps[Math.max(k, j)];
      const dm = Math.abs(b.f - a.f) * this.totalM;
      const ds = Math.abs(b.t - a.t) / 1000;
      if (ds <= 0) return FALLBACK_SPEED_KMH;
      return Math.min(160, Math.max(5, (dm / ds) * 3.6));
    });

    this.timeStart = this.gps[0]?.t ?? 0;
    this.timeEnd = this.gps[this.gps.length - 1]?.t ?? this.timeStart;
    this.timeMs = this.timeStart;

    // Quãng đường tại từng mốc (đơn điệu không giảm — đảm bảo đảo ngược thời gian được)
    // + đạo hàm Hermite để vận tốc liên tục giữa các mốc GPS.
    let maxDist = 0;
    this.dists = this.gps.map((point) => {
      maxDist = Math.max(maxDist, point.f * this.totalM);
      return maxDist;
    });
    this.tangents = monotoneTangents(
      this.gps.map((point) => point.t),
      this.dists,
    );
    this.resetAnchor();

    this.buildLayers();
    this.map.fitBounds(L.latLngBounds(this.coords), { padding: [40, 40] });
    this.dirty = true;
    this.publish(true);
  }

  setPlaying(value: boolean) {
    if (!this.loaded) return;
    if (value && this.p >= 1) {
      // Phát lại từ đầu khi đã tới đích.
      this.p = 0;
      this.timeMs = this.timeStart;
      this.heading = null;
      this.headingTarget = null;
      this.dirty = true;
    }
    if (this.playing === value) return;
    this.playing = value;
    this.lastFrame = null;
    this.resetAnchor();
    this.hooks.onPlayingChange(value);
  }

  setSpeedMult(mult: number) {
    this.mult = Math.max(1, mult);
    this.resetAnchor();
  }

  /** Tua tới tỉ lệ p (0..1); mặc định tạm dừng như khi kéo slider. */
  seek(p: number, pause = true) {
    if (!this.loaded) return;
    if (pause && this.playing) this.setPlaying(false);
    this.p = clamp01(p);
    this.timeMs = this.timeAtP(this.p);
    this.heading = null;
    this.headingTarget = null;
    this.resetAnchor();
    this.dirty = true;
    this.publish(true);
    this.panToCursor(true);
  }

  /** Tua tới điểm GPS thứ k (giữ nguyên trạng thái phát). */
  seekGps(k: number) {
    const point = this.gps[Math.max(0, Math.min(k, this.gps.length - 1))];
    if (!point) return;
    if (this.playing) this.setPlaying(false);
    this.timeMs = point.t;
    this.p = this.pFromTime(point.t);
    this.heading = null;
    this.headingTarget = null;
    this.resetAnchor();
    this.dirty = true;
    this.publish(true);
    this.panToCursor(true);
  }

  /**
   * Tiến/lùi đúng delta điểm GPS. Tính theo THỜI ĐIỂM đang phát chứ không theo
   * tỉ lệ quãng đường: khi xe quay đầu, nhiều mốc GPS có cùng tỉ lệ (đã clamp)
   * nên tra theo quãng đường sẽ kẹt một chỗ dù bấm liên tục.
   */
  stepGps(delta: number) {
    if (!this.loaded || this.gps.length === 0) return;
    let lo = 0;
    let hi = this.gps.length - 1;
    while (lo < hi) {
      const mid = (lo + hi + 1) >> 1;
      if (this.gps[mid].t <= this.timeMs) lo = mid;
      else hi = mid - 1;
    }
    const target = lo + delta;
    if (target < 0 || target > this.gps.length - 1) return;
    this.seekGps(target);
  }

  setFollow(follow: boolean) {
    this.follow = follow;
    if (follow) this.panToCursor(true);
  }

  setRouteVisible(visible: boolean) {
    this.routeVisible = visible;
    this.applyRouteVisibility();
  }

  /** Chụp tiến trình hiện tại (dùng khi kết thúc kéo slider). */
  snapshot(): PlaybackProgress {
    return {
      p: this.p,
      gpsIndex: this.gpsIdxAt(this.p),
      speedKmh: this.speedAt(this.p),
      distanceKm: (this.p * this.totalM) / 1000,
      clockMs: this.clockMsAtCursor(),
    };
  }

  /** Đồng hồ hiển thị tại cursor: ưu tiên cursor thời gian thật (khớp tiến trình phát). */
  private clockMsAtCursor() {
    if (this.timeEnd > this.timeStart) return this.timeMs;
    return this.clockAt(this.p);
  }

  // ========================= nội bộ =========================

  private disableFollow = () => {
    if (!this.follow) return;
    this.follow = false;
    this.hooks.onFollowChange(false);
  };

  private clearLayers() {
    for (const layer of this.layers) {
      this.map.removeLayer(layer);
    }
    this.layers = [];
    this.lineDone = null;
    this.lineTodo = null;
    this.marker = null;
  }

  private buildLayers() {
    const all = this.segments.map(([s, e]) => this.coords.slice(s, e + 1));
    const casing = L.polyline(all, { color: "#ffffff", weight: 9, opacity: 0.9, lineCap: "round", lineJoin: "round" });
    this.lineDone = L.polyline([], { color: BRAND_DONE, weight: 5, opacity: 1, lineCap: "round", lineJoin: "round" });
    this.lineTodo = L.polyline(all, { color: BRAND_TODO, weight: 4, opacity: 0.95, lineCap: "round", lineJoin: "round" });
    const pinStart = L.marker(this.coords[0], { icon: pinIcon("start"), interactive: false, keyboard: false });
    const pinEnd = L.marker(this.coords[this.coords.length - 1], { icon: pinIcon("end"), interactive: false, keyboard: false });
    this.marker = L.marker(this.coords[0], { icon: vehicleIcon(), interactive: false, keyboard: false, zIndexOffset: 1000 });
    // Marker xe phải addTo trực tiếp (applyRouteVisibility bỏ qua marker để ẩn/hiện route không ẩn xe).
    this.marker.addTo(this.map);
    this.layers = [casing, this.lineDone, this.lineTodo, pinStart, pinEnd, this.marker];
    this.applyRouteVisibility();
  }

  private applyRouteVisibility() {
    for (const layer of this.layers) {
      if (layer === this.marker) continue;
      if (this.routeVisible) {
        if (!this.map.hasLayer(layer)) layer.addTo(this.map);
      } else if (this.map.hasLayer(layer)) {
        this.map.removeLayer(layer);
      }
    }
  }

  private gpsIdxAt(p: number) {
    const g = this.gps;
    if (g.length === 0) return 0;
    let lo = 0;
    let hi = g.length - 1;
    while (lo < hi) {
      const mid = (lo + hi + 1) >> 1;
      if (g[mid].f <= p) lo = mid;
      else hi = mid - 1;
    }
    return lo;
  }

  private speedAt(p: number) {
    const g = this.gps;
    if (g.length === 0) return FALLBACK_SPEED_KMH;
    if (g.length === 1) return this.effSpeeds[0] || FALLBACK_SPEED_KMH;
    const k = this.gpsIdxAt(p);
    const k2 = Math.min(k + 1, g.length - 1);
    const f1 = g[k].f;
    const f2 = g[k2].f;
    const t = f2 > f1 ? clamp01((p - f1) / (f2 - f1)) : 0;
    const s1 = this.effSpeeds[k] ?? FALLBACK_SPEED_KMH;
    const s2 = this.effSpeeds[k2] ?? s1;
    return s1 + (s2 - s1) * t;
  }

  /** Quãng đường (m) tại thời điểm phát t — nội suy Hermite đơn điệu (vận tốc liên tục). */
  private distAtTime(timeMs: number) {
    const g = this.gps;
    const n = g.length;
    if (n === 0) return 0;
    if (n === 1) return this.dists[0];
    if (timeMs <= g[0].t) return this.dists[0];
    if (timeMs >= g[n - 1].t) return this.dists[n - 1];
    let lo = 0;
    let hi = n - 1;
    while (lo < hi) {
      const mid = (lo + hi + 1) >> 1;
      if (g[mid].t <= timeMs) lo = mid;
      else hi = mid - 1;
    }
    const k = Math.min(lo, n - 2);
    const h = Math.max(1, g[k + 1].t - g[k].t);
    const s = clamp01((timeMs - g[k].t) / h);
    const s2 = s * s;
    const s3 = s2 * s;
    return (
      (2 * s3 - 3 * s2 + 1) * this.dists[k] +
      (s3 - 2 * s2 + s) * h * this.tangents[k] +
      (-2 * s3 + 3 * s2) * this.dists[k + 1] +
      (s3 - s2) * h * this.tangents[k + 1]
    );
  }

  /** Tỉ lệ dọc tuyến tại thời điểm phát t. */
  private pFromTime(t: number) {
    return this.totalM > 0 ? clamp01(this.distAtTime(t) / this.totalM) : 0;
  }

  /** Thời điểm thật ứng với quãng đường target (đảo của distAtTime — chia đôi trong đoạn). */
  private timeAtDist(target: number) {
    const g = this.gps;
    const n = g.length;
    if (n === 0) return 0;
    if (n === 1) return g[0].t;
    if (target <= this.dists[0]) return g[0].t;
    if (target >= this.dists[n - 1]) return g[n - 1].t;
    let lo = 0;
    let hi = n - 1;
    while (lo < hi) {
      const mid = (lo + hi + 1) >> 1;
      if (this.dists[mid] <= target) lo = mid;
      else hi = mid - 1;
    }
    const k = Math.min(lo, n - 2);
    const t0 = g[k].t;
    const h = Math.max(1, g[k + 1].t - t0);
    const d0 = this.dists[k];
    const d1 = this.dists[k + 1];
    if (d1 - d0 < 1e-6) return t0;
    let a = 0;
    let b = 1;
    for (let i = 0; i < 24; i++) {
      const s = (a + b) / 2;
      const s2 = s * s;
      const s3 = s2 * s;
      const value =
        (2 * s3 - 3 * s2 + 1) * d0 +
        (s3 - 2 * s2 + s) * h * this.tangents[k] +
        (-2 * s3 + 3 * s2) * d1 +
        (s3 - s2) * h * this.tangents[k + 1];
      if (value < target) a = s;
      else b = s;
    }
    return t0 + ((a + b) / 2) * h;
  }

  /** Thời điểm thật ứng với tỉ lệ p (dùng khi kéo slider hoặc tua lịch sử). */
  private timeAtP(p: number) {
    return this.timeAtDist(clamp01(p) * this.totalM);
  }

  private clockAt(p: number): number | null {
    const g = this.gps;
    if (g.length === 0) return null;
    if (g.length === 1) return g[0].t || null;
    const k = this.gpsIdxAt(p);
    const k2 = Math.min(k + 1, g.length - 1);
    const f1 = g[k].f;
    const f2 = g[k2].f;
    const t = f2 > f1 ? clamp01((p - f1) / (f2 - f1)) : 0;
    return g[k].t + (g[k2].t - g[k].t) * t;
  }

  private posAtDist(d: number) {
    const cum = this.cum;
    const coords = this.coords;
    // Tìm đỉnh cuối cùng có cum < d (không phải <=): tại ranh giới đoạn, cum
    // của đỉnh cuối đoạn trước và đỉnh đầu đoạn sau bằng nhau; lấy "trước" để
    // marker đứng ở cuối đoạn cũ trong suốt gap rồi mới nhảy sang đoạn mới.
    let lo = 0;
    let hi = cum.length - 1;
    while (lo < hi) {
      const mid = (lo + hi + 1) >> 1;
      if (cum[mid] < d) lo = mid;
      else hi = mid - 1;
    }
    const i = Math.min(lo, coords.length - 2);
    const segLen = cum[i + 1] - cum[i] || 1e-9;
    const t = clamp01((d - cum[i]) / segLen);
    const a = coords[i];
    const b = coords[i + 1] ?? a;
    return { lat: a[0] + (b[0] - a[0]) * t, lng: a[1] + (b[1] - a[1]) * t, i };
  }

  /**
   * Hướng chạy tại quãng đường d: lấy mẫu điểm hiện tại và điểm trước 8 m dọc polyline.
   * <para>
   * Không được "nhìn N đỉnh phía trước": với tuyến đi–về trên cùng cung phố, đỉnh
   * thứ 5 phía trước có thể rơi vào LƯỢT VỀ → mũi tên quay ngược 180° dù xe vẫn
   * đang chạy tới. Lấy mẫu theo mét bám đúng đoạn đang đi.
   * </para>
   */
  private bearingAtDist(d: number, fallback: number) {
    const ahead = Math.min(this.totalM, d + BEARING_LOOKAHEAD_M);
    if (ahead - d < 0.5) return fallback;
    const a = this.posAtDist(d);
    const b = this.posAtDist(ahead);
    if (Math.abs(a.lat - b.lat) < 1e-9 && Math.abs(a.lng - b.lng) < 1e-9) return fallback;
    return (Math.atan2(b.lng - a.lng, b.lat - a.lat) * 180) / Math.PI;
  }

  /** Xe có thực sự nhích đi trong ~1,5 giây (giờ chuyến) vừa rồi không? */
  private isTraveling(d: number) {
    const back = this.distAtTime(this.timeMs - HEADING_STILL_WINDOW_MS);
    return d - back >= HEADING_STILL_MIN_M;
  }

  private panToCursor(animate: boolean) {
    if (!this.loaded || this.totalM <= 0) return;
    const pos = this.posAtDist(this.p * this.totalM);
    if (animate) this.map.panTo([pos.lat, pos.lng], { animate: true, duration: 0.5 });
    else this.map.setView([pos.lat, pos.lng], this.map.getZoom(), { animate: false });
  }

  private renderRoute(d: number) {
    if (!this.lineDone || !this.lineTodo) return;
    const done: [number, number][][] = [];
    const todo: [number, number][][] = [];
    for (const [s, e] of this.segments) {
      const startD = this.cum[s];
      const endD = this.cum[e];
      if (d >= endD) done.push(this.coords.slice(s, e + 1));
      else if (d <= startD) todo.push(this.coords.slice(s, e + 1));
      else {
        const pos = this.posAtDist(d);
        done.push(this.coords.slice(s, pos.i + 1).concat([[pos.lat, pos.lng]]));
        todo.push([[pos.lat, pos.lng] as [number, number]].concat(this.coords.slice(pos.i + 1, e + 1)));
      }
    }
    this.lineDone.setLatLngs(done);
    this.lineTodo.setLatLngs(todo);
  }

  private render() {
    if (!this.loaded || this.totalM <= 0 || !this.marker) return;
    const d = this.p * this.totalM;
    const pos = this.posAtDist(d);
    const kmh = this.speedAt(this.p);
    // Đang đỗ thì GIỮ NGUYÊN hướng: nếu cập nhật liên tục, khi cursor bò qua khúc
    // quay đầu mũi tên sẽ tự xoay 180° ngay lúc xe không di chuyển.
    if (this.heading == null || this.isTraveling(d)) {
      const target = this.bearingAtDist(d, this.heading ?? 0);
      this.heading = this.heading == null ? target : lerpAngle(this.heading, target, HEADING_EMA);
    }

    this.marker.setLatLng([pos.lat, pos.lng]);
    const el = this.marker.getElement();
    if (el) {
      const arrow = el.querySelector<HTMLElement>(".playback-veh-arrow");
      if (arrow) arrow.style.transform = `rotate(${this.heading}deg)`;
      const chip = el.querySelector<HTMLElement>(".playback-chip-speed");
      if (chip) chip.textContent = String(Math.round(kmh));
    }

    this.renderRoute(d);
    if (this.follow && this.playing) {
      this.map.setView([pos.lat, pos.lng], this.map.getZoom(), { animate: false });
    }
  }

  private publish(force = false) {
    const now = performance.now();
    if (!force && now - this.lastPublish < PUBLISH_MS) return;
    this.lastPublish = now;
    this.hooks.onProgress({
      p: this.p,
      gpsIndex: this.gpsIdxAt(this.p),
      speedKmh: this.speedAt(this.p),
      distanceKm: (this.p * this.totalM) / 1000,
      clockMs: this.clockMsAtCursor(),
    });
  }

  /** Tiến cursor. Có mốc thời gian → dùng đồng hồ thật (không trôi khi frame bị bỏ). */
  private advance(now: number) {
    if (!this.loaded) return;
    const spanMs = this.timeEnd - this.timeStart;
    if (spanMs > 0) {
      if (this.anchorAt == null) {
        this.anchorAt = now;
        this.anchorTimeMs = this.timeMs;
        return;
      }
      const elapsed = Math.max(0, (now - this.anchorAt) / 1000);
      this.timeMs = Math.min(this.timeEnd, this.anchorTimeMs + elapsed * 1000 * TIME_SCALE * this.mult);
      this.p = this.timeMs >= this.timeEnd ? 1 : this.pFromTime(this.timeMs);
      if (this.timeMs >= this.timeEnd) {
        this.dirty = true;
        this.playing = false;
        this.hooks.onPlayingChange(false);
        this.publish(true);
      }
      return;
    }
    // Không có mốc thời gian: tiến theo tốc độ ước lượng, dùng dt giữa 2 frame.
    if (this.lastFrame == null || this.totalM <= 0) return;
    const dt = Math.min((now - this.lastFrame) / 1000, 0.1);
    const stepM = (this.speedAt(this.p) / 3.6) * TIME_SCALE * this.mult * dt;
    const next = this.p + stepM / this.totalM;
    if (next >= 1) {
      this.p = 1;
      this.dirty = true;
      this.playing = false;
      this.hooks.onPlayingChange(false);
      this.publish(true);
    } else {
      this.p = next;
    }
  }

  private tick = (now: number) => {
    this.rafId = requestAnimationFrame(this.tick);
    if (this.playing) this.advance(now);
    this.lastFrame = now;
    if (this.dirty || this.playing) {
      this.dirty = false;
      this.render();
      this.publish();
    }
  };
}
