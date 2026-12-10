export interface DisguiseOwner {
  country?: { id: number };
}

export interface ObjectDisguise<Rules = unknown, Owner = DisguiseOwner> {
  rules: Rules;
  owner?: Owner;
}
