const assert = require('assert');
const { Builder, By, until } = require('selenium-webdriver');
const chrome = require('selenium-webdriver/chrome');

describe('Earthquake Monitor UI (Selenium)', function() {
  let driver;
  this.timeout(60000);

  before(async function() {
    // Headless Chrome (use normal Chrome by removing headless flag for debugging)
    const options = new chrome.Options();
    options.addArguments('--headless=new', '--no-sandbox', '--disable-gpu');

    driver = await new Builder()
      .forBrowser('chrome')
      .setChromeOptions(options)
      .build();

    // Ensure developer runs the static server: npm run start
    await driver.get('http://localhost:8080/index.html');
  });

  after(async function() {
    if (driver) await driver.quit();
  });

  it('Top menu should not show left File/View/Help items', async function() {
    // If .menu-left exists but removed, it should be absent or hidden
    const left = await driver.findElements(By.css('#top-menu .menu-left'));
    if (left.length === 0) return;
    const visible = await left[0].isDisplayed();
    assert.strictEqual(visible, false, 'Left menu should be removed or hidden');
  });

  it('Map buttons should be disabled by default', async function() {
    const sat = await driver.findElement(By.css('#map-toggle [data-map="satellite"]'));
    const disabled = await sat.getAttribute('disabled');
    assert.ok(disabled !== null, 'Satellite button should be disabled by default');

    const rotation = await driver.findElement(By.id('rotation-btn'));
    const rotDisabled = await rotation.getAttribute('disabled');
    assert.ok(rotDisabled !== null, 'Rotation button should be disabled by default');

    const rotText = await rotation.getText();
    assert.ok(/OFF/i.test(rotText), 'Rotation button should show OFF by default');
  });

  it('Recent panel is compact (<= 12 items after data loads)', async function() {
    // Wait until earthquake items appear (USGS fetch) or timeout
    await driver.wait(async () => {
      const items = await driver.findElements(By.css('#earthquake-list .earthquake-item'));
      return items.length > 0;
    }, 20000, 'No earthquake items found within timeout');

    const items = await driver.findElements(By.css('#earthquake-list .earthquake-item'));
    assert.ok(items.length <= 12, `Recent list should be compact (<=12), found ${items.length}`);
  });

  it('Help toggle shows/hides info panel', async function() {
    const helpBtn = await driver.findElement(By.id('toggle-help'));
    const info = await driver.findElement(By.id('info-panel'));

    // Ensure visible by default, then click to hide
    const beforeVisible = await info.isDisplayed();
    await helpBtn.click();
    // short wait for style change
    await driver.sleep(300);
    const afterVisible = await info.isDisplayed().catch(() => false);
    assert.notStrictEqual(beforeVisible, afterVisible, 'Help button should toggle info-panel visibility');

    // Revert state
    await helpBtn.click();
  });

  it('Restoring saved settings enables controls and sets active map', async function() {
    // Set localStorage to enable controls and set street map
    await driver.executeScript("localStorage.setItem('eq_map_type','street'); localStorage.setItem('eq_auto_rotate','true');");
    await driver.navigate().refresh();

    // Wait for page to reload
    await driver.wait(until.elementLocated(By.css('#map-toggle [data-map="street"]')), 10000);

    const streetBtn = await driver.findElement(By.css('#map-toggle [data-map="street"]'));
    const disabled = await streetBtn.getAttribute('disabled');
    assert.ok(disabled === null, 'Street button should be enabled when preference is saved');

    // Active class should be reflected
    const isActive = (await streetBtn.getAttribute('class')).includes('active');
    assert.ok(isActive, 'Street button should be active after restoring settings');

    const rotation = await driver.findElement(By.id('rotation-btn'));
    const rotDisabled = await rotation.getAttribute('disabled');
    assert.ok(rotDisabled === null, 'Rotation button should be enabled when saved in settings');
  });
});
