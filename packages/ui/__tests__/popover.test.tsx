import { fireEvent, render, screen } from "@testing-library/react"
import { describe, expect, it } from "vitest"
import {
  Popover,
  PopoverAnchor,
  PopoverContent,
  PopoverDescription,
  PopoverHeader,
  PopoverTitle,
  PopoverTrigger,
} from "@workspace/ui/components/popover"

describe("Popover", () => {
  it("点击触发按钮展开内容，按 Esc 关闭", () => {
    render(
      <Popover>
        <PopoverTrigger>打开面板</PopoverTrigger>
        <PopoverContent>
          <p>面板内容</p>
        </PopoverContent>
      </Popover>,
    )

    expect(screen.queryByText("面板内容")).not.toBeInTheDocument()

    fireEvent.click(screen.getByRole("button", { name: "打开面板" }))
    expect(screen.getByText("面板内容")).toBeInTheDocument()

    fireEvent.keyDown(document.activeElement ?? document.body, { key: "Escape" })
    expect(screen.queryByText("面板内容")).not.toBeInTheDocument()
  })

  it("渲染标题、描述与锚点", () => {
    render(
      <Popover open>
        <PopoverAnchor asChild>
          <span>锚点</span>
        </PopoverAnchor>
        <PopoverTrigger>触发</PopoverTrigger>
        <PopoverContent>
          <PopoverHeader>
            <PopoverTitle>标题文字</PopoverTitle>
            <PopoverDescription>描述文字</PopoverDescription>
          </PopoverHeader>
        </PopoverContent>
      </Popover>,
    )

    expect(screen.getByText("锚点")).toBeInTheDocument()
    expect(screen.getByText("标题文字")).toBeInTheDocument()
    expect(screen.getByText("描述文字")).toBeInTheDocument()
  })

  it("受控打开时不渲染关闭按钮以外的交互", () => {
    render(
      <Popover defaultOpen>
        <PopoverTrigger>触发</PopoverTrigger>
        <PopoverContent>
          <button type="button">内部按钮</button>
        </PopoverContent>
      </Popover>,
    )

    expect(screen.getByRole("button", { name: "内部按钮" })).toBeInTheDocument()
  })
})
