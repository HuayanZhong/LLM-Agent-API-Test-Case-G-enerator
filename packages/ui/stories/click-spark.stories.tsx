import type { Meta, StoryObj } from "@storybook/react-vite"
import { expect, userEvent, waitFor, within } from "storybook/test"

import { Button } from "../src/components/button"
import ClickSpark, { type ClickSparkProps } from "../src/components/click-spark"

const meta = {
  title: "UI/ClickSpark",
  component: ClickSpark,
  tags: ["autodocs"],
  parameters: {
    layout: "centered",
    docs: {
      description: {
        component:
          "点击火花动效；canvas 层 aria-hidden，不拦截子元素交互。浏览器 story 只做渲染与 a11y；点击穿透契约由 apps/frontend 的 click-spark 测试覆盖。",
      },
    },
  },
  render: (args) => <SparkDemo {...args} />,
} satisfies Meta<typeof ClickSpark>

export default meta

type Story = StoryObj<typeof meta>

function SparkDemo(props: ClickSparkProps) {
  return (
    <div className="flex h-48 w-64 items-center justify-center">
      <ClickSpark {...props}>
        <Button>点击这里</Button>
      </ClickSpark>
    </div>
  )
}

export const Default: Story = {
  name: "默认",
}

export const BackLayer: Story = {
  name: "背景层",
  args: { layer: "back" },
  parameters: {
    docs: { description: { story: "火花绘制在内容后方，适合浅色背景。" } },
  },
}

export const EarlierFrameTimestamp: Story = {
  name: "帧时间早于点击时间仍能清理火花",
  args: { ring: true, sparkRadius: 14, duration: 100, randomness: 0 },
  play: async ({ canvasElement }) => {
    const requestFrame = window.requestAnimationFrame
    let shifted = 0
    // 页面转场可能把当前帧的回调延后到新点击之后；固定复现这个时间差。
    window.requestAnimationFrame = (callback) =>
      requestFrame.call(window, (time) => {
        shifted++
        callback(time - 10_000)
      })
    try {
      await userEvent.click(within(canvasElement).getByRole("button", { name: "点击这里" }))
      await waitFor(() => expect(canvasElement.querySelector("canvas")).toBeInTheDocument())
      await waitFor(() => expect(shifted).toBeGreaterThan(0))
      window.requestAnimationFrame = requestFrame
      await waitFor(() => expect(canvasElement.querySelector("canvas")).not.toBeInTheDocument(), {
        timeout: 2500,
      })
    } finally {
      window.requestAnimationFrame = requestFrame
    }
  },
}
