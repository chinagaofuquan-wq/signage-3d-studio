<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import {
  X,
  Save,
  FolderOpen,
  Trash2,
  Download,
  Upload,
  Check,
  Clock,
  Sparkles,
  RefreshCw
} from 'lucide-vue-next'
import type { SignageConfig } from '../types/signage'
import {
  buildSchemeSummaryLabels,
  type SavedSignageSchemeMeta
} from '../services/schemeStorage'

const props = defineProps<{
  visible: boolean
  schemes: SavedSignageSchemeMeta[]
  activeSchemeId: string | null
  config: SignageConfig
  busy: boolean
}>()

const emit = defineEmits<{
  (e: 'close'): void
  (e: 'save-new', name: string): void
  (e: 'overwrite-active', id: string, name: string): void
  (e: 'load', id: string): void
  (e: 'delete', id: string): void
  (e: 'export', id: string): void
  (e: 'import-file', file: File): void
}>()

const schemeNameInput = ref('')
const importInputRef = ref<HTMLInputElement | null>(null)

const activeScheme = computed(
  () => props.schemes.find((s) => s.id === props.activeSchemeId) ?? null
)

function buildSuggestedName(): string {
  const labels = buildSchemeSummaryLabels(props.config)
  return `${labels.brandLabel} · ${labels.sceneLabel}`
}

watch(
  () => props.visible,
  (open) => {
    if (open) {
      schemeNameInput.value = activeScheme.value?.name || buildSuggestedName()
    }
  }
)

function handleSaveNew() {
  const name = schemeNameInput.value.trim() || buildSuggestedName()
  emit('save-new', name)
}

function handleOverwriteActive() {
  if (!activeScheme.value) return
  const name = schemeNameInput.value.trim() || activeScheme.value.name
  emit('overwrite-active', activeScheme.value.id, name)
}

function handleImportChange(e: Event) {
  const input = e.target as HTMLInputElement
  const file = input.files?.[0]
  input.value = ''
  if (file) emit('import-file', file)
}

