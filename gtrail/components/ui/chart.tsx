// components/ui/chart.tsx
import React, {
  createContext,
  useContext,
  forwardRef,
  useMemo,
  useId,
} from "react"
import { View, Text, StyleSheet } from "react-native"
import Svg, { Circle, Line } from "react-native-svg"
import { Tooltip as RechartsTooltip, Legend as RechartsLegend } from "recharts"

// ============================================================
// THEMES
// ============================================================
const THEMES = { light: "light", dark: "dark" } as const

// ============================================================
// TYPES
// ============================================================
export type ChartConfig = {
  [k in string]: {
    label?: React.ReactNode
    icon?: React.ComponentType<any>
  } & (
    | { color?: string; theme?: never }
    | { color?: never; theme: Record<keyof typeof THEMES, string> }
  )
}

type ChartContextProps = {
  config: ChartConfig
}

// ============================================================
// CONTEXT
// ============================================================
const ChartContext = createContext<ChartContextProps | null>(null)

function useChart() {
  const context = useContext(ChartContext)
  if (!context) {
    throw new Error("useChart must be used within a <ChartContainer />")
  }
  return context
}

// ============================================================
// CONTAINER
// ============================================================
type ChartContainerProps = {
  config: ChartConfig
  children: React.ReactNode
  style?: any
  className?: string
}

const ChartContainer = forwardRef<View, ChartContainerProps>(
  ({ config, children, style }, ref) => {
    const chartId = useId()
    return (
      <ChartContext.Provider value={{ config }}>
        <View
          ref={ref}
          style={[styles.container, style]}
          accessibilityLabel={`chart-${chartId}`}
        >
          {children}
        </View>
      </ChartContext.Provider>
    )
  }
)
ChartContainer.displayName = "Chart"

// ============================================================
// TOOLTIP CONTENT
// ============================================================
type ChartTooltipProps = {
  active?: boolean
  payload?: any[]
  color?: string
  hideLabel?: boolean
  hideIndicator?: boolean
  indicator?: "line" | "dot" | "dashed"
  nameKey?: string
  labelKey?: string
  formatter?: (...args: any[]) => React.ReactNode
  labelFormatter?: (...args: any[]) => React.ReactNode
}

const ChartTooltipContent = forwardRef<View, ChartTooltipProps>(
  (
    {
      active,
      payload,
      color,
      hideLabel = false,
      hideIndicator = false,
      indicator = "dot",
      formatter,
      labelFormatter,
      nameKey,
      labelKey,
    },
    ref
  ) => {
    const { config } = useChart()
    if (!active || !payload?.length) return null

    const tooltipLabel = useMemo(() => {
      if (hideLabel || !payload?.length) return null
      const [item] = payload
      const key = `${labelKey || item.dataKey || item.name || "value"}`
      const itemConfig = getPayloadConfigFromPayload(config, item, key)
      let value =
        !labelKey && typeof item.label === "string"
          ? config[item.label as keyof typeof config]?.label || item.label
          : itemConfig?.label

      if (labelFormatter) {
        return <Text style={styles.tooltipLabel}>{labelFormatter(value)}</Text>
      }
      if (!value) return null
      return <Text style={styles.tooltipLabel}>{value}</Text>
    }, [labelFormatter, hideLabel, payload, labelKey, config])

    return (
      <View ref={ref} style={styles.tooltip}>
        {tooltipLabel}
        {payload.map((item, index) => {
          const key = `${nameKey || item.name || item.dataKey || "value"}`
          const itemConfig = getPayloadConfigFromPayload(config, item, key)
          const indicatorColor = color || item.color || "black"

          return (
            <View style={styles.tooltipRow} key={index}>
              {!hideIndicator && (
                <Indicator type={indicator} color={indicatorColor} />
              )}
              {formatter && item.value !== undefined ? (
                <>{formatter(item.value, item.name, item, index)}</>
              ) : (
                <View style={styles.tooltipInnerRow}>
                  <Text style={styles.tooltipSubLabel}>
                    {itemConfig?.label || item.name}
                  </Text>
                  {item.value !== undefined && (
                    <Text style={styles.tooltipValue}>
                      {item.value.toLocaleString()}
                    </Text>
                  )}
                </View>
              )}
            </View>
          )
        })}
      </View>
    )
  }
)
ChartTooltipContent.displayName = "ChartTooltip"

