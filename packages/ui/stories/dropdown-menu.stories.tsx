import * as React from "react"
import type { Meta, StoryObj } from "@storybook/react-vite"
import { expect, screen, userEvent, waitFor, within } from "storybook/test"

import { Button } from "../src/components/button"
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuShortcut,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
  DropdownMenuTrigger,
} from "../src/components/dropdown-menu"

const meta = {
  title: "UI/DropdownMenu",
  component: DropdownMenu,
  tags: ["autodocs"],
  parameters: {
    layout: "centered",
    docs: {
      description: {
        component: "下拉菜单，支持分组、快捷键、复选、单选与子菜单；内容渲染到 portal。",
      },
    },
  },
} satisfies Meta<typeof DropdownMenu>

export default meta

type Story = StoryObj<typeof meta>

function Menu({ children }: { children: React.ReactNode }) {
  return (
    // 示例关闭 modal：Radix 的 modal 菜单会给 storybook-root 加 aria-hidden，
    // 打开状态下 axe 会判 aria-hidden-focus；组件本身默认行为不变。
    <DropdownMenu modal={false}>
      <DropdownMenuTrigger asChild>
        <Button variant="outline">打开菜单</Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="w-48">
        {children}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

async function openMenu(canvasElement: HTMLElement) {
  const canvas = within(canvasElement)
  await userEvent.click(canvas.getByRole("button", { name: "打开菜单" }))
  const menu = await screen.findByRole("menu")
  // 完成展开后再测选择/关闭，让断言覆盖真实离场而非首次绘制竞态。
  await Promise.all(menu.getAnimations().map((animation) => animation.finished))
}

export const Default: Story = {
  name: "默认",
  render: () => (
    <Menu>
      <DropdownMenuLabel>账号</DropdownMenuLabel>
      <DropdownMenuSeparator />
      <DropdownMenuGroup>
        <DropdownMenuItem>
          个人资料
          <DropdownMenuShortcut>Ctrl P</DropdownMenuShortcut>
        </DropdownMenuItem>
        <DropdownMenuItem>设置</DropdownMenuItem>
        <DropdownMenuItem variant="destructive">退出登录</DropdownMenuItem>
      </DropdownMenuGroup>
    </Menu>
  ),
  play: async ({ canvasElement }) => {
    await openMenu(canvasElement)
    await userEvent.click(screen.getByRole("menuitem", { name: /个人资料/ }))
    await waitFor(() => expect(screen.queryByRole("menu")).not.toBeInTheDocument())
  },
  parameters: {
    docs: { description: { story: "分组、快捷键与危险项；选择菜单项后菜单关闭。" } },
  },
}

function CheckboxDemo() {
  const [checked, setChecked] = React.useState<boolean | "indeterminate">(true)

  return (
    <Menu>
      <DropdownMenuCheckboxItem checked={checked} onCheckedChange={setChecked}>
        显示侧边栏
      </DropdownMenuCheckboxItem>
      <DropdownMenuCheckboxItem checked={false} disabled>
        显示状态栏
      </DropdownMenuCheckboxItem>
    </Menu>
  )
}

export const WithCheckbox: Story = {
  name: "复选",
  render: () => <CheckboxDemo />,
  play: async ({ canvasElement }) => {
    await openMenu(canvasElement)

    const item = await screen.findByRole("menuitemcheckbox", { name: "显示侧边栏" })
    await expect(item).toHaveAttribute("aria-checked", "true")

    await userEvent.click(item)
    await expect(item).toHaveAttribute("aria-checked", "false")
    await userEvent.keyboard("{Escape}")
  },
  parameters: {
    docs: { description: { story: "复选项保留菜单打开状态，可连续切换。" } },
  },
}

function RadioDemo() {
  const [value, setValue] = React.useState("comfortable")

  return (
    <Menu>
      <DropdownMenuRadioGroup value={value} onValueChange={setValue}>
        <DropdownMenuRadioItem value="compact">紧凑</DropdownMenuRadioItem>
        <DropdownMenuRadioItem value="comfortable">舒适</DropdownMenuRadioItem>
      </DropdownMenuRadioGroup>
    </Menu>
  )
}

export const WithRadioGroup: Story = {
  name: "单选",
  render: () => <RadioDemo />,
  play: async ({ canvasElement }) => {
    await openMenu(canvasElement)

    const item = await screen.findByRole("menuitemradio", { name: "紧凑" })
    await userEvent.click(item)
    await waitFor(() => expect(screen.queryByRole("menu")).not.toBeInTheDocument())
  },
  parameters: {
    docs: { description: { story: "单选项选择后关闭菜单。" } },
  },
}

function SubmenuDemo() {
  return (
    <Menu>
      <DropdownMenuItem>新建</DropdownMenuItem>
      <DropdownMenuSub>
        <DropdownMenuSubTrigger>更多操作</DropdownMenuSubTrigger>
        <DropdownMenuSubContent>
          <DropdownMenuItem>导出</DropdownMenuItem>
          <DropdownMenuItem>复制链接</DropdownMenuItem>
        </DropdownMenuSubContent>
      </DropdownMenuSub>
    </Menu>
  )
}

export const WithSubmenu: Story = {
  name: "子菜单",
  render: () => <SubmenuDemo />,
  play: async ({ canvasElement }) => {
    await openMenu(canvasElement)

    await userEvent.hover(await screen.findByRole("menuitem", { name: "更多操作" }))
    const exportItem = await screen.findByRole("menuitem", { name: "导出" })
    await userEvent.click(exportItem)
    await waitFor(() => expect(screen.queryByRole("menu")).not.toBeInTheDocument())
  },
  parameters: {
    docs: { description: { story: "子菜单在悬停后展开，选择子项后关闭。" } },
  },
}
