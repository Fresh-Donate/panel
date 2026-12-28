<script setup lang="ts">
import type { PaymentOption, PaymentProvider } from '~/types'

const api = useApi()
const notify = useNotify()
const confirm = useConfirm()

const fetching = ref(true)
const options = ref<PaymentOption[]>([])
const providers = ref<{ providerId: string, name: string }[]>([])

const savingOrder = ref(false)
const { saveOrder, orderActions } = useItemOrder('payment-options', options, savingOrder, refreshOptions)
const canReorder = computed(() => options.value.length > 1 && !savingOrder.value)
const { start, end, isDragged, overItem, leaveItem, dropItem, dropIndicator } = useItemDrag(
  saveOrder,
  () => canReorder.value
)

const showForm = ref(false)
const editingOption = ref<PaymentOption | null>(null)

function describeOption(option: PaymentOption): string {
  if (option.redirectUrl) return 'Перенаправление по ссылке'
  return providers.value.find(p => p.providerId === option.providerId)?.name || option.providerId
}

async function refreshOptions() {
  try {
    options.value = await api<PaymentOption[]>('/payment-options/all')
    return true
  } catch (err) {
    notify.apiError(err, 'Не удалось обновить список методов оплаты.')
    return false
  }
}

async function fetchData() {
  fetching.value = true
  try {
    const [, providersData] = await Promise.all([
      refreshOptions(),
      api<PaymentProvider[]>('/payment-providers')
    ])
    providers.value = providersData.map(p => ({ providerId: p.providerId, name: p.name }))
  } catch (err) {
    notify.apiError(err, 'Не удалось загрузить данные.', 'Ошибка загрузки')
  } finally {
    fetching.value = false
  }
}

onMounted(fetchData)

function openCreate() {
  editingOption.value = null
  showForm.value = true
}

function openEdit(option: PaymentOption) {
  editingOption.value = option
  showForm.value = true
}

function upsert(saved: PaymentOption) {
  const idx = options.value.findIndex(o => o.id === saved.id)
  if (idx === -1) options.value.push(saved)
  else options.value[idx] = saved
}

function onSaved(saved: PaymentOption) {
  upsert(saved)
  showForm.value = false
}

async function toggleEnabled(option: PaymentOption) {
  try {
    upsert(await api<PaymentOption>(`/payment-options/${option.id}`, {
      method: 'PUT',
      body: { enabled: !option.enabled }
    }))
  } catch (err) {
    notify.apiError(err, 'Не удалось изменить статус.')
  }
}

async function deleteOption(option: PaymentOption) {
  const confirmed = await confirm({
    title: `Удалить метод «${option.name}»?`,
    description: 'Покупатели больше не увидят этот вариант оплаты.',
    confirmLabel: 'Удалить'
  })
  if (!confirmed) return
  try {
    await api(`/payment-options/${option.id}`, { method: 'DELETE' })
    options.value = options.value.filter(o => o.id !== option.id)
    notify.success('Метод удалён', undefined, 'i-lucide-trash-2')
  } catch (err) {
    notify.apiError(err, 'Не удалось удалить метод оплаты.')
  }
}
</script>

<template>
  <UDashboardPanel id="payment-options">
    <template #header>
      <UDashboardNavbar
        title="Методы оплаты"
        :ui="{ title: 'max-sm:text-sm' }"
      >
        <template #leading>
          <UDashboardSidebarCollapse />
        </template>
        <template #trailing>
          <UButton
            label="Добавить"
            icon="i-lucide-plus"
            @click="openCreate"
          />
        </template>
      </UDashboardNavbar>
    </template>

    <template #body>
      <div
        v-if="fetching"
        class="flex items-center justify-center py-12"
      >
        <UIcon
          name="i-lucide-loader-circle"
          class="size-8 animate-spin text-muted"
        />
      </div>

      <div v-else>
        <UPageCard
          title="Методы оплаты в магазине"
          :ui="{ container: 'min-w-0' }"
        >
          <!-- Empty state -->
          <div
            v-if="options.length === 0"
            class="text-center py-12"
          >
            <UIcon
              name="i-lucide-credit-card"
              class="size-16 text-muted/20 mx-auto"
            />
            <p class="mt-4 text-muted">
              Нет методов оплаты
            </p>
            <UButton
              label="Добавить первый метод"
              icon="i-lucide-plus"
              variant="soft"
              class="mt-3"
              @click="openCreate"
            />
          </div>

          <!-- Options list -->
          <div
            v-else
            :aria-busy="savingOrder"
            class="min-w-0 space-y-3 [&_button:focus-visible]:ring-2 [&_button:focus-visible]:ring-primary"
          >
            <div
              v-for="option in options"
              :key="option.id"
              :draggable="canReorder"
              class="flex items-center justify-between gap-2 p-3 sm:p-4 rounded-xl border border-default"
              :class="[
                dropIndicator(option.id),
                { 'bg-elevated': option.enabled, 'opacity-40': isDragged(option.id) }
              ]"
              @dragstart="start($event, option.id)"
              @dragend="end"
              @dragover="overItem($event, option.id)"
              @dragleave="leaveItem($event, option.id)"
              @drop="dropItem($event, option.id)"
            >
              <div class="flex items-center gap-2 sm:gap-4 min-w-0">
                <UDropdownMenu
                  v-if="options.length > 1"
                  :items="orderActions(option.id)"
                  :content="{ align: 'start' }"
                >
                  <UButton
                    icon="i-lucide-grip-vertical"
                    variant="ghost"
                    color="neutral"
                    size="sm"
                    square
                    class="-ml-2 sm:-mr-2 text-muted hover:text-highlighted"
                    :class="savingOrder ? 'cursor-wait' : 'cursor-grab active:cursor-grabbing'"
                    title="Изменить порядок"
                    :aria-label="`Переместить метод «${option.name}»`"
                  />
                </UDropdownMenu>

                <USwitch
                  :model-value="option.enabled"
                  :aria-label="option.name"
                  @update:model-value="toggleEnabled(option)"
                />

                <div class="size-10 rounded-lg bg-muted/10 hidden sm:flex items-center justify-center shrink-0">
                  <UIcon
                    :name="option.icon"
                    class="size-5"
                  />
                </div>

                <div class="min-w-0">
                  <p
                    class="text-sm sm:text-base font-semibold line-clamp-2 wrap-anywhere"
                    :class="{ 'text-muted': !option.enabled }"
                  >
                    {{ option.name }}
                  </p>
                  <p class="text-xs text-muted mt-0.5 truncate">
                    {{ describeOption(option) }}
                  </p>
                </div>
              </div>

              <div class="flex items-center gap-1 shrink-0">
                <UButton
                  icon="i-lucide-pencil"
                  variant="ghost"
                  color="neutral"
                  size="sm"
                  square
                  :aria-label="`Редактировать метод «${option.name}»`"
                  @click="openEdit(option)"
                />
                <UButton
                  icon="i-lucide-trash-2"
                  variant="ghost"
                  color="error"
                  size="sm"
                  square
                  :aria-label="`Удалить метод «${option.name}»`"
                  @click="deleteOption(option)"
                />
              </div>
            </div>
          </div>
        </UPageCard>
      </div>

      <PaymentOptionFormSlideover
        v-model:open="showForm"
        :option="editingOption"
        :providers="providers"
        @saved="onSaved"
      />
    </template>
  </UDashboardPanel>
</template>
