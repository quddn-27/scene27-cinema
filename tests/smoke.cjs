const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const fs=require('node:fs'); const path=require('node:path');
const base=process.env.BASE_URL || 'http://127.0.0.1:5500/';
const out=path.join(__dirname,'artifacts');fs.mkdirSync(out,{recursive:true});
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROME_PATH || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',headless:true});
 const context=await browser.newContext({viewport:{width:1440,height:1000},locale:'ko-KR',timezoneId:'Asia/Seoul'});const page=await context.newPage();
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto(base);await page.waitForSelector('.movie-card');assert.equal(await page.locator('.movie-card').count(),8);
 await page.screenshot({path:path.join(out,'home.png'),fullPage:true});
 await page.locator('.genre-tabs button[data-genre="SF"]').click();assert.equal(await page.locator('.movie-card').count(),2);
 await page.locator('#search').fill('없는영화');await page.waitForSelector('.no-results');await page.locator('.reset-filters').click();assert.equal(await page.locator('.movie-card').count(),8);
 await page.locator('#search').fill('오나래');assert.equal(await page.locator('.movie-card').count(),1);await page.locator('#search').fill('');
 await page.locator('#sort').selectOption('rating');assert.match(await page.locator('.movie-card').first().innerText(),/달빛 우체국/);
 await page.locator('.poster-button').first().click();assert.equal(await page.locator('#detail-title').innerText(),'달빛 우체국');await page.locator('#detail-dialog .close-dialog').click();
 await page.locator('.movie-card .book-movie').first().click();await page.locator('#to-seats').click();await page.locator('#confirm-booking').click();await page.waitForSelector('#booking-error');
 await page.locator('#more-people').click();assert.equal(await page.locator('#people').innerText(),'2');
 const seats=await page.locator('.seat:not([disabled])').evaluateAll(el=>el.slice(0,2).map(e=>e.dataset.seat));
 for(const seat of seats)await page.locator(`[data-seat="${seat}"]`).click();
 await page.screenshot({path:path.join(out,'seats.png'),fullPage:false});
 await page.locator('#confirm-booking').click();await page.waitForSelector('.success');assert.match(await page.locator('.ticket').innerText(),/28,000원/);assert.equal(await page.locator('#booking-count').innerText(),'1');
 await page.screenshot({path:path.join(out,'success.png')});
 await page.locator('.show-history').click();assert.equal(await page.locator('.history-card').count(),1);await page.locator('#history-dialog .close-dialog').click();
 await page.reload();await page.waitForSelector('.movie-card');assert.equal(await page.locator('#booking-count').innerText(),'1');
 await page.locator('#sort').selectOption('rating');await page.locator('.movie-card .book-movie').first().click();await page.locator('#to-seats').click();for(const seat of seats)assert.equal(await page.locator(`[data-seat="${seat}"]`).isDisabled(),true);
 await page.locator('#booking-dialog .close-dialog').click();await page.locator('#my-bookings').click();await page.locator('.cancel-button').click();await page.locator('.keep-ticket').click();assert.equal(await page.locator('.history-card').count(),1);await page.locator('.cancel-button').click();await page.locator('.final-cancel').click();assert.equal(await page.locator('.history-card').count(),0);assert.equal(await page.locator('#booking-count').innerText(),'0');await page.locator('#history-dialog .close-dialog').click();
 // Input is rendered as text and never evaluated.
 await page.locator('#search').fill('<img src=x onerror=alert(1)>');assert.equal(await page.locator('#result-count img').count(),0);
 await page.locator('#search').fill('');
 await page.setViewportSize({width:390,height:844});await page.screenshot({path:path.join(out,'mobile.png'),fullPage:true});assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
 await page.locator('.movie-card .book-movie').first().click();await page.locator('#to-seats').click();assert.equal(await page.locator('#booking-dialog').evaluate(e=>e.scrollWidth<=e.clientWidth),true);await page.screenshot({path:path.join(out,'mobile-seats.png')});await page.locator('#booking-dialog .close-dialog').click();
 // Request failure and recovery.
 await page.route('**/movies.json',route=>route.fulfill({status:500,body:'error'}));await page.reload();await page.getByRole('heading',{name:'영화를 불러오지 못했어요'}).waitFor();await page.unroute('**/movies.json');await page.locator('.retry').click();await page.waitForSelector('.movie-card');
 assert.deepEqual(errors,[]);console.log(JSON.stringify({result:'PASS',checks:['8 movies','genre filter','search no results and reset','director search','rating sort','movie detail','seat count validation','2-person booking total','localStorage reload','duplicate seat prevention','cancel confirm and keep','XSS input text','390px responsive overflow','mobile seat layout','request failure and retry','no browser errors']},null,2));
 await browser.close();
})().catch(e=>{console.error(e);process.exit(1)});