function formatTime(ts: number): string {
  if (!ts) return ''
  const d = new Date(ts)
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`
}

function modeLabel(mode: SignageConfig['sourceMode']): string {
  if (mode === 'svg') return 'SVG 矢量'
  if (mode === 'image-3d') return '图片建模'
  if (mode === 'pylon') return '精神堡垒'
  if (mode === 'model') return '3D 模型'
  return '立体发光字'
}
</script>

<template>
  <Transition name="fade-modal">
    <div v-if="visible" class="modal-mask" @click.self="$emit('close')">
      <div class="scheme-modal glass">
        <header class="modal-head">
          <div class="head-left">
            <div class="head-badge"><FolderOpen :size="16" /></div>
            <div>
              <h3>门头方案库 · 随时保存与一键调用</h3>
              <p>完整保存 SVG/图片/文案、实景门头、工艺参数与当前 3D 镜头视角（本地硬盘持久化，刷新不丢失）</p>
            </div>
          </div>
          <button class="icon-close" @click="$emit('close')" title="关闭">
            <X :size="16" />
          </button>
        </header>

        <!-- 顶部快速保存当前现场栏 -->
        <section class="save-bar">
          <input
            v-model="schemeNameInput"
            type="text"
            class="name-input"
            maxlength="48"
            placeholder="输入方案名称，例如：云禾科技 · 新能源展厅门头"
            @keydown.enter="handleSaveNew"
          />
          <button class="act-btn primary" :disabled="busy" @click="handleSaveNew">
            <Save :size="14" />
            <span>另存为新方案</span>
          </button>
          <button
            v-if="activeScheme"
            class="act-btn accent"
            :disabled="busy"
            title="用当前最新调整覆盖更新正在编辑的方案"
            @click="handleOverwriteActive"
          >
            <RefreshCw :size="13" />
            <span>覆盖更新当前</span>
          </button>
          <input
            ref="importInputRef"
            type="file"
            accept=".json"
            class="hidden"
            @change="handleImportChange"
          />
          <button
            class="act-btn"
            :disabled="busy"
            title="从本地电脑导入 .signage.json 方案工程文件"
            @click="importInputRef?.click()"
          >
            <Upload :size="13" />
            <span>导入文件</span>
          </button>
        </section>

        <!-- 已保存方案列表 -->
        <section class="scheme-body">
          <div class="list-meta">
            <span>已保存方案（{{ schemes.length }} 套）</span>
            <span class="auto-tip">
              <Sparkles :size="12" /> 已开启实时自动草稿保护，页面刷新自动恢复上次现场
            </span>
          </div>

          <div v-if="!schemes.length" class="empty-state">
            <FolderOpen :size="30" />
            <p>还没有手动命名的保存方案，点击上方「另存为新方案」即可存档当前门头与镜头角度。</p>
          </div>

          <div v-else class="scheme-grid">
            <article
              v-for="item in schemes"
              :key="item.id"
              class="scheme-card"
              :class="{ active: activeSchemeId === item.id }"
            >
              <div class="card-thumb" @click="$emit('load', item.id)">
                <img v-if="item.thumbnailDataUrl" :src="item.thumbnailDataUrl" :alt="item.name" />
                <div v-else class="thumb-placeholder">SIGNAGE 3D</div>
                <span class="mode-pill">{{ modeLabel(item.sourceMode) }}</span>
                <span v-if="activeSchemeId === item.id" class="active-pill">
                  <Check :size="11" /> 当前已载入
                </span>
              </div>

              <div class="card-info">
                <div class="card-title" :title="item.name">{{ item.name }}</div>
                <div class="card-tags">
                  <span>{{ item.sceneLabel }}</span>
                  <span>·</span>
                  <span>{{ item.craftLabel }}</span>
                </div>
                <div class="card-time">
                  <Clock :size="11" />
                  <span>{{ formatTime(item.updatedAt) }}</span>
                </div>
              </div>

              <div class="card-actions">
                <button class="card-btn load" :disabled="busy" @click="$emit('load', item.id)">
                  <FolderOpen :size="12" /><span>立即调用</span>
                </button>
                <button
                  class="card-btn"
                  title="导出为 .signage.json 工程文件备份"
                  @click="$emit('export', item.id)"
                >
                  <Download :size="12" /><span>导出</span>
                </button>
                <button
                  class="card-btn danger"
                  title="删除该保存方案"
                  @click="$emit('delete', item.id)"
                >
                  <Trash2 :size="12" />
                </button>
              </div>
            </article>
          </div>
        </section>
      </div>
    </div>
  </Transition>
</template>

<style scoped>
.modal-mask {
  position: fixed;
  inset: 0;
  z-index: 60;
  background: rgba(5, 7, 12, 0.72);
  backdrop-filter: blur(8px);
  display: grid;
  place-items: center;
  padding: 20px;
}

.scheme-modal {
  width: min(920px, 96vw);
  max-height: 86vh;
  border-radius: 22px;
  display: flex;
  flex-direction: column;
  overflow: hidden;
  border: 1px solid rgba(255, 255, 255, 0.14);
}

.modal-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 16px 20px;
  border-bottom: 1px solid var(--border);
}

.head-left {
  display: flex;
  align-items: center;
  gap: 12px;
}

.head-badge {
  width: 36px;
  height: 36px;
  border-radius: 12px;
  background: var(--accent-soft);
  color: var(--accent);
  display: grid;
  place-items: center;
  flex-shrink: 0;
}

.modal-head h3 {
  font-size: 15px;
  font-weight: 700;
  margin: 0;
  color: var(--text-main);
}

.modal-head p {
  font-size: 11.5px;
  color: var(--text-muted);
  margin: 3px 0 0;
}

.icon-close {
  width: 32px;
  height: 32px;
  border-radius: 10px;
  border: 1px solid var(--border);
  background: rgba(255, 255, 255, 0.04);
  color: var(--text-sub);
  display: grid;
  place-items: center;
  cursor: pointer;
}

.icon-close:hover {
  border-color: var(--border-hover);
  color: var(--text-main);
}

.save-bar {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 13px 20px;
  background: rgba(255, 255, 255, 0.025);
  border-bottom: 1px solid var(--border);
  flex-wrap: wrap;
}

.name-input {
  flex: 1;
  min-width: 220px;
  height: 36px;
  padding: 0 12px;
  border-radius: 10px;
  border: 1px solid var(--border-hover);
  background: rgba(12, 15, 22, 0.75);
  color: var(--text-main);
  font-size: 13px;
  outline: none;
}

.name-input:focus {
  border-color: var(--accent);
}

.act-btn {
  height: 36px;
  padding: 0 13px;
  border-radius: 10px;
  border: 1px solid var(--border);
  background: rgba(255, 255, 255, 0.05);
  color: var(--text-main);
  font-size: 12px;
  font-weight: 600;
  display: inline-flex;
  align-items: center;
  gap: 6px;
  cursor: pointer;
  white-space: nowrap;
}

.act-btn:hover:not(:disabled) {
  border-color: var(--accent);
  color: var(--accent);
}

.act-btn.primary {
  background: linear-gradient(135deg, #f0b95b, #d49434);
  border-color: transparent;
  color: #16120a;
}

.act-btn.primary:hover:not(:disabled) {
  filter: brightness(1.06);
  color: #16120a;
}

.act-btn.accent {
  background: var(--accent-soft);
  border-color: var(--accent);
  color: var(--accent);
}

.act-btn:disabled {
  opacity: 0.55;
  cursor: not-allowed;
}

.hidden {
  display: none;
}

.scheme-body {
  padding: 15px 20px 20px;
  overflow-y: auto;
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.list-meta {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  font-size: 12px;
  color: var(--text-sub);
  flex-wrap: wrap;
}

.auto-tip {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  font-size: 11px;
  color: #86efac;
}

.empty-state {
  padding: 46px 20px;
  text-align: center;
  color: var(--text-muted);
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 10px;
  font-size: 12.5px;
}

.scheme-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(260px, 1fr));
  gap: 12px;
}

.scheme-card {
  border-radius: 14px;
  border: 1px solid var(--border);
  background: rgba(255, 255, 255, 0.03);
  overflow: hidden;
  display: flex;
  flex-direction: column;
  transition: all 0.16s ease;
}

.scheme-card:hover {
  border-color: var(--border-hover);
  transform: translateY(-1px);
}

.scheme-card.active {
  border-color: var(--accent);
  box-shadow: 0 0 0 1px rgba(240, 185, 91, 0.35);
}

.card-thumb {
  position: relative;
  width: 100%;
  aspect-ratio: 16 / 9;
  background: #0d1017;
  overflow: hidden;
  cursor: pointer;
}

.card-thumb img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  display: block;
}

.thumb-placeholder {
  width: 100%;
  height: 100%;
  display: grid;
  place-items: center;
  color: var(--text-muted);
  font-size: 12px;
  letter-spacing: 0.12em;
}

.mode-pill {
  position: absolute;
  top: 7px;
  left: 7px;
  padding: 2px 7px;
  border-radius: 999px;
  background: rgba(10, 13, 20, 0.78);
  color: #f4d28b;
  font-size: 10px;
  font-weight: 600;
  backdrop-filter: blur(4px);
}

.active-pill {
  position: absolute;
  top: 7px;
  right: 7px;
  padding: 2px 7px;
  border-radius: 999px;
  background: rgba(74, 222, 128, 0.22);
  border: 1px solid rgba(74, 222, 128, 0.65);
  color: #bbf7d0;
  font-size: 10px;
  font-weight: 600;
  display: inline-flex;
  align-items: center;
  gap: 3px;
}

.card-info {
  padding: 10px 11px 6px;
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.card-title {
  font-size: 13px;
  font-weight: 650;
  color: var(--text-main);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.card-tags {
  display: flex;
  align-items: center;
  gap: 5px;
  font-size: 11px;
  color: var(--text-sub);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.card-time {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  font-size: 10.5px;
  color: var(--text-muted);
}

.card-actions {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 8px 11px 10px;
  margin-top: auto;
}

.card-btn {
  height: 29px;
  padding: 0 9px;
  border-radius: 8px;
  border: 1px solid var(--border);
  background: rgba(255, 255, 255, 0.04);
  color: var(--text-sub);
  font-size: 11.5px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 4px;
  cursor: pointer;
}

.card-btn.load {
  flex: 1;
  background: var(--accent-soft);
  border-color: rgba(240, 185, 91, 0.55);
  color: var(--accent);
  font-weight: 600;
}

.card-btn.load:hover {
  border-color: var(--accent);
  filter: brightness(1.08);
}

.card-btn:hover {
  border-color: var(--border-hover);
  color: var(--text-main);
}

.card-btn.danger:hover {
  border-color: rgba(248, 113, 113, 0.7);
  color: #fca5a5;
  background: rgba(239, 68, 68, 0.14);
}

.fade-modal-enter-active,
.fade-modal-leave-active {
  transition: opacity 0.18s ease;
}

.fade-modal-enter-from,
.fade-modal-leave-to {
  opacity: 0;
}
</style>
