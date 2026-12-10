let missingUiNameWarnBudget = 24;

export interface TooltipStringLookup extends StringLookup {
  has(key: string): boolean;
}

export interface TooltipEntity {
  getUiName?(): string | undefined;
  gameObject: { id: string | number };
}

export interface TooltipTarget {
  rules: { uiName: string; cost?: number };
}

export interface TooltipSidebarItem {
  target?: TooltipTarget;
}

export interface PurchaseCostResolver {
  computePurchaseCost?(rules: TooltipTarget['rules']): number;
}

export interface HoverTooltipSource {
  entity?: TooltipEntity;
  uiObject?: { userData: { tooltip?: string } };
}

function resolveUiNameText(uiName: string | undefined, strings: TooltipStringLookup): string | undefined {
  let text: string | undefined;
  if (undefined !== uiName && '' !== uiName) {
    if (-1 !== uiName.indexOf('{')) text = uiName.replace(/\{([^}]+)\}/g, (_match, key: string) => strings.get(key));
    else if (strings.has(uiName) || uiName.match(/^NOSTR:/i)) text = strings.get(uiName);
    if (undefined === text && missingUiNameWarnBudget > 0) missingUiNameWarnBudget--;
  }
  return text;
}

function resolveHoverTooltipText(source: HoverTooltipSource, strings: TooltipStringLookup, withId = false): string | undefined {
  let text: string | undefined;
  if (source.entity) {
    const uiName = source.entity.getUiName?.();
    ((text = resolveUiNameText(uiName, strings)), withId && undefined !== text && (text += ` (ID: ${source.entity.gameObject.id})`));
  } else source.uiObject && (text = source.uiObject.userData.tooltip);
  return text;
}

function resolveSidebarItemTooltipText(item: TooltipSidebarItem | undefined, sidebarModel: PurchaseCostResolver | undefined, strings: StringLookup): string | undefined {
  if (!item?.target?.rules) return;
  const text = strings.get(item.target.rules.uiName);
  if (undefined === item.target.rules.cost) return text;
  let cost = item.target.rules.cost;
  return ('function' == typeof sidebarModel?.computePurchaseCost && (cost = sidebarModel.computePurchaseCost(item.target.rules)), text + '\n$' + cost);
}

export { resolveHoverTooltipText, resolveSidebarItemTooltipText, resolveUiNameText };
