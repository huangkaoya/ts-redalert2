export enum WolLocale {
  Unknown = 0,
  Other = 1,
  Usa = 2,
  Canada = 3,
  Uk = 4,
  Germany = 5,
  France = 6,
  Spain = 7,
  Netherlands = 8,
  Belgium = 9,
  Austria = 10,
  Switzerland = 11,
  Italy = 12,
  Denmark = 13,
  Sweden = 14,
  Norway = 15,
  Finland = 16,
  Israel = 17,
  SouthAfrica = 18,
  Japan = 19,
  SouthKorea = 20,
  China = 21,
  Singapore = 22,
  Taiwan = 23,
  Malaysia = 24,
  Australia = 25,
  NewZealand = 26,
  Brazil = 27,
  Thailand = 28,
  Argentina = 29,
  Philippines = 30,
  Greece = 31,
  Ireland = 32,
  Poland = 33,
  Portugal = 34,
  Mexico = 35,
  Russia = 36,
  Turkey = 37,
}

export const localeCodeMap = new Map<string, WolLocale>()
  .set('en-US', WolLocale.Usa)
  .set('en-GB', WolLocale.Uk)
  .set('de-DE', WolLocale.Germany)
  .set('es-ES', WolLocale.Spain)
  .set('fr-FR', WolLocale.France)
  .set('it-IT', WolLocale.Italy)
  .set('ja-JP', WolLocale.Japan)
  .set('ko-KR', WolLocale.SouthKorea)
  .set('nl-NL', WolLocale.Netherlands)
  .set('pl-PL', WolLocale.Poland)
  .set('pt-BR', WolLocale.Brazil)
  .set('pt-PT', WolLocale.Portugal)
  .set('ru-RU', WolLocale.Russia)
  .set('zh-CN', WolLocale.China)
  .set('zh-TW', WolLocale.Taiwan);
