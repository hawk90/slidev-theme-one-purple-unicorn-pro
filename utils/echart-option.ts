// An ECharts option in the theme's look (components/EChart.vue).

export interface EChartTheme {
  color: string[]
  text: string
  line: string
  font: string
  /** Milliseconds: the entrance, a change */
  slow: number
  base: number
  ease: (t: number) => number
}

type Option = Record<string, any>

/** ECharts takes one of a thing or a list of them */
const each = (value: unknown, fn: (one: Option) => Option) =>
  Array.isArray(value) ? value.map(fn) : value ? fn(value as Option) : value

/** The theme's defaults under what the option sets itself */
export function themedOption(option: Option, theme: EChartTheme): Option {
  const { text, line } = theme
  const axis = { axisLine: { lineStyle: { color: line } }, splitLine: { lineStyle: { color: line } }, axisLabel: { color: text } }
  // On each series too: a series has its own defaults (a pie ~1s), which the
  // top-level settings don't reach
  const timing = {
    animationDuration: option.animationDuration ?? theme.slow,
    animationEasing: option.animationEasing ?? theme.ease,
    animationDurationUpdate: option.animationDurationUpdate ?? theme.base,
    animationEasingUpdate: option.animationEasingUpdate ?? theme.ease,
  }
  // Labels without an outline: ECharts 6 draws them #333 with a white text
  // border, which the global textStyle doesn't reach; labels inside a shape
  // keep ECharts' own contrast
  const series = (s: Option) => {
    const inside = /inside|center/i.test(String(s.label?.position ?? ''))
    return { ...timing, ...s, label: { ...(!inside && { color: text }), textBorderWidth: 0, textBorderColor: 'transparent', textShadowBlur: 0, ...s.label } }
  }
  const themed: Option = {
    color: theme.color,
    textStyle: { color: text, fontFamily: theme.font, textBorderWidth: 0 },
    legend: { textStyle: { color: text } },
    ...timing,
    ...option,
  }
  // only what the option has: a pie has no axes
  for (const k of ['xAxis', 'yAxis']) if (option[k]) themed[k] = each(option[k], a => ({ ...axis, ...a }))
  if (option.series) themed.series = each(option.series, series)
  return themed
}
