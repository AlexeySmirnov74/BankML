import { projectWorkflow } from './workflow-graph.js';
import { workflowDiagram } from './workflow-svg.js';

export function workflowView(idea, contract, estimate) {
  const graph = projectWorkflow(idea, contract, estimate);
  return `<section class="content-card workflow-view" aria-labelledby="workflow-heading">
    <div class="workflow-heading">
      <div>
        <h2 id="workflow-heading">Схема работы</h2>
        <p>Потоки данных, проверка и размещение сервисов для ${idea.implementation ? 'аналогичного запуска' : 'запуска проекта'}. Мощности рассчитаны по текущим вводным.</p>
      </div>
      <button type="button" class="button secondary" data-workflow-download>Скачать SVG</button>
    </div>
    ${workflowDiagram(graph, idea.title)}
  </section>`;
}
