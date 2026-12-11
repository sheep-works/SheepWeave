<script setup lang="ts">
import { ref, watch } from 'vue';
import { IconSearch } from '@arco-design/web-vue/es/icon';
import { useI18nStore } from '../store/i18n.ts';
import { useShWvStore } from '../store/shwv.ts';
import ConcordanceView from '../components/ConcordanceView.vue';
import FilterView from '../components/FilterView.vue';

const props = defineProps<{
    mode?: 'concordance' | 'filter';
}>();

const emit = defineEmits(['SearchCommand', 'update:mode']);
const mode = ref<'concordance' | 'filter'>(props.mode || 'concordance');

watch(() => props.mode, (newVal) => {
    if (newVal) {
        mode.value = newVal;
    }
});

watch(mode, (newVal) => {
    emit('update:mode', newVal);
});

const shwvStore = useShWvStore();

// コンコーダンス検索結果が届いたとき、強制的にコンコーダンス表示へ切り替える
watch(() => shwvStore.concordanceData, (newData) => {
    if (newData) {
        mode.value = 'concordance';
        emit('update:mode', 'concordance');
    }
});

const handleCommand = (cmd: string, payload?: any) => {
    emit('SearchCommand', cmd, payload);
};

const i18nStore = useI18nStore();

</script>

<template>
    <div id="search-tab">
        <div class="header">
            <a-space align="center">
                <icon-search :style="{ fontSize: '24px', marginRight: '8px' }" />
                <a-typography-title :heading="4" style="margin: 0">{{ i18nStore.getText('searchTab', 'typography') }}</a-typography-title>
                
                <a-radio-group v-model="mode" type="button" style="margin-left: 16px;">
                    <a-radio value="concordance">{{ i18nStore.getText('searchTab', 'modeConcordance') }}</a-radio>
                    <a-radio value="filter">{{ i18nStore.getText('searchTab', 'modeFilter') }}</a-radio>
                </a-radio-group>
            </a-space>
        </div>

        <a-divider style="margin: 16px 0;" />

        <div class="content-area">
            <ConcordanceView v-if="mode === 'concordance'" @ConcordanceCommand="handleCommand" />
            <FilterView v-else-if="mode === 'filter'" @FilterCommand="handleCommand" />
        </div>
    </div>
</template>

<style scoped>
#search-tab {
    width: 100%;
    height: 100%;
    padding: 16px;
    display: flex;
    flex-direction: column;
    box-sizing: border-box;
}

.header {
    display: flex;
    align-items: center;
    flex-shrink: 0;
}

.content-area {
    flex: 1;
    min-height: 0;
    overflow: hidden; /* child components will handle their own scrolling */
}
</style>
