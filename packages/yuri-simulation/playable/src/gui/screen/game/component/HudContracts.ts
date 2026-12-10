import type { Palette } from '../../../../data/Palette';
import type { ShpFile } from '../../../../data/ShpFile';
import type { AggregatedShp } from '../../../../engine/renderable/builder/ShpAggregator';
import type { SideType } from '../../../../game/SideType';
import type { UiObject, UiObjectChild } from '../../../UiObject';
import type { ShpSpriteBatch } from '../../../ShpSpriteBatch';
import type { UiObjectSprite } from '../../../UiObjectSprite';
import type { JsxRenderer } from '../../../jsx/JsxRenderer';
import type { CommandBarButtonType } from './hud/commandBar/CommandBarButtonType';
import type { DebugText } from './hud/DebugText';
import type { GameMenuContentArea } from './hud/GameMenuContentArea';
import type { Messages } from './hud/Messages';
import type { MobileHudLayout } from './hud/MobileHudLayout';
import type { SidebarCard, SidebarCardClickEvent } from './hud/SidebarCard';
import type { SidebarIconButton } from './hud/SidebarIconButton';
import type { SidebarMenu } from './hud/SidebarMenu';
import type { SidebarPower } from './hud/SidebarPower';
import type { SidebarRadar } from './hud/SidebarRadar';
import type { SidebarItem, SidebarModel } from './hud/viewmodel/SidebarModel';
import type { SuperWeaponTimers } from './hud/SuperWeaponTimers';

export interface HudImages {
  get(name: string): ShpFile | undefined;
}

export interface HudPalettes {
  get(name: string): Palette | undefined;
}
export type HudCameoFilenames = string[];
export type HudSidebarModel = SidebarModel;
export type HudMessageList = ConstructorParameters<typeof Messages>[0]['messages'];
export type HudChatHistory = ConstructorParameters<typeof Messages>[0]['chatHistory'];
export type HudMessageSubmission = Parameters<ConstructorParameters<typeof Messages>[0]['onMessageSubmit']>[0];
export type HudDebugTextValue = ConstructorParameters<typeof DebugText>[0]['text'];
export type HudDebugTextEnabled = ConstructorParameters<typeof DebugText>[0]['visible'];
export type HudLocalPlayer = ConstructorParameters<typeof SuperWeaponTimers>[0]['localPlayer'];
export type HudPlayers = ConstructorParameters<typeof SuperWeaponTimers>[0]['players'];
export type HudStalemateDetectTrait = ConstructorParameters<typeof SuperWeaponTimers>[0]['stalemateDetectTrait'];
export type HudCountdownTimer = ConstructorParameters<typeof SuperWeaponTimers>[0]['countdownTimer'];
export type HudCommandBarButtonTypes = CommandBarButtonType[];
export type HudPersistentHoverTags = NonNullable<ConstructorParameters<typeof SidebarCard>[0]['persistentHoverTags']>;
export type HudSidebarButtons = ConstructorParameters<typeof SidebarMenu>[0]['buttons'];
export type HudSidebarCardClickEvent = SidebarCardClickEvent;
export type HudSidebarCard = InstanceType<typeof SidebarCard>;
export type HudSidebarIconButton = InstanceType<typeof SidebarIconButton>;
export type HudSidebarPower = InstanceType<typeof SidebarPower>;
export type HudSidebarRadar = InstanceType<typeof SidebarRadar>;
export type HudMessages = InstanceType<typeof Messages>;
export type HudDebugText = InstanceType<typeof DebugText>;
export type HudSuperWeaponTimers = InstanceType<typeof SuperWeaponTimers>;
export type HudGameMenuContentArea = InstanceType<typeof GameMenuContentArea>;
export type HudSidebarMenu = UiObject;
export type HudSidebarTop = UiObject;
export type HudSidebarButtonContainer = UiObject;
export type HudSidebarMenuContainer = UiObject;
export type HudMenuContentContainer = UiObject;
export type HudMenuContent = UiObjectChild & { destroy(): void };
export type HudCameoNameToIdMap = Map<string, number>;
export type HudAggregatedShp = AggregatedShp;
export type HudMobileLayout = MobileHudLayout;
export type HudMobilePanelImageCache = Map<string, HTMLCanvasElement | HTMLCanvasElement[]>;
export type HudMobileOngoingItems = SidebarItem[];
export type HudSidebarRepeaterBatch = ShpSpriteBatch;
export type HudMobileToggleSprite = UiObjectSprite;
export type HudUiObject = UiObject;
export type HudSideType = SideType;
export type HudViewport = ScreenRect;
export type HudJsxRenderer = JsxRenderer;
