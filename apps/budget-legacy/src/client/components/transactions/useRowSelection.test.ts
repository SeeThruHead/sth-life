import { describe, it, expect, vi } from "vitest"
import { renderHook, act } from "@testing-library/react"
import { useRowSelection } from "./useRowSelection"

const noMod = { shiftKey: false, metaKey: false, ctrlKey: false }
const shift = { shiftKey: true, metaKey: false, ctrlKey: false }
const cmd = { shiftKey: false, metaKey: true, ctrlKey: false }
const ctrl = { shiftKey: false, metaKey: false, ctrlKey: true }

const ids = ["a", "b", "c", "d", "e"]

describe("useRowSelection", () => {
  it("click selects a single row", () => {
    const { result } = renderHook(() => useRowSelection({ rowIds: ids }))
    act(() => result.current.handleRowClick("b", noMod))
    expect([...result.current.selected]).toEqual(["b"])
  })
  it("click on different row replaces selection", () => {
    const { result } = renderHook(() => useRowSelection({ rowIds: ids }))
    act(() => result.current.handleRowClick("b", noMod))
    act(() => result.current.handleRowClick("d", noMod))
    expect([...result.current.selected]).toEqual(["d"])
  })
  it("click on the only selected row calls onEditRow", () => {
    const onEdit = vi.fn()
    const { result } = renderHook(() => useRowSelection({ rowIds: ids, onEditRow: onEdit }))
    act(() => result.current.handleRowClick("c", noMod))
    expect(onEdit).not.toHaveBeenCalled()
    act(() => result.current.handleRowClick("c", noMod))
    expect(onEdit).toHaveBeenCalledWith("c")
  })
  it("shift+click selects range from last clicked", () => {
    const { result } = renderHook(() => useRowSelection({ rowIds: ids }))
    act(() => result.current.handleRowClick("b", noMod))
    act(() => result.current.handleRowClick("d", shift))
    expect(result.current.selected).toEqual(new Set(["b", "c", "d"]))
  })
  it("cmd+click toggles individual row on", () => {
    const { result } = renderHook(() => useRowSelection({ rowIds: ids }))
    act(() => result.current.handleRowClick("a", noMod))
    act(() => result.current.handleRowClick("c", cmd))
    expect(result.current.selected).toEqual(new Set(["a", "c"]))
  })
  it("checkbox toggles without clearing others", () => {
    const { result } = renderHook(() => useRowSelection({ rowIds: ids }))
    act(() => result.current.handleRowClick("a", noMod))
    act(() => result.current.handleCheckboxToggle("c"))
    expect(result.current.selected).toEqual(new Set(["a", "c"]))
  })
  it("selectAll selects all rows", () => {
    const { result } = renderHook(() => useRowSelection({ rowIds: ids }))
    act(() => result.current.handleSelectAll())
    expect(result.current.selected).toEqual(new Set(ids))
  })
  it("selectAll toggles off when all selected", () => {
    const { result } = renderHook(() => useRowSelection({ rowIds: ids }))
    act(() => result.current.handleSelectAll())
    act(() => result.current.handleSelectAll())
    expect(result.current.selected.size).toBe(0)
  })
  it("right-click on selected row keeps full selection", () => {
    const { result } = renderHook(() => useRowSelection({ rowIds: ids }))
    act(() => result.current.handleRowClick("a", noMod))
    act(() => result.current.handleRowClick("c", cmd))
    let ctx: Set<string> = new Set()
    act(() => {
      ctx = result.current.handleRowContextMenu("a")
    })
    expect(ctx).toEqual(new Set(["a", "c"]))
  })
  it("clearSelection empties the set", () => {
    const { result } = renderHook(() => useRowSelection({ rowIds: ids }))
    act(() => result.current.handleRowClick("b", noMod))
    act(() => result.current.clearSelection())
    expect(result.current.selected.size).toBe(0)
  })
})
