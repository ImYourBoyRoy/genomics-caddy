<!-- ./src/lib/components/report/ReportViewPane.svelte -->
<script lang="ts">
  /*
  Purpose: One view of the Report tab (Overview, Health & medicines, Food & movement, All findings; utils/reportViews.ts).
  Inputs: view id, active flag, content.
  Notes: Built the first time it is shown, or when the page is about to print, then kept and hidden, so a report opens fast,
  going back is instant and nothing a reader opened is lost. On paper every view is shown (report-views.css).
  */
  import type { Snippet } from 'svelte';
  import '#lib/styles/components/report-views.css';
  import { printBuild } from '../../utils/reportPrintBuild.svelte';
  import type { ReportViewId } from '../../utils/reportViews';

  interface Props {
    view: ReportViewId;
    active: boolean;
    children: Snippet;
  }

  let { view, active, children }: Props = $props();

  let built = $state(false);
  $effect.pre(() => {
    if (active || printBuild.requested) built = true;
  });
</script>

<div class="report-view" data-report-view={view} hidden={!active}>
  {#if built}{@render children()}{/if}
</div>
