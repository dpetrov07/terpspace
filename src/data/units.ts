export const inches = (value: number) => value * 0.0254;

export function feetAndInches(meters: number) {
  const total = Math.round(meters / 0.0254 * 2) / 2;
  return `${Math.floor(total / 12)}′ ${total % 12}″`;
}

export const displayInches = (meters: number) => Math.round(meters / 0.0254);
