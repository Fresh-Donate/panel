import type { DropdownMenuItem } from '@nuxt/ui'
import type { FetchError } from 'ofetch'
import type { OrderPlacement } from '~/types'

const orderMessages = {
  'products': 'Порядок товаров сохранён',
  'groups': 'Порядок групп сохранён',
  'payment-options': 'Порядок методов оплаты сохранён'
}

export function useItemOrder<T extends { id: string }>(
  resource: keyof typeof orderMessages,
  items: Ref<T[]>,
  savingOrder: Ref<boolean>,
  refresh?: () => Promise<boolean>
) {
  const api = useApi()
  const notify = useNotify()

  async function saveOrder(id: string, targetId: string, placement: OrderPlacement) {
    if (savingOrder.value) return
    savingOrder.value = true
    try {
      const ids = await api<string[]>(`/${resource}/order`, { method: 'PUT', body: { id, targetId, placement } })
      const positions = new Map(ids.map((id, index) => [id, index]))
      if (refresh && (ids.length !== items.value.length || items.value.some(item => !positions.has(item.id)))) {
        if (!(await refresh())) return
      } else {
        const focused = document.activeElement
        items.value = [...items.value].sort((a, b) => (positions.get(a.id) ?? -1) - (positions.get(b.id) ?? -1))
        // Moving a focused row in the DOM can send keyboard focus back to the page.
        await nextTick()
        if (focused instanceof HTMLButtonElement && document.activeElement === document.body) focused.focus()
      }
      notify.success(orderMessages[resource])
    } catch (err) {
      const status = (err as FetchError)?.statusCode
      if (refresh && (!status || status === 404 || status >= 500)) {
        if (!(await refresh())) return
      }
      notify.apiError(err, status ? 'Не удалось сохранить порядок.' : 'Не удалось подтвердить сохранение порядка.')
    } finally {
      savingOrder.value = false
    }
  }

  function orderActions(id: string, visible = items.value): DropdownMenuItem[] {
    const index = visible.findIndex(item => item.id === id)
    if (index === -1 || visible.length < 2) return []

    const above = visible[index - 1]
    const below = visible[index + 1]
    return [{
      label: 'Переместить выше',
      icon: 'i-lucide-arrow-up',
      disabled: !above || savingOrder.value,
      onSelect: () => above && saveOrder(id, above.id, 'before')
    }, {
      label: 'Переместить ниже',
      icon: 'i-lucide-arrow-down',
      disabled: !below || savingOrder.value,
      onSelect: () => below && saveOrder(id, below.id, 'after')
    }]
  }

  return { saveOrder, orderActions }
}
