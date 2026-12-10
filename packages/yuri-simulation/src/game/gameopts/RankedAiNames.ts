export const rankedAiNames = [
  'Bob', 'Jenny', 'Alex', 'Emma', 'Jack', 'Lily', 'Mike', 'Sarah', 'Tom', 'Anna',
  'David', 'Lucy', 'Chris', 'Amy', 'John', 'Kate', 'James', 'Rose', 'Peter', 'Linda',
  'Kevin', 'Alice', 'Brian', 'Julia', 'Daniel', 'Grace', 'Eric', 'Helen', 'Frank', 'Irene',
  'George', 'Jane', 'Henry', 'Kelly', 'Ian', 'Laura', 'Jason', 'Mary', 'Leo', 'Nina',
  'Mark', 'Olivia', 'Nick', 'Paula', 'Ryan', 'Sophie', 'Steve', 'Tina', 'Victor', 'Wendy',
] as const;

const coprimeSteps = [1, 3, 7, 9, 11, 13, 17, 19, 21, 23, 27, 29, 31, 33, 37, 39, 41, 43, 47, 49] as const;

function hashMatch(gameId: string | number, timestamp: string | number): number {
  const input = `${gameId}\u0000${timestamp}`;
  let hash = 0x811c9dc5;
  for (let index = 0; index < input.length; index++) {
    hash = Math.imul(hash ^ input.charCodeAt(index), 0x01000193);
  }
  hash ^= hash >>> 16;
  hash = Math.imul(hash, 0x85ebca6b);
  hash ^= hash >>> 13;
  hash = Math.imul(hash, 0xc2b2ae35);
  hash ^= hash >>> 16;
  return hash >>> 0;
}

// Deterministic per match so every client and replay sees the same randomly
// selected names. A coprime step guarantees unique names across all eight AI
// slots in one game.
export function getRankedAiName(
  gameId: string | number,
  timestamp: string | number,
  slotIndex: number,
): string {
  const hash = hashMatch(gameId, timestamp);
  const start = hash % rankedAiNames.length;
  const step = coprimeSteps[Math.floor(hash / rankedAiNames.length) % coprimeSteps.length];
  const normalizedSlot = Math.max(0, Math.floor(slotIndex));
  return rankedAiNames[(start + normalizedSlot * step) % rankedAiNames.length];
}
