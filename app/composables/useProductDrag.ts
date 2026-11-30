import type { OrderPlacement } from '~/types'

interface DragSource {
  productId: string
  from: string
}

export function useProductDrag(
  onMove: (productId: string, from: string, to: string) => void,
  onReorder: (productId: string, targetId: string, placement: OrderPlacement) => void,
  canReorder: () => boolean
) {
  const source = ref<DragSource | null>(null)
  const target = ref<string | null>(null)
  const productTarget = ref<{ id: string, placement: OrderPlacement } | null>(null)
  let startTimer: ReturnType<typeof setTimeout> | undefined

  function start(event: DragEvent, productId: string, from: string) {
    if (event.dataTransfer) {
      event.dataTransfer.effectAllowed = 'move'
      event.dataTransfer.setData('text/plain', productId)
    }
    // Chrome cancels the drag if the DOM changes inside dragstart.
    startTimer = setTimeout(() => {
      source.value = { productId, from }
    })
  }

  function over(event: DragEvent, key: string) {
    if (!source.value || source.value.from === key) return
    event.preventDefault()
    if (event.dataTransfer) event.dataTransfer.dropEffect = 'move'
    productTarget.value = null
    target.value = key
  }

  function leave(event: DragEvent, key: string) {
    const el = event.currentTarget as HTMLElement
    if (target.value === key && !el.contains(event.relatedTarget as Node | null)) target.value = null
  }

  function drop(event: DragEvent, key: string) {
    const current = source.value
    end()
    if (!current || current.from === key) return
    event.preventDefault()
    onMove(current.productId, current.from, key)
  }

  function productPlacement(event: DragEvent): OrderPlacement {
    const bounds = (event.currentTarget as HTMLElement).getBoundingClientRect()
    return event.clientY < bounds.top + bounds.height / 2 ? 'before' : 'after'
  }

  function overProduct(event: DragEvent, productId: string, key: string) {
    if (source.value?.from !== key) return
    event.stopPropagation()
    target.value = null
    if (!canReorder() || isDragged(productId, key)) {
      productTarget.value = null
      return
    }
    event.preventDefault()
    if (event.dataTransfer) event.dataTransfer.dropEffect = 'move'
    const placement = productPlacement(event)
    if (productTarget.value?.id !== productId || productTarget.value.placement !== placement) {
      productTarget.value = { id: productId, placement }
    }
  }

  function leaveProduct(event: DragEvent, productId: string, key: string) {
    if (source.value?.from !== key || productTarget.value?.id !== productId) return
    const el = event.currentTarget as HTMLElement
    if (!el.contains(event.relatedTarget as Node | null)) productTarget.value = null
  }

  function dropProduct(event: DragEvent, productId: string, key: string) {
    const current = source.value
    if (!current || current.from !== key) return
    event.stopPropagation()
    end()
    if (!canReorder() || current.productId === productId) return
    event.preventDefault()
    onReorder(current.productId, productId, productPlacement(event))
  }

  function end() {
    clearTimeout(startTimer)
    source.value = null
    target.value = null
    productTarget.value = null
  }

  function isDragged(productId: string, from: string) {
    return source.value?.productId === productId && source.value.from === from
  }

  function dropIndicator(productId: string, key: string) {
    if (source.value?.from !== key || productTarget.value?.id !== productId) return
    return productTarget.value.placement === 'before'
      ? 'shadow-[inset_0_2px_var(--ui-primary)]'
      : 'shadow-[inset_0_-2px_var(--ui-primary)]'
  }

  onUnmounted(end)

  return { source, target, start, over, leave, drop, end, isDragged, overProduct, leaveProduct, dropProduct, dropIndicator }
}
