export function generateRoomID(): string {
  const random = crypto.getRandomValues(new Uint32Array(1))[0];
  return String(100_000_000 + Math.floor((random / 2 ** 32) * 900_000_000));
}
