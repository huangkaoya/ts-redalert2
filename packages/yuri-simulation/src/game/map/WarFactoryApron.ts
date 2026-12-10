interface WarFactoryRules {
  readonly weaponsFactory?: boolean;
  readonly naval?: boolean;
  readonly bib?: boolean;
}

// The Bib is the eastern edge of the foundation. It remains part of the
// building for placement, while ground vehicles can use it as open terrain.
export function hasWarFactoryApron(rules: WarFactoryRules): boolean {
  return !!rules.weaponsFactory && !rules.naval && !!rules.bib;
}
