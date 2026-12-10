import { SidebarCategory } from './viewmodel/SidebarModel';
import structures from '../../../../../../resources/mobile-hud/portrait-category-structures.png';
import defense from '../../../../../../resources/mobile-hud/portrait-category-defense.png';
import infantry from '../../../../../../resources/mobile-hud/portrait-category-infantry.png';
import vehicles from '../../../../../../resources/mobile-hud/portrait-category-vehicles.png';

/** Portrait-only category art; landscape continues to render its original sprites. */
export const portraitCategoryIcons: Readonly<Record<SidebarCategory, string>> = {
  [SidebarCategory.Structures]: structures,
  [SidebarCategory.Armory]: defense,
  [SidebarCategory.Infantry]: infantry,
  [SidebarCategory.Vehicles]: vehicles,
};
