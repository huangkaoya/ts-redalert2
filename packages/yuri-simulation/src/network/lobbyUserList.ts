import type { WolUser } from './WolConnection';

export function lobbyUserKey(name: string): string {
  return name.trim().toLowerCase();
}

export function compareLobbyUsers(first: WolUser, second: WolUser): number {
  const inGame = Number(!!first.inGame) - Number(!!second.inGame);
  if (inGame) return inGame;
  const operator = Number(!!second.operator) - Number(!!first.operator);
  if (operator) return operator;
  return lobbyUserKey(first.name).localeCompare(lobbyUserKey(second.name));
}

export function dedupeLobbyUsers(users: WolUser[]): WolUser[] {
  const seen = new Set<string>();
  const unique: WolUser[] = [];
  for (const user of users) {
    const key = lobbyUserKey(user.name);
    if (!key || seen.has(key)) continue;
    seen.add(key);
    unique.push(user);
  }
  unique.sort(compareLobbyUsers);
  return unique;
}

export function replaceLobbyUsers(target: WolUser[], users: WolUser[]): WolUser[] {
  const next = dedupeLobbyUsers(users);
  target.splice(0, target.length, ...next);
  return target;
}
