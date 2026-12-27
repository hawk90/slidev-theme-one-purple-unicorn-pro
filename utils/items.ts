/** A list whose items may be given as a plain string: all as objects, the
 *  string under `key` */
export const asObjects = <T extends object>(items: (string | T)[], key: keyof T): T[] =>
  items.map(item => (typeof item === 'string' ? { [key]: item } as T : item))
