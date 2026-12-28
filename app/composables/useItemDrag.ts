import type { OrderPlacement } from '~/types'

interface DragSource {
  id: string
  from?: string
}

export function useItemDrag(
  onReorder: (id: string, targetId: string, placement: OrderPlacement) => void,
  canReorder: () => boolean,
  onMove?: (id: string, from: string, to: string) => void
) {
  const source = ref<DragSource | null>(null)
  const target = ref<string | null>(null)
  const itemTarget = ref<{ id: string, placement: OrderPlacement } | null>(null)
  let startTimer: ReturnType<typeof setTimeout> | undefined

  function start(event: DragEvent, id: string, from?: string) {
    if (event.dataTransfer) {
      event.dataTransfer.effectAllowed = 'move'
      event.dataTransfer.setData('text/plain', id)
    }
    // Chrome cancels the drag if the DOM changes inside dragstart.
    startTimer = setTimeout(() => {
      source.value = { id, from }
    })
  }

  function over(event: DragEvent, key: string) {
    if (!source.value || source.value.from === key) return
    event.preventDefault()
    if (event.dataTransfer) event.dataTransfer.dropEffect = 'move'
    itemTarget.value = null
    target.value = key
  }

  function leave(event: DragEvent, key: string) {
    const el = event.currentTarget as HTMLElement
    if (target.value === key && !el.contains(event.relatedTarget as Node | null)) target.value = null
  }

  function drop(event: DragEvent, key: string) {
    const current = source.value
    end()
    if (!current?.from || current.from === key) return
    event.preventDefault()
    onMove?.(current.id, current.from, key)
  }

  function itemPlacement(event: DragEvent): OrderPlacement {
    const bounds = (event.currentTarget as HTMLElement).getBoundingClientRect()
    return event.clientY < bounds.top + bounds.height / 2 ? 'before' : 'after'
  }

  function overItem(event: DragEvent, id: string, key?: string) {
    if (!source.value || source.value.from !== key) return
    event.stopPropagation()
    target.value = null
    if (!canReorder() || isDragged(id, key)) {
      itemTarget.value = null
      return
    }
    event.preventDefault()
    if (event.dataTransfer) event.dataTransfer.dropEffect = 'move'
    const placement = itemPlacement(event)
    if (itemTarget.value?.id !== id || itemTarget.value.placement !== placement) {
      itemTarget.value = { id, placement }
    }
  }

  function leaveItem(event: DragEvent, id: string, key?: string) {
    if (!source.value || source.value.from !== key || itemTarget.value?.id !== id) return
    const el = event.currentTarget as HTMLElement
    if (!el.contains(event.relatedTarget as Node | null)) itemTarget.value = null
  }

  function dropItem(event: DragEvent, id: string, key?: string) {
    const current = source.value
    if (!current || current.from !== key) return
    event.stopPropagation()
    end()
    if (!canReorder() || current.id === id) return
    event.preventDefault()
    onReorder(current.id, id, itemPlacement(event))
  }

  function end() {
    clearTimeout(startTimer)
    source.value = null
    target.value = null
    itemTarget.value = null
  }

  function isDragged(id: string, from?: string) {
    return source.value?.id === id && source.value.from === from
  }

  function dropIndicator(id: string, key?: string) {
    if (!source.value || source.value.from !== key || itemTarget.value?.id !== id) return
    return itemTarget.value.placement === 'before'
      ? 'shadow-[inset_0_2px_var(--ui-primary)]'
      : 'shadow-[inset_0_-2px_var(--ui-primary)]'
  }

  onUnmounted(end)

  return { source, target, start, over, leave, drop, end, isDragged, overItem, leaveItem, dropItem, dropIndicator }
}
