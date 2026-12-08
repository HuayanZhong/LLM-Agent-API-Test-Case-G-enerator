import type { Meta, StoryObj } from "@storybook/react-vite"

import Scanner from "../src/components/scanner"

const meta = {
  title: "UI/Scanner",
  component: Scanner,
  tags: ["autodocs"],
  parameters: {
    layout: "padded",
    docs: {
      description: {
        component: "WebGL 扫描线背景；WebGL2 不可用时退化为空画布，不影响内容。",
      },
    },
  },
} satisfies Meta<typeof Scanner>

export default meta

type Story = StoryObj<typeof meta>

export const Default: Story = {
  name: "默认",
  render: (args) => (
    <div className="relative h-64 w-full max-w-2xl overflow-hidden rounded-lg bg-neutral-950">
      <div className="absolute inset-0">
        <Scanner {...args} />
      </div>
      <div className="relative flex h-full items-center justify-center text-sm text-neutral-100">
        扫描线背景
      </div>
    </div>
  ),
}
