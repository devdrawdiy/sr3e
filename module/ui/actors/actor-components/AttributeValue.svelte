<script lang="ts">
interface Props {
   value: number | string;
   parenthetical?: number;
   deficient?: boolean;
}

let { value, parenthetical, deficient = false }: Props = $props();
const text = $derived(parenthetical === undefined ? `${value}` : `${value}(${parenthetical})`);
</script>

<span class="attribute-value" class:attribute-value--deficient={deficient}>{text}</span>
