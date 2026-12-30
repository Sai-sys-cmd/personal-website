// A small fluid simulation, with one cell for every dot behind the page.
// Follows Jos Stam's "Stable Fluids": push it, keep it from squashing, carry everything along.

export function createFluid(across, down) {
  const size = across * down;
  const make = () => new Float32Array(size);
  let [u, v, ink] = [make(), make(), make()]; // cells a second to the right and down, and how much smoke
  let spare = [make(), make(), make()];
  const [pressure, squash] = [make(), make()];

  // Slow currents that never stop. Each is a wave across times a wave down.
  const currents = [[0.055, 0.07, 0.13, 62], [0.12, 0.09, -0.21, 26], [0.07, 0.17, 0.17, 20]];
  const waves = currents.map(() => ({ fx: new Float32Array(across), gx: new Float32Array(across), fy: new Float32Array(down), gy: new Float32Array(down) }));

  return {
    // Push at a spot and leave smoke there
    pour(x, y, pushX, pushY, smoke, wide) {
      const far = Math.ceil(wide * 2.2);
      for (let j = Math.max(1, Math.floor(y) - far); j <= Math.min(down - 2, Math.floor(y) + far); j++) {
        for (let i = Math.max(1, Math.floor(x) - far); i <= Math.min(across - 2, Math.floor(x) + far); i++) {
          const near = Math.exp(-((i - x) ** 2 + (j - y) ** 2) / (wide * wide));
          const cell = j * across + i;
          u[cell] += pushX * near;
          v[cell] += pushY * near;
          ink[cell] = Math.min(1.3, ink[cell] + smoke * near);
        }
      }
    },

    step(time, seconds) {
      // Whatever flows into a cell has to flow out again
      for (let j = 1; j < down - 1; j++) {
        for (let cell = j * across + 1; cell < (j + 1) * across - 1; cell++) squash[cell] = 0.5 * (u[cell + 1] - u[cell - 1] + v[cell + across] - v[cell - across]);
      }
      for (let round = 0; round < 8; round++) {
        for (let j = 1; j < down - 1; j++) {
          for (let cell = j * across + 1; cell < (j + 1) * across - 1; cell++) {
            pressure[cell] = 0.25 * (pressure[cell - 1] + pressure[cell + 1] + pressure[cell - across] + pressure[cell + across] - squash[cell]);
          }
        }
      }
      for (let j = 1; j < down - 1; j++) {
        for (let cell = j * across + 1; cell < (j + 1) * across - 1; cell++) {
          u[cell] -= 0.5 * (pressure[cell + 1] - pressure[cell - 1]);
          v[cell] -= 0.5 * (pressure[cell + across] - pressure[cell - across]);
        }
      }

      currents.forEach(([wideX, wideY, speed, strength], k) => {
        const { fx, gx, fy, gy } = waves[k];
        for (let i = 0; i < across; i++) { fx[i] = Math.sin(i * wideX + time * speed); gx[i] = -strength * wideX * Math.cos(i * wideX + time * speed); }
        for (let j = 0; j < down; j++) { fy[j] = strength * wideY * Math.cos(j * wideY - time * speed * 0.7 + k); gy[j] = Math.sin(j * wideY - time * speed * 0.7 + k); }
      });

      // Look back to where this cell's contents came from
      const [keepPush, keepInk] = [Math.exp(-seconds * 0.6), Math.exp(-seconds * 0.24)];
      const [toU, toV, toInk] = spare;
      for (let j = 1; j < down - 1; j++) {
        for (let i = 1; i < across - 1; i++) {
          const cell = j * across + i;
          let [flowX, flowY] = [u[cell], v[cell]];
          for (const { fx, gx, fy, gy } of waves) { flowX += fx[i] * fy[j]; flowY += gx[i] * gy[j]; }
          const x = Math.max(0, Math.min(across - 1.001, i - flowX * seconds));
          const y = Math.max(0, Math.min(down - 1.001, j - flowY * seconds));
          const [left, top] = [x | 0, y | 0];
          const [right, low, from] = [x - left, y - top, top * across + left];
          const [a, b, c, d] = [(1 - right) * (1 - low), right * (1 - low), (1 - right) * low, right * low];
          toU[cell] = keepPush * (a * u[from] + b * u[from + 1] + c * u[from + across] + d * u[from + across + 1]);
          toV[cell] = keepPush * (a * v[from] + b * v[from + 1] + c * v[from + across] + d * v[from + across + 1]);
          toInk[cell] = keepInk * (a * ink[from] + b * ink[from + 1] + c * ink[from + across] + d * ink[from + across + 1]);
        }
      }
      [u, v, ink, spare] = [toU, toV, toInk, [u, v, ink]];
    },

    // For the graphics card: push right, push down and smoke, one cell after another
    copyTo(list) {
      for (let cell = 0; cell < size; cell++) {
        list[cell * 3] = u[cell];
        list[cell * 3 + 1] = v[cell];
        list[cell * 3 + 2] = ink[cell];
      }
    },
  };
}
