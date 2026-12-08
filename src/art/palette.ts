/** Палитра HaikuStudy для рисунков (см. docs/design.md).
 * Рисунки лежат на кремовом листе: тушь, сталь, красный карандаш. Интерфейс вокруг — тёмный, цвета в global.css. */
export const C = {
  paper: '#F2E9DA',
  paper2: '#E7DBC7',
  paper3: '#D8C8AE',
  ink: '#15130F',
  ink2: '#3A332A',
  ink3: '#5E5446',
  red: '#B8412C',
  red2: '#953222',
  redLight: '#E3A08F',
  steel: '#A8B7B6',
  steelLight: '#CFDAD9',
  steelDark: '#7D8F8E',
  steelDeep: '#5E6F6E',
  teal: '#2E6A4F',
  tealLight: '#A6CDB6',
  rubber: '#26302F',
  rubber2: '#3A4544',
  underside: '#F4E6D8',
  gold: '#C9A227',
  /** печать-штамп: видна и на тёмном интерфейсе, и на листе */
  stamp: '#E0684E',
  /* цвета логотипа: фон, ласточка, полутень, тень */
  night: '#0D0C0A',
  swallow: '#E5D3BC',
  swallowMid: '#CDB79A',
  swallowDark: '#A59075',
} as const;
