import { test, expect } from '@playwright/test';

test.describe('Mermaid и генерация из текста', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/');
    await page.waitForSelector('.react-flow');
  });

  test('позволяет сгенерировать диаграмму из Mermaid и экспортировать её', async ({ page }) => {
    await page.getByTestId('mermaid-open-button').click();
    await expect(page.getByTestId('mermaid-modal')).toBeVisible();

    await page.getByTestId('mermaid-input').fill(
      'flowchart TD\n  start(["Старт"]) --> check{"Успех?"}\n  check -->|"Да"| db[("База")]'
    );
    await expect(page.getByTestId('mermaid-preview-stats')).toContainText('Узлов: 3');

    await page.getByTestId('mermaid-apply').click();
    await expect(page.getByTestId('mermaid-modal')).toBeHidden();

    const flowNodes = page.locator('.react-flow__node');
    await expect(flowNodes).toHaveCount(3);

    // Открываем вкладку экспорта и проверяем сгенерированный Mermaid
    await page.getByTestId('mermaid-open-button').click();
    await page.getByTestId('mermaid-tab-export').click();
    const output = await page.getByTestId('mermaid-output').inputValue();
    expect(output).toContain('flowchart TD');
    expect(output).toContain('Старт');
    expect(output).toContain('База');
  });
});
