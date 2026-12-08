import type { Meta, StoryObj } from "@storybook/react-vite"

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
