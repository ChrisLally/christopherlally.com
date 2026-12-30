// Each vec4 in traffic.glsl holds one position per lane, with -1 for an empty slot.
const slots = 14;

function smooth(start: number, end: number, hour: number) {
  const t = Math.max(0, Math.min(1, (hour - start) / (end - start)));
  return t * t * (3 - 2 * t);
}

export function createTraffic(lanes: Float32Array) {
  const positions = new Float32Array(slots * lanes.length).fill(-1);
  const cars = Array.from(positions, (_, index) => {
    const lane = index % lanes.length;
    const slot = Math.floor(index / lanes.length);
    const phase = lanes[lane];
    // Shared lane speed preserves spacing along the 600 m route.
    const speed = (7.48 + 0.88 * lane) * (0.93 + 0.14 * ((phase * 31) % 1));
    return {
      start: (slot + 0.65 * Math.random()) / slots + phase,
      rate: (lane < 2 ? -speed : speed) / 600,
      rank: (slot * 0.3 + phase) % 1,
      lap: Number.NaN,
    };
  });

  return (seconds: number, hour: number) => {
    const day = smooth(4.5, 7.5, hour) * (1 - smooth(20, 24, hour));
    const commute = Math.min(Math.abs(hour - 8), Math.abs(hour - 17.5));
    const density = 0.34 + day * 0.38 + 0.28 * (1 - smooth(0.5, 2, commute));
    for (const [index, car] of cars.entries()) {
      const progress = car.start + seconds * car.rate;
      const lap = Math.floor(progress);
      // Scrubbing the clock only changes arrivals. Never drop a car mid-trip.
      if (lap !== car.lap) {
        car.lap = lap;
        positions[index] = car.rank < density ? 0 : -1;
      }
      if (positions[index] >= 0) {
        positions[index] = progress - lap;
      }
    }
    return positions;
  };
}
