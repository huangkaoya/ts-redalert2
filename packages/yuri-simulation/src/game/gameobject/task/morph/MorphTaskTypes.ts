/**
 * Morph deploy/undeploy aliases — unique definitions live in {@link MorphIntoTaskTypes}.
 * Prefer importing MorphInto* directly; these names remain for older call sites.
 */
export type {
  MorphIntoGame as MorphTaskGame,
  MorphIntoObject,
  MorphIntoTarget as MorphTaskObject,
  MorphObjectRules,
} from './MorphIntoTaskTypes';
