const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const { chromium } = require(path.join(__dirname, 'playwright-core'));

async function run() {
  const browser = await chromium.launch({
    executablePath: 'C:/Program Files/Service Atlas Web Tools/Chrome for Testing 157.0.8103.78/chrome-win64/chrome.exe',
    args: ['--auth-server-allowlist=127.0.0.1'],
  });
  const origin = 'http://127.0.0.1:18080/';
  const errors = [];
  try {
    const page = await browser.newPage({ viewport: {width: 1400, height: 900} });
    page.on('pageerror', error => errors.push(error.message));
    await page.goto(origin);
    await page.getByRole('heading', {name: 'Проекты', exact: true}).waitFor();
    const importResponse = page.waitForResponse(response => response.url().endsWith('/api/projects/import'));
    await page.locator('input[type=file]').setInputFiles(path.join(__dirname, 'lab.satlas'));
    const imported = await importResponse;
    assert.equal(imported.status(), 201, 'Server rejected the .satlas import');
    await page.getByRole('group', {name: 'Общий проект'}).waitFor();
    await page.locator('.react-flow__node').first().waitFor();
    console.log('Catalog, .satlas import, project URL and canvas rendered');

    const title = `QA Browser ${Date.now()}`;
    await page.goto(origin);
    await page.getByLabel('Название нового проекта').fill(title);
    await page.getByRole('button', {name: 'Создать проект', exact: true}).click();
    await page.getByRole('group', {name: 'Общий проект'}).waitFor();
    const projectUrl = page.url();
    const projectId = new URL(projectUrl).searchParams.get('project');
    assert.ok(projectId);
    await page.getByRole('button', {name: 'Проект и схемы', exact: true}).click();
    const rename = page.getByLabel('Название проекта', {exact: true});
    await rename.fill(`${title} updated`);
    await rename.press('Enter');
    await page.getByRole('dialog').getByRole('button', {name: 'Закрыть', exact: true}).click();
    await page.getByRole('button', {name: 'Сохранить версию', exact: true}).click();
    await page.getByRole('group', {name: 'Общий проект'}).getByText('Владелец · Версия 2').waitFor();
    await page.reload();
    await page.getByRole('group', {name: 'Общий проект'}).getByText('Владелец · Версия 2').waitFor();
    assert.equal(await page.evaluate(async id => (await (await fetch(`./api/projects/${id}`)).json()).project.name, projectId), `${title} updated`);

    await page.getByRole('button', {name: 'Проект и схемы', exact: true}).click();
    await rename.fill(`${title} local draft`);
    await rename.press('Enter');
    await page.getByRole('dialog').getByRole('button', {name: 'Закрыть', exact: true}).click();

    const client = await page.evaluate(async id => {
      const base = `./api/projects/${id}`;
      const current = await (await fetch(base)).json();
      current.project.name += ' server';
      const saved = await fetch(base, {method: 'PUT', headers: {'Content-Type': 'application/json', 'X-Atlas-Request': '1', 'If-Match': '"2"'}, body: JSON.stringify(current.project)});
      return saved.status;
    }, projectId);
    assert.equal(client, 200);
    await page.getByRole('button', {name: 'Сохранить версию', exact: true}).click();
    await page.getByRole('heading', {name: 'Проект обновился на сервере'}).waitFor();
    const download = page.waitForEvent('download');
    await page.getByRole('button', {name: 'Скачать мои изменения'}).click();
    const downloaded = await download;
    assert.match(downloaded.suggestedFilename(), /\.json$/);
    const draft = JSON.parse(await fs.readFile(await downloaded.path(), 'utf8'));
    assert.equal(draft.name, `${title} local draft`);
    page.on('dialog', confirm => confirm.accept());
    await page.goto(projectUrl);
    const toolbar = page.getByRole('group', {name: 'Общий проект'});
    await toolbar.getByRole('button', {name: 'Версии'}).click();
    await page.getByRole('dialog').getByText('Версия 3', {exact: true}).waitFor();
    await page.getByRole('dialog').getByRole('listitem').filter({hasText: 'Версия 1'}).getByRole('button', {name: 'Восстановить'}).click();
    await toolbar.getByText('Владелец · Версия 4').waitFor();
    console.log('Project creation, versioned save, refresh, conflict download and restoration passed');
    assert.deepEqual(errors, []);
  } finally { await browser.close(); }
}

run().catch(error => { console.error(error); process.exitCode = 1; });
