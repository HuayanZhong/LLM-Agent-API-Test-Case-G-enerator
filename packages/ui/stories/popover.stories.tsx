import * as React from "react"
import type { Meta, StoryObj } from "@storybook/react-vite"
import { expect, screen, userEvent, waitFor, within } from "storybook/test"

import { Button } from "../src/components/button"
import {
  Popover,
  PopoverAnchor,
  PopoverContent,
  PopoverDescription,
  PopoverHeader,
  PopoverTitle,
  PopoverTrigger,
} from "../src/components/popover"

const meta = {
  title: "UI/Popover",
  component: Popover,
  tags: ["autodocs"],
  parameters: {
    layout: "centered",
    docs: {
      description: {
        component: "点击触发的浮层面板，内容渲染到 portal；支持标题、描述与锚点定位。",
      },
    },
  },
} satisfies Meta<typeof Popover>

export default meta

type Story = StoryObj<typeof meta>

async function finishOpening() {
  const panel = await screen.findByRole("dialog")
  // 先等真实展开动画结束，避免在首次绘制前关闭而漏掉 Radix 的动画事件。
  await Promise.all(panel.getAnimations().map((animation) => animation.finished))
}

export const Default: Story = {
  name: "默认",
  render: () => (
    <Popover>
      <PopoverTrigger asChild>
        <Button variant="outline">打开面板</Button>
      </PopoverTrigger>
      <PopoverContent align="start" className="w-64">
        <p>面板内容</p>
      </PopoverContent>
    </Popover>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await userEvent.click(canvas.getByRole("button", { name: "打开面板" }))
    await screen.findByText("面板内容")
    await finishOpening()
    await userEvent.keyboard("{Escape}")
    await waitFor(() => expect(screen.queryByText("面板内容")).not.toBeInTheDocument())
  },
  parameters: {
    docs: { description: { story: "点击按钮展开浮层，按 Esc 关闭。" } },
  },
}

export const WithTitleAndDescription: Story = {
  name: "带标题与描述",
  render: () => (
    <Popover>
      <PopoverTrigger asChild>
        <Button variant="outline">查看说明</Button>
      </PopoverTrigger>
      <PopoverContent align="start" className="w-72">
        <PopoverHeader>
          <PopoverTitle>空间切换</PopoverTitle>
          <PopoverDescription>在示例空间之间切换，当前空间会显示选中标记。</PopoverDescription>
        </PopoverHeader>
        <Button size="sm">知道了</Button>
      </PopoverContent>
    </Popover>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await userEvent.click(canvas.getByRole("button", { name: "查看说明" }))
    await expect(await screen.findByText("空间切换")).toBeInTheDocument()
    await expect(
      screen.getByText("在示例空间之间切换，当前空间会显示选中标记。"),
    ).toBeInTheDocument()
    await finishOpening()
    await userEvent.keyboard("{Escape}")
    await waitFor(() => expect(screen.queryByText("空间切换")).not.toBeInTheDocument())
  },
  parameters: {
    docs: { description: { story: "使用 PopoverHeader / Title / Description 组织面板头部。" } },
  },
}

function KeyboardDemo() {
  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button variant="outline">键盘打开</Button>
      </PopoverTrigger>
      <PopoverContent align="start" className="w-64">
        <PopoverTitle>键盘可达</PopoverTitle>
        <input aria-label="筛选" className="h-8 w-full rounded-md border px-2" />
      </PopoverContent>
    </Popover>
  )
}

export const Keyboard: Story = {
  name: "键盘操作",
  render: () => <KeyboardDemo />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const trigger = canvas.getByRole("button", { name: "键盘打开" })
    trigger.focus()
    await userEvent.keyboard("{Enter}")
    const input = await screen.findByRole("textbox", { name: "筛选" })
    await expect(input).toBeInTheDocument()
    await finishOpening()
    await userEvent.tab()
    await userEvent.keyboard("{Escape}")
    await waitFor(() => expect(screen.queryByText("键盘可达")).not.toBeInTheDocument())
    // 关闭后焦点应回到触发按钮，便于继续键盘操作。
    await expect(trigger).toHaveFocus()
  },
  parameters: {
    docs: { description: { story: "回车打开，Tab 在浮层内移动，Esc 关闭并把焦点还给触发按钮。" } },
  },
}

export const WithAnchor: Story = {
  name: "锚点定位",
  render: () => (
    <div className="flex items-center gap-4">
      <Popover>
        <PopoverAnchor asChild>
          <span className="rounded-md border px-3 py-1 font-mono text-xs">anchor</span>
        </PopoverAnchor>
        <PopoverTrigger asChild>
          <Button variant="outline">从锚点弹出</Button>
        </PopoverTrigger>
        <PopoverContent align="start" side="bottom">
          <p>以锚点元素为定位基准。</p>
        </PopoverContent>
      </Popover>
    </div>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await userEvent.click(canvas.getByRole("button", { name: "从锚点弹出" }))
    await expect(await screen.findByText("以锚点元素为定位基准。")).toBeInTheDocument()
    await finishOpening()
    await userEvent.keyboard("{Escape}")
  },
  parameters: {
    docs: { description: { story: "PopoverAnchor 指定定位锚点，触发按钮可放在锚点外侧。" } },
  },
}