// ============================================================
// INDICATOR
// ============================================================
const Indicator = ({
  type,
  color,
}: {
  type: "dot" | "line" | "dashed"
  color: string
}) => {
  switch (type) {
    case "line":
      return (
        <Svg width={10} height={10}>
          <Line x1="0" y1="5" x2="10" y2="5" stroke={color} strokeWidth={2} />
        </Svg>
      )
    case "dashed":
      return (
        <Svg width={12} height={6}>
          <Line
            x1="0"
            y1="3"
            x2="12"
            y2="3"
            stroke={color}
            strokeWidth={2}
            strokeDasharray="4,2"
          />
        </Svg>
      )
    default:
      return (
        <Svg width={10} height={10}>
          <Circle cx="5" cy="5" r="4" fill={color} />
        </Svg>
      )
  }
}

// ============================================================
// LEGEND CONTENT
// ============================================================
type ChartLegendProps = {
  payload?: any[]
  verticalAlign?: "top" | "bottom"
  hideIcon?: boolean
  nameKey?: string
}

const ChartLegendContent = forwardRef<View, ChartLegendProps>(
  ({ payload, verticalAlign = "bottom", hideIcon = false, nameKey }, ref) => {
    const { config } = useChart()
    if (!payload?.length) return null

    return (
      <View
        ref={ref}
        style={[
          styles.legendWrapper,
          verticalAlign === "top" ? { paddingBottom: 8 } : { paddingTop: 8 },
        ]}
      >
        {payload.map((item, i) => {
          const key = `${nameKey || item.dataKey || "value"}`
          const itemConfig = getPayloadConfigFromPayload(config, item, key)
          return (
            <View style={styles.legendItem} key={i}>
              {!hideIcon ? (
                itemConfig?.icon ? (
                  <itemConfig.icon />
                ) : (
                  <View
                    style={[
                      styles.legendIcon,
                      { backgroundColor: item.color || "gray" },
                    ]}
                  />
                )
              ) : null}
              <Text style={styles.legendLabel}>
                {itemConfig?.label || item.value}
              </Text>
            </View>
          )
        })}
      </View>
    )
  }
)
ChartLegendContent.displayName = "ChartLegend"

// ============================================================
// HELPERS
// ============================================================
function getPayloadConfigFromPayload(
  config: ChartConfig,
  payload: any,
  key: string
) {
  if (typeof payload !== "object" || payload === null) return undefined

  const payloadPayload =
    "payload" in payload &&
    typeof payload.payload === "object" &&
    payload.payload !== null
      ? payload.payload
      : undefined

  let configLabelKey: string = key

  if (key in payload && typeof payload[key] === "string") {
    configLabelKey = payload[key]
  } else if (
    payloadPayload &&
    key in payloadPayload &&
    typeof payloadPayload[key] === "string"
  ) {
    configLabelKey = payloadPayload[key]
  }

  return configLabelKey in config
    ? config[configLabelKey]
    : config[key as keyof typeof config]
}

// ============================================================
// RECHARTS ALIASES (no behavior change)
// ============================================================
const ChartTooltip = RechartsTooltip
const ChartLegend = RechartsLegend

// ============================================================
// STYLES
// ============================================================
const styles = StyleSheet.create({
  container: {
    aspectRatio: 16 / 9,
    justifyContent: "center",
    alignItems: "center",
  },
  tooltip: {
    backgroundColor: "#fff",
    borderColor: "#ccc",
    borderWidth: 1,
    borderRadius: 6,
    padding: 8,
    minWidth: 120,
  },
  tooltipLabel: {
    fontWeight: "600",
    marginBottom: 6,
  },
  tooltipRow: {
    flexDirection: "row",
    alignItems: "center",
    marginVertical: 2,
  },
  tooltipInnerRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    flex: 1,
  },
  tooltipSubLabel: {
    fontSize: 12,
    color: "#666",
  },
  tooltipValue: {
    fontFamily: "monospace",
    fontWeight: "600",
    color: "#111",
  },
  legendWrapper: {
    flexDirection: "row",
    justifyContent: "center",
    flexWrap: "wrap",
  },
  legendItem: {
    flexDirection: "row",
    alignItems: "center",
    marginHorizontal: 6,
  },
  legendIcon: {
    width: 12,
    height: 12,
    borderRadius: 2,
    marginRight: 6,
  },
  legendLabel: {
    fontSize: 12,
    color: "#111",
  },
})

// ============================================================
// SINGLE EXPORT BLOCK (prevents redeclare conflicts)
// ============================================================
export {
  ChartContainer,
  ChartTooltipContent,
  ChartLegendContent,
  ChartLegend,
  ChartTooltip,
}
