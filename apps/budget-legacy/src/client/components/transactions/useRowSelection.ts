import { useState, useCallback, useRef } from "react"

export interface UseRowSelectionOptions {
  rowIds: string[]
  onEditRow?: (id: string) => void
}

export interface UseRowSelectionReturn {
  selected: Set<string>
  handleRowClick: (id: string, event: { shiftKey: boolean; metaKey: boolean; ctrlKey: boolean }) => void
  handleCheckboxToggle: (id: string) => void
  handleSelectAll: () => void
  handleRowContextMenu: (id: string) => Set<string>
  clearSelection: () => void
  setSelected: (s: Set<string>) => void
}

export const useRowSelection = ({ rowIds, onEditRow }: UseRowSelectionOptions): UseRowSelectionReturn => {
  const [selected, setSelected] = useState<Set<string>>(new Set())
  const lastClickedRef = useRef<string | null>(null)

  const handleRowClick = useCallback(
    (id: string, event: { shiftKey: boolean; metaKey: boolean; ctrlKey: boolean }) => {
      const isMod = event.metaKey || event.ctrlKey

      if (event.shiftKey && lastClickedRef.current) {
        const startIdx = rowIds.indexOf(lastClickedRef.current)
        const endIdx = rowIds.indexOf(id)

        if (startIdx !== -1 && endIdx !== -1) {
          const lo = Math.min(startIdx, endIdx)
          const hi = Math.max(startIdx, endIdx)
          const rangeIds = rowIds.slice(lo, hi + 1)
          setSelected((prev) => {
            const next = new Set(prev)

            for (const rid of rangeIds) next.add(rid)

            return next
          })
        }

        return
      }

      if (isMod) {
        setSelected((prev) => {
          const next = new Set(prev)
          next.has(id) ? next.delete(id) : next.add(id)

          return next
        })
        lastClickedRef.current = id

        return
      }

      if (selected.has(id) && selected.size === 1) {
        onEditRow?.(id)

        return
      }

      setSelected(new Set([id]))
      lastClickedRef.current = id
    },
    [rowIds, selected, onEditRow]
  )

  const handleCheckboxToggle = useCallback((id: string) => {
    setSelected((prev) => {
      const next = new Set(prev)
      next.has(id) ? next.delete(id) : next.add(id)

      return next
    })
    lastClickedRef.current = id
  }, [])

  const handleSelectAll = useCallback(() => {
    setSelected((prev) => {
      if (prev.size === rowIds.length) return new Set()

      return new Set(rowIds)
    })
  }, [rowIds])

  const handleRowContextMenu = useCallback(
    (id: string): Set<string> => {
      if (selected.has(id)) return selected
      const next = new Set([id])
      setSelected(next)
      lastClickedRef.current = id

      return next
    },
    [selected]
  )

  const clearSelection = useCallback(() => {
    setSelected(new Set())
    lastClickedRef.current = null
  }, [])

  return {
    selected,
    handleRowClick,
    handleCheckboxToggle,
    handleSelectAll,
    handleRowContextMenu,
    clearSelection,
    setSelected
  }
}
