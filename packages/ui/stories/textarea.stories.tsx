import type { Meta, StoryObj } from "@storybook/react-vite"
import { expect, userEvent, within } from "storybook/test"

import { Textarea } from "../src/components/textarea"

const meta = {
  title: "UI/Textarea",
  component: Textarea,
  tags: ["autodocs"],
  parameters: {
    layout: "centered",
    docs: { description: { component: "多行文本输入，支持换行与字段错误反馈。" } },
  },
  args: { "aria-label": "项目说明", placeholder: "描述测试范围", className: "w-72" },
} satisfies Meta<typeof Textarea>

export default meta
type Story = StoryObj<typeof meta>

export const Multiline: Story = {
  name: "多行输入",
  play: async ({ canvasElement }) => {
    const input = within(canvasElement).getByRole("textbox", { name: "项目说明" })
    await userEvent.clear(input)
    await userEvent.type(input, "订单创建{Enter}退款复验")
    await expect(input).toHaveValue("订单创建\n退款复验")
  },
}

export const Invalid: Story = {
  name: "错误态",
  args: { "aria-invalid": true, defaultValue: "需要缩短的说明" },
}
